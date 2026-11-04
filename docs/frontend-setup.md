# Giao diện AdSpBooking

Mã React + TypeScript + Vite nằm ở `AdSp_Frontend/`; API NestJS nằm ở `AdSp_Backend/`. Chạy `npm run dev:web` tại gốc repository để mở giao diện ở `http://localhost:5173`.

Giao diện hiện có ba khu vực trên cùng website:

- Khách hàng: xem cơ sở công khai, đăng ký/đăng nhập và gửi hồ sơ cơ sở.
- Chủ sân/nhân viên: chọn cơ sở và xem lịch, đơn, liên hệ khách đúng phạm vi; chủ sân cấu hình cơ sở và phân công nhân viên.
- Admin nền tảng: duyệt hoặc từ chối hồ sơ đăng ký cơ sở.

Access Token nằm trong bộ nhớ của trang; Refresh Token dùng HttpOnly Cookie. Frontend gọi API qua `VITE_API_URL` trong `AdSp_Frontend/.env` nếu không dùng mặc định `http://localhost:3000/api`. Backend cần cấu hình `FRONTEND_ORIGINS` tương ứng để cho phép cookie.

Các trang check-in, POS, báo cáo và luồng đặt/thanh toán sẽ được kết nối khi API nghiệp vụ tương ứng hoàn tất. Trạng thái chưa triển khai được hiển thị rõ trên giao diện.
