# **TÀI LIỆU ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS)**

### **DỰ ÁN: AdSpBooking — HỆ THỐNG ĐẶT LỊCH VÀ QUẢN LÝ SÂN CẦU LÔNG TRỰC TUYẾN**

- **Mã Dự Án:** 05
- **Phiên Bản:** 1.6
- **Ngày cập nhật:** 04/11/2026
- **Căn cứ cập nhật:** Charter/SOW mã dự án 05, ngày hiệu lực 22/08/2026 và phương án nghiệp vụ đã thống nhất.
- **Nhóm Thực Hiện:** Nguyễn Vũ Quân, Nguyễn Đăng Tường

## Mục lục

1. Giới thiệu, phạm vi và thuật ngữ.
2. Mô tả tổng quan và tác nhân.
3. Yêu cầu chức năng chi tiết: Customer, Staff/Owner, thanh toán, trạng thái, Admin và thông báo.
4. Yêu cầu phi chức năng và cách đo.
5. Kịch bản chấp nhận các luồng bổ sung.
6. Giao diện và tích hợp ngoài.
7. Quy tắc nghiệp vụ, dữ liệu và phân quyền.
8. Truy vết và nghiệm thu đầy đủ.
9. Lịch sử cập nhật.

## **1\. GIỚI THIỆU (INTRODUCTION)**

### **1.1. Mục đích tài liệu (Purpose)**

Tài liệu này đặc tả chi tiết toàn bộ các yêu cầu nghiệp vụ, yêu cầu chức năng (Functional Requirements) và yêu cầu phi chức năng (Non-Functional Requirements) cho hệ thống AdSpBooking. Đây là căn cứ kỹ thuật thống nhất để thiết kế hệ thống, xây dựng cơ sở dữ liệu, lập trình và nghiệm thu kiểm thử chấp nhận người dùng (UAT).

### **1.2. Phạm vi sản phẩm (Scope)**

- **Sản phẩm xây dựng:** Nền tảng Web-first Responsive cho Desktop, Tablet và Mobile Web.
- **Nghiệp vụ cốt lõi:** Nền tảng nhiều chủ sân: đăng ký cơ sở, Admin duyệt, chủ sân cấu hình và công khai; khách tìm kiếm sân -> xem sơ đồ lưới thời gian thực -> giữ chỗ 10 phút -> thanh toán VNPay/MoMo -> nhận vé theo buổi -> nhân viên đối chiếu khách tại quầy và xác nhận check-in trên web -> vận hành POS và bảng giá đa chiều.
- **Giới hạn phạm vi (Out-of-Scope):**
  - Không phát triển ứng dụng di động Native (iOS/Android).
  - Không tích hợp API hoàn tiền tự động (hủy lịch/hoàn cọc xử lý thủ công ngoài cổng thanh toán).
  - Không hỗ trợ chế độ làm việc Offline.
  - Không hỗ trợ tự động đổi lịch có tính bù trừ tiền sau thanh toán trong MVP; xử lý bằng hủy buổi cũ theo chính sách và tạo đặt chỗ mới.
  - Không hỗ trợ đa ngôn ngữ đầy đủ; giao diện MVP sử dụng tiếng Việt.
  - Không xác minh pháp lý quyền sở hữu cơ sở, ký hợp đồng điện tử, nhận diện khuôn mặt hay theo dõi vị trí khách để chứng minh đã thi đấu.

### **1.3. Định nghĩa, Thuật ngữ & Từ viết tắt (Definitions & Acronyms)**

- **Đơn đặt (Booking):** Tập hợp một hoặc nhiều buổi chơi, quản lý tổng tiền và các giao dịch thanh toán.
- **Buổi chơi (Session):** Một sân con, một ngày và một khoảng giờ liên tục; có giá đã chốt, trạng thái và QR riêng. Các khoảng giờ rời rạc hoặc khác sân được tách thành các buổi khác nhau, kể cả cùng ngày.
- **Cơ sở/Cụm sân:** Một địa điểm có địa chỉ cụ thể, nhiều sân con, lịch, bảng giá và nhân viên riêng. Một chủ sân có thể quản lý nhiều cơ sở ở các địa chỉ khác nhau.
- **Đơn theo cơ sở:** Một đơn chỉ chứa buổi và dịch vụ của một cơ sở; khách đặt nhiều địa điểm phải tạo các đơn riêng để tách quyền xem, giá, đối soát và báo cáo.
- **Chủ sân:** Tài khoản được Admin cấp quyền sở hữu theo từng cơ sở đã duyệt; quyền này không áp dụng mặc nhiên cho cơ sở khác.
- **Yêu cầu đăng ký cơ sở:** Hồ sơ do người dùng gửi, được Admin chấp thuận hoặc từ chối trước khi cấp quyền chủ sân; chấp thuận chưa đồng nghĩa công khai cơ sở.
- **Idempotency:** Một thông báo giao dịch có thể được tiếp nhận nhiều lần nhưng tác động nghiệp vụ chỉ được ghi nhận một lần.
- **Cần đối soát:** Hồ sơ tiền đã nhận nhưng chưa thể dùng để xác nhận lịch, ví dụ thanh toán muộn hoặc thanh toán dư; cơ sở phối hợp với Admin nền tảng để xử lý khoản tiền từ cổng chung.
- **Slot / Khung giờ:** Khoảng thời gian nhỏ nhất dùng để phân định lịch sân là block 30 phút; lựa chọn 60 phút hoặc dài hơn gồm nhiều block liên tiếp.
- **Peak Hours (Giờ cao điểm / Giờ vàng):** Khung giờ đông khách trong ngày (thường từ 17h00 – 21h00 và cuối tuần) với mức giá thuê cao hơn.
- **Off-Peak Hours (Giờ thấp điểm):** Khung giờ vắng khách (sáng, trưa ngày thường) với mức giá tiêu chuẩn hoặc ưu đãi.
- **Overbooking (Trùng lịch):** Tình trạng hai hoặc nhiều khách hàng cùng được xác nhận một sân trong cùng một khung giờ.
- **Temporary Hold Lock:** Cơ chế khóa tạm slot sân trong 10 phút khi người dùng chuyển sang bước thanh toán nhằm chống Race Condition.
- **TTL (Time-To-Live):** Thời gian sống tự động của khóa giữ chỗ trên Redis (10 phút).
- **IPN (Instant Payment Notification):** Cơ chế gọi Webhook ngầm từ máy chủ VNPay/MoMo về hệ thống để xác nhận giao dịch thành công.

## **2\. MÔ TẢ TỔNG QUAN HỆ THỐNG (OVERALL DESCRIPTION)**

### **2.1. Phân loại Tác nhân Người dùng (User Roles & Personas)**

Hệ thống phân định 3 nhóm vai trò người dùng (RBAC):

1. **Khách hàng (Customer):** Người chơi cầu lông tìm kiếm thông tin sân, theo dõi sơ đồ lịch trống, tạo đơn đặt chỗ, thanh toán qua cổng VNPay/MoMo và quản lý vé QR cá nhân.
2. **Nhân viên / Chủ sân (Venue Staff / Owner):** Chủ sân quản lý từng cơ sở được duyệt, cấu hình và công khai cơ sở, phân công nhân viên; nhân viên vận hành POS và xác nhận check-in tại đúng cơ sở theo quyền được cấp.
3. **Quản trị viên hệ thống (System Admin):** Duyệt/từ chối đăng ký cơ sở, quản lý tài khoản, phân quyền, cấu hình hệ thống và giám sát nhật ký giao dịch.

Một tài khoản có thể vừa là Customer vừa là chủ sân/nhân viên tại một hoặc nhiều cơ sở. Quyền vận hành lấy từ phân công theo cơ sở và quyền tác vụ, không chỉ từ vai trò toàn cục.

Trên cùng website có ba khu vực điều hướng: Khách hàng, Quản lý cơ sở, Quản trị nền tảng. Chủ sân và nhân viên dùng khu vực Quản lý cơ sở, chọn cơ sở được phân quyền; Admin dùng khu vực Quản trị nền tảng. Không cần website quản lý riêng.

### **2.2. Bối cảnh & Môi trường vận hành**

- **Môi trường phía Client:** Trình duyệt Web hiện đại (Google Chrome, Firefox, Safari, Edge) trên cả màn hình máy tính và thiết bị di động.
- **Hạ tầng phía Server:** Ứng dụng Node.js container hóa qua Docker, lưu trữ CSDL MySQL và Redis Cache trên máy chủ đám mây.
- **Dịch vụ tích hợp ngoại vi:** Cổng thanh toán VNPay (Sandbox/Prod), MoMo Payment API (AIO IPN), Google Maps API.

## **3\. YÊU CẦU CHỨC NĂNG CHI TIẾT (FUNCTIONAL REQUIREMENTS)**

Mỗi yêu cầu bao gồm mô tả và quy tắc, tác nhân, tiền/hậu điều kiện, dữ liệu vào/ra, luồng chính, ngoại lệ và tiêu chí chấp nhận. Những ràng buộc dùng chung tại mục 3.4 và 7 được áp dụng cho mọi luồng liên quan. Các lựa chọn vận hành chưa có trong tài liệu gốc được ghi rõ tại mục 7.6 để nhóm rà soát; không được coi là tính năng đã triển khai.

Mỗi yêu cầu chức năng được đánh mã định danh theo chuẩn: **FR-\[Phân hệ\]-\[Số thứ tự\]**.

### **3.1. Phân hệ Khách hàng (Customer Portal)**

#### **FR-CUST-01: Xác thực & Quản lý Tài khoản Khách hàng**

- **Mô tả:** Khách hàng có thể đăng ký, đăng nhập và quản lý thông tin cá nhân.
- **Chi tiết:**
  - Đăng ký thường yêu cầu đủ **họ tên, số điện thoại, ngày sinh, email, mật khẩu và địa chỉ** (tỉnh/thành, xã/phường, số nhà/đường); hệ thống gửi OTP đến email để xác minh trước khi tạo tài khoản. Số điện thoại là thông tin liên hệ do khách khai, không gửi OTP SMS.
  - Hỗ trợ **Đăng nhập với Google** trên web bằng Google Identity Services; backend xác minh ID token với Client ID của dự án và dùng Google `sub` làm định danh liên kết. Google không cấp quyền Admin/chủ sân.
  - Mã hóa mật khẩu bằng BCrypt/Argon2.
  - Cấp phát cặp JSON Web Token (Access Token lưu trong bộ nhớ tạm, Refresh Token lưu trong HttpOnly Cookie).
  - Đăng nhập Google lấy tên và email đã xác minh từ Google; yêu cầu bổ sung số điện thoại, ngày sinh và địa chỉ nếu còn thiếu. Tài khoản cũ, kể cả Admin/nhân viên, cũng phải hoàn thiện hồ sơ trước khi sử dụng chức năng nghiệp vụ. Tài khoản chưa có email được thêm email và xác minh OTP ngay trên trang hồ sơ. Cho phép sửa họ tên/số liên hệ/địa chỉ, đổi email sau khi xác minh email mới. Quên mật khẩu dùng OTP gửi tới email đã xác minh.

**Đặc tả luồng xử lý:**

**Tác nhân và quyền:** Khách chưa đăng nhập thực hiện đăng ký/đăng nhập; khách đã xác thực chỉ xem và sửa hồ sơ của chính mình. Nhân viên và Admin đăng nhập theo tài khoản được cấp; chủ sân có thể bắt đầu bằng tài khoản Customer nhưng chỉ nhận quyền cơ sở sau khi Admin duyệt hồ sơ theo FR-ADMIN-03. Không ai tự đăng ký vai trò đặc quyền.

**Tiền điều kiện:** Dịch vụ tài khoản và CSDL hoạt động. Khi sửa hồ sơ, phiên đăng nhập còn hiệu lực.

**Dữ liệu vào:** Họ tên, số điện thoại, ngày sinh, email, mật khẩu và địa chỉ khi đăng ký thường; hoặc ID token Google khi đăng nhập Google; mã OTP email và các trường hồ sơ cần sửa. Tỉnh/thành và xã/phường chọn theo danh mục hành chính hai cấp, địa chỉ chi tiết do người dùng nhập; backend kiểm tra xã thuộc tỉnh. Chuẩn hóa định danh trước khi kiểm tra trùng. Mật khẩu và ID token không được ghi vào log hoặc trả lại qua API; OTP không trả qua API trong môi trường gửi thư thật. Ngoại lệ mã thử trên localhost chỉ áp dụng cho chế độ phát triển theo mục 7.6.

**Luồng chính:**

1. Khách nhập họ tên, số điện thoại, ngày sinh, email, mật khẩu và địa chỉ. Backend kiểm tra định dạng, tính hợp lệ của địa chỉ/trùng định danh, băm mật khẩu, gửi OTP đến email và chỉ tạo tài khoản Customer sau khi xác nhận đúng mã còn hạn.
2. OTP email được giới hạn số lần thử, có thời hạn và dùng một lần; gửi lại mã vô hiệu mã cũ. Màn hình chỉ báo đã gửi khi dịch vụ gửi xác nhận thành công.
3. Khách đăng nhập bằng số điện thoại hoặc email đã đăng ký và mật khẩu, hoặc chọn tài khoản Google. Backend xác minh chữ ký, issuer, audience và thời hạn của Google ID token; tài khoản Google mới lấy tên/email đã xác minh. Bất kỳ tài khoản nào thiếu họ tên, số điện thoại, ngày sinh, địa chỉ hoặc email đã xác minh đều được chuyển tới màn hình hoàn thiện hồ sơ; backend chặn các API nghiệp vụ cho đến khi đủ dữ liệu. Trang hồ sơ, xác minh email, làm mới phiên và đăng xuất vẫn hoạt động.
4. Cấp Access Token ngắn hạn và Refresh Token qua HttpOnly Cookie. Khi Access Token hết hạn, frontend làm mới phiên; backend kiểm tra phiên và trạng thái tài khoản.
5. Khách thêm/đổi email bằng OTP gửi tới email mới. Khi quên mật khẩu, khách yêu cầu OTP qua email đã xác minh, nhập mã và mật khẩu mới; các phiên cũ bị thu hồi. Khách có thể đăng xuất để thu hồi phiên hiện tại.

**Ngoại lệ:** OTP email sai/hết hạn/đã dùng hoặc gửi quá nhanh phải bị từ chối; lỗi gửi email không tạo tài khoản. Tài khoản trùng không được tạo thêm; sai thông tin đăng nhập trả thông báo chung. Google token sai hoặc Client ID chưa cấu hình không tạo phiên. Email Google trùng tài khoản chưa liên kết phải xử lý theo quy tắc liên kết an toàn; không tạo tài khoản trùng. Tài khoản bị khóa không được đăng nhập/làm mới phiên. Số điện thoại bổ sung cho Google đã có người dùng thì yêu cầu số khác, không chiếm tài khoản cũ.

**Dữ liệu ra và hậu điều kiện:** Hồ sơ không có mật khẩu/hash/token bí mật; email chỉ được coi là đã xác minh sau OTP email hoặc Google token hợp lệ. Tài khoản đăng ký thường có đủ hồ sơ; tài khoản Google và tài khoản cũ được nhắc hoàn thiện trường còn thiếu. Đổi email bắt buộc xác minh email mới. Thay đổi liên hệ không làm đổi quyền.

**Chấp nhận:** Đăng ký thường thiếu bất kỳ trường hồ sơ bắt buộc nào, ngày sinh sai hoặc xã không thuộc tỉnh bị từ chối trước khi gửi OTP; chỉ OTP email đúng và còn hạn mới tạo tài khoản; mã dùng lại hoặc yêu cầu cũ sau khi gửi lại bị từ chối. Đăng nhập Google với ID token hợp lệ tạo/đăng nhập tài khoản có email đã xác minh, nhưng hồ sơ thiếu phải hoàn thiện trước khi vào nghiệp vụ. Admin thiếu email vẫn mở được trang hồ sơ và xác minh email, không vào dashboard trước khi hoàn tất. Số điện thoại trùng bị từ chối; quên mật khẩu chỉ xử lý bằng OTP email. Khách không đọc/sửa hồ sơ người khác; Refresh Token không xuất hiện trong dữ liệu JavaScript đọc được; đăng xuất không tiếp tục dùng Refresh Token đã thu hồi.

#### **FR-CUST-02: Tìm kiếm & Lọc Sân Cầu Lông**

- **Mô tả:** Khách hàng tìm kiếm các cụm sân và lọc theo tiêu chí mong muốn.
- **Chi tiết:**
  - Thanh tìm kiếm từ khóa theo: Tên sân, Khu vực (Quận/Huyện), Địa chỉ cụ thể.
  - Bộ lọc đa tiêu chí: Khoảng giá theo giờ (min - max), Khung giờ còn trống trong ngày, Tiện ích đi kèm (bãi đỗ xe, căn tin, cho thuê vợt).
  - Tích hợp bản đồ số (Google Maps API / Leaflet) hiển thị vị trí sân, chỉ đường và tính toán khoảng cách.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Khách vãng lai hoặc Customer; chỉ cơ sở đã được Admin duyệt, cấu hình đủ điều kiện và đang công khai mới xuất hiện. Việc xem kết quả tìm kiếm không yêu cầu đăng nhập.

**Dữ liệu vào:** Từ khóa tên/địa chỉ/khu vực; ngày và khoảng giờ nếu lọc lịch trống; khoảng giá tối thiểu/tối đa; tiện ích; vị trí người dùng nếu tự nguyện cung cấp. Khoảng giá không âm, min không lớn hơn max; khoảng giờ phải hợp lệ.

**Luồng chính:**

1. Khách nhập tiêu chí, hệ thống kiểm tra dữ liệu và tìm cơ sở phù hợp.
2. Hiển thị danh sách có tên, địa chỉ, tiện ích, thông tin giá tham khảo và trạng thái phù hợp tiêu chí; kết quả dài được phân trang.
3. Khách mở chi tiết một cơ sở để xem thông tin sân con, bản đồ và chuyển sang lịch ngày.
4. Nếu khách cho phép truy cập vị trí, hiển thị khoảng cách/chỉ đường qua dịch vụ bản đồ được chọn. Thiếu vị trí vẫn tìm kiếm được theo địa chỉ.

**Ngoại lệ:** Không có kết quả phải thông báo và cho bỏ bớt bộ lọc. Dịch vụ bản đồ lỗi thì vẫn hiển thị danh sách/địa chỉ. Từ chối quyền định vị không chặn thao tác đặt sân. Lịch trống trong kết quả chỉ là ảnh chụp tại lúc truy vấn, không phải quyền giữ chỗ.

**Dữ liệu ra:** Danh sách kết quả có tổng số/phân trang và chi tiết cơ sở. Giá tham khảo phải có đơn vị và thời lượng rõ ràng; giá thanh toán cuối cùng lấy từ bảng kê backend tại FR-CUST-04/05.

**Chấp nhận:** Các bộ lọc được kết hợp đúng; cơ sở chờ duyệt, bị từ chối hoặc chưa công khai không xuất hiện; không có kết quả không gây lỗi trang; bấm kết quả mở đúng lịch của cơ sở và ngày đã chọn.

#### **FR-CUST-03: Ma trận Sơ đồ Lịch Thời Gian Thực (Real-time Grid Matrix)**

