param(
  [switch]$FreshEnv,
  [string]$ProjectName = 'adspbooking-team-v2'
)

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$envPath = Join-Path $root '.env'
$examplePath = Join-Path $root '.env.example'

function New-Secret {
  $bytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  return ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
}
function Set-EnvLine([string]$Text, [string]$Key, [string]$Value) {
  return [regex]::Replace($Text, "(?m)^$([regex]::Escape($Key))=.*$", "$Key=$Value")
}

Push-Location $root
try {
  if ((Test-Path -LiteralPath $envPath) -and $FreshEnv) {
    $backup = "$envPath.backup.$((Get-Date).ToString('yyyyMMddHHmmss'))"
    Move-Item -LiteralPath $envPath -Destination $backup
    Write-Output "Đã giữ cấu hình cũ tại $backup"
  }
  if (-not (Test-Path -LiteralPath $envPath)) {
    $content = Get-Content -LiteralPath $examplePath -Raw
    $values = @{
      MYSQL_PORT = '3308'
      REDIS_PORT = '6380'
      MYSQL_PASSWORD = (New-Secret)
      MYSQL_ROOT_PASSWORD = (New-Secret)
      REDIS_PASSWORD = (New-Secret)
      JWT_SECRET = (New-Secret)
      ADMIN_PASSWORD = (New-Secret)
      EMAIL_MODE = 'development'
    }
    foreach ($key in $values.Keys) { $content = Set-EnvLine $content $key $values[$key] }
    [System.IO.File]::WriteAllText($envPath, $content, (New-Object System.Text.UTF8Encoding $false))
    Write-Output 'Đã tạo .env mới. Mật khẩu Admin nằm trong ADMIN_PASSWORD của file này.'
  } else {
    $lines = Get-Content -LiteralPath $envPath
    if (-not ($lines -match '^MYSQL_PORT=3308$') -or -not ($lines -match '^REDIS_PORT=6380$')) {
      throw 'File .env hiện tại dùng cổng khác. Chạy lại với -FreshEnv để sao lưu .env cũ và tạo database riêng trên 3308/6380.'
    }
  }

  npm.cmd ci
  if ($LASTEXITCODE -ne 0) { throw 'npm ci thất bại' }
  docker compose -p $ProjectName up -d --wait
  if ($LASTEXITCODE -ne 0) { throw 'Docker Compose thất bại. Kiểm tra cổng 3308/6380; volume cũ vẫn được giữ nguyên.' }

  Push-Location (Join-Path $root 'AdSp_Backend')
  try {
    ..\node_modules\.bin\prisma.cmd generate --config prisma7.config.ts
    if ($LASTEXITCODE -ne 0) { throw 'Prisma generate thất bại' }
    ..\node_modules\.bin\tsx.cmd scripts/ensure-shadow-db.ts
    if ($LASTEXITCODE -ne 0) { throw 'Tạo shadow database thất bại' }
    ..\node_modules\.bin\prisma.cmd migrate deploy --config prisma7.config.ts
    if ($LASTEXITCODE -ne 0) { throw 'Prisma migrate deploy thất bại' }
  } finally { Pop-Location }

  npm.cmd run build:api
  if ($LASTEXITCODE -ne 0) { throw 'Build API thất bại' }
  npm.cmd run build:web
  if ($LASTEXITCODE -ne 0) { throw 'Build web thất bại' }
  npm.cmd run admin:bootstrap --workspace=@adspbooking/api
  if ($LASTEXITCODE -ne 0) { throw 'Khởi tạo Admin thất bại' }
  node scripts/audit-database.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Kiểm tra database thất bại' }
  Write-Output 'Thiết lập hoàn tất. Mở hai terminal: npm.cmd run dev:api và npm.cmd run dev:web.'
} finally { Pop-Location }
