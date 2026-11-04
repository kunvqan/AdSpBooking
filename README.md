# AdSpBooking

Website đặt sân cầu lông. Đã có danh sách cụm sân, tìm kiếm/phân trang, chi tiết, xem giá theo sân/ngày và xác thực tài khoản/phân quyền. Chưa triển khai tạo đơn, lịch trống hay thanh toán.

## Công nghệ và cấu trúc

- Node.js 22 (từ 22.12), npm workspaces.
- `ReactJS/`: React, Vite, TypeScript, React Router, CSS thuần.
- `NestJS/`: NestJS, Prisma 7, kết nối MySQL và Redis.
- `Database/prisma/`: schema, migrations và seed mẫu.

## Khởi chạy môi trường đã cấu hình

Từ thư mục `project`, bật Docker Desktop rồi chạy:

```powershell
docker compose up -d
npm run dev:api
```

Mở terminal thứ hai, cũng tại `project`:

```powershell
npm run dev:web
```

- Frontend: http://localhost:5173/venues
- API health: http://localhost:3000/api/health
- MySQL trong Docker: `127.0.0.1:3307`.
- Redis trong Docker: `127.0.0.1:6379`.

## Cài đặt lần đầu trên máy mới

1. Chạy `npm ci` tại thư mục `project`.
2. Tạo `.env` từ `.env.example`, điền các mật khẩu cho môi trường riêng của bạn. Không ghi đè `.env` nếu máy đã cấu hình.
3. Tạo `ReactJS/.env.local` từ `ReactJS/.env.example`; mặc định `VITE_API_URL=/api` qua Vite proxy. Tạo riêng `OTP_SECRET` và `SESSION_SECRET` theo hướng dẫn xác thực bên dưới.
4. Chạy lần lượt:

```powershell
docker compose up -d
docker compose ps
npm run db:generate
npm run db:migrate
npm run db:seed
```

Chờ MySQL/Redis healthy trước khi chạy các lệnh database. Seed tạo 2 cụm sân và 7 sân mẫu cùng bảng giá, bổ sung 4 tài khoản demo bên dưới; không tạo đơn đặt. Mật khẩu khởi tạo Docker chỉ áp dụng cho volume MySQL mới; sửa `.env` không tự đổi mật khẩu của database đã có.

Sau đó mở hai terminal chạy frontend/backend như phần trên.

## Các trang và API hiện có

| Trang | Nội dung | API |
|---|---|---|
| `/venues?q=...&page=1` | Danh sách, tìm tên/địa chỉ, 6 kết quả/trang | `GET /api/venues` |
| `/venues/:id` | Cụm sân và sân con | `GET /api/venues/:id` |
| Trong trang chi tiết | Chọn sân/ngày, xem giá | `GET /api/courts/:id/prices?date=YYYY-MM-DD` |

Trang `/` chuyển sang `/venues`. Trạng thái “đang hoạt động” không có nghĩa là sân còn trống. Giá lấy từ backend; frontend chỉ định dạng tiền. Giờ hiện tại do backend quy định chung 06:00–23:00, block 30 phút, múi giờ Việt Nam. Dữ liệu demo có giá ngày cụ thể 07/11/2026 cho sân đầu tiên của mỗi cụm.

## Kiểm tra build và lint

```powershell
npm run build:web
npm run build:api
npm run lint --workspace=@adspbooking/web
npm run lint --workspace=@adspbooking/api
```

Đã kiểm tra luồng trình duyệt máy tính ở 1280/1440 px: API thật, tìm kiếm và quay lại, mở trực tiếp/tải lại chi tiết, đổi sân/ngày và giá ngày cụ thể. Lỗi kết nối/thử lại, phân trang nhiều trang, lỗi/thiếu giá, cụm không có sân và phản hồi muộn được kiểm tra bằng dữ liệu mô phỏng trong trình duyệt, không sửa MySQL.

## Đăng ký, đăng nhập và phân quyền