- **Mô tả:** Hiển thị trực quan toàn bộ sơ đồ sân theo dạng lưới ma trận.
- **Chi tiết:**
  - Trục ngang thể hiện các sân con (Sân 1, Sân 2,...), trục dọc chia theo từng mốc thời gian (Block 30 phút / 60 phút) từ 5h00 đến 23h00.
  - Khách chọn cách xem/chọn **30 phút** hoặc **60 phút**. Chọn 60 phút là chọn đồng thời hai block 30 phút liên tiếp; có thể chọn nhiều block liên tiếp để đặt 90, 120 phút hoặc lâu hơn trong giờ hoạt động. Nếu một block trong nhóm không trống thì cả nhóm không thể chọn.
  - Mã hóa trạng thái bằng 4 màu sắc tiêu chuẩn:
    - **Xanh lá (Available):** Khung giờ còn trống, có thể bấm chọn.
    - **Vàng (Holding):** Khung giờ đang có người khác chọn khóa giữ chỗ tạm thời.
    - **Đỏ (Booked/Occupied):** Khung giờ đã thanh toán thành công hoặc đang có khách thi đấu.
    - **Xám (Maintenance/Closed):** Sân tạm đóng hoặc đang sửa chữa/bảo trì.
  - Đồng bộ trạng thái tức thời qua WebSocket (Socket.io) tới toàn bộ người dùng đang xem trang khi có thay đổi.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Khách xem cơ sở công khai; nhân viên xem cơ sở thuộc quyền. Cơ sở có sân con và lịch hoạt động.

**Dữ liệu vào:** Cơ sở, ngày xem lịch và bộ lọc sân con. Ngày/giờ được hiển thị theo Asia/Ho_Chi_Minh; ma trận mặc định theo khung 05:00–23:00. Ngoài giờ hoạt động thực tế phải thể hiện đóng cửa.

**Luồng chính:**

1. Tải ảnh chụp lịch từ backend gồm sân, mốc giờ, trạng thái, thời điểm dữ liệu và giá tham khảo nếu có.
2. Hiển thị sân con trên trục ngang, thời gian trên trục dọc; có chú giải màu và nhãn trạng thái để không phụ thuộc màu đơn thuần.
3. Đăng ký sự kiện realtime theo cơ sở/ngày phù hợp. Sau thay đổi giữ chỗ, đặt thành công, hủy hoặc bảo trì, cập nhật đúng ô bị tác động.
4. Khách chỉ chọn các slot còn trống và chưa qua giờ bắt đầu; khi nhấn thanh toán backend kiểm tra lại.
5. Khi mất kết nối, hiển thị trạng thái đồng bộ bị gián đoạn; khi kết nối lại phải tải lại lịch trước khi coi dữ liệu là hiện hành.

**Ngoại lệ:** Sự kiện cũ/trùng không được làm lịch quay về trạng thái trước đó. Ngày chưa có đơn vẫn hiển thị đầy đủ ô khả dụng/đóng cửa. Không hiển thị thông tin cá nhân người đặt cho khách khác; nhân viên chỉ được xem theo quyền cơ sở.

**Dữ liệu ra:** Ma trận bốn trạng thái và tập ô đang chọn của khách. Chọn ô chưa tạo đơn hoặc khóa; thông báo xung đột phải chỉ rõ ô nào không còn khả dụng.

**Chấp nhận:** Hai trình duyệt xem cùng lịch nhận thay đổi trong giới hạn NFR-PERF-02; mất rồi nối lại mạng khôi phục đúng lịch; khách không chọn được ô đã đặt/bảo trì và không đọc được danh tính người giữ.

#### **FR-CUST-04: Đặt Lịch Vãng Lai (Casual Booking) & Tính Biểu Phí**

- **Mô tả:** Khách hàng chọn một hoặc nhiều khung giờ linh hoạt trong ngày để đặt lịch.
- **Chi tiết:**
  - Cho phép bấm chọn các ô slot trống liên tiếp hoặc rời rạc trên ma trận lịch.
  - Giao diện cho chọn nhanh 30 hoặc 60 phút và kéo dài buổi bằng các mốc 30 phút tiếp theo; hiển thị thời gian bắt đầu/kết thúc và tổng tiền trước khi giữ chỗ. Backend luôn kiểm tra từng block 30 phút, kể cả khi giao diện hiển thị nhóm 60 phút.
  - Thuật toán tự động phân tách khoảng thời gian chọn thành các Block 30 phút, đối chiếu với cấu hình giá của sân:
    - Tách đơn giá tương ứng khi đơn vắt ngang giữa Giờ thường (Off-Peak) và Giờ vàng (Peak Hours).
    - Tự động cộng phụ thu (nếu đặt vào Thứ 7, Chủ nhật hoặc Ngày lễ).
  - Hiển thị bảng kê chi tiết từng khung giờ kèm số tiền thành phần trước khi xác nhận tạo đơn.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Customer đăng nhập, tài khoản hoạt động; sân và bảng giá có hiệu lực; các slot được chọn ở tương lai và trong giờ hoạt động.

**Dữ liệu vào:** Danh sách sân/ngày/slot thuộc cùng một cơ sở; dịch vụ bán kèm của cơ sở đó nếu được chọn; thông tin liên hệ. Backend nhận định danh slot, không lấy đơn giá hoặc tổng tiền client làm căn cứ thu tiền.

**Luồng chính:**

1. Khách chọn một hoặc nhiều slot. Hệ thống gom các slot liên tiếp trên cùng sân, cùng ngày thành một buổi; khoảng rời rạc hoặc khác sân là buổi khác.
2. Backend bóc thời lượng thành block 30 phút, xác định mức giá và phụ thu áp dụng cho từng block.
3. Trả bảng kê gồm sân, thời gian, đơn giá block, phụ thu, thành tiền buổi, tiền dịch vụ và tổng tiền.
4. Khách kiểm tra và xác nhận tiến hành thanh toán. Backend tính lại giá/khả dụng; nếu khác báo lại để khách xác nhận trước khi tạo giữ chỗ.
5. Giữ chỗ toàn bộ theo FR-CUST-06, tạo mã đơn và chuyển đến chọn cổng thanh toán.

**Ngoại lệ:** Slot trùng trong yêu cầu phải được chuẩn hóa để không tính hai lần. Slot thuộc nhiều cơ sở, không hợp lệ, thiếu giá hoặc sân tạm đóng bị từ chối và không tạo đơn một phần. Nếu giá thay đổi trước khi chốt, không tự lấy tổng cũ để thanh toán. Gửi lại thao tác tạo đơn không được làm vượt giới hạn hai đơn chờ.

**Dữ liệu ra và hậu điều kiện:** Bảng kê và đơn chờ có giá chốt theo buổi, tổng tiền, hạn giữ chỗ, chính sách hủy áp dụng. Các khoản tiền phải khớp tổng; phép tính dùng tiền VND theo quy tắc mục 7.2.

**Chấp nhận:** Đặt 16:30–18:30 qua hai khung giá được tính đúng từng block; chọn hai khoảng rời rạc tạo hai buổi; sửa số tiền trên client không làm thay đổi số tiền backend; không có đơn giữ một phần khi một slot xung đột.

#### **FR-CUST-05: Đặt Lịch Cố Định Dài Hạn (Fixed / Monthly Booking)**

- **Mô tả:** Khách hàng đặt nhiều buổi theo lịch tuần trong một khoảng ngày.
- **Chi tiết:**
  - Chọn sân, các ngày trong tuần, giờ bắt đầu/kết thúc và khoảng ngày áp dụng.
  - Quét lịch, hiển thị danh sách buổi khả dụng và ngày xung đột do đã đặt, đang giữ chỗ hoặc bảo trì.
  - Khách được chọn sân thay thế hoặc bỏ ngày xung đột; hệ thống tính lại tổng tiền và yêu cầu khách xác nhận danh sách cuối cùng trước thanh toán.
  - Mỗi buổi có bảng kê giá theo từng block và phụ thu; giá được chốt khi tạo đơn giữ chỗ thành công, không thay đổi khi bảng giá được sửa sau đó.
  - Tại bước thanh toán phải kiểm tra lại toàn bộ danh sách và giữ tất cả các slot hoặc không giữ slot nào. Nếu có xung đột mới, hoàn tác phần giữ đã thực hiện, báo rõ buổi xung đột và yêu cầu xác nhận lại; không âm thầm bỏ buổi hoặc thay đổi số tiền.
  - Tất cả các buổi dùng chung hạn giữ chỗ 10 phút, bắt đầu khi toàn bộ danh sách được giữ thành công. Một giao dịch thanh toán hợp lệ xác nhận toàn bộ danh sách này.
  - Sau thanh toán, mỗi buổi có trạng thái, QR và giá đã chốt riêng. Hủy một buổi theo FR-CUST-08 không ảnh hưởng các buổi còn lại.
  - Đổi lịch sau thanh toán trong MVP được thực hiện bằng hủy buổi cũ theo chính sách và tạo đặt chỗ mới; thao tác này không bảo đảm lịch mới được giữ trước.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Customer đăng nhập; khoảng ngày và giờ hợp lệ, ít nhất một ngày trong tuần được chọn; các ngày đặt chưa qua thời gian bắt đầu.

**Dữ liệu vào:** Sân, các thứ trong tuần, ngày bắt đầu/kết thúc, giờ bắt đầu/kết thúc, phương án sân thay thế hoặc bỏ từng ngày xung đột. Backend sinh danh sách ngày cụ thể, không chỉ lưu biểu thức lặp.

**Luồng chính:**

1. Sinh toàn bộ buổi dự kiến trong khoảng ngày theo các thứ được chọn.
2. Kiểm tra giờ hoạt động, bảo trì và quyền sở hữu slot; trả từng ngày khả dụng hoặc xung đột cùng lý do.
3. Khách chọn sân thay thế hoặc bỏ ngày xung đột; kiểm tra lại sân thay thế và giá theo ngày đó.
4. Hiển thị danh sách cuối cùng, số buổi, giá từng buổi, tổng tiền và các ngày đã loại; khách xác nhận rõ ràng.
5. Backend giữ tất cả slot theo FR-CUST-06. Chỉ sau khi thành công toàn bộ mới tạo đơn có hạn chung và cho khởi tạo thanh toán.
6. Sau xác nhận tiền, hiển thị lịch buổi riêng và QR riêng; khách tiếp tục quản lý từng buổi theo FR-CUST-08/09.

**Ngoại lệ:** Nếu mọi ngày bị loại thì không tạo đơn tổng tiền bằng không. Một xung đột mới làm thất bại toàn bộ lần giữ; không thu tiền một danh sách khác với danh sách khách xác nhận. Lỗi giữa chừng phải hoàn tác phần giữ tạm; backend có cơ chế phục hồi nếu tiến trình bị ngắt.

**Dữ liệu ra và hậu điều kiện:** Danh sách ngày cụ thể được xác nhận, mỗi buổi có sân/giờ/giá/policy snapshot; đơn có tổng tiền và hạn chung. Thanh toán thành công phải xác nhận cả danh sách hoặc chuyển đối soát khi không còn điều kiện xác nhận.

**Chấp nhận:** Sinh đúng ngày theo tuần qua ranh giới tháng; giá ngày lễ tính theo ngày thực tế; đổi một ngày sang sân khác không sửa các ngày còn lại; giữ chỗ thất bại không để lại lịch giữ một phần cho khách.

#### **FR-CUST-06: Cơ chế Khóa Giữ Chỗ Tạm Thời (Temporary Hold Lock)**

- **Mô tả:** Giữ toàn bộ slot đã xác nhận trong 10 phút để thanh toán, chống trùng lịch cho cả khách online và POS.
- **Chi tiết:**
  - Backend kiểm tra lại khả dụng, giá và giới hạn đơn chờ; giữ toàn bộ danh sách slot hoặc hoàn tác toàn bộ nếu có bất kỳ xung đột nào.
  - Redis hỗ trợ distributed lock và TTL; MySQL InnoDB lưu quyền sở hữu slot, hạn giữ chỗ và trạng thái đơn để bảo vệ tính toàn vẹn cuối cùng.
  - Thời hạn giữ chỗ là **10 phút**, tính từ khi giữ toàn bộ danh sách thành công; mọi slot trong một đơn có cùng hạn hết hiệu lực. Backend dùng thời gian server để quyết định; đồng hồ client chỉ có tác dụng hiển thị.
  - Slot giữ thành công chuyển Vàng và được đồng bộ qua WebSocket. Countdown không được tự gia hạn khi tải lại trang, đổi cổng hoặc thử thanh toán lại.
  - Tại hoặc sau hạn hết hiệu lực, nếu chưa được backend xác nhận thanh toán hợp lệ, đơn chuyển Hết hạn và giải phóng quyền giữ của chính đơn đó. Khách chủ động hủy đơn chờ cũng được giải phóng tương tự.
  - Khi khóa Redis hết TTL, backend phải cập nhật trạng thái bền vững và phát sự kiện giải phóng. Không chỉ dựa vào sự kiện hết hạn Redis; có cơ chế quét định kỳ để khôi phục các trường hợp bị bỏ sót.
  - Xác nhận thanh toán, hủy và hết hạn phải được phối hợp trong transaction MySQL, không để một xử lý giải phóng slot đã được đơn khác sở hữu.
  - Tiền được xác nhận sau hạn giữ chỗ hoặc sau khi đơn đã hủy được xử lý theo FR-CUST-10, không tự phục hồi đơn.

**Đặc tả luồng xử lý:**

**Tác nhân:** Customer, nhân viên POS và các tác vụ backend xử lý thời hạn. Quyền sở hữu phải gắn với mã đơn và người tạo.

**Dữ liệu vào:** Danh sách slot đã xác nhận và mã yêu cầu chống gửi lặp; mọi khoảng thời gian theo quy tắc [bắt đầu, kết thúc), để hai buổi nối tiếp không bị coi trùng.

**Luồng chính:**

1. Kiểm tra quyền, giới hạn đơn chờ, toàn bộ slot và tổng tiền.
2. Lấy khóa theo thứ tự ổn định để giảm deadlock, kiểm tra quyền sở hữu hiện tại trong MySQL và giữ cả danh sách.
3. Khi hoàn tất, lưu hạn chung, chuyển đơn Chờ thanh toán và phản ánh vào Redis; chỉ trả thành công sau khi dữ liệu bền vững đã được ghi.
4. Mọi yêu cầu thanh toán, hủy hoặc hết hạn kiểm tra lại mã đơn, hạn và quyền sở hữu trong transaction.
5. Tác vụ quét hạn tối đa mỗi 30 giây phục hồi trạng thái hết hạn bị bỏ sót và phát sự kiện; API phải coi quyền giữ là hết hiệu lực ngay tại hạn, không đợi tác vụ này mới từ chối xác nhận muộn.

**Ngoại lệ:** Redis/CSDL không đáp ứng thì không báo giữ thành công khi chưa chắc quyền sở hữu. Deadlock hoặc timeout phải rollback và trả lỗi thử lại có kiểm soát; không tự tạo nhiều đơn. Không xóa khóa theo tên slot mà thiếu kiểm tra chủ sở hữu. Khi Redis bị mất dữ liệu, vẫn kiểm tra MySQL trước mọi xác nhận.

**Dữ liệu ra:** Mã đơn, thời gian server, hạn giữ chỗ, danh sách slot và trạng thái. Hủy/hết hạn chỉ giải phóng quyền của đơn tương ứng; ghi nhận thanh toán đã thành công không bị xóa theo tác vụ hết hạn cũ.

**Chấp nhận:** Nhiều yêu cầu đồng thời chỉ có một quyền hợp lệ cho cùng slot; tại mốc hết hạn không xác nhận đơn; quét hạn không xóa slot của đơn mới; giữ đa slot thất bại được rollback đầy đủ.

#### **FR-CUST-07: Thanh Toán Trực Tuyến qua VNPay & MoMo**

- **Mô tả:** Khởi tạo và xác nhận thanh toán online theo số tiền backend đã chốt.
- **Chi tiết:**
  - VNPay: tạo URL theo chuẩn cổng, số tiền theo hệ số 100 và chữ ký `vnp_SecureHash` bằng HMAC-SHA512; hỗ trợ VNPay-QR/thẻ ATM nội địa.
  - MoMo: khởi tạo giao dịch All-in-One, ký HMAC-SHA256; hỗ trợ QR hoặc chuyển hướng ứng dụng.
  - Backend tính số tiền từ đơn đã chốt, không tin số tiền do client gửi lên. Thời hạn thanh toán tại cổng phải phù hợp hạn giữ chỗ nếu cổng hỗ trợ.
  - Return URL phục vụ hiển thị hoặc kích hoạt kiểm tra server-to-server. Không xác nhận đơn chỉ dựa vào việc trình duyệt quay về hoặc tham số do client cung cấp.
  - Với IPN hoặc kết quả truy vấn server-to-server, backend xác minh theo giao thức cổng: chữ ký, đối tác nhận tiền, mã đơn, mã giao dịch, trạng thái, số tiền và loại tiền.
  - Chỉ xác nhận khi thông tin hợp lệ, backend xử lý trước hạn giữ chỗ và đơn vẫn Chờ thanh toán, còn sở hữu toàn bộ slot. Trong một transaction MySQL, ghi nhận giao dịch, chuyển đơn sang Đã xác nhận và các buổi sang Đã đặt.
  - Sau commit, slot chuyển Đỏ, cấp QR theo FR-CUST-09 và phát thông báo. Thanh toán muộn áp dụng FR-CUST-10; thông báo lặp và thanh toán dư áp dụng FR-PAY-01.
  - Giao dịch thất bại không được xác nhận lịch. Khách có thể thử lại khi đơn vẫn còn hiệu lực; không gia hạn hạn giữ chỗ.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Customer/nhân viên POS; đơn Chờ thanh toán còn hạn, có tổng tiền dương và đang giữ đủ slot; cổng được cấu hình hợp lệ.

**Dữ liệu vào:** Mã đơn và cổng được chọn. Dữ liệu cổng gồm mã đối tác, mã tham chiếu, mã giao dịch, trạng thái, số tiền, loại tiền, thời gian và chữ ký theo giao thức tích hợp.

**Luồng chính:**

1. Backend kiểm tra điều kiện đơn, tạo lần thử thanh toán có mã tham chiếu duy nhất và lưu trước khi gọi/chuyển hướng sang cổng.
2. Ký dữ liệu theo chuẩn cổng, trả URL/QR hợp lệ để khách thực hiện thanh toán. Không lộ khóa bí mật ra client.
3. Trang kết quả truy vấn trạng thái backend; nếu chưa nhận được xác nhận thì hiển thị Đang kiểm tra, không tự hiển thị đã có vé từ query string.
4. Backend nhận IPN/kết quả truy vấn xác thực và dùng cùng bộ xử lý FR-PAY-01.
5. Nếu mọi điều kiện còn hợp lệ, transaction xác nhận tiền, đơn và quyền sử dụng lịch; tạo sự kiện gửi vé/thông báo sau commit.

