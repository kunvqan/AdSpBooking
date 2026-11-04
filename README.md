# AdSpBooking

Website đặt và quản lý sân cầu lông. Repository dùng npm workspaces:

| Thư mục | Nội dung |
| --- | --- |
| `AdSp_Backend/` | NestJS API, Prisma schema, migrations, lệnh khởi tạo Admin |
| `AdSp_Frontend/` | React + Vite: khách hàng, quản lý cơ sở, quản trị nền tảng |
| `docs/` | SRS, Charter/SOW và hướng dẫn |

Người cộng tác đang có migration/database cũ hãy theo [hướng dẫn thiết lập máy mới](docs/TEAM_SETUP.md) để tạo volume Docker riêng, có shadow database cho Prisma và chạy đủ migration hiện hành. Hướng dẫn này cũng giải thích cách thử OTP bằng chế độ localhost hoặc dùng Gmail gửi thật mà không đưa App Password lên GitHub.

## Chạy môi trường phát triển

Yêu cầu Node.js 22.12 trở lên thuộc nhánh 22 hoặc Node.js 24, npm và Docker Desktop. Docker chỉ chạy MySQL và Redis; API và frontend chạy trên Windows. Sao chép `.env.example` thành `.env`, đổi các mật khẩu và đặt `JWT_SECRET` tối thiểu 32 ký tự. `.env` được Git bỏ qua. Trên máy đã được khởi tạo, file này đã có mật khẩu ngẫu nhiên; thông tin đăng nhập Admin nằm ở `ADMIN_PHONE` và `ADMIN_PASSWORD` trong đó.

```powershell
npm.cmd install
docker compose up -d --wait
cd AdSp_Backend
..\node_modules\.bin\prisma.cmd migrate deploy --config prisma7.config.ts
..\node_modules\.bin\prisma.cmd generate --config prisma7.config.ts
cd ..
npm.cmd run admin:bootstrap --workspace=@adspbooking/api
npm.cmd run dev:api
```

Mở terminal khác để chạy giao diện:

```powershell
npm.cmd run dev:web
```

Frontend ở `http://localhost:5173`, API ở `http://localhost:3000/api`. Nếu dùng host khác, cập nhật `FRONTEND_ORIGINS` và `AdSp_Frontend/.env` theo `AdSp_Frontend/.env.example`.

Kiểm tra `http://localhost:3000/api/health` để xác nhận MySQL và Redis. Migration trong `AdSp_Backend/prisma/migrations` là baseline chạy được trên database mới; các bản SQL cũ chỉ lưu tham khảo tại `docs/archive/legacy-migrations` và không được Compose chạy. Không dùng `docker compose down -v` nếu muốn giữ dữ liệu.

## Tài khoản khách và đặt sân

