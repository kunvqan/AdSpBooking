param([string]$BaseUrl = 'http://localhost:3000/api')

$ErrorActionPreference = 'Stop'
$envValues = @{}
Get-Content (Join-Path $PSScriptRoot '..\.env') | ForEach-Object {
  if ($_ -match '^([A-Z_]+)=(.*)$') { $envValues[$matches[1]] = $matches[2].Trim('"', "'") }
}
if ($envValues['EMAIL_MODE'] -ne 'development') { throw 'Smoke customer chỉ chạy khi EMAIL_MODE=development trên localhost; không gửi email thử tới example.test.' }

function CallApi([string]$Method, [string]$Path, $Body, [string]$Token = '') {
  $args = @{ Method = $Method; Uri = "$BaseUrl$Path"; ContentType = 'application/json' }
  if ($null -ne $Body) { $args.Body = ConvertTo-Json -Depth 10 -Compress -InputObject $Body }
  if ($Token) { $args.Headers = @{ Authorization = "Bearer $Token" } }
  return Invoke-RestMethod @args
}

function ExpectStatus([string]$Method, [string]$Path, $Body, [string]$Token, [int]$Expected) {
  try {
    CallApi $Method $Path $Body $Token | Out-Null
    throw "Expected HTTP $Expected for $Path"
  } catch {
    if ($_.Exception.Response.StatusCode.value__ -ne $Expected) { throw }
  }
}

$suffix = (Get-Date).ToUniversalTime().ToString('MMddHHmmss') + (Get-Random -Minimum 10 -Maximum 99)
$phone = '09' + (Get-Random -Minimum 10000000 -Maximum 99999999)
$mail = "smoke.$suffix@example.test"
$pass = 'SmokePass!' + $suffix
$start = CallApi 'POST' '/auth/register/start' @{ hoTen = 'Khach Smoke'; soDienThoai = $phone; email = $mail; matKhau = $pass; ngaySinh = '2000-02-29'; maTinh = '01'; maXa = '00004'; diaChiChiTiet = '12 Duong Thu Nghiem' }
if (-not $start.devCode) { throw 'Requires EMAIL_MODE=development on localhost' }
ExpectStatus 'POST' '/auth/register/confirm' @{ challengeId = $start.challengeId; code = '000000' } '' 400
$registered = CallApi 'POST' '/auth/register/confirm' @{ challengeId = $start.challengeId; code = $start.devCode }
if (-not $registered.user.profileComplete) { throw 'Profile should be complete after email verification' }
ExpectStatus 'POST' '/auth/register/confirm' @{ challengeId = $start.challengeId; code = $start.devCode } '' 400
$customer = CallApi 'POST' '/auth/login' @{ dinhDanh = $mail; matKhau = $pass }
$customerPhone = CallApi 'POST' '/auth/login' @{ dinhDanh = $phone; matKhau = $pass }
if ($customer.user.id -ne $customerPhone.user.id) { throw 'Phone/email login mismatch' }
$customerToken = $customer.accessToken