**Ngoại lệ:** Cổng timeout khi khởi tạo không đồng nghĩa khách đã hoặc chưa trả; lưu lần thử để tra cứu. Người dùng đóng trình duyệt không làm mất khả năng nhận IPN. Kết quả thất bại không tự hủy đơn khi còn hạn, cho phép thử lại có kiểm soát. Không hỗ trợ đồng thời nhiều yêu cầu khởi tạo cho cùng thao tác; retry phải dùng mã tham chiếu của lần thử theo giao thức cổng.

**Dữ liệu ra và hậu điều kiện:** URL thanh toán hoặc trạng thái giao dịch đã kiểm chứng, thông tin vé khi có lịch hợp lệ. Nếu không đủ điều kiện xác nhận dù tiền đã về, ghi nhận tiền và hồ sơ đối soát thay vì cấp vé.

**Chấp nhận:** Thanh toán sandbox hợp lệ xác nhận đủ buổi; sửa Return URL không tạo vé; kiểm tra sai số tiền/chữ ký không xác nhận đơn; đóng trang rồi nhận IPN vẫn cập nhật đúng; IPN lặp không tăng thu.

#### **FR-CUST-08: Quản lý Lịch Sử, Hủy Buổi & Hoàn Tiền Thủ Công**

- **Mô tả:** Khách xem đơn, từng buổi và tình trạng tiền; được yêu cầu hủy một hoặc nhiều buổi theo chính sách.
- **Chi tiết:**
  - Hiển thị riêng trạng thái đơn, từng buổi, thanh toán và đối soát/hoàn tiền theo mục 3.4; không dùng trạng thái hoàn tiền thay thế trạng thái lịch.
  - Khách được yêu cầu hủy buổi chưa bắt đầu, chưa check-in và thỏa thời gian báo trước theo chính sách đã chốt lúc đặt. Hiển thị trước số tiền dự kiến được hoàn.
  - Khi gửi yêu cầu, buổi vẫn giữ lịch và chưa tạo nghĩa vụ hoàn tiền cho đến khi nhân viên duyệt. Yêu cầu bị từ chối phải có lý do.
  - Khi duyệt hủy, buổi chuyển Đã hủy, vô hiệu QR và giải phóng slot trong cùng transaction; phát sự kiện realtime sau commit. Không chờ hoàn tiền xong mới giải phóng sân.
  - Tiền hoàn căn cứ giá thực trả đã phân bổ cho buổi và chính sách hoàn đã chốt khi đặt, không căn cứ bảng giá hiện tại. Tổng tiền hoàn không được vượt phần đã trả đủ điều kiện hoàn; không tạo khoản hoàn trùng cho cùng phần tiền.
  - Nếu có số tiền cần hoàn, tạo hồ sơ Chờ hoàn. Với khoản thu VNPay/MoMo qua tài khoản cổng chung, Admin nền tảng thực hiện hoàn ngoài API cổng rồi ghi nhận số tiền, thời điểm, người thực hiện và tham chiếu đối soát. Với khoản tiền mặt POS do cơ sở thu, nhân sự cơ sở có quyền tài chính thực chi và ghi nhận tương tự. Không gọi API Refund trong MVP.
  - Hủy một buổi của đơn định kỳ không hủy các buổi còn lại; đơn thể hiện rõ số buổi đã hủy. Hủy toàn bộ buổi hợp lệ được xử lý theo cùng quy tắc.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Customer sở hữu đơn; nhân viên cơ sở duyệt yêu cầu. Không cho khách xem/hủy đơn của tài khoản khác bằng cách thay mã đơn trên URL.

**Dữ liệu vào:** Mã đơn, một hoặc nhiều mã buổi, lý do hủy. Khi duyệt lưu người duyệt và lý do; khi hoàn lưu số tiền, tham chiếu và thời điểm.

**Luồng chính:**

1. Khách mở lịch sử, lọc/xem từng đơn cùng danh sách buổi, thanh toán và khoản hoàn.
2. Chọn các buổi đủ điều kiện, xem số tiền dự kiến và gửi yêu cầu.
3. Nhân viên kiểm tra lại điều kiện tại lúc duyệt. Chỉ duyệt các buổi chưa bắt đầu/chưa check-in; nếu cần hủy khẩn cấp do cơ sở thì dùng quyền vận hành có lý do, không giả danh yêu cầu khách.
4. Transaction duyệt hủy cập nhật buổi, QR, quyền sở hữu slot và khoản phải hoàn; các buổi khác giữ nguyên.
5. Hoàn thủ công được ghi nhận qua FR-MGMT-06; khách xem tiến trình và tiền đã hoàn.

**Ngoại lệ:** Yêu cầu trùng không sinh nhiều nghĩa vụ hoàn tiền. Nếu buổi đã check-in/bắt đầu khi duyệt thì từ chối hủy tự nguyện và giải thích. Yêu cầu chờ không tự ngăn khách check-in; việc duyệt phải kiểm tra lại trạng thái thực tế. Thiếu thông tin hoàn tiền phải giữ hồ sơ Chờ hoàn thay vì đánh dấu Đã hoàn.

**Dữ liệu ra:** Danh sách buổi đủ điều kiện, khoản hoàn dự kiến/chính thức và kết quả duyệt. Quy tắc thời gian hủy dùng so sánh khoảng báo trước lớn hơn hoặc bằng ngưỡng chính sách đã chốt.

**Chấp nhận:** Hủy một buổi không ảnh hưởng QR các buổi khác; từ chối yêu cầu không giải phóng sân; duyệt hai lần không hoàn hai lần; bảng giá mới không làm thay đổi tiền hoàn của đơn cũ.

#### **FR-CUST-09: Cấp & Quản lý Vé QR Theo Từng Buổi**

- **Mô tả:** Cấp vé điện tử để nhận đúng sân, đúng buổi đã xác nhận.
- **Chi tiết:**
  - Mỗi buổi chơi được cấp một QR sau khi thanh toán hợp lệ được ghi nhận; với tiền mặt POS, cấp sau khi nhân viên xác nhận thu tiền và đơn được xác nhận thành công.
  - QR chứa token ngẫu nhiên khó đoán, không chứa thông tin cá nhân. Backend kiểm tra token, trạng thái buổi, sân/cơ sở và thời gian tại mỗi lần quét.
  - Khách xem QR và thông tin sân, ngày giờ, trạng thái từng buổi trong chi tiết đơn; gửi thông báo xác nhận qua Email/Zalo theo kênh tích hợp.
  - Với khách walk-in không có tài khoản, nhân viên trao mã vé/phiếu đặt tại quầy sau khi xác nhận tiền; khách không cần truy cập mục Đơn của tôi. Nhân viên chỉ tra và xác nhận vé của cơ sở mình.
  - Buổi hủy hoặc hết hiệu lực không được dùng QR. Nếu thông tin sân/giờ được thay đổi hợp lệ, QR cũ phải bị vô hiệu trước khi cấp QR mới.
  - Không cấp QR cho đơn hết hạn hoặc khoản thanh toán đang cần đối soát. Gửi lại thông báo không tạo thêm vé có hiệu lực cho cùng buổi.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Backend cấp vé sau xác nhận; Customer chỉ truy cập vé thuộc mình; nhân viên tra vé theo phạm vi cơ sở.

**Dữ liệu vào:** Buổi đã được xác nhận, token vé và thông tin đơn liên quan. Không dùng mã đơn tăng dần trực tiếp làm bằng chứng nhận sân.

**Luồng chính:**

1. Sau xác nhận đơn, tạo một định danh vé hiệu lực cho mỗi buổi, có ràng buộc chống cấp trùng.
2. Sinh QR từ token ngẫu nhiên và liên kết với buổi; hiển thị sân, ngày giờ và trạng thái bên ngoài mã để khách kiểm tra.
3. Customer mở vé trong chi tiết đơn; với khách walk-in, nhân viên hiển thị hoặc in mã vé tại quầy. Lỗi gửi Email/Zalo không làm mất vé đã cấp.
4. Khi buổi bị hủy hoặc có thay đổi thông tin được phép, backend thu hồi token cũ và lưu lịch sử; vé mới chỉ có hiệu lực sau khi dữ liệu buổi đã cập nhật thành công.

**Ngoại lệ:** Lần tạo/gửi vé được retry không sinh hai vé có hiệu lực. QR bị sao chép vẫn chịu kiểm tra check-in một lần. Không được công khai endpoint trả hồ sơ đầy đủ chỉ từ một token không hợp lệ. Vé hết giờ không check-in được.

**Dữ liệu ra và hậu điều kiện:** Mỗi buổi đã đặt có một vé hiện hành; buổi chưa xác nhận/hủy không có vé sử dụng được. Token không chứa dữ liệu cá nhân và không được ghi rõ vào log vận hành thông thường.

**Chấp nhận:** Đơn có N buổi hợp lệ có N vé riêng; thu hồi QR cũ ngăn sử dụng ngay cả khi ảnh đã lưu; lỗi notification không làm backend xác nhận lại giao dịch; gửi lại vé không tạo QR hiệu lực thứ hai.

#### **FR-CUST-10: Thanh Toán Muộn & Thông Báo Đối Soát**

- **Mô tả:** Bảo toàn tiền đã nhận mà không tự xác nhận lại lịch đã hết hạn/hủy.
- **Chi tiết:**
  - Nếu backend xác nhận giao dịch thành công tại hoặc sau hạn giữ chỗ, hoặc khi đơn đã Hết hạn/Đã hủy, lưu giao dịch Thành công và tạo hồ sơ Cần xử lý; không phục hồi đơn, giữ lại slot hoặc cấp QR, kể cả sân đang trống.
  - Áp dụng cả trường hợp cổng ghi nhận khách trả trước hạn nhưng kết quả xác thực tới backend sau hạn. Thời gian giao dịch do cổng cung cấp được lưu phục vụ đối soát, không tự khôi phục quyền giữ chỗ.
  - Giao diện hiển thị: “Đã ghi nhận thanh toán sau khi đơn không còn hiệu lực. Lịch sân chưa được xác nhận. Vui lòng liên hệ cơ sở để được hỗ trợ đặt lại hoặc hoàn tiền.”
  - Nhân viên xử lý theo FR-MGMT-06. Nếu khách chọn đặt lại, phải tạo đơn mới và kiểm tra khả dụng theo luồng bình thường; không khôi phục slot của đơn cũ hoặc lấy slot của khách khác.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Backend tiếp nhận kết quả thanh toán đã xác thực; Customer nhận thông báo; nhân viên xử lý hồ sơ theo cơ sở.

**Dữ liệu vào:** Giao dịch thành công có thời điểm backend xử lý tại/sau hạn hoặc đơn đã hủy, mã đơn gốc và số tiền thực nhận. Kiểm tra chống lặp trước khi tạo hồ sơ.

**Luồng chính:**

1. Transaction kiểm tra lại trạng thái và hạn đơn bằng thời gian server.
2. Lưu giao dịch Thành công và gắn lý do Thanh toán muộn/Đơn đã hủy; đơn gốc không chuyển về Đã xác nhận.
3. Tạo một hồ sơ đối soát cho khoản tiền và hiển thị thông báo lịch chưa được xác nhận.
4. Nhân viên liên hệ khách, ghi nhận phương án hoàn tiền hoặc đặt mới; Admin nền tảng xử lý khoản tiền thuộc tài khoản cổng chung theo FR-MGMT-06.
5. Khách theo dõi hồ sơ và đơn mới nếu có. Slot của đơn gốc không được tự khôi phục ở bất kỳ bước nào.

**Ngoại lệ:** IPN muộn gửi lặp không tạo hồ sơ mới. Nếu trước đó cùng giao dịch đã xác nhận đúng hạn, lần gửi lặp muộn không biến giao dịch thành thanh toán muộn. Nếu cổng chỉ báo thành công nhưng dữ liệu xác thực không hợp lệ, không dùng luồng này để công nhận khoản tiền.

**Dữ liệu ra:** Giao dịch tiền thực nhận, hồ sơ đối soát và thông báo khách; không có vé mới từ đơn hết hạn. Lịch sử thời gian tại cổng và thời gian backend được lưu riêng phục vụ giải thích.

**Chấp nhận:** Sân còn trống vẫn không tự phục hồi; sân đã được B đặt không bị ảnh hưởng khi tiền A đến; cùng giao dịch đã xác nhận trước hạn không bị xử lý lại khi nhận IPN sau hạn.

### **3.2. Phân hệ Quản trị & Nhân viên Sân (Management & Admin Dashboard)**

#### **FR-MGMT-01: Quản lý Sơ Đồ Lưới & Màn Hình Thu Ngân POS Tại Quầy**

- **Mô tả:** Cung cấp giao diện trực quan cho nhân viên trực quầy thực hiện điều phối lịch và thanh toán nhanh.
- **Chi tiết:**
  - Hiển thị toàn bộ sơ đồ sân theo ngày kèm bộ lọc nhanh theo từng cụm/khu vực sân.
  - **Tạo đơn nhanh cho khách Walk-in (khách đến trực tiếp):** Nhân viên bấm trực tiếp vào các ô trống trên lưới để tạo đơn, chọn hình thức thanh toán (Tiền mặt hoặc hiển thị mã QR động để khách quét VNPay/MoMo).
  - **Thao tác nhanh trên ô slot:** Xem thông tin người đặt; yêu cầu đổi lịch sau thanh toán được xử lý bằng hủy buổi cũ và tạo đặt chỗ mới. Nối giờ được tạo thành đặt chỗ bổ sung, kiểm tra khả dụng và thanh toán riêng; không tự gia hạn buổi cũ. Hủy khẩn cấp phải lưu lý do, vô hiệu QR, giải phóng lịch và theo dõi tiền cần hoàn.
  - Đơn POS dùng cùng cơ chế chống trùng lịch với đơn online. Nhân viên chỉ xác nhận tiền mặt trong transaction xác nhận đơn khi toàn bộ slot còn hợp lệ; giao dịch QR tại quầy tuân thủ cùng quy tắc xác thực, hết hạn và chống lặp với thanh toán online.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Nhân viên/chủ sân đăng nhập, được phân quyền cơ sở; ca vận hành có sân và bảng giá hợp lệ. Khách walk-in không bắt buộc có tài khoản Customer; đơn phải ghi nhận thông tin liên hệ phục vụ nhận sân.

**Dữ liệu vào:** Cơ sở/ngày/sân/slot, tên và liên hệ khách walk-in, dịch vụ bán kèm, phương thức tiền mặt hoặc VNPay/MoMo, lý do thao tác hủy/nối giờ.

**Luồng chính:**

1. Nhân viên xem lịch cơ sở và chọn slot; backend kiểm tra khả dụng bằng cùng quy tắc với khách online.
2. Nhập thông tin khách, chọn dịch vụ, nhận bảng kê giá và xác nhận toàn bộ danh sách.
3. Nếu thu tiền mặt, nhân viên xác nhận số tiền thu; backend ghi khoản thu và xác nhận đơn trong transaction khi giữ chỗ còn hợp lệ.
4. Nếu chọn cổng, hiển thị QR/URL đúng giao dịch, chờ backend xác nhận; không đánh dấu đã thu theo ảnh chuyển khoản.
5. In/hiển thị thông tin đơn và vé; check-in theo FR-MGMT-05.
6. Gia hạn được tạo thành đặt chỗ bổ sung ở slot tiếp theo. Hủy khẩn cấp ghi lý do và xử lý tiền riêng; đổi lịch sau thanh toán dùng hủy/tạo mới.

**Ngoại lệ:** Tranh chấp với khách online trả lỗi slot và không thu/ghi tiền mặt thành công cho lịch chưa xác nhận. Nhân viên bấm xác nhận thu hai lần không tạo hai khoản thu. Khi đơn hết hạn, không được ép xác nhận bằng quyền nhân viên; tiền đã thực nhận cần đối soát.

**Dữ liệu ra:** Đơn POS, bảng kê, phương thức/người ghi nhận thu, vé và audit log. Đơn tiền mặt/QR phải phân biệt được trong báo cáo.

**Chấp nhận:** Nhân viên cơ sở A không sửa lịch B; tiền mặt xác nhận một lần; khách online và POS tranh cùng slot chỉ một bên có lịch; nối giờ không tự đè đơn kế tiếp.

#### **FR-MGMT-02: Cấu Hình Danh Mục Sân & Cơ Sở Vật Chất**

- **Mô tả:** Chủ sân hoặc nhân viên được phân quyền thiết lập sân con, dịch vụ và trạng thái hoạt động của từng sân thuộc cơ sở mình quản lý.
- **Chi tiết:**
  - Thêm, sửa, xóa thông tin sân con: Tên sân (Sân 1, Sân VIP,...), chất liệu thảm, mô tả vị trí.
  - Thiết lập trạng thái tạm khóa/bảo trì: Khóa thủ công một sân hoặc một khung giờ nhất định (chuyển sang màu Xám) để sửa chữa, thay thảm, thay đèn hoặc tổ chức giải đấu nội bộ.
  - Quản lý danh mục dịch vụ bán kèm tại sân: Nước giải khát, thuê vợt, mua ống cầu.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Chủ sân hoặc nhân viên được cấp quyền cấu hình tại cơ sở. Nhân viên chỉ thu ngân không mặc nhiên được sửa danh mục.

**Dữ liệu vào:** Tên sân con, cơ sở, chất liệu, mô tả, trạng thái hoạt động; khoảng bảo trì và lý do; danh mục dịch vụ gồm tên, đơn vị, giá, trạng thái cung cấp. Giá không âm; thời gian bảo trì có bắt đầu nhỏ hơn kết thúc.

**Luồng chính:**

1. Tạo/sửa sân trong cơ sở, kiểm tra dữ liệu và định danh; hiển thị trong lịch theo trạng thái công khai/hoạt động.
2. Tạo khoảng đóng cửa/bảo trì trên sân. Backend kiểm tra giao nhau với quyền giữ/đơn đã xác nhận trước khi lưu.
3. Nếu không xung đột, lưu khoảng đóng và broadcast ô Xám; bỏ bảo trì thì tính lại khả dụng theo quyền sở hữu thực tế.
4. Tạo/sửa/ngừng cung cấp dịch vụ; giá chốt của đơn cũ không bị thay đổi.
5. Khi xóa sân đã phát sinh lịch sử, thực hiện ngừng hoạt động thay vì xóa vật lý làm mất tham chiếu.

**Ngoại lệ:** Không âm thầm ghi đè bảo trì lên buổi đã đặt. Hiển thị danh sách xung đột để nhân viên xử lý hủy khẩn cấp và chuyển khoản Chờ hoàn cho Admin nền tảng; không hoàn tác lịch khách chỉ từ thao tác đổi trạng thái sân. Không cho ngừng sân khi còn buổi tương lai chưa có phương án xử lý.

**Dữ liệu ra:** Danh mục sân/dịch vụ và khoảng bảo trì có người thao tác, lý do, thời điểm; lịch sử đơn vẫn tra cứu được.

**Chấp nhận:** Bảo trì ngăn cả POS và online đặt; bỏ bảo trì không mở ô đang có đơn; ngừng dịch vụ không làm đổi hóa đơn cũ; xóa sân có lịch sử không mất dữ liệu thanh toán.

#### **FR-MGMT-03: Cấu Hình Ma Trận Bảng Giá Đa Chiều**

