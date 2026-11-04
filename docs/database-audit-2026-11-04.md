# Rà soát database AdSpBooking — 04/11/2026

Nguồn đối chiếu: SRS v1.6 mục 7.4, `AdSp_Backend/prisma/schema.prisma`, bốn migration hiện hành và MySQL Docker `adspbooking` ở cổng 3307. `node scripts/audit-database.mjs` chỉ đọc dữ liệu và không in thông tin cá nhân.

## Kết quả thực tế

- 33 bảng nghiệp vụ khớp 33 Prisma models; `prisma migrate status` báo đã áp dụng đủ migration và `prisma migrate diff` không phát hiện sai khác giữa schema Prisma và database.
- Có 13 tài khoản, 6 cơ sở, 8 đơn, 8 buổi; **13 tài khoản thiếu ít nhất một trường hồ sơ mới**, 2 tài khoản chưa xác minh email. Đây là dữ liệu cũ cần người dùng bổ sung, không tự gán ngày sinh/địa chỉ giả.
- Không có đơn không gắn cơ sở hoặc buổi thuộc sân của cơ sở khác trong dữ liệu hiện tại. MySQL có 32 CHECK constraints sau migration mới.
- SMTP đã xác thực được và gửi email kiểm tra tới chính tài khoản cấu hình. API đăng ký đã gửi OTP thật và không trả mã trong JSON; việc nhập mã từ hộp thư thật vẫn cần thao tác của chủ hộp thư.

## Đối chiếu từng bảng

| Bảng | Vai trò theo SRS | Kết quả rà soát |
| --- | --- | --- |
| `tai_khoan` | Tài khoản, liên hệ, hồ sơ, quyền toàn nền tảng | Bổ sung ngày sinh và địa chỉ tỉnh/xã/số nhà; email xác minh và Google `sub` đã có. |
| `phien_dang_nhap` | Refresh Token, hạn và thu hồi | Đủ cấu trúc; chỉ lưu hash token. |
| `yeu_cau_dang_ky_cum_san` | Hồ sơ chủ sân và quyết định duyệt | Đủ người nộp/duyệt, trạng thái, lý do, cơ sở được tạo. |
| `cum_san` | Cơ sở và chủ chính | Đủ địa chỉ, tọa độ, duyệt/công khai; địa chỉ cơ sở vẫn là văn bản theo SRS. |
| `tai_khoan_cum_san` | Phân công chủ/nhân viên từng cơ sở | Đủ khóa tài khoản–cơ sở, vai trò và trạng thái. |
| `quyen_cum_san` | Quyền tác vụ của nhân viên | Đủ khóa quyền theo phân công; API phải kiểm tra quyền tại mỗi thao tác. |
| `san` | Sân con tại cơ sở | Đủ cơ sở, tên, trạng thái, mô tả. |
| `gio_hoat_dong` | Giờ mở cửa theo ngày | Đủ khung giờ và khóa theo cơ sở/thứ. |
| `tien_ich` | Danh mục tiện ích | Đủ danh mục. |
| `cum_san_tien_ich` | Tiện ích của cơ sở | Đủ quan hệ nhiều–nhiều. |
| `bao_tri_san` | Khoảng bảo trì sân | Đủ người tạo, khoảng giờ, hủy và lý do. |
| `bang_gia` | Giá theo sân, thứ/ngày, giờ, hiệu lực | Đủ trường và chỉ mục; kiểm tra chồng lấn quy tắc cần logic nghiệp vụ. |
| `quy_tac_phu_thu` | Phụ thu theo sân/ngày | Đủ loại và giá trị; thứ tự ưu tiên lễ/cuối tuần cần logic nghiệp vụ. |
| `chinh_sach_huy` | Chính sách hủy theo cơ sở | Đủ phiên bản, ngưỡng và tỷ lệ. |
| `dich_vu` | Dịch vụ bán thêm | Đủ cơ sở, đơn giá, trạng thái. |
| `don_dat` | Đơn online/POS tại một cơ sở | Đủ nguồn, khách/tài khoản, tiền, hạn, trạng thái. Thêm CHECK: đơn mới phải có cơ sở; ngoại lệ dữ liệu cũ được gắn cờ rà soát. |
| `chi_tiet_dat_san` | Một buổi chơi liên tục | Đủ sân/đơn, giờ, tiền, trạng thái và snapshot hủy. Quan hệ sân–cơ sở–đơn cần được kiểm tra trong transaction tạo đơn. |
| `slot_san` | Quyền sở hữu block 30 phút | Khóa chính sân–thời điểm chống hai dòng cùng slot; chuyển trạng thái đồng thời cần transaction. |
| `gia_block_buoi` | Bảng kê giá từng block | Đủ giá cơ bản, phụ thu, giảm và snapshot. |
| `dich_vu_don_dat` | Dịch vụ đã chốt trong đơn | Đủ số lượng, giá và tên/đơn vị snapshot. |
| `thanh_toan` | Lần thử/biên nhận thanh toán | Đủ tiền, cổng, mã giao dịch, trạng thái và số dư phân bổ/hoàn. |
| `su_kien_thanh_toan` | IPN/kết quả cổng và chẩn đoán | Đủ nguồn, hợp lệ, kết quả và tham chiếu; chống xử lý trùng cần logic idempotency. |
| `phan_bo_thanh_toan` | Phân bổ tiền vào đơn | Đủ tham chiếu giao dịch/đơn, số tiền, người xử lý. |
| `ho_so_doi_soat` | Tiền muộn/dư cần xử lý | Đủ nguồn tiền, trạng thái, người và thời điểm xử lý. |
| `hoan_tien` | Nghĩa vụ và xác nhận hoàn | Đủ giao dịch gốc, buổi/yêu cầu hủy, tiền, trạng thái, tham chiếu. |
| `ve_buoi` | Vé riêng mỗi buổi | Đủ token mã hóa, hash, phiên bản và thu hồi; giao diện/API cấp mã tra cứu sẽ triển khai cùng luồng vé. |
| `check_in` | Nhân viên xác nhận nhận sân | Đủ người, thời gian, cách nhập; CHECK cho `MA_VE`/`MA_DON` không đòi lý do thủ công. |
| `yeu_cau_huy` | Yêu cầu và duyệt hủy từng buổi | Đủ người/lý do, tiền dự kiến/duyệt, trạng thái. |
| `outbox` | Sự kiện gửi sau commit | Đủ khóa chống lặp, lease và retry. |
| `thong_bao` | Email/thông báo theo sự kiện | Đủ người nhận, kênh, trạng thái, retry. |
| `nhat_ky_he_thong` | Nhật ký nghiệp vụ | Đủ người, cơ sở, đối tượng, thời gian và thay đổi đã che bí mật. |
| `yeu_cau_idempotent` | Chống gửi lặp yêu cầu | Đủ phạm vi, khóa, hash nội dung, kết quả và hạn lưu. |
| `tin_nhan` | Tin nhắn gắn đơn từ thiết kế cũ | Cấu trúc hợp lệ; hiện chưa là luồng ưu tiên của SRS. Không xóa để giữ tương thích dữ liệu. |

Các bảng thanh toán, vé, check-in, hủy và thông báo hiện chưa có dữ liệu thử. Cấu trúc hiện tại đáp ứng thông tin tối thiểu của SRS, nhưng **chưa thể kết luận các luồng đó đã vận hành đúng** chỉ từ migration; cần API và kiểm thử tích hợp ở các đợt code tiếp theo.
