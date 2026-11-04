# PROJECT CHARTER &

# STATEMENT OF WORK (SOW)

Mã Dự Án: 05

Tên Dự Án: AdSpBooking - Hệ thống đặt lịch và quản lý sân cầu lông trực tuyến

Ngày Hiệu Lực: 22/08/2026

Phiên Bản: 1.0

## 1. TỔNG QUAN DỰ ÁN (PROJECT OVERVIEW)

### 1.1. Mục Tiêu Dự Án (Project Objectives)

Dự án hướng tới việc nghiên cứu, thiết kế và phát triển nền tảng phần mềm **AdSpBooking** nhằm giải quyết bài toán số hóa toàn diện quy trình vận hành, kinh doanh và điều phối sân bãi cho sân cầu lông, đồng thời kết nối trực tiếp chủ cơ sở với cộng đồng người chơi thể thao. Hệ thống thay thế hoàn toàn các phương thức đặt sân thủ công truyền thống qua mạng xã hội hoặc sổ ghi chép bằng một nền tảng quản lý tập trung, tự động hóa chu trình: Tìm kiếm sân → Chọn khung giờ theo ma trận lưới thời gian thực → Khóa giữ chỗ chống trùng lặp → Thanh toán khớp lệnh tự động qua cổng ngân hàng → Cấp mã QR Check-in tự phục vụ tại sân.

Dự án tập trung hiện thực hóa các mục tiêu định lượng và định tính sau:

1. **Số hóa và tối ưu hóa tỷ lệ lấp đầy sân (Occupancy Rate):** Cung cấp công cụ thiết lập bảng giá động linh hoạt theo Block 30 phút/60 phút, phân biệt khung giờ vàng (Peak Hours), giờ thường (Off-Peak Hours), ngày lễ và cuối tuần; hỗ trợ đặt lịch vãng lai và đặt lịch cố định dài hạn theo tháng với thuật toán quét lịch trống tự động.
2. **Loại bỏ hoàn toàn tình trạng trùng lịch (Zero Overbooking):** Xây dựng cơ chế khóa giữ chỗ tạm thời (Temporary Hold Lock) dựa trên hàng đợi và bộ nhớ đệm phân tán với thời gian giải phóng tự động (TTL 10 phút), đảm bảo chỉ một người dùng duy nhất được quyền thanh toán slot sân trong cùng một thời điểm.
3. **Đồng bộ hóa trạng thái lịch sân thời gian thực (Real-time Synchronization):** Sử dụng kết nối hai chiều liên tục (WebSocket) để cập nhật tức thời trạng thái slot sân (Trống, Đang giữ chỗ, Đã thanh toán, Đang bảo trì) tới toàn bộ các máy trạm khách hàng và thu ngân mà không yêu cầu tải lại trang (độ trễ mục tiêu dưới 1.5 giây).
4. **Tự động hóa luồng thanh toán và đối soát qua cổng VNPay & MoMo:** Tích hợp đa dạng phương thức thanh toán điện tử (VNPay QR/Thẻ nội địa và Ví điện tử MoMo), xử lý xác thực chữ ký số (Checksum/HMAC-SHA512) và tiếp nhận thông báo kết quả tức thời (Instant Payment Notification - IPN / Webhook) để cập nhật trạng thái đơn hàng ngay khi giao dịch thành công.
5. **Đảm bảo tính hoàn thiện của sản phẩm phần mềm học thuật:** Xây dựng trọn vẹn bộ tài liệu kỹ thuật chuẩn mực bao gồm Phân tích yêu cầu (SRS), Thiết kế hệ thống & CSDL (SDD/ERD), Bộ kịch bản kiểm thử (Test Cases/UAT) và phiên bản nguyên mẫu (Prototype) hoạt động ổn định phục vụ đánh giá và bảo vệ đề tài.

### 1.2. Hiện Trạng và Bối Cảnh (Current Situation)

#### 1.2.1. Quy trình hiện tại & Vấn đề kinh doanh (Business Case)

Trong những năm gần đây, phong trào cầu lông ổn định và phát triển tạo nên nhu cầu thuê sân bãi cực kỳ lớn. Tuy nhiên, quy trình vận hành tại phần lớn các sân hiện nay vẫn mang nặng tính thủ công và phân mảnh:

- **Đặt lịch và giao tiếp rời rạc:** Khách hàng phải gọi điện thoại trực tiếp hoặc nhắn tin qua Zalo/Fanpage của từng chủ sân để hỏi khung giờ trống. Quá trình trao đổi qua lại tốn nhiều thời gian, khiến khách hàng khó hình dung tổng thể sơ đồ sân và dễ bỏ lỡ khung giờ mong muốn.
- **Sai sót trong đối soát và trùng lịch:** Vào các khung giờ cao điểm (17h00 - 21h00), việc nhiều nhân viên cùng tiếp nhận cuộc gọi hoặc tin nhắn dẫn đến tình trạng hai khách hàng cùng được xác nhận một sân (Overbooking).
- **Thanh toán thủ công phức tạp:** Khách hàng chuyển khoản thủ công vào tài khoản cá nhân của chủ sân, sau đó nhân viên phải chụp màn hình hoặc kiểm tra sao kê ngân hàng bằng mắt để xác nhận tiền về trước khi giữ lịch. Việc tính toán chi phí khi thuê vắt ngang giữa các khung giờ khác giá (ví dụ: thuê từ 16h30 đến 18h30 vắt qua giờ cao điểm) dễ dẫn đến nhầm lẫn số liệu.

#### 1.2.2. Hạn chế kỹ thuật của các giải pháp hiện nay

Các phần mềm quản lý sân bãi hoặc các bảng tính Excel chia sẻ hiện có trên thị trường bộc lộ nhiều rào cản kỹ thuật:

- **Thiếu khả năng đồng bộ thời gian thực đa điểm:** Dữ liệu trên giao diện người dùng không được cập nhật tức thời khi có thay đổi từ phía máy chủ, dẫn đến hiện tượng xung đột dữ liệu (Race Condition) khi hai người dùng cùng bấm nút "Đặt sân" tại cùng một phần nghìn giây.
- **Cơ chế tính giá thiếu linh hoạt:** Hầu hết các hệ thống chỉ hỗ trợ tính giá theo Block tròn 1 tiếng (60 phút), không hỗ trợ chia nhỏ thành các Block 30 phút hoặc tự động cộng dồn/tách chi phí khi đơn đặt bao gồm nhiều khoảng thời gian có đơn giá khác nhau.
- **Tách rời giữa lịch đặt và các cổng thanh toán trung gian:** Chưa có sự kết hợp chặt chẽ giữa các cổng thanh toán điện tử phổ biến (VNPay/MoMo) với luồng quản trị lịch trình, khiến chủ sân phải đầu tư thêm chi phí máy POS đắt đỏ hoặc thực hiện đối soát thủ công cuối ngày với tỷ lệ sai lệch cao.

##

## 2. PHẠM VI CÔNG VIỆC (SCOPE OF WORK)

### 2.1. Phạm Vi Dự Án (In-Scope — MVP)

#### 2.1.1. Phân hệ Khách hàng (Customer Web Portal)

- **Khám phá & Tìm kiếm Sân:**
  - Cung cấp thanh tìm kiếm nhanh hỗ trợ gợi ý từ khóa theo Tên sân, Địa chỉ, Khu vực (Quận/Huyện).
  - Bộ lọc đa tiêu chí: Lọc theo khoảng giá theo giờ, khung giờ còn trống và các tiện ích đi kèm (cho thuê vợt,...).
  - Tích hợp bản đồ số (Google Maps API) hiển thị trực quan vị trí địa lý của sân, hỗ trợ tính toán khoảng cách và chỉ đường chi tiết.
- **Ma trận Sơ đồ Lịch & Đặt sân thời gian thực (Real-time Grid Matrix Calendar):**
  - Hiển thị bảng ma trận lịch trực quan chia theo từng sân con và từng mốc thời gian (Block 30 phút / 60 phút) trong ngày.
  - Tự động đồng bộ trạng thái màu sắc của từng ô slot (Xanh lá: Còn trống; Vàng: Đang có người khóa giữ chỗ; Đỏ: Đã thanh toán/Đang sử dụng; Xám: Tạm đóng/Bảo trì) tức thì qua kết nối WebSocket.