- **Mô tả:** Cho phép chủ sân thiết lập quy tắc tính giá linh hoạt theo thời gian thực.
- **Chi tiết:**
  - Cấu hình khung thời gian: Định nghĩa giờ bắt đầu - kết thúc của khung Giờ thường (Off-Peak) và Giờ vàng (Peak Hours).
  - Thiết lập đơn giá theo từng Block 30 phút tương ứng với từng khung giờ.
  - Cấu hình phụ thu: Thiết lập % hoặc số tiền cộng thêm cho các ngày Thứ 7, Chủ nhật và các ngày nghỉ Lễ/Tết.
  - Cấu hình chính sách hủy lịch: Quy định thời gian báo trước và tỷ lệ hoàn trên số tiền thực trả của buổi. Chốt bản chính sách áp dụng cùng giá lúc đặt; sửa cấu hình không hồi tố đơn đã tạo.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Chủ sân/nhân viên được cấp quyền giá tại cơ sở. Quy tắc giá phải đầy đủ cho khoảng giờ mở bán.

**Dữ liệu vào:** Sân hoặc nhóm sân áp dụng, thời hạn hiệu lực, ngày trong tuần/ngày lễ, khoảng giờ, giá block 30 phút; phụ thu theo % hoặc số tiền; thời gian báo trước khi hủy và tỷ lệ hoàn 0–100%.

**Luồng chính:**

1. Nhập các khung giờ thường/cao điểm và giá cơ sở; kiểm tra khoảng giờ đúng lưới 30 phút, không chồng lấn/thiếu giá.
2. Khai báo ngày lễ cụ thể, quy tắc cuối tuần và loại phụ thu.
3. Xem trước bảng giá một ngày đại diện và ví dụ thuê vắt qua khung giá.
4. Lưu phiên bản giá/chính sách có hiệu lực; backend dùng khi báo giá và chốt đơn mới.
5. Sửa giá chỉ tác động báo giá/đơn chưa chốt; giữ nguyên snapshot của đơn đã giữ thành công hoặc đã thanh toán.

**Ngoại lệ:** Thiếu giá thì không mở bán slot đó; không mặc định giá bằng 0. Quy tắc chồng lấn không xác định ưu tiên phải bị từ chối. Phần trăm hoặc tiền âm, ngày hiệu lực đảo ngược, ngưỡng hủy âm bị từ chối theo trường.

**Dữ liệu ra:** Ma trận giá, phiên bản và nhật ký sửa; bảng kê phải giải thích được từng thành phần. Chi tiết ưu tiên/làm tròn thống nhất tại mục 7.2, không tùy từng màn hình.

**Chấp nhận:** Giá block qua giờ vàng đúng; lễ trùng cuối tuần không tính hai phụ thu ngoài quy tắc; sửa policy không hồi tố; nhân viên thiếu quyền không sửa được giá qua API.

#### **FR-MGMT-04: Báo Cáo Thống Kê & Phân Tích Vận Hành**

- **Mô tả:** Cung cấp số liệu tổng quan giúp chủ sân nắm bắt hiệu quả kinh doanh.
- **Chi tiết:**
  - Báo cáo doanh thu theo mốc thời gian (ngày, tuần, tháng, khoảng tùy chọn).
  - Phân tách chi tiết nguồn thu: VNPay, MoMo và tiền mặt. Hiển thị riêng tiền đã nhận, khoản cần đối soát/thanh toán dư, tiền chờ hoàn, tiền đã hoàn và doanh thu đơn hợp lệ; không cộng IPN lặp hoặc tiền cần đối soát vào doanh thu đặt sân hợp lệ.
  - Biểu đồ tỷ lệ lấp đầy sân (Occupancy Rate) theo từng khung giờ trong ngày: Giúp nhận diện các khung giờ vắng khách để chủ sân kịp thời hạ giá hoặc tung mã giảm giá kích cầu.


**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Chủ sân/nhân viên có quyền báo cáo trong phạm vi cơ sở; có dữ liệu đơn, buổi và khoản thu/hoàn.

**Dữ liệu vào:** Cơ sở, khoảng ngày báo cáo và nguồn thanh toán. Khoảng ngày theo giờ cơ sở; không cho truy vấn dữ liệu cơ sở ngoài quyền bằng cách thay định danh.

**Luồng chính:**

1. Chọn kỳ ngày/tuần/tháng hoặc khoảng tùy chỉnh.
2. Tổng hợp các giao dịch thành công duy nhất theo thời điểm thu, tách VNPay/MoMo/tiền mặt và khoản thu dư/muộn cần đối soát.
3. Hiển thị riêng khoản hoàn thực hiện trong kỳ và khoản chờ hoàn. Không coi mở hồ sơ hoàn là đã chi tiền.
4. Hiển thị giá trị đặt sân hợp lệ theo ngày chơi và chỉ rõ kỳ đo để không nhầm với dòng tiền thu trong kỳ.
5. Tính tỷ lệ lấp đầy theo slot: thời lượng đã đặt hợp lệ chia thời lượng mở bán, loại khoảng bảo trì/đóng cửa khỏi mẫu số; slot chỉ đang giữ không tính đã lấp đầy.
6. Cho mở chi tiết nguồn số liệu trong phạm vi quyền để đối soát số tổng.

**Ngoại lệ:** Không có số liệu hiển thị 0; mẫu số lấp đầy bằng 0 hiển thị Không áp dụng, không chia cho 0. Giao dịch lặp, tiền muộn và khoản dư không tăng doanh thu đặt sân hợp lệ. Không phân bổ cả khoản thu và lần chuyển tiền sang đơn mới thành hai khoản thu.

**Dữ liệu ra:** Tổng thu, tiền cần đối soát, chờ hoàn, đã hoàn, giá trị đặt sân hợp lệ và tỷ lệ lấp đầy theo kỳ; các chỉ tiêu phải có nhãn ngày thu/ngày chơi và thời điểm cập nhật.

**Chấp nhận:** Tổng theo nguồn khớp chi tiết cùng kỳ; hai IPN cùng giao dịch không đổi tổng; hủy buổi và ghi nhận hoàn tiền phản ánh đúng chỉ tiêu riêng; buổi định kỳ được phân bổ theo ngày chơi thực tế.

#### **FR-MGMT-05: Xác Nhận Check-in Tại Quầy Trên Web**

- Nhân viên/chủ sân đăng nhập trên web tại quầy, tra mã vé hoặc mã đơn và đối chiếu người đến nhận sân trước khi bấm **Xác nhận nhận sân**. Quét QR bằng camera trình duyệt chỉ là cách nhập mã nhanh hơn; không cần ứng dụng native, máy quét chuyên dụng hoặc IoT.
- Chỉ nhân viên/chủ sân có quyền tại đúng cơ sở được xác nhận; Admin không mặc nhiên bỏ qua quyền vận hành cơ sở. Khách không thể tự xác nhận check-in.
- Cho phép check-in từ **15 phút trước giờ bắt đầu đến trước giờ kết thúc buổi** (bao gồm mốc bắt đầu cửa sổ, không bao gồm giờ kết thúc), theo giờ cơ sở Asia/Ho_Chi_Minh và thời gian server.
- Chỉ chấp nhận buổi Đã đặt và vé còn hiệu lực. Đến trễ được chơi phần thời gian còn lại, không kéo dài giờ hoặc thay đổi tiền tự động.
- Check-in thành công cập nhật trạng thái và lưu thời điểm, nhân viên thực hiện. Hai lần quét đồng thời chỉ tạo một lần chuyển trạng thái.
- Quét lại QR đã check-in hiển thị “Đã check-in” cùng thời điểm, không ghi nhận lượt nhận sân mới. QR sai cơ sở, bị hủy, bị thay thế, quá sớm hoặc hết giờ phải bị từ chối với lý do rõ ràng.
- Nếu khách mất QR, nhân viên được tìm đơn và check-in thủ công sau khi đối chiếu thông tin; vẫn tuân thủ quyền, trạng thái và cửa sổ thời gian, bắt buộc lưu lý do và nhật ký.
- Sau giờ kết thúc, buổi đã check-in chuyển Hoàn thành; buổi chưa check-in chuyển Không đến. Cả hai không tự phát sinh hoàn tiền.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Nhân viên/chủ sân có quyền check-in tại đúng cơ sở; buổi đã được xác nhận và vé còn hiệu lực. Nhân viên đối chiếu thông tin người nhận với khách đang có mặt trước khi xác nhận.

**Dữ liệu vào:** Mã vé, mã đơn/mã buổi hoặc token từ QR; định danh nhân viên và cơ sở lấy từ phiên, không tin client tự khai quyền. Tra bằng mã đơn phải chọn đúng buổi khi đơn có nhiều buổi.

**Luồng chính:**

1. Khách mở vé trên web điện thoại hoặc cung cấp mã vé/mã đơn; nhân viên mở màn hình Check-in trên web và nhập mã. Có thể dùng camera trình duyệt để đọc QR thay cho nhập mã.
2. Backend tìm buổi và vé, kiểm tra quyền cơ sở, trạng thái và cửa sổ thời gian theo server; màn hình hiển thị tên khách, cơ sở, sân, ngày giờ và trạng thái để nhân viên đối chiếu với người có mặt.
3. Nhân viên bấm Xác nhận nhận sân. Backend kiểm tra lại các điều kiện trong transaction, chuyển Đã đặt sang Đã check-in đúng một lần và lưu thời điểm, tài khoản nhân viên, cách tra cứu/xác nhận.
4. Hiển thị tên sân, giờ chơi, kết quả; khách đến trễ chỉ được dùng phần giờ còn lại.
5. Kết thúc giờ, tác vụ chuyển buổi sang Hoàn thành hoặc Không đến theo trạng thái thực tế, không tự hoàn tiền.

**Ngoại lệ:** Từ chối quyền camera vẫn cho nhập/tra mã trên web theo cùng quyền. Không tìm thấy vé, vé bị thu hồi/hủy, sai cơ sở hoặc ngoài cửa sổ phải trả lý do không nhận sân. Mã đơn có nhiều buổi không được tự chọn nhầm buổi. Hai nhân viên xác nhận đồng thời chỉ một cập nhật; bên còn lại nhận kết quả đã check-in.

**Dữ liệu ra và hậu điều kiện:** Kết quả nhận sân và thời điểm check-in hoặc lỗi nghiệp vụ; audit log không được sửa/xóa từ màn hình thu ngân. QR chỉ xác định vé, không thay thế kiểm tra quyền cơ sở.

**Chấp nhận:** Nhập mã vé và bấm xác nhận trên web hoạt động không cần camera; chính xác tại giờ bắt đầu trừ 15 phút được nhận, trước đó và đúng giờ kết thúc bị từ chối; xác nhận lặp không nhân lượt; hủy buổi làm vé/QR cũ không sử dụng được. Trạng thái Đã check-in chỉ chứng minh nhân viên đã xác nhận khách nhận sân, không chứng minh khách thi đấu suốt buổi.

#### **FR-MGMT-06: Xử Lý Đối Soát & Hoàn Tiền**

- Cung cấp danh sách thanh toán muộn, thanh toán dư và hồ sơ hoàn tiền; cho phép tra cứu mã đơn, giao dịch, số tiền và lịch sử xử lý theo cơ sở được phân quyền.
- Không tự xác nhận lịch từ hồ sơ đối soát. Chủ sân/nhân viên có quyền duyệt hủy và lập khoản Chờ hoàn theo cơ sở. Với VNPay/MoMo, Admin nền tảng thực hiện, xác minh và ghi nhận hoàn thủ công từ tài khoản cổng chung; cơ sở không tự đánh dấu khoản này Đã hoàn. Với tiền mặt POS do cơ sở đã thu, nhân sự cơ sở có quyền tài chính ghi nhận khoản hoàn tiền mặt sau khi thực chi và lưu tham chiếu.
- Khách chọn đặt lại thì tạo đơn mới theo khả dụng hiện tại. Chỉ được phân bổ tiền đã nhận sang đơn mới qua thao tác có nhật ký, số tiền khớp và transaction xác nhận đơn mới; cùng một khoản tiền không được vừa hoàn vừa phân bổ, hoặc dùng cho nhiều đơn. Nếu tiền không khớp, hoàn khoản cũ và thanh toán đơn mới theo luồng thông thường.
- Nhật ký lưu người thực hiện, thời điểm, lý do, số tiền và liên kết đơn/giao dịch; không cho đánh dấu Đã hoàn chỉ bằng việc đóng hồ sơ.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Chủ sân/nhân viên có quyền xem và duyệt nghiệp vụ tại cơ sở; Admin nền tảng có quyền xử lý dòng tiền của cổng chung. Giao dịch đã xác thực, còn số dư chưa hoàn/chưa phân bổ.

**Dữ liệu vào:** Hồ sơ, phương án khách đồng ý, số tiền hoàn hoặc đơn mới cần phân bổ, lý do, tham chiếu thực hiện, thời điểm và người thao tác.

**Luồng chính:**

1. Tra cứu hồ sơ và xem đơn gốc, giao dịch gốc, lý do và phần tiền còn có thể xử lý.
2. Nếu hoàn: cơ sở duyệt hủy hoặc ghi nhận phương án khách chọn, tạo nghĩa vụ Chờ hoàn. Admin nền tảng xử lý khoản thu cổng; nhân sự cơ sở có quyền tài chính xử lý khoản thu tiền mặt POS. Người thực chi ghi tham chiếu, số tiền và xác nhận sau khi kiểm tra.
3. Nếu đặt mới: cơ sở tạo đơn giữ chỗ theo luồng bình thường; Admin nền tảng chỉ phân bổ tiền cổng chung khi số tiền khớp và đơn mới còn hạn/còn đủ quyền sở hữu slot.
4. Transaction khóa khoản tiền và đơn liên quan, cập nhật phân bổ/hoàn, trạng thái hồ sơ; nếu đặt mới thì xác nhận đơn mới và cấp vé sau commit.
5. Lưu liên kết xuyên suốt giữa tiền gốc, hồ sơ và đơn mới; thông báo kết quả để khách theo dõi.

**Ngoại lệ:** Đơn mới hết hạn hoặc có xung đột thì rollback việc phân bổ, giữ nguyên tiền chưa xử lý. Hai nhân viên cùng xử lý không được dùng một khoản tiền hai lần. Chưa có căn cứ chuyển khoản thành công thì không đánh dấu Đã hoàn. Tiền không khớp tổng đơn mới thì hoàn khoản cũ và dùng luồng thanh toán mới, không tự bù trừ một phần trong MVP.

**Dữ liệu ra:** Trạng thái hồ sơ, số dư còn lại, chứng từ/tham chiếu xử lý và đơn mới nếu có. Không chỉnh sửa lịch sử giao dịch để che khoản tiền muộn hoặc dư.

**Chấp nhận:** Một khoản không được vừa hoàn vừa dùng đặt lại; thao tác gửi lại không ghi chi hai lần; tổng hoàn/phân bổ không vượt tiền đủ điều kiện; chủ sân khác không xem hồ sơ. Khoản thu cổng chung chỉ Admin có quyền tài chính mới ghi Đã hoàn; khoản tiền mặt POS do nhân sự cơ sở có quyền tài chính ghi sau khi thực chi.

#### **FR-MGMT-07: Đăng Ký Cơ Sở Sân Cầu Lông**

- **Mô tả:** Người dùng có tài khoản gửi hồ sơ đăng ký một cơ sở tại một địa chỉ để tham gia nền tảng; một người có thể gửi hồ sơ cho nhiều cơ sở.
- **Tác nhân và tiền điều kiện:** Tài khoản đang hoạt động, đã đăng nhập; việc gửi hồ sơ không tự cấp quyền chủ sân hoặc công khai cơ sở.
- **Dữ liệu vào:** Tên cơ sở, địa chỉ, thông tin liên hệ, mô tả, vị trí bản đồ nếu có và thông tin người đăng ký. Mỗi hồ sơ gắn với người nộp, thời điểm và một địa điểm cụ thể.
- **Luồng chính:** Người dùng mở Đăng ký cơ sở, nhập thông tin bắt buộc và gửi; backend kiểm tra dữ liệu, lưu hồ sơ **Chờ duyệt**; người nộp xem được trạng thái và lý do nếu bị từ chối. Admin xử lý theo FR-ADMIN-03. Sau khi được duyệt, người nộp mới có quyền Chủ sân tại đúng cơ sở và cấu hình theo FR-MGMT-08.
- **Ngoại lệ:** Hồ sơ thiếu dữ liệu hoặc địa chỉ không rõ ràng bị từ chối theo trường. Gửi lại cùng thao tác không tạo hồ sơ trùng; không cho hồ sơ Chờ duyệt được dùng làm cơ sở công khai. Người nộp không được sửa kết quả duyệt hay tự gán mình vào cơ sở khác.
- **Dữ liệu ra và hậu điều kiện:** Mã hồ sơ, trạng thái Chờ duyệt/Đã duyệt/Từ chối, người và thời điểm xử lý, lý do từ chối nếu có. Duyệt thủ công trong đồ án không phải chứng nhận pháp lý quyền sở hữu sân.
- **Chấp nhận:** Customer gửi và theo dõi được hồ sơ của mình; hồ sơ Chờ duyệt/Từ chối không xuất hiện trong tìm kiếm; cùng tài khoản có thể được duyệt nhiều cơ sở mà không có quyền với cơ sở của chủ khác.

#### **FR-MGMT-08: Cấu Hình, Công Khai Cơ Sở & Phân Công Nhân Viên**

- **Mô tả:** Chủ sân đã được duyệt quản lý các cơ sở của mình, bổ sung sân con và cấu hình trước khi công khai cho khách.
- **Tác nhân và tiền điều kiện:** Tài khoản có phân công Chủ sân còn hiệu lực tại cơ sở đã được Admin duyệt. Một cơ sở có một chủ sở hữu chính và có thể có nhiều nhân viên; một chủ có thể quản lý nhiều cơ sở.
- **Dữ liệu vào:** Cơ sở, sân con, giờ hoạt động, bảng giá, chính sách hủy, trạng thái công khai; tài khoản nhân viên và quyền tác vụ trong cơ sở.
- **Luồng chính:** Chủ sân cập nhật thông tin và cấu hình qua các FR quản lý tương ứng; backend chỉ cho **Công khai** khi cơ sở đã duyệt và đủ tên, địa chỉ/liên hệ, giờ hoạt động, ít nhất một sân con mở bán, giá và chính sách hủy hợp lệ. Chủ sân phân công hoặc thu hồi quyền nhân viên của chính cơ sở mình; khách chỉ tìm và đặt tại cơ sở đang công khai.
- **Ngoại lệ:** Duyệt cơ sở không tự công khai. Thiếu cấu hình phải trả danh sách mục cần hoàn thiện; không mở bán block thiếu giá. Ẩn cơ sở không tự hủy đơn/vé đã xác nhận. Chủ sân không được tự sửa quyền Admin, chuyển chủ sở hữu hoặc cấp quyền tại cơ sở khác; các thay đổi đó do Admin thực hiện và ghi nhật ký.
- **Dữ liệu ra và hậu điều kiện:** Trạng thái duyệt và công khai tách biệt, danh sách cấu hình thiếu nếu có, phân công nhân viên theo cơ sở và nhật ký thay đổi.
- **Chấp nhận:** Cơ sở đã duyệt nhưng chưa công khai vẫn không có trong tìm kiếm; công khai thiếu bảng giá bị từ chối; chủ sân A không xem/sửa đơn, khách hàng, doanh thu hoặc nhân viên của chủ sân B; thu hồi quyền nhân viên có hiệu lực ở yêu cầu tiếp theo.