| Trang | Chức năng |
|---|---|
| `/register` | Số điện thoại Việt Nam, email, họ tên, mật khẩu và nhập lại mật khẩu; tạo tài khoản sau khi xác thực OTP email |
| `/login` | Hai tab số điện thoại/email và mật khẩu; đăng nhập Google |
| `/verify-email` | Nhập OTP, đếm thời gian còn lại, gửi lại mã |
| `/forgot-password` | Yêu cầu OTP đặt lại mật khẩu qua email |
| `/reset-password` | Đặt mật khẩu mới sau bước OTP |
| `/account` | Xem thông tin tài khoản đang đăng nhập |
| `/management` | ADMIN xem mọi cụm sân; OWNER/STAFF chỉ xem các cụm được phân công |
| `/management/venues/:id` | Chi tiết cụm sân trong phạm vi quản lý; hiện chưa có sửa/xóa sân |
| `/admin/users` | ADMIN tìm tài khoản, cấp vai trò và phân công cụm sân |

Mật khẩu dài 12–128 ký tự, băm bằng Argon2id. Số điện thoại được chuẩn hóa về dạng `0xxxxxxxxx`; email chuyển về chữ thường. Đăng ký thông thường bắt buộc cả số điện thoại và email. Tài khoản mới luôn là CUSTOMER. Tài khoản Google mới có thể chưa có số điện thoại hoặc mật khẩu; nếu muốn dùng mật khẩu, người dùng có thể thực hiện quên mật khẩu bằng email đã xác thực.

OTP mặc định có 6 chữ số, hết hạn sau 5 phút, chờ 60 giây trước khi gửi lại và tối đa 5 lần nhập sai cho mỗi mã. OTP, yêu cầu xác thực và phiên đăng nhập nằm trong Redis; chỉ mã băm OTP được lưu. OTP và vé đặt lại mật khẩu ràng buộc với phiên trình duyệt, nên cần hoàn tất trên cùng trình duyệt và địa chỉ truy cập. Gửi lại OTP làm vô hiệu mã trước đó. Có giới hạn tần suất gửi mã và đăng nhập.

Session nằm trong Redis, cookie HttpOnly/SameSite=Lax, thời hạn đăng nhập mặc định 24 giờ. Đăng xuất hủy phiên cũ. Đổi mật khẩu hoặc quyền/phân công tăng phiên bản xác thực; phiên cũ bị từ chối ở lần kiểm tra tiếp theo. API kiểm tra quyền và phạm vi cụm sân ở backend. Không thể hạ quyền ADMIN cuối cùng qua API.

Google ID token được backend xác minh chữ ký, audience, email đã xác thực và nonce dùng một lần. Khi email đã có tài khoản, cần OTP trước khi liên kết Google để giữ nguyên tài khoản, mật khẩu và vai trò. Email Google không thuộc Gmail/Workspace cũng cần thêm OTP.

### SMTP và Google

Điền các biến trong `.env` local: `EMAIL_MODE=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `GOOGLE_CLIENT_ID`, `OTP_SECRET`, `SESSION_SECRET`. Gmail thường dùng `smtp.gmail.com`, cổng 465, `SMTP_SECURE=true` và App Password. Cổng 587 dùng `SMTP_SECURE=false` để kết nối STARTTLS. Không đưa App Password vào Git.

Sinh hai bí mật riêng, chạy lệnh sau hai lần rồi điền mỗi kết quả vào một biến:

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
```

Trong `ReactJS/.env.local`, đặt `VITE_GOOGLE_CLIENT_ID` giống `GOOGLE_CLIENT_ID`. Google OAuth client loại Web application cần khai báo Authorized JavaScript origins đúng địa chỉ sử dụng, ví dụ `http://localhost:5173` và `http://127.0.0.1:5173`. Dùng thống nhất một địa chỉ khi thực hiện OTP; cookie của localhost và 127.0.0.1 tách biệt. Thay `.env` cần khởi động lại tiến trình tương ứng.

### Tài khoản demo trong seed

Chạy `npm run db:seed` tại thư mục `project` để bổ sung các tài khoản còn thiếu:

| Email đăng nhập | Vai trò | Phạm vi quản lý ban đầu |
|---|---|---|
| `admin@gmail.com` | ADMIN | Toàn hệ thống |
| `owner@gmail.com` | OWNER | AdSp Linh Trung |
| `staff@gmail.com` | STAFF | AdSp Linh Trung |
| `customer@gmail.com` | CUSTOMER | Không có quyền quản lý |