- **Cơ chế Khóa giữ chỗ tạm thời (Temporary Hold Lock):**
  - Khi người dùng chọn các khung giờ và bấm tiến hành đặt, hệ thống tự động khóa giữ các slot tương ứng trong vòng 10 phút để người dùng thực hiện thanh toán qua cổng VNPay hoặc MoMo.
  - Đếm ngược thời gian giữ chỗ trên màn hình; nếu hết thời gian mà chưa hoàn tất giao dịch hoặc người dùng bấm hủy thanh toán, hệ thống tự động giải phóng (Release Lock) các slot này về trạng thái "Còn trống" cho các khách hàng khác tiếp cận.
- **Đa dạng hóa hình thức đặt lịch & Tính toán biểu phí:**
  - _Đặt lịch vãng lai (Casual Booking):_ Cho phép chọn các khoảng thời gian linh hoạt trong ngày. Thuật toán tự động bóc tách đơn giá theo từng Block 30 phút và cộng dồn chính xác nếu vắt ngang các khung giờ có đơn giá chênh lệch.
  - _Đặt lịch cố định theo kỳ (Fixed Booking):_ Cho phép người dùng đặt cố định các khung giờ theo tuần/tháng (ví dụ: Thứ 2, 4, 6 từ 18h00 - 20h00 trong 3 tháng). Thuật toán tự động quét toàn bộ ma trận lịch trong kỳ, phát hiện và cảnh báo danh sách các ngày bị trùng để người dùng đổi sân hoặc trừ tiền trước khi thanh toán.
- **Tích hợp Cổng Thanh Toán VNPay & Ví Điện Tử MoMo:**
  - _Cổng thanh toán VNPay (Sandbox/Production):_ Tích hợp SDK/API của VNPay, tự động tạo URL thanh toán dẫn sang cổng VNPay hỗ trợ quét mã VNPay-QR và Internet Banking. Xác thực dữ liệu trả về qua mã băm kiểm tra (Secure Hash / Checksum HMAC-SHA512).
  - _Cổng thanh toán MoMo (Sandbox/Production):_ Tích hợp MoMo Payment Gateway (mô hình All-in-One), hỗ trợ thanh toán bằng quét mã MoMo QR hoặc chuyển hướng App-to-App trên thiết bị di động. Xử lý phản hồi thanh toán tức thì qua luồng IPN (Instant Payment Notification).
  - Tự động sinh mã QR Code Check-in duy nhất cho mỗi đơn đặt thanh toán thành công và gửi thông báo xác nhận vé vào sân qua Email/Zalo.
- **Quản lý đơn đặt & Lịch sử cá nhân:**
  - Cho phép người dùng tra cứu lịch sử đặt sân, xem chi tiết hóa đơn, trạng thái đơn (Chờ thanh toán, Đã thanh toán qua VNPay/MoMo, Hoàn thành, Đã hủy).
  - Hỗ trợ gửi yêu cầu hủy lịch hoặc đổi giờ dựa trên chính sách hoàn cọc (Cancellation Policy) do sân cấu hình.

#### 2.1.2. Phân hệ Quản trị & Chủ sân (Management & Admin Dashboard)

- **Sơ đồ Quản lý Lịch & Thu ngân POS tại quầy:**
  - Cung cấp giao diện Dashboard tương tác trực tiếp cho nhân viên lễ tân/thu ngân: Tạo đơn đặt nhanh cho khách vãng lai tới trực tiếp tại quầy (Walk-in), ghi nhận thanh toán tiền mặt hoặc tạo mã VNPay/MoMo QR tĩnh/động tại quầy.
  - Thao tác nhanh trên sơ đồ: Đổi sân, nối giờ thi đấu phát sinh, hủy slot khẩn cấp hoặc ghi nhận hoàn tiền cọc cho khách hàng.
- **Hệ thống Quét mã Check-in tự phục vụ:**
  - Sử dụng camera thiết bị hoặc máy quét cầm tay quét mã QR của khách hàng khi đến sân để tự động đối soát, cập nhật trạng thái "Đã check-in" và hoàn tất chu trình phục vụ.
- **Cấu hình Cơ sở vật chất & Ma trận Bảng giá linh hoạt:**
  - Quản lý danh mục sân: Thêm mới, chỉnh sửa thông tin sân, chia, tạm khóa sân để bảo trì hoặc tổ chức sự kiện nội bộ.
  - Cấu hình bảng giá ma trận đa chiều: Thiết lập đơn giá theo từng mốc 30 phút, cấu hình mức giá Giờ thường / Giờ vàng (Peak Hours), phụ thu ngày lễ, Tết, Thứ 7 & Chủ nhật.
  - Cấu hình danh mục dịch vụ phụ trợ: Nước giải khát, thuê vợt, để gộp chung vào hóa đơn thanh toán.
