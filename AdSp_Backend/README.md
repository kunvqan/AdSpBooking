# AdSpBooking Backend

NestJS API, Prisma schema và migrations của AdSpBooking. Xem [hướng dẫn chạy toàn dự án](../README.md).

Các API hiện có: `/api/auth/*`, `/api/venue-applications/*`, `/api/admin/venue-applications/*`, `/api/managed/venues/*`, `/api/venues` và `/api/health`.

Sau khi cấu hình `.env` ở gốc repository và khởi chạy MySQL/Redis, chạy Prisma migration và tạo Admin ban đầu bằng `npm run admin:bootstrap --workspace=@adspbooking/api`. Lệnh này chỉ tạo Admin nếu chưa có; nó không nâng quyền tài khoản đã tồn tại.