Đăng ký thường nhập họ tên, số điện thoại, ngày sinh, email, mật khẩu và địa chỉ tỉnh/thành → xã/phường → số nhà/đường. API gửi mã xác minh email gồm sáu chữ số, có hạn năm phút; chỉ sau khi nhập đúng mã mới tạo tài khoản. Danh mục 34 tỉnh/thành và 3.321 xã/phường được lấy từ [Open Admin Data](https://github.com/open-admin-data/vietnam-administrative-divisions), đóng gói tại backend để sử dụng ổn định; chạy `node AdSp_Backend/scripts/update-divisions.mjs` khi cần cập nhật danh mục từ nguồn. Backend cung cấp `/api/locations/provinces` và `/api/locations/provinces/:code/wards`.

Trong máy phát triển, `EMAIL_MODE=development` trả mã thử nghiệm chỉ cho yêu cầu từ localhost và giao diện gắn nhãn rõ. Để gửi OTP thật bằng Gmail, đặt `EMAIL_MODE=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER` và `SMTP_FROM` bằng địa chỉ Gmail gửi mã, `SMTP_PASSWORD` bằng App Password của Gmail trong `.env`, rồi khởi động lại backend. Chỉ dùng App Password sau khi bật xác minh 2 bước; không dùng mật khẩu Gmail thường hoặc chia sẻ App Password qua chat. Ở chế độ SMTP, API không trả mã OTP. Nếu gặp “Cấu hình SMTP chưa đầy đủ”, kiểm tra đủ ba biến `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` và khởi động lại API. Không bật chế độ development khi triển khai production.

Đăng nhập Google cần tạo **OAuth Client ID loại Web application** trong Google Cloud, thêm `http://localhost:5173` vào Authorized JavaScript origins, rồi đặt `GOOGLE_CLIENT_ID` trong `.env`. Google cấp tên và email đã xác minh; khách được yêu cầu bổ sung số điện thoại, ngày sinh và địa chỉ trước khi vào chức năng nghiệp vụ. Tài khoản cũ, kể cả Admin và nhân viên, cũng phải hoàn thiện hồ sơ; người chưa có email xác minh email bằng OTP trên trang hồ sơ. Backend phải kết nối HTTPS được tới máy chủ khóa công khai của Google để xác minh ID token. Nếu đã chọn tài khoản nhưng thấy “Google credential không hợp lệ”, kiểm tra kết nối ra `https://www.googleapis.com/oauth2/v1/certs` từ tiến trình backend. Đường dẫn cấu hình: [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

Khách có thể xem lịch 30 phút, chọn nhanh buổi 30/60 phút hoặc tăng thêm từng 30 phút. API tính giá từng block và giữ chỗ tối đa 10 phút trong MySQL. Trang **Đơn của tôi** hiển thị và cho hủy giữ chỗ. Thanh toán sandbox, vé, check-in và báo cáo tài chính vẫn là các đợt tiếp theo; đơn giữ chỗ hiện chưa thể xác nhận bằng thanh toán.

Đã có đăng ký và duyệt cơ sở, cấu hình công khai, phân công nhân viên, dashboard xem lịch/đơn/liên hệ khách theo cơ sở. Quy tắc đầy đủ nằm trong [SRS](docs/SRS_AdSpBookingNew.md).

Kiểm tra tích hợp trên MySQL/Redis đang chạy bằng `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/smoke-customer.ps1`. Script tạo tài khoản, cơ sở, sân và đơn thử trong database cục bộ, rồi ẩn cơ sở thử. Script cần `EMAIL_MODE=development` và Admin trong `.env` đã hoàn thiện hồ sơ; không chạy khi đang dùng SMTP thật. Chạy nhiều lần trong một giờ có thể chạm giới hạn OTP. `node scripts/cleanup-smoke.mjs` ẩn các cơ sở thử còn sót và kết thúc các đơn giữ chỗ thử chưa đóng. `node scripts/publish-demo.mjs` chuyển một cơ sở thử đã cấu hình thành cơ sở minh họa công khai để thử giao diện đặt lịch. Các script này chỉ chạy với MySQL cục bộ ở chế độ phát triển.

`node scripts/smoke-profile-completion.mjs` tạo tài khoản khách/Admin thử, kiểm tra hồ sơ thiếu bị chặn vào API nghiệp vụ, địa chỉ sai bị từ chối, hồ sơ hợp lệ được lưu trên MySQL và mở quyền sử dụng. Script tự xóa tài khoản thử; chạy được cả khi `.env` dùng SMTP. `node scripts/audit-database.mjs` chỉ đọc, thống kê 33 bảng và các dữ liệu cần rà soát; kết quả đối chiếu SRS nằm trong [báo cáo database](docs/database-audit-2026-11-04.md). Đăng nhập Google thực tế cần Client ID và một tài khoản Google hợp lệ để thử từ đầu đến cuối.

Trên Windows có Chrome, `node scripts/smoke-ui-profile.mjs` mở Chrome headless bằng tài khoản thử: kiểm tra biểu tượng tài khoản, các ô hồ sơ đã điền từ MySQL, bố cục desktop/390 px và chuyển hướng khi hồ sơ thiếu. Script lưu ảnh vào thư mục Temp và xóa tài khoản thử khi xong.

Nếu các lần chạy script thử làm hết giới hạn OTP theo IP trên máy phát triển, `node scripts/reset-local-otp-limit.mjs` chỉ xóa bộ đếm của địa chỉ localhost. Không dùng script này trong môi trường triển khai.