- **Báo cáo & Phân tích Doanh thu Thời gian thực:**
  - Thống kê chi tiết doanh thu phân loại theo nguồn thanh toán (Cổng VNPay, Ví MoMo, Tiền mặt tại quầy).
  - Biểu đồ tỷ lệ lấp đầy sân (Occupancy Rate) theo từng khung giờ trong ngày, giúp chủ cơ sở nhận diện các khung giờ vắng khách để áp dụng chương trình khuyến mãi kích cầu.

#### 2.1.3. Triển khai, Cài đặt & Tài liệu hóa

- **Thiết lập môi trường & CI/CD:** Cấu hình môi trường chứa container (Docker), thiết lập pipeline tự động kiểm thử và triển khai mã nguồn từ GitHub lên máy chủ đám mây.
- **Chuyển đổi & Dữ liệu thử nghiệm:** Khởi tạo cấu trúc cơ sở dữ liệu quan hệ kết hợp Redis Cache; cấu hình môi trường Sandbox cho VNPay và MoMo Developer; nạp bộ dữ liệu mẫu (Mock data) gồm các sân, bảng giá ma trận và hàng trăm lượt đặt sân mô phỏng đa trạng thái.
- **Tài liệu hóa đồ án:** Xây dựng trọn bộ tài liệu kỹ thuật gồm Project Charter & SOW, Tài liệu đặc tả yêu cầu phần mềm (SRS), Tài liệu thiết kế kiến trúc hệ thống và CSDL (SDD & ERD), Kịch bản kiểm thử (Test Plan/Test Cases), Hướng dẫn triển khai và vận hành hệ thống.

### 2.2. Giới Hạn Dự Án (Project Boundaries / Out-of-Scope)

Để đảm bảo tính khả thi về thời gian và nguồn lực của đồ án, các hạng mục sau được xác định nằm ngoài phạm vi phát triển của phiên bản 1.1:

- **Không phát triển ứng dụng di động Native (iOS/Android):** Giai đoạn này tập trung hoàn thiện phiên bản Web-first tối ưu trải nghiệm Responsive trên cả trình duyệt máy tính và điện thoại di động (PWA).
- **Không tích hợp hoàn tiền tự động qua API cổng:** Với các giao dịch hủy lịch hoàn tiền, hệ thống ghi nhận trạng thái và hoàn tiền thủ công qua đối soát của chủ sân, chưa tích hợp API Refund tự động của VNPay/MoMo vào phiên bản này.
- **Không hỗ trợ đa ngôn ngữ đầy đủ (i18n):** Giao diện và dữ liệu hệ thống tập trung hoàn toàn vào tiếng Việt phục vụ người dùng trong nước, chưa xây dựng cơ chế chuyển đổi đa ngôn ngữ toàn diện./

## 3. YÊU CẦU KỸ THUẬT & GIẢI PHÁP (TECHNICAL REQUIREMENTS)

### 3.1. Kiến Trúc & Công Nghệ (Proposed Architecture)

Hệ thống được thiết kế theo mô hình kiến trúc Client - Server hiện đại, tách biệt hoàn toàn giữa tầng giao diện người dùng và tầng xử lý nghiệp vụ, kết hợp lớp giao tiếp sự kiện thời gian thực (Real-time Event Broker) và bộ cổng trung gian thanh toán trực tuyến.

#### 3.1.1. Tầng Giao diện Người dùng (Frontend Layer)

- **Framework & Thư viện:** Sử dụng ReactJS kết hợp TypeScript để tăng tính chặt chẽ về mặt kiểu dữ liệu; Vite làm công cụ đóng gói và tối ưu tốc độ build; TailwindCSS và thư viện thành phần UI (shadcn/ui hoặc Ant Design) giúp xây dựng giao diện đồng nhất.
- **Quản lý trạng thái & Real-time Client:** Quản lý State toàn cục bằng Zustand hoặc Redux Toolkit; kết nối Socket.io-client để nhận luồng sự kiện cập nhật trạng thái ô lịch tức thì từ máy chủ.
- **Tích hợp Cổng thanh toán Client:** Xử lý điều hướng người dùng tới trang thanh toán VNPay/MoMo và tiếp nhận callback (Return URL) để hiển thị trang thông báo kết quả giao dịch.
- **Bản đồ & Tương tác lịch:** Tích hợp Leaflet / Google Maps JavaScript API để hiển thị vị trí sân; xây dựng Custom Grid Component hiển thị trực quan sơ đồ lưới ma trận theo các Block 30 phút.