#### **FR-MGMT-09: Khu Vực Quản Lý Cơ Sở Trên Web**

- **Mô tả:** Chủ sân và nhân viên dùng một khu vực Quản lý cơ sở trên cùng website với khu vực khách và Admin nền tảng; không tạo website vận hành riêng.
- **Tác nhân và tiền điều kiện:** Tài khoản có phân công còn hiệu lực tại ít nhất một cơ sở. Chủ sân xem các cơ sở mình sở hữu; nhân viên chỉ thấy cơ sở được phân công và tác vụ được cấp.
- **Dữ liệu vào:** Cơ sở đang chọn, ngày lịch, bộ lọc đơn/khách. Backend tự kiểm tra phân công và quyền ở từng API; ID cơ sở do URL/client gửi chỉ là tiêu chí truy vấn, không phải bằng chứng quyền.
- **Luồng chính:** Người dùng chọn cơ sở; dashboard hiển thị lịch và sân con, đơn đặt, thông tin liên hệ khách trong đơn của cơ sở, check-in, cấu hình, phân công nhân viên và báo cáo theo quyền. Chuyển cơ sở phải tải dữ liệu mới và xóa dữ liệu cơ sở cũ khỏi màn hình. Chỉ chủ sân có quyền cấu hình/công khai và phân công; nhân viên mặc định xem lịch/đơn, POS và check-in khi được cấp, còn sửa giá, báo cáo tài chính và duyệt hủy cần quyền riêng.
- **Ngoại lệ:** Cơ sở không có đơn hiển thị trạng thái rỗng. Nhân viên bị thu hồi quyền hoặc đổi cơ sở khi đang mở trang bị từ chối ở API kế tiếp. Không có màn hình “toàn bộ khách hàng”; chỉ có tên, liên hệ và lịch đặt liên quan tới đơn tại cơ sở, không lộ hồ sơ hoặc đơn ở nơi khác.
- **Dữ liệu ra và hậu điều kiện:** Danh sách cơ sở được phép, lịch, đơn, khách theo đơn và các tác vụ phù hợp quyền; dữ liệu không bị trộn giữa các cơ sở.
- **Chấp nhận:** Chủ có hai cơ sở chọn xem riêng từng nơi; nhân viên chỉ thuộc cơ sở A không truy cập được lịch/đơn/khách/doanh thu B dù sửa URL; Customer không vào dashboard; thu hồi quyền có hiệu lực với yêu cầu tiếp theo.

### **3.3. Phân hệ Thanh toán & Đối soát**

#### **FR-PAY-01: IPN Lặp, Thanh Toán Dư & Khôi Phục Thông Báo**

- Xác thực thông báo theo FR-CUST-07 trước mọi thay đổi nghiệp vụ. Dữ liệu không hợp lệ không được xác nhận lịch; lưu lỗi phục vụ điều tra và phản hồi theo giao thức cổng.
- Dùng ràng buộc duy nhất trên cặp **cổng thanh toán + mã giao dịch của cổng** và khóa/cập nhật có điều kiện trong transaction MySQL. Hai IPN đồng thời không được cùng tạo tác động nghiệp vụ.
- IPN lặp của cùng giao dịch đã xử lý phải được phản hồi đúng giao thức; không cộng tiền/doanh thu, cấp thêm vé, chuyển trạng thái ngược hoặc tạo thêm yêu cầu hoàn tiền.
- Hai giao dịch thành công có mã khác nhau cho một đơn là hai khoản tiền thực nhận: chỉ khoản hợp lệ đầu tiên được dùng để xác nhận đơn, khoản sau ghi nhận thanh toán dư và tạo hồ sơ Cần xử lý. Không xóa hoặc bỏ qua khoản trả dư.
- Kết quả thất bại hoặc cũ đến sau không được ghi đè một giao dịch đã xác nhận thành công. Trường hợp thông tin mâu thuẫn phải được đối soát với cổng.
- Trong cùng transaction cập nhật nghiệp vụ, lưu sự kiện cần gửi vào bảng sự kiện chờ gửi (transactional outbox). Chỉ gửi Email/Zalo/WebSocket sau commit; có retry và khóa sự kiện chống lặp. Retry không được tạo thêm vé, khoản thu hoặc lượt check-in. Client realtime phải xử lý sự kiện trùng an toàn; việc gửi thông báo không có bảo đảm exactly-once từ kênh ngoài.
- Có tác vụ đối soát định kỳ **30 giây** và nút kiểm tra giao dịch qua backend; dùng API truy vấn chính thức của cổng khi được hỗ trợ. Kết quả được xử lý qua cùng quy tắc xác thực, chống lặp và hết hạn; không gia hạn giữ chỗ.

**Đặc tả luồng xử lý:**

**Tác nhân và tiền điều kiện:** Cổng VNPay/MoMo, tác vụ truy vấn backend và worker thông báo; mọi kết quả đi qua xác thực trước khi có tác động tài chính.

**Dữ liệu vào:** Payload nguyên gốc cần xác minh, cổng, mã tham chiếu, mã giao dịch và dữ liệu kết quả. Nhật ký phải che khóa, token và dữ liệu nhạy cảm, nhưng đủ tham chiếu để đối soát.

**Luồng chính:**

1. Xác thực và chuẩn hóa dữ liệu theo cổng; tìm đúng lần thử thanh toán và đơn.
2. Kiểm tra khóa duy nhất giao dịch. Nếu đã xử lý cùng kết quả, trả phản hồi chuẩn mà không chạy lại tác động.
3. Nếu giao dịch mới, khóa đơn và dữ liệu quyền sở hữu; xác định xác nhận đúng hạn, thanh toán muộn hoặc khoản dư.
4. Commit ghi nhận giao dịch, trạng thái liên quan và outbox cùng nhau; chỉ phản hồi thành công xử lý theo giao thức sau khi dữ liệu bền vững.
5. Worker nhận outbox, gửi thông báo/realtime; retry có kiểm soát và khóa sự kiện. Frontend xử lý trùng bằng mã/phiên bản sự kiện.
6. Tác vụ mỗi 30 giây truy vấn giao dịch chưa rõ kết quả qua API cổng được hỗ trợ; nút kiểm tra của khách gọi backend có giới hạn tần suất, không nhận kết quả do client tự xác nhận.

**Ngoại lệ:** Crash trước commit không được để lại đơn xác nhận thiếu tiền; crash sau commit trước phản hồi được khắc phục bằng lần gửi lặp không tác động lại. Một giao dịch đã Thành công không bị IPN thất bại đến sau hạ trạng thái. Sai mã tham chiếu hoặc dữ liệu mâu thuẫn phải ghi nhận cảnh báo/đối soát, không đoán đơn tương ứng.

**Dữ liệu ra:** Phản hồi IPN đúng giao thức cổng, bản ghi giao dịch duy nhất, sự kiện thông báo và hồ sơ đối soát khi cần. Email/Zalo có thể được gửi lặp do giới hạn kênh bên ngoài; việc này không được tạo thêm quyền nhận sân hoặc tác động tiền.

**Chấp nhận:** Test IPN lặp tuần tự/đồng thời và crash trước/sau commit; tổng tiền và số vé không nhân đôi; callback thất bại đến sau không làm mất xác nhận thành công; retry outbox không xác nhận lại đơn.

### **3.4. Quy Tắc Trạng Thái & Dữ Liệu Nghiệp Vụ**

| Đối tượng | Trạng thái | Quy tắc chính |
| --- | --- | --- |
| Đơn đặt | Chờ thanh toán, Đã xác nhận, Hết hạn, Đã hủy, Hoàn thành | Hết hạn/Đã hủy không tự phục hồi khi nhận thanh toán muộn. Hủy một phần được thể hiện bằng số buổi đã hủy, không cần trạng thái đơn mới. |
| Buổi chơi sau xác nhận | Đã đặt, Đã check-in, Hoàn thành, Đã hủy, Không đến | Một sân, một ngày, một khoảng giờ liên tục; có giá và QR riêng. Buổi trong đơn chưa xác nhận chưa có quyền check-in. |
| Thanh toán | Đang xử lý, Thành công, Thất bại | Thành công phản ánh tiền thực nhận, không đồng nghĩa đơn có lịch hợp lệ. |
| Hồ sơ đối soát/hoàn tiền | Cần xử lý, Chờ hoàn, Đã hoàn, Đã xử lý bằng đơn mới | Đã hoàn cần ghi nhận hoàn tiền; Đã xử lý bằng đơn mới cần liên kết khoản tiền và đơn mới. |
| Yêu cầu hủy | Chờ duyệt, Đã duyệt, Từ chối | Yêu cầu chờ duyệt chưa giải phóng sân. Duyệt hủy không đồng nghĩa đã hoàn tiền. |
| Đăng ký cơ sở | Chờ duyệt, Đã duyệt, Từ chối | Chỉ Admin quyết định; Đã duyệt tạo quyền chủ sân tại đúng cơ sở, chưa tự công khai. |
| Công khai cơ sở | Chưa công khai, Công khai | Chỉ chủ sân cơ sở đã duyệt được công khai sau khi đủ cấu hình; ẩn cơ sở không tự hủy lịch đã xác nhận. |

- Đơn Đã xác nhận giữ trạng thái này khi còn buổi Đã đặt/Đã check-in. Khi toàn bộ buổi kết thúc, đơn chuyển Hoàn thành nếu có buổi Hoàn thành/Không đến; nếu mọi buổi đều Đã hủy thì chuyển Đã hủy. Tiền chờ hoàn được theo dõi độc lập.
- Lưu giá, phụ thu, chính sách hủy và số tiền phân bổ theo từng buổi tại lúc chốt đơn. Tổng tiền các buổi và dịch vụ bán kèm phải khớp tổng đơn; phần tiền dịch vụ được tách riêng, không tự tính vào khoản hoàn buổi chơi.
- Trong MVP, thanh toán online xác nhận đủ tổng tiền đơn; không bổ sung luồng trả góp/đặt cọc một phần. Chính sách hoàn được áp dụng trên phần thực trả đủ điều kiện của buổi.
- Trong sandbox đồ án, VNPay/MoMo dùng một tài khoản cổng của nền tảng. Mỗi khoản thu mang mã cơ sở để phân tách báo cáo; chưa thực hiện quyết toán/chuyển tiền thật cho chủ sân. Chủ sân duyệt hủy, Admin nền tảng ghi nhận khoản hoàn đã thực hiện; không suy ra người xem báo cáo cơ sở có quyền chi tiền.
- Mọi luồng online, POS, giữ chỗ định kỳ, hủy và xác nhận tiền dùng chung quy tắc sở hữu slot trong MySQL. Redis hoặc trình duyệt không phải nguồn duy nhất xác định lịch hợp lệ.

### **3.5. Phân hệ Quản Trị Hệ Thống**

#### **FR-ADMIN-01: Quản Lý Tài Khoản & Phân Quyền**

- **Mô tả:** Hiện thực trách nhiệm quản lý tài khoản và phân quyền đã nêu cho System Admin tại mục 2.1; không cho người dùng tự nâng quyền.
- **Tác nhân:** System Admin; chủ sân được xem danh sách nhân viên thuộc cơ sở trong phạm vi được cấp.
- **Tiền điều kiện:** Phiên Admin hợp lệ và có quyền quản lý tài khoản; cơ sở được phân quyền đã tồn tại.
- **Dữ liệu vào:** Tài khoản mục tiêu, trạng thái Hoạt động/Bị khóa, vai trò, danh sách cơ sở được phép thao tác, lý do thay đổi.
- **Luồng chính:**
  1. Admin tra cứu danh sách theo tên/số điện thoại/vai trò/trạng thái và mở hồ sơ không chứa bí mật xác thực.
  2. Cấp tài khoản nhân viên theo cơ chế quản trị; quyền Chủ sân chỉ được cấp theo kết quả duyệt cơ sở tại FR-ADMIN-03 hoặc thao tác chuyển quyền có nhật ký của Admin. Đăng ký tài khoản công khai không tự tạo quyền đặc quyền.
  3. Gán vai trò và cơ sở; backend kiểm tra quyền của chính người thực hiện trước khi lưu.
  4. Khóa/mở tài khoản hoặc điều chỉnh quyền; cập nhật nhật ký người thực hiện, mục tiêu, trước/sau, thời điểm và lý do.
  5. Áp dụng quyền mới cho các yêu cầu tiếp theo; khóa tài khoản phải ngăn tạo phiên/làm mới phiên và thao tác bảo vệ.
- **Ngoại lệ:** Tài khoản không tồn tại hoặc trùng định danh bị từ chối. Không cho xóa lịch sử đơn/giao dịch bằng xóa tài khoản. Không cho tự khóa hoặc bỏ quyền của tài khoản Admin hoạt động cuối cùng. Thay vai trò không được tự tạo quyền truy cập mọi cơ sở cho nhân viên.
- **Dữ liệu ra/hậu điều kiện:** Hồ sơ, vai trò, phạm vi cơ sở và kết quả cập nhật; phiên và API phải kiểm tra quyền thực tế, không chỉ ẩn nút trên giao diện.
- **Chấp nhận:** Customer không gọi được API quản trị; Staff cơ sở A không xem/sửa đơn B; tài khoản bị khóa bị từ chối ở lần gọi API bảo vệ tiếp theo; không có hash/mật khẩu/Refresh Token trong danh sách quản trị.

#### **FR-ADMIN-02: Cấu Hình Hệ Thống & Giám Sát Nhật Ký**

- **Mô tả:** Quản lý thông tin hệ thống/cơ sở và hỗ trợ tra cứu lỗi giao dịch theo trách nhiệm System Admin; bí mật cổng vẫn quản lý qua môi trường triển khai.
- **Tác nhân:** System Admin; người vận hành cơ sở chỉ xem nhật ký nghiệp vụ cơ sở theo quyền.
- **Tiền điều kiện:** Phiên có quyền quản trị; các cấu hình nhập phải đáp ứng định dạng và quy tắc áp dụng.
- **Dữ liệu vào:** Thông tin công khai cơ sở (tên, địa chỉ, liên hệ, vị trí, tiện ích, giờ hoạt động); trạng thái công khai; bộ lọc nhật ký theo thời gian, mã đơn, mã giao dịch, người thực hiện và loại sự kiện.
- **Luồng chính:**
  1. Admin quản lý cấu hình cấp hệ thống và có thể hỗ trợ sửa thông tin cơ sở theo quyền; chủ sân đã được duyệt cấu hình cơ sở của mình theo FR-MGMT-08. Kiểm tra địa chỉ, liên hệ và giờ hoạt động trước khi công khai.
  2. Khi thay đổi giờ hoạt động hoặc ngừng công khai, hệ thống kiểm tra buổi tương lai và yêu cầu phương án xử lý xung đột; ẩn cơ sở không được tự xóa đơn đã xác nhận.
  3. Admin tra nhật ký đăng nhập thất bại, thay quyền, sửa cấu hình, hủy/check-in, ghi nhận tiền và xử lý IPN/đối soát.
  4. Mở chi tiết bằng mã tham chiếu để theo dõi chuỗi đơn → lần thử → giao dịch → hồ sơ hoàn/đơn mới; thông tin nhạy cảm được che.
- **Ngoại lệ:** Không cho đổi trực tiếp TTL 10 phút hoặc bỏ kiểm tra chữ ký từ màn hình quản trị. Cấu hình bí mật không hiển thị giá trị hoặc cho nhập vào log. Bản ghi lịch sử không được sửa/xóa từ giao diện quản trị thông thường.
- **Dữ liệu ra/hậu điều kiện:** Cấu hình hợp lệ và nhật ký có thể truy vết; lỗi cấu hình không làm mất dữ liệu trước đó. Thay đổi bảo mật/cổng triển khai qua cấu hình môi trường và quy trình vận hành, không chỉnh mã nguồn từ UI.
- **Chấp nhận:** Tìm được toàn bộ sự kiện liên quan một giao dịch muộn; không lộ khóa cổng/token QR/token phiên; ngừng công khai không vô hiệu hóa vé đã xác nhận một cách âm thầm.

#### **FR-ADMIN-03: Duyệt Đăng Ký Cơ Sở**

- **Mô tả:** Admin xem và quyết định hồ sơ đăng ký cơ sở trước khi cấp quyền chủ sân.
- **Tác nhân và tiền điều kiện:** System Admin có quyền duyệt; hồ sơ theo FR-MGMT-07 đang Chờ duyệt.
- **Dữ liệu vào:** Mã hồ sơ, quyết định Chấp thuận/Từ chối và lý do bắt buộc khi từ chối; người xử lý lấy từ phiên.
- **Luồng chính:** Admin xem người nộp, địa chỉ, liên hệ và thông tin cơ sở; kiểm tra hồ sơ theo quy trình thủ công của đồ án; chấp thuận thì tạo cơ sở ở trạng thái chưa công khai và phân công người nộp làm chủ sở hữu chính tại đúng cơ sở đó trong cùng transaction; từ chối thì lưu lý do và thông báo cho người nộp. Ghi người, thời điểm và quyết định vào nhật ký.
- **Ngoại lệ:** Hồ sơ đã xử lý không được duyệt lần hai hoặc tạo thêm cơ sở/phân công; tranh chấp xử lý đồng thời chỉ có một quyết định. Admin không dùng việc duyệt để bỏ qua điều kiện công khai của FR-MGMT-08.
- **Dữ liệu ra và hậu điều kiện:** Trạng thái hồ sơ, cơ sở và phân công nếu chấp thuận, hoặc lý do từ chối; tất cả có thể truy vết. Việc duyệt không xác minh pháp lý quyền sở hữu.
- **Chấp nhận:** Chỉ Admin duyệt được; hai lần bấm duyệt chỉ có một cơ sở và một chủ chính; hồ sơ bị từ chối không tạo quyền; cơ sở vừa được duyệt chưa xuất hiện trong tìm kiếm cho đến khi chủ sân công khai hợp lệ.

### **3.6. Thông Báo Giao Dịch**

#### **FR-NOTI-01: Gửi & Theo Dõi Thông Báo Xác Nhận**

- **Mô tả:** Thông báo kết quả đặt sân và xử lý lịch/tiền cho khách; bảo đảm vé luôn có trong tài khoản dù kênh gửi bên ngoài gián đoạn.
- **Tác nhân:** Backend/worker; Customer nhận thông báo; nhân viên được phép gửi lại thông tin đơn thuộc cơ sở.
- **Tiền điều kiện:** Nghiệp vụ gốc đã commit và outbox có sự kiện; có thông tin liên hệ hợp lệ cho kênh tích hợp.
- **Dữ liệu vào:** Mã sự kiện, loại thông báo, người nhận, mã đơn/buổi và kết quả nghiệp vụ; không gửi khóa bí mật hoặc thông tin khách khác.
- **Luồng chính:**
  1. Tạo sự kiện sau xác nhận đơn, duyệt hủy, ghi nhận thanh toán muộn, hoàn tiền hoặc phân bổ sang đơn mới.
  2. Worker đọc outbox và gửi Email hoặc Zalo theo kênh đã cấu hình; thông báo đặt sân gồm cơ sở, sân, giờ, số tiền và cách truy cập vé từng buổi.
  3. Ghi nhận trạng thái chờ gửi/đã gửi/lỗi và số lần thử; cho retry hoặc gửi lại theo quyền với giới hạn tần suất.
  4. Giao diện đơn luôn hiển thị trạng thái chính thức từ backend, không phụ thuộc khách có nhận email hay không.