$admin = CallApi 'POST' '/auth/login' @{ dinhDanh = $envValues['ADMIN_PHONE']; matKhau = $envValues['ADMIN_PASSWORD'] }
if (-not $admin.user.profileComplete) { throw 'Admin cần hoàn thiện hồ sơ và xác minh email trước khi chạy smoke customer.' }
ExpectStatus 'POST' '/venue-applications' @{ maYeuCauGui = "smoke-$suffix"; tenCumSan = "Smoke Venue $suffix"; diaChi = '123 Duong Test'; soDienThoai = $phone } '' 401
$application = CallApi 'POST' '/venue-applications' @{ maYeuCauGui = "smoke-$suffix"; tenCumSan = "Smoke Venue $suffix"; diaChi = '123 Duong Test'; soDienThoai = $phone } $customerToken
$publicBefore = CallApi 'GET' '/venues' $null
if (@($publicBefore | Where-Object { $_.tenCumSan -eq "Smoke Venue $suffix" }).Count) { throw 'Pending venue appeared publicly' }
$approved = CallApi 'POST' "/admin/venue-applications/$($application.maYeuCau)/approve" @{} $admin.accessToken
ExpectStatus 'POST' "/admin/venue-applications/$($application.maYeuCau)/approve" @{} $admin.accessToken 409
$venue = $approved.maCumSan
$publicBeforePublish = CallApi 'GET' '/venues' $null
if (@($publicBeforePublish | Where-Object { $_.maCumSan -eq $venue }).Count) { throw 'Unpublished venue appeared publicly' }
$court = CallApi 'POST' "/managed/venues/$venue/courts" @{ tenSan = 'San 1' } $customerToken
$hours = 0..6 | ForEach-Object { @{ thuTrongTuan = $_; gioMo = '06:00'; gioDong = '10:00' } }
CallApi 'POST' "/managed/venues/$venue/hours" @{ gioHoatDong = $hours } $customerToken | Out-Null
0..6 | ForEach-Object {
  CallApi 'POST' "/managed/venues/$venue/prices" @{ maSan = $court.maSan; thuTrongTuan = $_; gioBatDau = '06:00'; gioKetThuc = '10:00'; donGiaGio = 80000 } $customerToken | Out-Null
}
CallApi 'POST' "/managed/venues/$venue/cancellation-policy" @{ baoTruocPhut = 120; tyLeHoan = 1 } $customerToken | Out-Null
$ready = CallApi 'GET' "/managed/venues/$venue/readiness" $null $customerToken
if (-not $ready.ready) { throw "Venue not ready: $($ready.missing -join ', ')" }
CallApi 'PATCH' "/managed/venues/$venue/publication" @{ congKhai = $true } $customerToken | Out-Null
$day = (Get-Date).AddDays(1).ToString('yyyy-MM-dd')
$availability = CallApi 'GET' "/venues/$venue/availability?date=$day" $null
if ($availability.courts[0].blocks[0].status -ne 'TRONG') { throw 'Public slot not free' }
$request = @{ maCumSan = $venue; maSan = $court.maSan; date = $day; start = '06:00'; durationMinutes = 60 }
$quote = CallApi 'POST' '/booking/quote' $request
if ($quote.total -ne 80000 -or $quote.blocks.Count -ne 2) { throw '60 minute quote incorrect' }
$holdRequest = $request.Clone()
$holdRequest.maYeuCauTao = "smoke-hold-$suffix"
$hold = CallApi 'POST' '/booking/hold' $holdRequest $customerToken
$retry = CallApi 'POST' '/booking/hold' $holdRequest $customerToken
if ($hold.maDon -ne $retry.maDon) { throw 'Idempotent hold created duplicate' }
$conflictRequest = $request.Clone()
$conflictRequest.maYeuCauTao = "smoke-other-$suffix"
ExpectStatus 'POST' '/booking/hold' $conflictRequest $customerToken 409
$mine = CallApi 'GET' '/bookings/mine' $null $customerToken
if (-not @($mine | Where-Object { $_.maDon -eq $hold.maDon }).Count) { throw 'Booking missing from account' }
CallApi 'POST' "/bookings/$($hold.maDon)/cancel-hold" @{} $customerToken | Out-Null
ExpectStatus 'POST' "/bookings/$($hold.maDon)/cancel-hold" @{} $customerToken 409
$afterCancel = CallApi 'GET' "/venues/$venue/availability?date=$day" $null
if ($afterCancel.courts[0].blocks[0].status -ne 'TRONG') { throw 'Canceled hold did not release slot' }

$secondPhone = '09' + (Get-Random -Minimum 10000000 -Maximum 99999999)
$secondMail = "smoke.second.$suffix@example.test"
$secondStart = CallApi 'POST' '/auth/register/start' @{ hoTen = 'Khach Thu Hai'; soDienThoai = $secondPhone; email = $secondMail; matKhau = $pass; ngaySinh = '2000-02-29'; maTinh = '01'; maXa = '00004'; diaChiChiTiet = '34 Duong Thu Nghiem' }
$second = CallApi 'POST' '/auth/register/confirm' @{ challengeId = $secondStart.challengeId; code = $secondStart.devCode }
ExpectStatus 'GET' "/managed/venues/$venue/orders" $null $second.accessToken 403
ExpectStatus 'POST' "/bookings/$($hold.maDon)/cancel-hold" @{} $second.accessToken 404

$env:SMOKE_BASE = $BaseUrl
$env:SMOKE_REQUEST = ConvertTo-Json -Compress -InputObject ($request + @{ maYeuCauTao = "smoke-race-$suffix" })
$env:SMOKE_TOKEN_A = $customerToken
$env:SMOKE_TOKEN_B = $second.accessToken
try { $race = node (Join-Path $PSScriptRoot 'concurrent-hold.mjs') | ConvertFrom-Json }
finally { Remove-Item Env:SMOKE_BASE, Env:SMOKE_REQUEST, Env:SMOKE_TOKEN_A, Env:SMOKE_TOKEN_B -ErrorAction SilentlyContinue }
if ($LASTEXITCODE -ne 0 -or $race.statuses.Count -ne 2) { throw 'Concurrent hold test failed' }
$winnerToken = if ($race.winnerIndex -eq 0) { $customerToken } else { $second.accessToken }
CallApi 'POST' "/bookings/$($race.winnerOrderId)/cancel-hold" @{} $winnerToken | Out-Null
CallApi 'PATCH' "/managed/venues/$venue/publication" @{ congKhai = $false } $customerToken | Out-Null

$reset = CallApi 'POST' '/auth/password/reset/start' @{ email = $mail }
CallApi 'POST' '/auth/password/reset/confirm' @{ challengeId = $reset.challengeId; code = $reset.devCode; matKhauMoi = "Changed!$suffix" } | Out-Null
ExpectStatus 'POST' '/auth/login' @{ dinhDanh = $mail; matKhau = $pass } '' 401
CallApi 'POST' '/auth/login' @{ dinhDanh = $mail; matKhau = "Changed!$suffix" } | Out-Null

[pscustomobject]@{ Result = 'PASS'; VenueId = $venue; CourtId = $court.maSan; OrderId = $hold.maDon; Checks = 'email OTP, login, reset, approval, publication, availability, quote, hold, idempotency, isolation, concurrent conflict, cancellation' } | ConvertTo-Json -Compress