#### 3.1.2. Tầng Máy chủ Xử lý Nghiệp vụ (Backend & Payment Services)

- **Công nghệ nền tảng:** Node.js (Express.js/NestJS) cung cấp hệ thống RESTful API phục vụ đầy đủ các thao tác nghiệp vụ CRUD và quản lý người dùng.
- **Module Thanh toán VNPay:** Xây dựng logic tạo checksum an toàn (vnp_SecureHash bằng thuật toán HMAC-SHA512), định dạng tham số theo tiêu chuẩn VNPay (số tiền nhân hệ số 100), tiếp nhận URL trả về (Return URL) và tiếp nhận luồng xử lý ngầm IPN (Instant Payment Notification) từ máy chủ VNPay để cập nhật trạng thái đơn hàng.
- **Module Thanh toán MoMo:** Xây dựng logic tạo chữ ký số signature bằng HMAC-SHA256 theo chuẩn MoMo All-in-One API, gọi API createPayment để nhận về URL cổng thanh toán / App deep-link, tiếp nhận IPN Webhook tự động đối soát kết quả.
- **Lớp Đồng bộ Thời gian thực (Real-time Layer):** Sử dụng thư viện Socket.io phân chia theo từng "Room" tương ứng với từng sân. Khi có bất kỳ thay đổi nào về slot (đang giữ chỗ, giải phóng hoặc thanh toán thành công qua VNPay/MoMo), sự kiện sẽ được phát (broadcast) ngay lập tức tới tất cả các client đang kết nối.

#### 3.1.3. Tầng Cơ sở Dữ liệu & Lưu trữ Bộ đệm (Database & Cache Layer)

- **Cơ sở dữ liệu quan hệ (MySQL):** Lưu trữ dữ liệu quan hệ gồm người dùng, đơn đặt, nhật ký giao dịch thanh toán, cấu hình sân và bảng giá ma trận. Sử dụng Engine InnoDB hỗ trợ giao dịch ACID, tối ưu chỉ mục Composite Index (B-Tree) cho việc tra cứu sơ đồ sân, khóa dòng (Row-level Locking) và mức cô lập Repeatable Read cho các thao tác tài chính quan trọng.
- **Bộ nhớ đệm phân tán (Redis):** Đóng vai trò cực kỳ quan trọng trong việc xử lý hiệu năng cao:
  - _Distributed Lock:_ Đảm bảo cơ chế khóa tài nguyên duy nhất khi có nhiều yêu cầu cùng tranh chấp một slot sân trước khi chuyển hướng tới cổng thanh toán.
  - _TTL Expiration (Key Expiry):_ Quản lý các slot đang giữ chỗ tạm thời (Hold Lock) trong 10 phút. Nếu quá thời gian mà không nhận được IPN từ VNPay/MoMo, hệ thống tự động giải phóng slot.

### 3.2. Yêu Cầu Phi Chức Năng & Bảo Mật (Non-Functional Requirements)

- **Tính toàn vẹn dữ liệu & Xử lý Tranh chấp (Concurrency Control):**
  - Áp dụng Redis Distributed Lock kết hợp MySQL InnoDB Row-Level Lock và thiết lập cấp độ cô lập giao dịch Repeatable Read để đảm bảo tính duy nhất của giao dịch đặt sân, tuyệt đối không để xảy ra Overbooking.
- **Bảo mật Giao dịch Thanh toán:**
  - Kiểm tra và đối soát nghiêm ngặt chữ ký số (Checksum Verification) đối với tất cả các dữ liệu trả về từ VNPay (HMAC-SHA512) và MoMo (HMAC-SHA256) trước khi cập nhật trạng thái hóa đơn; ngăn chặn triệt để hành vi giả mạo Webhook/IPN.
  - Toàn bộ mã định danh bí mật (Secret Key, Hash Secret, Partner Code, Access Key) được quản lý qua biến môi trường (.env), tuyệt đối không lưu cứng trong mã nguồn.