- **Ngoại lệ:** Thiếu địa chỉ nhận hoặc nhà cung cấp lỗi không rollback thanh toán/lịch; hiển thị tình trạng gửi và cho mở vé trong tài khoản. Retry không sinh giao dịch, buổi hoặc QR hiệu lực mới. Không cam kết gửi đúng một lần tuyệt đối ở kênh ngoài; nội dung phải tham chiếu cùng đơn/buổi để khách nhận biết trùng.
- **Dữ liệu ra:** Thông báo và trạng thái gửi; không coi phản hồi từ nhà cung cấp email là xác nhận thanh toán.
- **Chấp nhận:** Email lỗi vẫn có vé trong tài khoản; khởi động lại worker gửi tiếp sự kiện chưa hoàn tất; người dùng không gửi lại vé của người khác; nội dung phản ánh đúng trạng thái đã commit.

## **4\. YÊU CẦU PHI CHỨC NĂNG (NON-FUNCTIONAL REQUIREMENTS)**

### **4.1. Hiệu năng & Khả năng xử lý đồng thời (Performance & Concurrency)**

- **NFR-PERF-01 (Thời gian phản hồi):** Thời gian phản hồi API trung bình cho các thao tác tải sơ đồ ma trận lịch phải dưới **500 ms** trong điều kiện mạng ổn định.
- **NFR-PERF-02 (Độ trễ thời gian thực):** Tốc độ phát sự kiện đổi màu slot qua WebSocket (Socket.io) giữa máy chủ và các trình duyệt khách hàng đạt độ trễ dưới **1.5 giây**.
- **NFR-PERF-03 (Chống trùng lịch):** Sử dụng Redis hỗ trợ giữ chỗ và MySQL InnoDB làm lớp bảo vệ cuối cùng bằng transaction, khóa dòng sân (SELECT FOR UPDATE) **trước khi đọc trạng thái slot**, mức cô lập Read Committed cho lệnh giữ chỗ và điều kiện cập nhật chỉ nhận slot còn trống. Ràng buộc duy nhất theo sân/mốc 30 phút ngăn tạo hai slot cùng thời điểm. Không chỉ dựa vào TTL hoặc mức cô lập để chống trùng. Mọi yêu cầu giữ nhiều slot phải thành công toàn bộ hoặc hoàn tác toàn bộ; xác nhận tiền và xử lý hết hạn đồng thời vẫn đảm bảo **0% Overbooking**.
- **NFR-PERF-04 (Tải đồng thời):** Hệ thống nguyên mẫu đảm bảo phục vụ ổn định tối thiểu 100 – 200 người dùng truy cập đồng thời vào giờ cao điểm mà không bị sập hay gián đoạn kết nối.

### **4.2. Bảo mật & An toàn dữ liệu (Security)**

- **NFR-SEC-01 (Mã hóa mật khẩu):** Mật khẩu người dùng bắt buộc được băm một chiều an toàn bằng BCrypt/Argon2 trước khi lưu vào CSDL.
- **NFR-SEC-02 (Bảo mật giao dịch thanh toán):**
  - Xác minh chữ ký HMAC-SHA512 (VNPay), HMAC-SHA256 (MoMo) và dữ liệu giao dịch theo giao thức chính thức. Return URL không tự xác nhận đơn; mọi kết quả IPN/truy vấn server-to-server phải qua FR-CUST-07 và FR-PAY-01.
  - Tuyệt đối không lưu cứng các tham số bí mật (Hash Secret, Secret Key, Access Key) trong mã nguồn; quản lý 100% qua biến môi trường (.env).
- **NFR-SEC-03 (Phân quyền & Chống Spam):**
  - Áp dụng Role-Based Access Control (RBAC) chặt chẽ giữa Khách hàng, Nhân viên và Admin.
  - Áp dụng Rate Limiting trên API tạo đơn: Giới hạn tối đa 2 đơn giữ chỗ chờ thanh toán trên cùng một tài khoản/số điện thoại để ngăn chặn hành vi spam slot ảo.
- **NFR-SEC-04 (Mã hóa kênh truyền):** Toàn bộ lưu lượng truy cập Web và giao tiếp thời gian thực đều hoạt động qua giao thức mã hóa an toàn HTTPS và WSS (WebSocket Secure).

### **4.3. Tính khả dụng & Tương thích (Usability & Compatibility)**

- **NFR-USE-01 (Tính tương thích đa nền tảng):** Giao diện Web-first thiết kế theo chuẩn Responsive Design, tự động thích ứng trên Desktop, Tablet và Mobile Web.
- **NFR-USE-02 (Trải nghiệm trực quan):** Ma trận lưới lịch phải hiển thị rõ ràng thông tin sân và mốc giờ; chuyển trạng thái màu sắc mượt mà không cần người dùng thao tác F5/tải lại trang.

### **4.4. Độ Tin Cậy, Khôi Phục & Khả Năng Bảo Trì**

- **NFR-REL-01 (Giao dịch nguyên tử):** Ghi nhận tiền, xác nhận đơn, quyền sở hữu slot và sự kiện chờ gửi phải nguyên tử theo quy tắc nghiệp vụ. Khi lỗi phải rollback phần chưa hoàn tất; không để lại đơn xác nhận nhưng không có lịch hoặc tiền không truy vết được.
- **NFR-REL-02 (Khôi phục tiến trình):** Sau khởi động lại, tác vụ backend tiếp tục xử lý giữ chỗ hết hạn, giao dịch chưa rõ kết quả và outbox chưa hoàn tất. Không cần người vận hành chỉnh trực tiếp CSDL để phục hồi luồng thường gặp.
- **NFR-REL-03 (Redis gián đoạn):** Không xác nhận lịch chỉ dựa vào thông tin cache. Khi không thể đảm bảo khóa/khả dụng, từ chối an toàn thao tác tạo/giữ mới và thông báo thử lại; không làm mất lịch đã commit trong MySQL.
- **NFR-REL-04 (Sao lưu/khôi phục):** Có hướng dẫn sao lưu MySQL và thử khôi phục trên môi trường kiểm thử. Bản sao lưu chứa dữ liệu nhạy cảm phải được hạn chế quyền; số liệu đơn/giao dịch sau khôi phục phải đối soát được. Không đặt mục tiêu uptime/RPO/RTO chưa được kiểm chứng trong đồ án.
- **NFR-MAINT-01 (Cấu hình):** Tách cấu hình môi trường, bí mật, URL callback và thông tin dịch vụ khỏi mã nguồn; cung cấp mẫu cấu hình không chứa giá trị thật. Chỉ khởi động đầy đủ khi các cấu hình bắt buộc hợp lệ, lỗi thiếu cấu hình phải dễ chẩn đoán và không lộ bí mật.
- **NFR-MAINT-02 (Triển khai):** Có hướng dẫn Docker, cài dependency theo lockfile, sinh Prisma client, chạy migration, khởi động và kiểm tra health MySQL/Redis/API. Pipeline build/test phải phân biệt test đã chạy, không có test và test thất bại.
- **NFR-MAINT-03 (Quan sát):** Log có mã yêu cầu/tham chiếu đơn và mức độ lỗi; không log mật khẩu, khóa cổng, token phiên hoặc QR token nguyên vẹn. Có endpoint health cho dịch vụ và kết nối phụ thuộc; health thành công không thay thế kiểm thử nghiệp vụ.

### **4.5. Bảo Vệ API, Phiên & Dữ Liệu Người Dùng**

- **NFR-SEC-05:** Kiểm tra quyền ở backend cho từng tài nguyên; Customer theo sở hữu tài khoản, Staff/Owner theo cơ sở và quyền tác vụ. Không nhận vai trò hoặc cơ sở do client khai làm bằng chứng quyền.
- **NFR-SEC-06:** Cookie phiên dùng HttpOnly, Secure trong triển khai HTTPS và SameSite phù hợp topology; chống CSRF cho endpoint dùng cookie, giới hạn CORS theo frontend được phép. Không lưu Access Token lâu dài trong localStorage theo mô hình của FR-CUST-01.
- **NFR-SEC-07:** Kiểm tra kiểu/độ dài/định dạng đầu vào, truy vấn tham số hóa qua ORM, mã hóa đầu ra hiển thị. Giới hạn tần suất đăng nhập, kiểm tra thanh toán và gửi lại thông báo; giới hạn hai đơn chờ phải được áp dụng nguyên tử khi có nhiều yêu cầu đồng thời.
- **NFR-SEC-08:** Token QR có độ ngẫu nhiên mật mã, có thể thu hồi và không thay thế kiểm tra điều kiện buổi. Các thao tác tiền, quyền và check-in phải lưu audit log theo FR liên quan.

### **4.6. Cách Đo & Bằng Chứng Nghiệm Thu NFR**

- Môi trường đo phải ghi rõ phiên bản ứng dụng, cấu hình CPU/RAM, MySQL/Redis, dữ liệu mẫu, ngày giờ chạy, công cụ và kịch bản; không gộp thời gian chờ khách tại cổng vào thời gian xử lý API.
- **NFR-PERF-01:** Đo API tải lịch với dữ liệu sân/đơn đại diện dưới tải đã mô tả, gồm thời gian backend và CSDL. Báo cáo trung bình, p95, số request, tỷ lệ lỗi; tiêu chí đã cam kết là trung bình < 500 ms. Báo cáo thêm thời gian quan sát client để phân biệt ảnh hưởng mạng.
- **NFR-PERF-02:** Đo từ lúc thay đổi lịch commit tại server đến khi client khác áp dụng đúng trạng thái, đồng bộ đồng hồ khi đo; mục tiêu < 1,5 giây trong điều kiện mạng ổn định. Báo riêng các lần reconnect và giải phóng do worker phục hồi. Hết hạn mất sự kiện phải được phát hiện trong một chu kỳ quét tối đa 30 giây cộng thời gian xử lý/phát sự kiện, không mô tả trường hợp phục hồi này là cập nhật tức thì dưới 1,5 giây.
- **NFR-PERF-03:** Dùng yêu cầu cạnh tranh cùng slot, đơn đa slot giao nhau, POS với online, xác nhận tiền với hết hạn, mất Redis và IPN đồng thời. Đối chiếu trực tiếp quyền sở hữu lịch sau mỗi lần chạy; không chấp nhận bất kỳ trường hợp hai buổi được xác nhận chồng nhau trên cùng sân.
- **NFR-PERF-04:** Chạy các mức 100 và 200 người dùng đồng thời với hỗn hợp xem lịch, tìm kiếm và thao tác đặt; báo rõ tỷ trọng, thời lượng, think time và tỷ lệ lỗi. Không dùng số kết nối mở đơn thuần để chứng minh tải nghiệp vụ. Mục tiêu là ứng dụng không sập và không gián đoạn bất thường, các chỉ tiêu lịch và tính toàn vẹn vẫn được kiểm tra.
- Bằng chứng gồm kết quả test, log đã che bí mật, số liệu đo và phiên bản bộ dữ liệu. Chưa chạy hoặc không có test không được ghi là đã đạt.

## **5. TIÊU CHÍ KIỂM THỬ CHẤP NHẬN CHO CÁC LUỒNG BỔ SUNG**

Các kịch bản dưới đây bổ sung việc kiểm thử toàn bộ FR/NFR hiện có, không thay thế các tiêu chí nghiệm thu của Charter/SOW.

| Mã | Kịch bản | Kết quả bắt buộc |
| --- | --- | --- |
| AC-01 | Thanh toán hợp lệ trước hạn cho đơn nhiều buổi | Xác nhận toàn bộ danh sách, mỗi buổi một QR; tổng tiền không đổi. |
| AC-02 | Hai khách/POS đồng thời giữ cùng slot | Chỉ một bên thành công; bên còn lại không giữ được phần dư của đơn. |
| AC-03 | Có xung đột mới sau khi quét lịch định kỳ | Hoàn tác phần giữ tạm; hiển thị xung đột và yêu cầu khách xác nhận lại danh sách/tổng tiền. |
| AC-04 | Hết 10 phút, không có xác nhận tiền hợp lệ | Đơn hết hạn, giải phóng slot, đồng bộ realtime; tải lại trang không gia hạn. |
| AC-05 | Thanh toán được xác nhận tại/sau hạn, sân còn trống hoặc đã có người khác đặt | Lưu tiền Thành công, tạo đối soát; không phục hồi lịch, không cấp QR, không ảnh hưởng đơn khác. |
| AC-06 | IPN cùng giao dịch gửi lặp hoặc tới đồng thời | Chỉ một lần ghi nhận tác động; phản hồi theo cổng, không nhân doanh thu, vé hoặc hồ sơ hoàn. |
| AC-07 | Hai giao dịch thành công khác nhau cho cùng đơn | Ghi nhận cả hai khoản; khoản xác nhận đầu hợp lệ dùng cho đơn, khoản dư được đối soát. |
| AC-08 | Chữ ký, số tiền, loại tiền, đối tác hoặc mã đơn không hợp lệ | Không xác nhận lịch; ghi nhận lỗi, không tin kết quả hiển thị trên trình duyệt. |
| AC-09 | Tra mã vé hoặc nhập token QR trước cửa sổ, đúng cửa sổ, đúng giờ kết thúc, sai cơ sở và sau hủy | Chỉ buổi hợp lệ trong cửa sổ được check-in; đúng giờ kết thúc phải bị từ chối. |
| AC-10 | Quét lại hoặc hai nhân viên quét đồng thời | Chỉ một check-in; hiển thị thời điểm đã nhận sân, có nhật ký. |
| AC-11 | Hủy một buổi định kỳ sau khi bảng giá/chính sách thay đổi | Dùng giá và chính sách đã chốt; khi duyệt chỉ hủy buổi đó, vô hiệu QR, giải phóng slot và theo dõi hoàn riêng. |
| AC-12 | Outbox/worker gián đoạn sau commit | Sau khôi phục vẫn gửi được sự kiện chờ; retry không tạo thêm tác động tài chính/vé. |
| AC-13 | Xác nhận thanh toán và hết hạn chạy đồng thời | Chỉ một kết quả lịch hợp lệ theo thời gian server và kiểm tra transaction; không mất tiền ghi nhận, không trùng lịch. |
| AC-14 | Redis mất khóa hoặc bỏ sót sự kiện TTL | MySQL vẫn ngăn xác nhận trùng; tác vụ phục hồi xử lý đơn hết hạn và cập nhật lịch. |
| AC-15 | Hoàn tiền hoặc phân bổ tiền sang đơn mới được gửi lặp/đồng thời | Không hoàn hoặc dùng cùng phần tiền hai lần; tổng phân bổ/hoàn không vượt tiền thực nhận. |
| AC-16 | Buổi hết giờ đã check-in/chưa check-in | Lần lượt chuyển Hoàn thành/Không đến; không tự kéo dài giờ hay hoàn tiền. |
| AC-17 | Customer đăng ký cơ sở; Admin duyệt/từ chối, gửi lặp hoặc hai Admin xử lý đồng thời | Chỉ một quyết định và một cơ sở/chủ chính khi duyệt; từ chối có lý do; cơ sở chưa duyệt không công khai. |
| AC-18 | Chủ sân cấu hình, công khai và phân công nhân viên ở nhiều cơ sở | Chỉ cơ sở đã duyệt và đủ cấu hình mới tìm/đặt được; quyền nhân viên giới hạn đúng cơ sở; chủ sân khác không xem dữ liệu. |
| AC-19 | Nhân viên nhập mã vé trên web, đối chiếu và bấm xác nhận khi không có camera | Check-in đúng buổi một lần, lưu người/thời điểm/cách xác nhận; khách không tự xác nhận và mã đơn nhiều buổi không chọn nhầm buổi. |
| AC-20 | Chủ hai cơ sở đổi cơ sở; nhân viên A sửa URL sang B; nhân viên bị thu hồi quyền | Dashboard tách lịch/đơn/khách theo cơ sở, API từ chối truy cập chéo và áp dụng quyền mới ngay. |
| AC-21 | Walk-in không có tài khoản nhận vé tại quầy; hủy và ghi hoàn theo nguồn thu | Khách nhận đúng mã buổi; hoàn qua cổng chung do Admin ghi, hoàn tiền mặt POS do cơ sở có quyền tài chính ghi; dòng tiền truy vết được. |

## **6. YÊU CẦU GIAO DIỆN & TÍCH HỢP NGOÀI**

### **6.1. Nhóm Màn Hình Bắt Buộc**

| Nhóm người dùng | Màn hình | Thông tin/thao tác chính |
| --- | --- | --- |
| Khách vãng lai | Tìm kiếm, chi tiết cơ sở, lịch sân | Từ khóa/bộ lọc, địa chỉ/bản đồ, chú giải lịch, ngày xem; yêu cầu đăng nhập khi đặt. |
| Mọi tài khoản | Đăng ký, đăng nhập, hồ sơ | Trường dữ liệu có nhãn, email OTP, bộ chọn tỉnh/thành và xã/phường, ngày sinh, địa chỉ chi tiết, biểu tượng tài khoản trên thanh điều hướng; hồ sơ thiếu phải hoàn thiện trước khi vào nghiệp vụ. |
| Người đăng ký chủ sân | Đăng ký cơ sở, theo dõi hồ sơ | Tên/địa chỉ/liên hệ/vị trí, trạng thái duyệt và lý do từ chối. |
| Customer | Báo giá và đặt vãng lai/định kỳ | Danh sách buổi, ngày xung đột, sân thay thế, từng thành phần giá, chính sách hủy. |
| Customer | Thanh toán và kết quả | Cổng, số tiền, hạn giữ, countdown theo server, hủy đơn chờ, trạng thái đang kiểm tra/xác nhận/cần đối soát. |
| Customer | Đơn của tôi, chi tiết, QR, yêu cầu hủy | Trạng thái riêng lịch/tiền, vé từng buổi, khoản hoàn và lịch sử xử lý. |
| Staff/Owner | Lịch vận hành và POS | Bộ lọc cơ sở/ngày, đơn walk-in, tiền mặt/QR, nối giờ bổ sung, hủy khẩn cấp. |
| Staff/Owner | Dashboard cơ sở và đơn/khách | Bộ chọn cơ sở được phép, lịch, đơn và liên hệ khách chỉ từ các đơn tại cơ sở; trạng thái rỗng và lỗi quyền rõ ràng. |
| Staff/Owner | Check-in trên web | Nhập mã vé/mã đơn là luồng chính; đối chiếu khách và bấm xác nhận; camera QR là cách nhập mã tùy chọn. |
| Owner | Cơ sở của tôi, công khai, phân công nhân viên | Cấu hình bắt buộc, trạng thái duyệt/công khai và quyền theo từng cơ sở. |
| Người có quyền cấu hình | Sân, bảo trì, giá, dịch vụ | Dữ liệu hợp lệ, kiểm tra xung đột, preview bảng giá và nhật ký. |
| Người có quyền báo cáo | Thu/hoàn, giá trị đặt, lấp đầy | Kỳ đo, nguồn tiền, chi tiết đối soát và thời điểm cập nhật. |
| Người có quyền đối soát | Danh sách hồ sơ và xử lý | Cơ sở xem/duyệt phần nghiệp vụ; Admin nền tảng xác nhận đã hoàn từ tài khoản cổng chung, có bằng chứng và audit. |
| Admin | Duyệt cơ sở, tài khoản, phân quyền, nhật ký | Hồ sơ chờ, quyết định/lý do, vai trò/phạm vi và chuỗi tham chiếu nghiệp vụ. |

