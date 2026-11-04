# Chạy AdSpBooking sau khi nhận code từ GitHub

Code mới nằm trên `main` (được đẩy qua `quan` trước). Repository cũ có migration `20261018042729_init_adspbooking`; bộ migration hiện tại bắt đầu bằng `20261103170000_fresh_baseline`. **Không chạy `prisma migrate deploy` mới lên database cũ** vì baseline tạo lại các bảng. Dữ liệu trên máy cộng tác chỉ là dữ liệu thử, nên dùng database Docker mới; volume cũ vẫn được giữ.

## Máy Windows của người cộng tác

Cách ít xung đột nhất là clone vào thư mục mới, giữ nguyên checkout và dữ liệu cũ:

```powershell
git clone https://github.com/kunvqan/AdSpBooking.git AdSpBooking-v2
cd AdSpBooking-v2
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-team.ps1
```

Nếu đã pull vào chính checkout cũ và có `.env` cũ, hãy lưu/commit các thay đổi code riêng trước, rồi chạy `scripts/setup-team.ps1 -FreshEnv`. Cờ này chuyển `.env` cũ sang `.env.backup.<timestamp>` (Git bỏ qua) và tạo cấu hình mới; không xóa volume Docker cũ.

Script cài dependencies bằng `npm ci`, tạo mật khẩu cục bộ, chạy Docker Compose với project `adspbooking-team-v2`, MySQL cổng **3308** và Redis cổng **6380**, tạo shadow database cho `prisma migrate dev`, áp dụng migrations, generate Prisma client, build hai ứng dụng và khởi tạo Admin. Tài khoản Admin thử nằm trong `.env`: `ADMIN_PHONE` và `ADMIN_PASSWORD`. Sau khi xong, mở hai terminal tại thư mục gốc:

```powershell
npm.cmd run dev:api
npm.cmd run dev:web
```

Mở `http://localhost:5173`. Kiểm tra `http://localhost:3000/api/health`; `cd AdSp_Backend; ..\node_modules\.bin\prisma.cmd migrate status --config prisma7.config.ts` phải báo schema mới nhất. Nếu script bị gián đoạn, chạy lại không kèm `-FreshEnv` để dùng lại `.env` mới. Khi phát triển schema tiếp, sửa `AdSp_Backend/prisma/schema.prisma`, chạy `prisma migrate dev --name ten_thay_doi --config prisma7.config.ts` từ `AdSp_Backend`, commit cả thư mục migration mới, rồi generate Prisma client.

## Nếu máy bạn ấy không có Docker

Docker chỉ dùng để cung cấp **MySQL 8.4 và Redis 7**. API và web vẫn chạy bằng npm, nên có thể dùng MySQL và Redis cài trực tiếp hoặc chạy trong WSL. Cần cả hai dịch vụ: Redis giữ OTP, phiên đăng nhập và giới hạn yêu cầu; chỉ cài MySQL sẽ chưa đủ.

1. Clone repository và chạy `npm.cmd ci` trong thư mục gốc. Sao chép `.env.example` thành `.env`; đặt `MYSQL_HOST=127.0.0.1`, `MYSQL_PORT` theo MySQL trên máy (thường `3306`), `REDIS_HOST=127.0.0.1`, `REDIS_PORT` theo Redis (thường `6379`), cùng mật khẩu Redis thật trong `REDIS_PASSWORD`. Đặt `JWT_SECRET` và `ADMIN_PASSWORD` thành chuỗi ngẫu nhiên riêng. Giữ `EMAIL_MODE=development` để thử OTP cục bộ.
2. Trong MySQL Workbench, đăng nhập bằng tài khoản có quyền tạo database và user. Tạo hai database **mới, trống**: `adspbooking` và `adspbooking_shadow`, charset `utf8mb4`, collation `utf8mb4_unicode_ci`. Tạo user ứng dụng riêng với mật khẩu trùng `MYSQL_USER` và `MYSQL_PASSWORD` trong `.env`; cấp `ALL PRIVILEGES` trên **hai database này**. MySQL có thể xác định kết nối từ `localhost` hoặc `127.0.0.1`, nên bảo đảm user được cấp quyền cho host thực tế. Không chạy baseline mới trên database cũ.
3. Kiểm tra MySQL và Redis đều đang chạy, rồi tại thư mục gốc chạy:

   ```powershell
   npm.cmd ci
   cd AdSp_Backend
   ..\node_modules\.bin\prisma.cmd generate --config prisma7.config.ts
   ..\node_modules\.bin\prisma.cmd migrate deploy --config prisma7.config.ts
   cd ..
   npm.cmd run build:api
   npm.cmd run build:web
   npm.cmd run admin:bootstrap --workspace=@adspbooking/api
   node scripts/audit-database.mjs
   ```

4. Chạy `npm.cmd run dev:api` và `npm.cmd run dev:web` ở hai terminal. Kiểm tra `/api/health`. Khi cần **tạo migration mới**, user MySQL phải có quyền trên `adspbooking_shadow`; từ `AdSp_Backend` chạy `..\node_modules\.bin\prisma.cmd migrate dev --name ten_thay_doi --config prisma7.config.ts`.

Nếu dùng MySQL hoặc Redis trên máy khác, đặt host/port theo máy đó và chỉ mở quyền truy cập cho máy phát triển. Không sao chép `.env` của người khác; mỗi người nên có mật khẩu database, Redis, JWT và Admin riêng.

## OTP email trên máy cộng tác

`.env` **không được push lên GitHub**. Mặc định script dùng `EMAIL_MODE=development`: mã thử chỉ trả về cho yêu cầu từ localhost, giúp bạn ấy thử luồng đăng ký/đặt lại mật khẩu mà không cần quyền Gmail.

Để **máy bạn ấy gửi OTP thật bằng địa chỉ Gmail của bạn**, bạn cần tạo **một App Password riêng cho máy bạn ấy** trong Google Account và gửi riêng qua kênh bảo mật. Bạn ấy điền vào `.env` trên máy mình:

```env
EMAIL_MODE=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=dia_chi_gmail_cua_ban
SMTP_FROM=dia_chi_gmail_cua_ban
SMTP_PASSWORD=app_password_rieng_cho_ban_ay
```

Sau đó khởi động lại API. Không dùng mật khẩu Gmail thông thường; không gửi App Password qua GitHub, commit, issue, pull request hoặc chat. Bạn có thể thu hồi riêng App Password của máy bạn ấy khi không cần nữa. [Hướng dẫn App Password của Google](https://support.google.com/accounts/answer/185833).

`GOOGLE_CLIENT_ID` trong `.env.example` là định danh web công khai, đã cấu hình origin `http://localhost:5173`; nó không phải Client Secret. Nếu bạn ấy chạy frontend cổng hoặc hostname khác, thêm origin đó trong Google Cloud hoặc dùng cổng 5173. [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

## Kiểm tra code trước khi tiếp tục phát triển

```powershell
npm.cmd run build:api
npm.cmd run build:web
npm.cmd run test --workspace=@adspbooking/api
node scripts/smoke-profile-completion.mjs
node scripts/audit-database.mjs
```

`smoke-profile-completion.mjs` tạo rồi xóa tài khoản thử. Script `smoke-customer.ps1` cần Admin đã hoàn thiện hồ sơ và `EMAIL_MODE=development`; nó tạo thêm dữ liệu cơ sở/đơn thử. Các phần thanh toán, vé, check-in và báo cáo chưa hoàn thiện API dù schema đã có bảng tương ứng; xem [SRS](SRS_AdSpBookingNew.md) và [báo cáo database](database-audit-2026-11-04.md) trước khi thêm chức năng.