- **Hiệu năng & Độ sẵn sàng (Performance & Scalability):**
  - Thời gian phản hồi API trung bình < 500 ms đối với các truy vấn đọc dữ liệu sơ đồ lịch.
  - Độ trễ phát sự kiện WebSocket giữa máy chủ và các trình duyệt khách hàng <1.5s giây trong điều kiện mạng thông thường.
  - Hệ thống có khả năng chịu tải đồng thời nhiều người dùng truy cập và tương tác cùng lúc.
- **An toàn & Phân quyền Hệ thống (Security & RBAC):**
  - Xác thực người dùng bằng JSON Web Token (JWT) kết hợp Refresh Token trong HttpOnly Cookie; mã hóa mật khẩu người dùng bằng thuật toán băm BCrypt/Argon2.
  - Áp dụng Role-Based Access Control (RBAC) phân định rõ: Khách hàng (Customer), Chủ/Nhân viên sân (Venue Staff) và Quản trị viên hệ thống (Admin).
  - Thiết lập Rate Limiting trên API để phòng chống tấn công dò quét hoặc spam đơn đặt ảo. Toàn bộ hệ thống chạy trên giao thức bảo mật HTTPS/WSS.

## 4. KẾ HOẠCH BÀN GIAO & MỐC TIẾN ĐỘ (MILESTONES & DELIVERABLES)

Dựa trên cấu trúc phân chia công việc (WBS), các mốc sự kiện quan trọng và sản phẩm bàn giao được quy định như sau:

| **ID**  | **Giai Đoạn (Phase)** | **Mốc Sự Kiện (Milestone Event)** | **Sản Phẩm Bàn Giao (Deliverables)**                                                      | **Thời Hạn (Deadline)** |
| ------- | --------------------- | --------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------- |
| **1.0** | **Khởi tạo**          | Kick-off Meeting                  | Project Charter, Kế hoạch dự án (Project Plan)                                            | Tuần 1                  |
| ---     | ---                   | ---                               | ---                                                                                       | ---                     |
| **2.0** | **Phân tích**         | Chốt yêu cầu (Sign-off)           | Tài liệu đặc tả yêu cầu (SRS), Sơ đồ quy trình, Thiết kế UseCaseDiagram, SSD, CSDL (ERD). | Tuần 3                  |
| ---     | ---                   | ---                               | ---                                                                                       | ---                     |
| **3.0** | **Thiết kế**          | Hoàn thành thiết kế               | UI/UX Wireframe, Kiến trúc hệ thống (SDD).                                                | Tuần 4                  |
| ---     | ---                   | ---                               | ---                                                                                       | ---                     |
| **4.0** | **Phát triển**        | Hoàn thành Coding                 | Mã nguồn (Source Code), Unit Test Report                                                  | Tuần 12                 |
| ---     | ---                   | ---                               | ---                                                                                       | ---                     |
| **5.0** | **Kiểm thử**          | User Acceptance Test (UAT)        | Kịch bản kiểm thử (Test Cases), Báo cáo lỗi (Bug Report) và Fix lại các lỗi.              | Tuần 13                 |
| ---     | ---                   | ---                               | ---                                                                                       | ---                     |
| **6.0** | **Đóng dự án**        | Báo cáo bảo vệ                    | Slide thuyết trình, Demo sản phẩm hoàn thiện, Tài liệu HDSD                               | Tuần 15                 |
| ---     | ---                   | ---                               | ---                                                                                       | ---                     |

## 5. TIÊU CHÍ NGHIỆM THU (ACCEPTANCE CRITERIA)

Quá trình nghiệm thu sản phẩm được thực hiện thông qua kỳ Kiểm thử Chấp nhận Người dùng (User Acceptance Test - UAT) dựa trên việc đối soát trực tiếp các tính năng đã cam kết với sản phẩm phần mềm thực tế dưới sự đánh giá của Giảng viên hướng dẫn và Hội đồng phản biện.

**5.1. Điều kiện nghiệm thu chi tiết**

1. **Độ bao phủ tính năng cốt lõi (Functional Completeness):**