Mọi màn hình phải có trạng thái tải, rỗng, lỗi và thành công rõ ràng. Nút xử lý tiền phải chống bấm lặp ở giao diện nhưng backend vẫn chịu trách nhiệm chống trùng. Không dùng màu làm phương tiện duy nhất biểu đạt trạng thái. Trên mobile, lịch được cuộn/đổi vùng xem nhưng vẫn giữ nhãn sân/giờ để tránh chọn nhầm. Không hiển thị “Đặt thành công” trước khi backend xác nhận lịch.

### **6.2. Giao Tiếp Frontend–Backend**

- REST API qua HTTPS, dữ liệu JSON UTF-8; phản hồi lỗi có mã máy đọc được, thông báo tiếng Việt, trường dữ liệu liên quan và mã tham chiếu hỗ trợ. Lỗi xung đột lịch phải trả danh sách slot/buổi liên quan, không chỉ lỗi nội bộ chung.
- Các API tài nguyên phải phân biệt chưa xác thực, không đủ quyền, không tìm thấy, dữ liệu sai, xung đột và lỗi phụ thuộc. Không trả stack trace hoặc cấu hình bí mật cho client.
- Các thao tác tạo đơn, ghi thu tiền mặt, xác nhận hoàn và phân bổ tiền cần mã yêu cầu chống gửi lặp. Cùng mã/cùng nội dung trả lại kết quả đã ghi nhận; dùng lại mã với nội dung khác bị từ chối.
- Ngày giờ truyền có định dạng nhất quán kèm múi giờ/offset hoặc UTC; backend chuyển đúng giờ cơ sở khi xác định ngày lễ, ngày chơi và chính sách.
- Tên endpoint, DTO, mã lỗi chi tiết và cấu trúc sự kiện sẽ được mô tả trong API contract/SDD; các tài liệu này không được thay đổi quy tắc nghiệp vụ SRS.

### **6.3. WebSocket**

- Kết nối WSS; phòng sự kiện theo cơ sở và ngày lịch, có phân quyền riêng cho sự kiện chứa thông tin vận hành.
- Sự kiện thay đổi slot tối thiểu có mã sự kiện/phiên bản, cơ sở, sân, ngày/khoảng giờ, trạng thái mới và thời điểm server. Không broadcast tên/số điện thoại người giữ cho khách khác.
- Frontend bỏ qua sự kiện trùng/cũ, tải lại ảnh chụp sau reconnect hoặc khi phát hiện thiếu phiên bản. Backend là nguồn trạng thái; mất kết nối không cho client tự xác nhận slot còn trống.
- Các sự kiện sau commit gồm giữ, giải phóng/hết hạn, xác nhận đặt, hủy và bảo trì. Lỗi gửi realtime được retry nhưng không rollback nghiệp vụ đã commit.

### **6.4. VNPay & MoMo**

- Mỗi môi trường có cấu hình riêng: đối tác, khóa ký, endpoint khởi tạo/truy vấn, IPN và Return URL. Nghiệm thu đồ án dùng Sandbox; hỗ trợ cấu hình Production không đồng nghĩa đã được cổng cấp quyền vận hành thật.
- IPN phải có HTTPS endpoint để máy chủ cổng gọi được. Không dùng localhost làm callback cho thử nghiệm tích hợp ngoài máy; cấu hình URL công khai phù hợp và quyền truy cập mạng cần thiết.
- Ký/xác minh đúng thứ tự trường và encoding theo phiên bản API cổng được chọn; VNPay HMAC-SHA512, MoMo HMAC-SHA256. Không tự áp dụng chung một cách ký cho cả hai.
- Phản hồi IPN theo mã và nội dung giao thức chính thức; mọi tác động tiền qua cùng bộ xử lý, bất kể nguồn IPN, Return-triggered query hay tác vụ định kỳ.
- Retry/timeout truy vấn có giới hạn và backoff theo hướng dẫn cổng; không giả lập thành công khi cổng không phản hồi. Lưu trạng thái chưa rõ kết quả để đối soát.

### **6.5. Bản Đồ, Email/Zalo & Thiết Bị Quét**

- Bản đồ dùng Google Maps hoặc Leaflet theo cấu hình chọn; có thể hiển thị vị trí từ tọa độ cơ sở. Tính tuyến đường/khoảng cách đường đi cần dịch vụ routing tương ứng, không coi Leaflet tự cung cấp chức năng đó.
- Khi dịch vụ bản đồ không khả dụng, chức năng tìm/đặt vẫn hoạt động với địa chỉ dạng chữ. Thu thập vị trí người dùng cần sự cho phép của trình duyệt và không là điều kiện bắt buộc đặt sân.
- Thông báo tích hợp ít nhất một kênh khả dụng theo cấu hình nghiệm thu. Email/Zalo có giới hạn và điều kiện tài khoản riêng; không tuyên bố đã tích hợp cả hai nếu chỉ kiểm chứng một kênh. Vé trong tài khoản là phương án truy cập độc lập.
- Check-in chính dùng nhập mã vé/mã đơn trên web và nhân viên xác nhận sau khi đối chiếu khách. Camera trình duyệt/đầu đọc chỉ hỗ trợ nhập token QR; yêu cầu HTTPS/quyền camera tùy thiết bị. Không có camera vẫn thực hiện được đầy đủ luồng check-in.

## **7. QUY TẮC NGHIỆP VỤ & DỮ LIỆU DÙNG CHUNG**

### **7.1. Thời Gian & Quyền Sở Hữu Lịch**

- **BR-TIME-01:** Giờ nghiệp vụ là Asia/Ho_Chi_Minh (UTC+07:00). Nguồn thời gian quyết định nằm ở server; lưu và chuyển đổi nhất quán, không lấy đồng hồ thiết bị khách để gia hạn.
- **BR-TIME-02:** Khoảng buổi/slot dùng [bắt đầu, kết thúc). Buổi 18:00–19:00 và 19:00–20:00 trên cùng sân không trùng; bất kỳ phần giao nhau có độ dài dương phải bị kiểm tra xung đột.
- **BR-TIME-03:** Lưới giá/khóa chuẩn hóa theo 30 phút; hiển thị 60 phút là nhóm hai block 30 phút và phải kiểm tra khả dụng cả hai. Buổi dài hơn được ghép từ các block liên tiếp theo mốc 30 phút. Không cho slot bắt đầu trong quá khứ; ngày tương lai vẫn chịu giờ hoạt động/bảo trì.
- **BR-HOLD-01:** Hạn giữ 10 phút chung cho đơn, không tăng khi refresh, đổi cổng, gửi lại yêu cầu hoặc truy vấn kết quả. Tại mốc hạn, xử lý thanh toán mới không còn đủ điều kiện xác nhận dù worker chưa chạy.
- **BR-HOLD-02:** Redis hỗ trợ hiệu năng; MySQL quyết định quyền cuối cùng. Ràng buộc/transaction phải chống chồng lấn theo sân và slot chuẩn hóa cho mọi kênh.
- **BR-HOLD-03:** Mỗi tài khoản/số điện thoại có tối đa hai đơn Chờ thanh toán còn hiệu lực. Kiểm tra đồng thời bằng backend; không chỉ đếm trên giao diện. Tần suất API và giới hạn số đơn là hai biện pháp riêng.
- **BR-HOLD-04:** Giải phóng do hủy/hết hạn chỉ tác động quyền của đúng đơn. Không xóa lịch đã được đơn khác giữ hoặc xác nhận; không đợi Redis TTL để biết đơn đã hết hạn.

### **7.2. Giá, Phụ Thu & Hoàn Tiền**

- **BR-PRICE-01:** Tiền dùng VND nguyên; không tính bằng số thực thiếu kiểm soát. Lưu tiền ở kiểu nguyên/decimal phù hợp. Khi chuyển VNPay nhân 100 ở lớp tích hợp; không nhân hệ số đó trong hóa đơn nội bộ.
- **BR-PRICE-02:** Giá cơ sở xác định theo sân, ngày hiệu lực, thứ và khung giờ của từng block 30 phút. Không đủ quy tắc giá thì không mở bán block đó.
- **BR-PRICE-03:** Với phụ thu, ngày lễ được ưu tiên hơn cuối tuần; ngày vừa lễ vừa cuối tuần chỉ áp dụng phụ thu lễ, không cộng hai lần. Mỗi loại ngày chọn một cách phụ thu (% hoặc số tiền trên block), không tự dùng cả hai nếu chưa có quy tắc rõ.
- **BR-PRICE-04:** Giá block = giá cơ sở + phụ thu áp dụng. Nếu phụ thu %, tính trên giá cơ sở của block. Làm tròn thành VND gần nhất tại từng block (phần lẻ từ 0,5 trở lên làm tròn lên); giá buổi bằng tổng block đã làm tròn.
- **BR-PRICE-05:** Tổng đơn = tổng giá buổi + tổng tiền dịch vụ. Chốt snapshot giá, phụ thu và chính sách hủy khi giữ thành công; phiên bản giá sau không hồi tố. Báo giá trước khi giữ chưa phải quyền giữ hoặc cam kết giá.
- **BR-REFUND-01:** Hoàn buổi tự nguyện = giá thực trả của buổi × tỷ lệ hoàn trong chính sách đã chốt, làm tròn VND và không vượt phần tiền đủ điều kiện chưa hoàn/chưa phân bổ. Tiền dịch vụ tách riêng, không tự hoàn theo buổi; nhân viên đối soát phần chưa sử dụng nếu có.
- **BR-REFUND-02:** Chỉ duyệt hủy tự nguyện khi buổi chưa bắt đầu/chưa check-in và đáp ứng ngưỡng báo trước. Hủy do cơ sở không thể cung cấp sân phải ghi nhận nguyên nhân riêng và hoàn toàn bộ phần giá buổi chưa cung cấp; không áp mức phạt hủy tự nguyện cho khách.
- **BR-REFUND-03:** Duyệt hủy, thực chi hoàn và ghi nhận hoàn là ba mốc riêng. Chưa xác minh đã chuyển tiền thì không hiển thị Đã hoàn. Mọi khoản tiền có thể được đối chiếu từ giao dịch gốc tới phần đã dùng/hoàn/còn chờ.

### **7.3. Trạng Thái & Chuyển Trạng Thái**

| Đối tượng và trạng thái nguồn | Sự kiện/điều kiện | Trạng thái đích và tác động |
| --- | --- | --- |
| Đơn Chờ thanh toán | Xác nhận tiền hợp lệ trước hạn, còn đủ slot | Đã xác nhận; toàn bộ buổi Đã đặt, cấp QR sau commit. |
| Đơn Chờ thanh toán | Đến hạn, chưa có xác nhận hợp lệ | Hết hạn; giải phóng quyền giữ. |
| Đơn Chờ thanh toán | Khách chủ động hủy trước xác nhận | Đã hủy; giải phóng quyền giữ. |
| Đơn Hết hạn/Đã hủy | Giao dịch thành công mới được xác thực | Giữ nguyên trạng thái lịch; ghi tiền và mở hồ sơ đối soát. |
| Đơn Đã xác nhận | Một số buổi được duyệt hủy | Giữ Đã xác nhận nếu còn buổi chưa kết thúc; cập nhật số buổi đã hủy và khoản hoàn. |
| Buổi Đã đặt | Quét hợp lệ trong cửa sổ | Đã check-in; lưu nhân viên/thời điểm. |
| Buổi Đã đặt | Duyệt hủy hợp lệ | Đã hủy; thu hồi QR, giải phóng slot, tạo nghĩa vụ hoàn nếu có. |
| Buổi Đã check-in | Đến giờ kết thúc | Hoàn thành; không gia hạn. |
| Buổi Đã đặt | Đến giờ kết thúc, chưa check-in | Không đến; không tự hoàn. |
| Đơn Đã xác nhận | Mọi buổi kết thúc, có buổi Hoàn thành/Không đến | Hoàn thành, độc lập trạng thái khoản hoàn. |
| Đơn Đã xác nhận | Tất cả buổi Đã hủy | Đã hủy, khoản hoàn tiếp tục theo dõi riêng. |
| Hồ sơ cơ sở Chờ duyệt | Admin chấp thuận | Đã duyệt; tạo cơ sở chưa công khai và gán chủ chính cho người nộp. |
| Hồ sơ cơ sở Chờ duyệt | Admin từ chối có lý do | Từ chối; không tạo quyền chủ sân. |
| Cơ sở đã duyệt, Chưa công khai | Chủ sân hoàn tất cấu hình và chọn Công khai | Công khai; xuất hiện trong tìm kiếm và mở bán các block có giá hợp lệ. |
| Hồ sơ Cần xử lý | Khách chọn hoàn và nhân viên xác nhận nghĩa vụ | Chờ hoàn. |
| Hồ sơ Chờ hoàn | Xác minh đã hoàn và ghi đủ tham chiếu | Đã hoàn. |
| Hồ sơ Cần xử lý | Phân bổ tiền thành công sang đơn mới hợp lệ | Đã xử lý bằng đơn mới; liên kết tiền gốc và đơn mới. |

Không cho client tự ghi trạng thái. Chuyển trạng thái phải kiểm tra phiên bản/điều kiện hiện tại và ghi nhật ký; gửi lại sự kiện không được tạo chuyển trạng thái thứ hai. Buổi đã check-in không được hủy tự nguyện; sự cố cơ sở sau check-in cần hồ sơ xử lý vận hành riêng và không tự xóa lịch sử nhận sân.

### **7.4. Dữ Liệu Nghiệp Vụ Tối Thiểu**

Đây là yêu cầu thông tin, không bắt buộc tên bảng hoặc thiết kế vật lý; ERD/SDD phải thể hiện các quan hệ và ràng buộc tương đương.

| Thực thể | Dữ liệu cần lưu | Quan hệ/ràng buộc chính |
| --- | --- | --- |
| Tài khoản | Định danh, tên, ngày sinh, điện thoại, email đã xác minh, mã/tên tỉnh và xã, địa chỉ chi tiết, password hash, trạng thái, vai trò | Liên hệ đăng nhập duy nhất; không lưu mật khẩu rõ; mã xã phải thuộc mã tỉnh. |
| Phiên | Tài khoản, định danh Refresh Token đã bảo vệ, hạn, trạng thái thu hồi | Thu hồi được; không xuất token bí mật trong log. |
| Phạm vi nhân viên | Tài khoản, cơ sở, quyền tác vụ | Kiểm tra tại backend cho mỗi tài nguyên. |
| Liên hệ khách tại cơ sở | Họ tên/số liên hệ lấy từ đơn của cơ sở, lịch sử đặt và nhận sân tại cơ sở đó | Không tạo quyền đọc toàn bộ hồ sơ tài khoản hoặc đơn ở cơ sở khác. |
| Hồ sơ đăng ký cơ sở | Người nộp, tên/địa chỉ/liên hệ/vị trí/mô tả, trạng thái, người và thời điểm duyệt, lý do từ chối | Một hồ sơ được xử lý một lần; không tự cấp quyền hay công khai. |
| Cơ sở | Tên, địa chỉ, tọa độ, liên hệ, tiện ích, giờ hoạt động, trạng thái duyệt/công khai, chủ chính | Một cơ sở là một địa điểm, có nhiều sân con; một chủ có thể quản lý nhiều cơ sở. |
| Sân | Cơ sở, tên, chất liệu/mô tả, trạng thái | Không xóa lịch sử đã tham chiếu. |
| Bảo trì | Sân, khoảng thời gian, lý do, người tạo | Không đè quyền đặt/giữ hợp lệ. |
| Quy tắc giá/chính sách | Sân/phạm vi, hiệu lực, ngày/khung giờ, giá, phụ thu, ngưỡng và tỷ lệ hoàn | Xác định được giá mỗi block; có phiên bản. |
| Dịch vụ | Cơ sở, tên, đơn vị, giá, trạng thái | Đơn lưu tên/giá chốt, không phụ thuộc giá hiện tại. |
| Đơn | Mã, Customer hoặc liên hệ walk-in, cơ sở, nguồn online/POS, tổng tiền, trạng thái, hạn giữ | Tổng khớp buổi/dịch vụ; không tự phục hồi sau hết hạn. |
| Buổi | Đơn, sân, ngày/giờ, giá và policy snapshot, trạng thái | Một khoảng liên tục; QR/check-in riêng. |
| Quyền sở hữu slot | Sân, block chuẩn hóa, đơn/buổi, trạng thái, hạn | Không có hai quyền còn hiệu lực trên cùng sân/block. |
| Chi tiết giá/dịch vụ | Buổi/đơn, block, giá, phụ thu hoặc dịch vụ/số lượng | Tính lại và đối soát được bảng kê. |
| Lần thử thanh toán | Đơn, cổng, mã tham chiếu, tiền, thời điểm, trạng thái | Mã tham chiếu duy nhất theo tích hợp. |
| Giao dịch | Cổng, mã giao dịch, lần thử/đơn, tiền, loại tiền, kết quả, thời gian cổng/backend | Duy nhất cổng + mã giao dịch; không đếm lại IPN. |
| Vé QR/check-in | Buổi, mã vé tra cứu, token QR được bảo vệ, trạng thái vé, giờ/người/cách check-in | Chỉ một vé hiện hành và một lần check-in hiệu lực mỗi buổi; mã tra cứu không tự cho phép xác nhận. Luồng nhập mã thông thường không bắt buộc lý do ngoại lệ. |
| Yêu cầu hủy | Buổi, người/lý do yêu cầu, trạng thái, người/thời điểm duyệt | Không sinh nghĩa vụ hoàn trùng. |
| Đối soát/hoàn/phân bổ | Giao dịch gốc, lý do, tiền, trạng thái, tham chiếu, đơn mới nếu có | Không hoàn/dùng quá số dư; truy vết đầy đủ. |
| Outbox/thông báo | Sự kiện, nghiệp vụ gốc, trạng thái gửi, số lần thử, lỗi an toàn | Tạo nguyên tử cùng nghiệp vụ, retry không tạo thêm nghiệp vụ. |
| Audit log | Người thực hiện, hành động, mục tiêu, thời điểm, lý do, tham chiếu thay đổi | Không cho sửa/xóa từ UI thường; che bí mật. |

### **7.5. Ma Trận Quyền Tối Thiểu**