Mật khẩu chung ban đầu: `123456789abc`. Mật khẩu lưu trong MySQL bằng Argon2id. Đây là tài khoản demo cục bộ, được đánh dấu đã xác thực email để đăng nhập trực tiếp; seed không gửi email. Dùng tab Email tại `/login`. Các tài khoản này chưa có số điện thoại hoặc liên kết Google; để thử OTP, đăng nhập số điện thoại và Google, hãy đăng ký/liên kết bằng email và số điện thoại của bạn.

Chạy lại seed không tạo trùng tài khoản, không khôi phục mật khẩu, vai trò hoặc phân công đã được thay đổi. Nếu email đã tồn tại trước lần seed đầu tiên, tài khoản đó cũng được giữ nguyên.

### Cấp ADMIN cho tài khoản riêng

Đăng ký và xác thực email trên website trước. Sau đó, tại thư mục `project`, chạy lệnh cục bộ sau với email của tài khoản đó:

```powershell
npm run auth:admin -- --email=your-email@example.com
```

Lệnh build backend rồi cấp ADMIN cho tài khoản đã tồn tại và xác thực; không tạo tài khoản hoặc mật khẩu mặc định. Đăng nhập lại rồi vào `/admin/users` để phân quyền STAFF/OWNER và chọn cụm sân cho các tài khoản khác đã đăng ký.

### API xác thực

`GET /api/auth/session` trả về người dùng hiện tại (hoặc null), CSRF token và trạng thái cấu hình Google. `GET /api/auth/me` có cùng cấu trúc phản hồi. Trước POST/PATCH, client lấy session, giữ cookie và gửi JSON với `X-CSRF-Token`; Origin phải thuộc `FRONTEND_ORIGINS`. Frontend đã xử lý các bước này, không lưu session token vào localStorage.

- `POST /api/auth/register`: `{name, email, phone, password, confirmPassword}`.
- `POST /api/auth/login`: `{method: "email" | "phone", identifier, password}`.
- `POST /api/auth/logout`: `{}`.
- `POST /api/auth/forgot-password`: `{email}`; cùng thông báo cho email có/không có tài khoản.
- `POST /api/auth/otp/resend`: `{challengeId}`.
- `POST /api/auth/otp/verify`: `{challengeId, code}`.
- `POST /api/auth/reset-password`: `{resetToken, password, confirmPassword}`.
- `GET /api/auth/google/challenge`, sau đó `POST /api/auth/google`: `{credential, nonce}`.
- `GET /api/management/venues`, `GET /api/management/venues/:id`: STAFF/OWNER/ADMIN.
- `GET /api/admin/users?q=&page=1&pageSize=10`: ADMIN.
- `PATCH /api/admin/users/:id/access`: `{role, venueIds}`; ADMIN. CUSTOMER/ADMIN dùng danh sách cụm rỗng.

### Kiểm tra thủ công

1. Mở `/register`, nhập đủ thông tin, kiểm tra email và xác thực OTP; thử mã sai, gửi lại và email trùng.
2. Đăng nhập bằng email, đăng xuất, rồi đăng nhập bằng số điện thoại; tải lại trang để kiểm tra giữ phiên.
3. Thử quên mật khẩu và OTP; kiểm tra mật khẩu/phiên cũ không còn dùng được.
4. Đăng nhập Google thật; trường hợp trùng email cần xác nhận OTP để liên kết.
5. CUSTOMER không truy cập được khu vực quản lý; STAFF/OWNER chỉ thấy cụm được phân công; ADMIN cấp quyền tại `/admin/users`.

Kiểm tra tự động trong lúc triển khai dùng MySQL/Redis thật với tài khoản tạm và email/Google identity mô phỏng; không gửi thư thật. Cần kiểm tra nhận OTP trong hộp thư và popup Google bằng tài khoản thật trên môi trường của bạn.

Khi triển khai frontend lên hosting riêng, cấu hình SPA fallback về `index.html` để tải trực tiếp `/venues/:id` hoạt động và reverse proxy `/api` về backend. Vite proxy chỉ chạy khi phát triển. Đổi `VITE_API_URL` cần khởi động lại Vite khi phát triển hoặc build lại frontend khi triển khai; không đặt bí mật trong biến `VITE_`.