- Hoàn thành 100% các yêu cầu chức năng nghiệp vụ cốt lõi đã cam kết trong Mục 2.1.
- Hệ thống vận hành trọn vẹn theo chu trình khép kín: Tìm kiếm sân → Chọn slot trên sơ đồ lưới → Khóa giữ chỗ 10 phút thành công → Chuyển hướng thanh toán qua VNPay/MoMo Sandbox → Nhận IPN tự động chuyển trạng thái đơn sang "Đã xác nhận" → Cấp mã QR Check-in → Nhân viên quét mã xác nhận vào sân thành công.

2. **Kiểm soát và Phân loại Lỗi phần mềm (Bug Threshold):**

- **Critical (Lỗi nghiêm trọng):** Tuyệt đối 0 lỗi. Không xảy ra sự cố sập máy chủ, mất kết nối cơ sở dữ liệu, sai sót trong tính toán tiền hóa đơn, giả mạo chữ ký số thanh toán hoặc hiện tượng trùng lịch (Overbooking).
- **High (Lỗi mức độ cao):** Tuyệt đối 0 lỗi. Không bị treo tiến trình giải phóng slot sau khi hết hạn giữ chỗ (TTL), không bị gián đoạn luồng IPN/Webhook từ VNPay/MoMo hoặc mất sự kiện cập nhật trạng thái WebSocket.
- **Medium & Low (Lỗi giao diện / Nhẹ):** Tối đa không quá 3 lỗi nhỏ liên quan đến căn chỉnh giao diện hoặc định dạng ngôn ngữ, và các lỗi này phải được khắc phục hoàn toàn trước phiên bảo vệ chính thức.

3. **Môi trường Triển khai & Tính Ổn định (Deployment & Compatibility):**

- Hệ thống phải được đóng gói bằng Docker và triển khai hoạt động ổn định trên môi trường máy chủ đám mây (Cloud Server).
- Giao diện Web hiển thị sắc nét, tương thích hoàn toàn và tự động co giãn trên các kích thước màn hình máy tính để bàn (Desktop), máy tính bảng (Tablet) và trình duyệt điện thoại di động (Mobile Web).

**5.2. Quy trình nghiệm thu**

Sau mỗi mốc bàn giao (Milestones), Giảng viên hướng dẫn/Người đánh giá sẽ tiến hành kiểm tra mã nguồn, chạy thử nghiệm hệ thống và rà soát tài liệu bàn giao.

Đánh giá sẽ được phân loại thành ba mức:

- **Accepted (Đạt):** Hạng mục đáp ứng đầy đủ yêu cầu kỹ thuật và chất lượng, được phê duyệt chuyển sang giai đoạn tiếp theo.
- **Conditionally Accepted (Đạt có điều kiện):** Hạng mục cơ bản hoàn thành nhưng cần chỉnh sửa hoặc bổ sung một số điểm tồn tại nhỏ trong vòng 3 đến 5 ngày làm việc.
- **Rejected (Không đạt):** Hạng mục không đáp ứng yêu cầu cốt lõi, bắt buộc phải làm lại và trải qua quy trình đánh giá lại từ đầu.

## 6. TỔ CHỨC DỰ ÁN & TRÁCH NHIỆM (ROLES & RESPONSIBILITIES)

Mô hình RACI (Responsible, Accountable, Consulted, Informed) hoặc Ma trận trách nhiệm được áp dụng như sau:

| **Vai Trò (Role)**        | **Thành Viên (Resource)**         | **Trách Nhiệm Chính (Key Responsibilities)**                                       |
| ------------------------- | --------------------------------- | ---------------------------------------------------------------------------------- |
| **Project Manager**       | Nguyễn Vũ Quân                    | Lập kế hoạch, theo dõi tiến độ, quản lý rủi ro, đầu mối liên lạc chính.            |
| ---                       | ---                               | ---                                                                                |
| **Technical Lead**        | Nguyễn Đăng Tường                 | Chịu trách nhiệm kiến trúc kỹ thuật, review code, xử lý các vấn đề logic phức tạp. |
| ---                       | ---                               | ---                                                                                |
| **Developer**             | Nguyễn Vũ Quân, Nguyễn Đăng Tường | Thực hiện coding các module chức năng, Unit test.                                  |
| ---                       | ---                               | ---                                                                                |
| **Business Analyst / QA** | Nguyễn Vũ Quân, Nguyễn Đăng Tường | Phân tích nghiệp vụ, viết tài liệu, thực hiện kiểm thử (Testing).                  |
| ---                       | ---                               | ---                                                                                |