| Tác vụ | Khách chưa đăng nhập | Customer | Staff/Owner | System Admin |
| --- | --- | --- | --- | --- |
| Tìm cơ sở, xem lịch công khai | Có | Có | Có | Có |
| Gửi/xem hồ sơ đăng ký cơ sở | Yêu cầu đăng nhập | Hồ sơ của mình | Hồ sơ của mình nếu có | Xem/xử lý theo FR-ADMIN-03 |
| Đặt online, xem vé/hủy tự nguyện | Yêu cầu đăng nhập | Đơn của mình | Theo vai trò Customer nếu có | Không mặc nhiên thao tác thay khách |
| POS, check-in, hủy vận hành | Không | Không | Đúng cơ sở và quyền tác vụ | Cần cấp quyền vận hành cơ sở tương ứng |
| Sửa sân/giá/dịch vụ, báo cáo | Không | Không | Đúng cơ sở và quyền tác vụ | Theo quyền quản trị được cấp |
| Xem đơn/liên hệ khách ở dashboard | Không | Chỉ đơn của mình | Đơn tại đúng cơ sở và quyền xem đơn | Không mặc nhiên xem thay chủ sân |
| Công khai cơ sở, phân công nhân viên | Không | Không | Chủ sân tại đúng cơ sở đã duyệt | Quản trị/chuyển quyền có nhật ký |
| Duyệt hủy, xem đối soát | Không | Xem hồ sơ của mình | Đúng cơ sở và quyền tác vụ | Theo quyền quản trị |
| Xác nhận hoàn tiền từ cổng chung | Không | Không | Không | Admin có quyền tài chính, có tham chiếu thực chi |
| Xác nhận hoàn tiền mặt POS | Không | Không | Đúng cơ sở và quyền tài chính, có tham chiếu thực chi | Xem nhật ký theo quyền |
| Quản lý tài khoản, vai trò, nhật ký hệ thống | Không | Không | Chỉ phạm vi được cấp | Có theo FR-ADMIN |

Mọi quyền phải được kiểm tra trên API và kết nối/sự kiện nhạy cảm; UI ẩn nút không đủ. Tài khoản nhiều vai trò phải dùng đúng phạm vi, không suy ra quyền tài chính từ quyền check-in.

### **7.6. Các Quy Ước Chi Tiết Bổ Sung Để Triển Khai**

Các quy ước dưới đây cụ thể hóa các chỗ tài liệu gốc chưa định lượng; cần được nhóm rà soát khi sign-off bản SRS này. Chúng không làm thay đổi các phương án đã chốt về QR theo buổi, TTL 10 phút, thanh toán muộn, IPN và đặt định kỳ.

- Đăng ký thường bắt buộc họ tên, số điện thoại, ngày sinh, email và địa chỉ ba phần: tỉnh/thành, xã/phường, số nhà/đường; không gửi OTP SMS. Xác minh đăng ký, thêm/đổi email và quên mật khẩu dùng OTP email gồm 6 chữ số, hết hạn sau 5 phút, tối đa 5 lần nhập sai, giới hạn gửi lại theo email/IP; mã chỉ lưu dạng băm. Kênh gửi thật phải được cấu hình trước khi công bố là hoạt động. Môi trường phát triển có thể trả mã thử nghiệm qua cơ chế riêng chỉ trên localhost để kiểm thử, gắn nhãn rõ, không bật trong production.
- Google dùng Client ID web do nhóm sở hữu và xác minh ID token ở backend; khóa liên kết theo Google `sub`, không theo email đơn thuần. Tài khoản email cũ phải xác minh email trước khi liên kết Google nếu chưa có bằng chứng xác minh. Google không cung cấp số điện thoại, ngày sinh và địa chỉ; khách phải bổ sung trước khi dùng nghiệp vụ. Tài khoản Admin/nhân viên cũ thiếu email phải xác minh email trên trang hồ sơ, vẫn được đăng nhập để thực hiện bước này.
- Mật khẩu đề xuất 8–128 ký tự, cho phép ký tự Unicode và khoảng trắng; dùng Argon2id để không gặp cắt ngắn đầu vào của một số triển khai BCrypt. Nếu chọn BCrypt phải có quy tắc byte đầu vào phù hợp được ghi trong SDD, không cắt âm thầm.
- Access Token đề xuất 15 phút, Refresh Token 7 ngày; làm mới dùng rotation và thu hồi phiên cũ. Backend kiểm tra trạng thái tài khoản/quyền thực tế cho yêu cầu bảo vệ; logout thu hồi phiên và từ chối tiếp tục dùng phiên tương ứng, không chờ hết hạn token mới áp dụng khóa tài khoản.
- Ưu tiên phụ thu lễ so với cuối tuần, làm tròn từng block và quy tắc mẫu số lấp đầy tại 7.2/FR-MGMT-04 là lựa chọn thống nhất của bản này; không triển khai mỗi nơi một công thức.
- Chưa đặt giới hạn tối đa số tháng của đơn định kỳ trong SRS. Giới hạn kỹ thuật kích thước yêu cầu và thời gian xử lý phải được xác định bằng kiểm thử; ít nhất phải hỗ trợ ví dụ lịch 3 tháng đã cam kết mà không giữ/thu tiền một phần.
- Cấu hình production, Zalo và dịch vụ bản đồ/routing phụ thuộc quyền truy cập thực tế. Khi nghiệm thu cần công bố kênh/provider được chọn và bằng chứng tích hợp, không đánh đồng một màn hình mock với dịch vụ đã hoạt động.
- Duyệt hồ sơ cơ sở là bước vận hành thủ công của đồ án, không đại diện cho xác minh pháp lý chủ sở hữu. Trạng thái duyệt và công khai là hai điều kiện độc lập; quyền Chủ sân gắn với cơ sở, không phát sinh từ đăng ký tài khoản thông thường.
- Check-in là việc nhân viên tại quầy đối chiếu khách và xác nhận nhận sân trên web. Mã vé/mã đơn hỗ trợ tra cứu; chỉ phiên nhân viên đúng quyền và thao tác xác nhận mới chuyển trạng thái. Việc này không chứng minh khách thi đấu trong toàn bộ thời lượng.
- Chủ sân thêm nhân viên bằng số điện thoại của tài khoản đã đăng ký, chỉ tại cơ sở mình sở hữu; không cần luồng mời email trong MVP. Quyền được kiểm tra lại ở mỗi API, không chỉ khi đăng nhập.
- Một đơn chỉ thuộc một cơ sở. Dữ liệu liên hệ khách ở dashboard được lấy từ đơn của cơ sở; tài khoản đặt nhiều nơi không khiến chủ sân này nhìn thấy lịch đặt ở nơi khác.
- Phân quyền hoàn tiền theo nguồn tiền: Admin nền tảng ghi nhận khoản hoàn từ VNPay/MoMo chung; cơ sở có quyền tài chính ghi nhận tiền mặt POS đã thực hoàn tại quầy. Cả hai phải có bằng chứng và không hoàn quá tiền thực nhận.

## **8. TRUY VẾT YÊU CẦU & KỊCH BẢN NGHIỆM THU ĐẦY ĐỦ**

### **8.1. Ma Trận Truy Vết Chức Năng**

| Yêu cầu | Kiểm thử phải có | Kết quả nghiệm thu |
| --- | --- | --- |
| FR-CUST-01 | Thiếu trường đăng ký; ngày sinh/địa chỉ sai; OTP email đúng/sai/hết hạn/dùng lại; không gửi SMS; Google token hợp lệ/giả/thiếu cấu hình; tài khoản cũ/Admin bổ sung hồ sơ và xác minh email; đăng nhập email/số điện thoại; đặt lại mật khẩu; refresh/logout; truy cập hồ sơ người khác | Chỉ email xác minh hoặc Google hợp lệ tạo tài khoản; mọi tài khoản thiếu hồ sơ chưa được vào nghiệp vụ; trang hồ sơ và xác minh vẫn dùng được; quyền và phiên đúng, bí mật không lộ. |
| FR-CUST-02 | Kết hợp bộ lọc, kết quả rỗng, định vị bị từ chối, bản đồ lỗi | Danh sách đúng, tìm/đặt vẫn hoạt động khi bản đồ lỗi. |
| FR-CUST-03 | Lịch trống/đã đặt/bảo trì, hai trình duyệt, reconnect, sự kiện trùng/cũ | Ma trận đúng, không lộ người giữ và không hồi trạng thái cũ. |
| FR-CUST-04 | Giá qua cao điểm/lễ, khoảng rời rạc, sửa giá client, thiếu giá, xung đột | Bảng kê chính xác, chốt đúng danh sách và không thu phần không xác nhận. |
| FR-CUST-05 | Sinh lịch qua tháng, xung đột, sân thay thế, bỏ ngày, cạnh tranh lúc giữ | Danh sách minh bạch; toàn bộ hoặc không giữ; tối thiểu ví dụ 3 tháng. |
| FR-CUST-06 | TTL/refresh, hủy, đa slot, cạnh tranh, Redis lỗi, worker bỏ sót | Không giữ trùng; không gia hạn trái phép; phục hồi được trạng thái. |
| FR-CUST-07 | Sandbox VNPay/MoMo, Return URL giả, timeout, sai chữ ký/tiền/loại tiền | Chỉ dữ liệu xác thực đủ điều kiện mới xác nhận lịch. |
| FR-CUST-08 | Hủy một buổi/cả đơn, đúng ngưỡng, request lặp, policy thay đổi | Chỉ hủy buổi hợp lệ, khoản hoàn đúng và không trùng. |
| FR-CUST-09 | N buổi/N vé, thu hồi, gửi lại, notification lỗi | Vé theo buổi, không thêm vé hiệu lực hoặc mất vé đã xác nhận. |
| FR-CUST-10 | Muộn khi sân trống/đã đặt, hủy trước IPN, IPN lặp sau xác nhận đúng hạn | Không phục hồi đơn; tiền ghi nhận đầy đủ, hồ sơ không nhân đôi. |
| FR-MGMT-01 | Tiền mặt/QR, bấm lặp, cạnh tranh online, nối giờ, sai cơ sở | Thu và lịch đồng nhất, không đè buổi khác. |
| FR-MGMT-02 | CRUD/ngừng sân, bảo trì giao đơn, dịch vụ đổi giá | Không mất lịch sử/đè lịch; giá đơn cũ không đổi. |
| FR-MGMT-03 | Giá thiếu/chồng lấn, phụ thu lễ+cuối tuần, xem trước, sửa policy | Công thức thống nhất, không mặc định slot thiếu giá thành miễn phí. |
| FR-MGMT-04 | Đơn định kỳ, IPN lặp/dư/muộn, hoàn qua kỳ, mẫu số 0 | Tổng có thể đối soát; tách ngày thu và ngày chơi. |
| FR-MGMT-05 | Nhập mã trên web không camera, đối chiếu rồi xác nhận; các mốc -15 phút/bắt đầu/kết thúc, xác nhận lặp/đồng thời/sai cơ sở | Chỉ nhân viên đúng cơ sở xác nhận một lần cho đúng buổi và có audit. |
| FR-MGMT-06 | Hoàn/phân bổ lặp hoặc đồng thời, đơn mới hết hạn, sai số tiền | Không dùng/hoàn tiền hai lần; hồ sơ có căn cứ hoàn tất. |
| FR-MGMT-07 | Nộp hồ sơ hợp lệ/thiếu dữ liệu/gửi lặp, theo dõi kết quả, nhiều cơ sở | Hồ sơ đúng người nộp, không tự cấp quyền hay xuất hiện trong tìm kiếm. |
| FR-MGMT-08 | Cấu hình đủ/thiếu, công khai/ẩn, phân công/thu hồi nhân viên, truy cập chéo chủ sân | Chỉ cơ sở đã duyệt và đủ cấu hình được công khai; quyền đúng cơ sở. |
| FR-MGMT-09 | Chủ nhiều cơ sở, nhân viên một cơ sở, đổi cơ sở, sửa URL và thu hồi quyền | Dashboard và API chỉ trả lịch/đơn/liên hệ khách trong phạm vi được cấp. |
| FR-PAY-01 | IPN lặp, giao dịch khác cùng đơn, crash trước/sau commit, outbox restart | Một tác động mỗi giao dịch và phục hồi không nhân tiền/vé. |
| FR-ADMIN-01 | Gán quyền, khóa, tự nâng quyền, Admin cuối cùng | Phân quyền server đúng, không mất tài khoản quản trị cuối. |
| FR-ADMIN-02 | Sửa giờ/ngừng công khai có đơn tương lai, tìm audit, che bí mật | Không âm thầm hủy lịch; truy vết được mà không lộ secret. |
| FR-ADMIN-03 | Duyệt/từ chối có lý do, bấm lặp/đồng thời, kiểm tra cơ sở chưa công khai | Một quyết định tạo tối đa một cơ sở và một chủ chính; không tự công khai. |
| FR-NOTI-01 | Email/Zalo lỗi, retry, gửi lại ngoài quyền | Nghiệp vụ gốc giữ nguyên, thông báo đúng người và có trạng thái. |

### **8.2. Kịch Bản Nghiệm Thu Xuyên Suốt**

1. **Khách vãng lai thành Customer:** Tìm cơ sở theo ngày/khoảng giá → xem lịch → đăng ký/đăng nhập → chọn buổi → kiểm tra bảng kê → giữ chỗ → thanh toán sandbox → nhận vé trong tài khoản → nhân viên đúng cơ sở nhập mã và xác nhận nhận sân trên web → buổi hoàn thành.
2. **Đặt định kỳ có xung đột:** Chọn lịch thứ 2/4/6 trong ba tháng → phát hiện ngày trùng → đổi sân/bỏ ngày → xác nhận danh sách và giá → giữ toàn bộ → thanh toán → mỗi buổi có QR; hủy một buổi đúng policy không ảnh hưởng phần còn lại.
3. **Tranh chấp POS/online:** Hai người đồng thời chọn cùng slot → chỉ một bên giữ được → bên còn lại thấy xung đột; không có hai đơn xác nhận dù yêu cầu được retry.
4. **Hết hạn và tiền đến muộn:** Đơn A hết hạn → khách B đặt cùng slot → IPN A thành công → B giữ nguyên quyền, A không có vé và có hồ sơ tiền → cơ sở ghi nhận phương án khách chọn, Admin nền tảng hoàn thủ công hoặc phân bổ sang đơn mới hợp lệ.
5. **Giao dịch lặp và sự cố worker:** Cổng gửi lại IPN, backend restart sau commit, worker lỗi gửi → số tiền/đơn/vé không nhân đôi; sau khôi phục thông báo còn chờ được tiếp tục.
6. **Vận hành cơ sở:** Nhân viên quản lý sân/bảo trì/giá theo quyền → tạo walk-in tiền mặt → tra mã vé và xác nhận nhận sân trên web → ghi hủy/hoàn khi hợp lệ → chủ sân đối chiếu chi tiết dòng tiền và lấp đầy; tài khoản cơ sở khác không truy cập được.
7. **Chủ sân mới tham gia:** Customer gửi hồ sơ cơ sở → Admin duyệt → người nộp được gán Chủ sân tại cơ sở chưa công khai → cấu hình sân/giờ/giá/chính sách → công khai → khách tìm thấy; nhân viên được phân công chỉ xác nhận check-in tại cơ sở này bằng web.
8. **Hai cách vào website:** Khách đăng ký đủ họ tên/số điện thoại/email/mật khẩu và xác thực email rồi mới đặt sân; khách chọn Google lấy tên/email từ tài khoản Google, thêm số điện thoại còn thiếu rồi mới đặt sân. Quên mật khẩu qua OTP email; không có mã SMS.

### **8.3. Điều Kiện Hoàn Tất Nghiệm Thu**

- Bao phủ các FR trong ma trận bằng test case và bằng chứng chạy; các luồng cốt lõi có kiểm thử tích hợp, không chỉ kiểm tra UI hoặc mock trả thành công.
- Chạy cả hai cổng ở sandbox cho các khả năng cổng hỗ trợ; lỗi do thiếu quyền/cấu hình phải ghi rõ chưa nghiệm thu, không đánh dấu đạt.
- Không còn lỗi Critical/High theo Charter: trùng lịch, tính sai tiền, giả IPN thành công, thất thoát ghi nhận tiền, sai quyền, lỗi hết hạn/không thể check-in hợp lệ chưa được xử lý.
- Tối đa 3 lỗi Medium/Low tại vòng UAT theo Charter và phải khắc phục trước bảo vệ; báo cáo phân biệt pass/fail/skipped/chưa chạy.
- Build, migration, startup, health và các kiểm thử nghiệp vụ được thực hiện trên môi trường nghiệm thu; lưu phiên bản source, dữ liệu mẫu và hướng dẫn tái hiện.
- NFR được đo theo mục 4.6; không suy ra khả năng chống trùng từ việc trang tải được hoặc chỉ thử một người dùng.

## **9. LỊCH SỬ CẬP NHẬT**

| Phiên bản | Ngày | Nội dung |
| --- | --- | --- |
| 1.0 | — | Bản SRS ban đầu do nhóm cung cấp. |
| 1.1 | 03/11/2026 | Bổ sung QR/check-in theo buổi, thanh toán muộn, IPN idempotent và thanh toán dư, đặt định kỳ toàn bộ hoặc không giữ, hủy từng buổi và hoàn tiền thủ công; tách trạng thái lịch/tiền, bổ sung tiêu chí chấp nhận; đồng bộ MySQL, responsive và tên tham số VNPay. |
| 1.2 | 03/11/2026 | Đặc tả chi tiết các FR hiện có theo tác nhân, tiền điều kiện, vào/ra, luồng, ngoại lệ và chấp nhận; cụ thể hóa trách nhiệm Admin/thông báo, bổ sung giao diện/tích hợp, NFR đo lường, dữ liệu, quy tắc tiền/trạng thái, ma trận quyền và truy vết nghiệm thu. |
| 1.3 | 03/11/2026 | Bổ sung mô hình nhiều chủ sân/nhiều cơ sở, hồ sơ đăng ký và Admin duyệt, chủ sân cấu hình/công khai và phân công nhân viên; quy định check-in chính bằng mã vé và xác nhận tại quầy trên web, QR camera là cách nhập mã tùy chọn; cập nhật dữ liệu, quyền và nghiệm thu liên quan. |
| 1.4 | 03/11/2026 | Làm rõ ba khu vực trên cùng website, dashboard theo từng cơ sở và quyền xem khách từ đơn; mỗi đơn thuộc một cơ sở, nhân viên được gán bằng tài khoản sẵn có; tài khoản cổng sandbox chung của nền tảng và Admin ghi hoàn; vé walk-in, check-in nhập mã thông thường và ca nghiệm thu tương ứng. |
| 1.5 | 04/11/2026 | Đăng ký thường bắt buộc hồ sơ đầy đủ và xác thực OTP email; Google lấy tên/email đã xác minh rồi bổ sung số điện thoại; quên mật khẩu qua OTP email, không gửi SMS. Chuẩn hóa lịch theo block 30 phút, chọn nhanh 30/60 phút và ghép buổi dài hơn; khóa sân trước khi đọc slot, dùng Read Committed và cập nhật có điều kiện để chống giữ trùng; bổ sung ca nghiệm thu. |
| 1.6 | 04/11/2026 | Hồ sơ mọi tài khoản bổ sung ngày sinh và địa chỉ tỉnh/xã/số nhà; Admin/nhân viên thiếu email xác minh bằng OTP ngay trên trang hồ sơ; yêu cầu hoàn thiện trước khi dùng API nghiệp vụ; thêm mục hồ sơ trên thanh điều hướng và kiểm tra địa giới hai cấp. |