## 7. QUẢN LÝ RỦI RO & THAY ĐỔI (RISK & CHANGE MANAGEMENT)

### 7.1. Quản lý Rủi ro (Risk Management)

- **Trùng lịch (Race Condition/Overbooking):** Lưu lượng truy cập cao dễ gây tranh chấp slot sân. Nhóm dùng Redis Distributed Lock kết hợp cơ chế khóa bi quan MySQL InnoDB Row-Level Lock (FOR UPDATE) để đảm bảo chỉ duy nhất một người được giữ và thanh toán cho một slot.
- **Spam hoặc thoát ngang khi thanh toán:** Người dùng chiếm slot ảo rồi đóng trình duyệt. Hệ thống thiết lập Rate Limiting (tối đa 2 đơn chờ/tài khoản) và áp dụng cơ chế Redis Key Expiration (TTL 10 phút) để tự động thu hồi, mở lại slot qua WebSocket nếu quá hạn.
- **Mất hoặc trễ gói tin IPN (VNPay/MoMo):** Nguy cơ đã trừ tiền nhưng hệ thống chưa cập nhật đơn hàng. Nhóm xử lý kép qua cả Return URL và IPN Webhook, tích hợp Cron Job đối soát ngầm mỗi 30 giây kèm nút kiểm tra giao dịch tức thì cho người dùng.
- **Giả mạo dữ liệu (Data Tampering):** Nguy cơ bị can thiệp sửa đổi số tiền hoặc trạng thái giao dịch. Backend bắt buộc tính toán và đối soát lại mã băm kiểm tra (HMAC-SHA512 với VNPay, HMAC-SHA256 với MoMo) trước khi cấp vé vào sân.
- **Chậm tiến độ nhân sự:** Đội ngũ 2 người dễ bị nghẽn nếu phát sinh sự cố. Nhóm áp dụng Pair-Programming cho các logic cốt lõi (real-time, thanh toán), đẩy code và tài liệu hóa hàng ngày lên Git để đảm bảo luôn bắt kịp tiến độ WBS.

### 7.2. Quản lý Thay đổi (Change Management)

Mọi đề xuất điều chỉnh liên quan đến việc thay đổi phạm vi nghiệp vụ (Scope), cấu trúc công nghệ (Technology Stack) hoặc mốc thời gian bàn giao (Milestones) đều phải tuân thủ quy trình kiểm soát thay đổi chuẩn mực:

1. **Phân loại Thay đổi:**
   - _Thay đổi nhỏ (Minor Changes):_ Các tinh chỉnh về thẩm mỹ giao diện người dùng (UI Styling), tái cấu trúc mã nguồn nội bộ (Code Refactoring) không làm thay đổi luồng dữ liệu hoặc logic nghiệp vụ thanh toán. Hai thành viên nhóm tự trao đổi, thống nhất và cập nhật trực tiếp vào danh sách công việc trong Sprint.
   - _Thay đổi lớn (Major Changes):_ Các yêu cầu bổ sung phân hệ mới (ví dụ: phát triển thêm phân hệ Tổ chức giải đấu thi đấu thể thao chuyên sâu, tích hợp thiết bị phần cứng IoT), thay đổi hệ quản trị cơ sở dữ liệu hoặc gia hạn mốc tiến độ bàn giao.
2. **Quy trình Đánh giá Tác động & Phê duyệt:**
   - **Bước 1 - Tiếp nhận & Đánh giá (Impact Analysis):** Lập phiếu yêu cầu thay đổi (Change Request Form), tiến hành phân tích tác động trực tiếp lên khối lượng công việc còn lại, độ phức tạp của mã nguồn và nguy cơ phát sinh lỗi hồi quy (Regression Bugs).
   - **Bước 2 - Báo cáo & Xin phê duyệt:** Trình bày rõ nguyên nhân, giải pháp thay thế và xin ý kiến phê duyệt chính thức từ Giảng viên hướng dẫn đồ án.
   - **Bước 3 - Cập nhật Tài liệu & Triển khai:** Khi có sự chấp thuận bằng văn bản/email, nhóm mới tiến hành cập nhật lại các tài liệu liên quan (Project Charter, SRS, SDD, WBS) và điều chỉnh lại lịch trình phát triển phần mềm tương ứng.