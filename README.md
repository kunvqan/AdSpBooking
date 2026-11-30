# AdSpBooking

Website đặt sân cầu lông. Khách có thể tra cứu cụm sân, xem bản đồ và bảng giá, đặt sân vãng lai hoặc cố định, giữ chỗ 10 phút và thanh toán qua VNPay Sandbox. Guest và Customer có thể chat với cụm sân ngay trước khi tạo đơn. Nhân viên và chủ sân được phân công tiếp nhận cuộc chat, quản lý đơn theo cụm và xử lý yêu cầu hủy. Chat riêng sau khi duyệt hủy đã được gỡ; việc gửi, duyệt và từ chối yêu cầu hủy vẫn hoạt động.

## Công nghệ và cấu trúc

- Node.js 22 (từ 22.12), npm workspaces.
- `ReactJS/`: React, Vite, TypeScript, React Router, CSS thuần.
- `NestJS/`: NestJS, Prisma 7, kết nối MySQL và Redis.
- `Database/prisma/`: schema, migrations và seed mẫu.

Frontend sử dụng `maplibre-gl` 6.16.0 và OpenFreeMap cho trang `/venues/map`, được tải riêng khi mở trang bản đồ. `ReactJS/src/features/maps/maplibre.ts` thiết lập worker qua Vite và nạp CSS; `map.config.ts` chứa địa chỉ style, tâm mặc định `[106.75, 10.82]` (kinh độ, vĩ độ) và mức zoom 11. Có thể đặt `VITE_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty` trong file môi trường frontend; đây cũng là giá trị dự phòng nếu biến trống. Không cần API key hoặc Map ID. Giữ hiển thị nguồn bản đồ do style cung cấp. Cần khởi động lại Vite sau khi đổi biến môi trường.

## Khởi chạy môi trường đã cấu hình

Bật Docker Desktop, rồi chạy các lệnh sau trong thư mục gốc của repo, nơi có `package.json` và `docker-compose.yml`:

```powershell
docker compose up -d
npm run dev:api
```

Mở terminal thứ hai trong cùng thư mục:

```powershell
npm run dev:web
```

- Frontend: http://localhost:5173/venues
- API health: http://localhost:3000/api/health
- MySQL trong Docker: `127.0.0.1:3307`.
- Redis trong Docker: `127.0.0.1:6379`.

Khi thử thanh toán VNPay Sandbox trên máy local, mở thêm terminal cho ngrok và giữ tunnel chạy để VNPay gửi kết quả về backend. Làm theo mục [Ngrok cho callback trên máy cá nhân](#ngrok-cho-callback-trên-máy-cá-nhân) để chọn URL và cấu hình callback. Các chức năng local khác có thể chạy với `VNPAY_ENABLED=false`.

## Cài đặt lần đầu trên máy mới

1. Chạy `npm ci` tại thư mục gốc của repo.
2. Trên máy mới, chạy `Copy-Item .env.example .env` và `Copy-Item ReactJS/.env.example ReactJS/.env.local`. Điền mật khẩu MySQL và Redis trong `.env` cho máy của bạn. Nếu đã có file môi trường, cập nhật file hiện có.
3. Tạo hai giá trị riêng cho `OTP_SECRET` và `SESSION_SECRET`. Chạy `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` hai lần và điền mỗi kết quả vào một biến. Frontend dùng `VITE_API_URL=/api` qua Vite proxy. SMTP và Google cần cấu hình riêng khi thử các luồng OTP và đăng nhập Google.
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
| `/venues/map?q=...&bbox=...&selected=...` | Bản đồ, ghim và thông tin cụm sân | `GET /api/venues/map?q=...&bbox=...` |
| `/venues/:id` | Cụm sân và sân con | `GET /api/venues/:id` |
| Trong trang chi tiết | Chọn sân/ngày, xem giá | `GET /api/courts/:id/prices?date=YYYY-MM-DD` |
| `/venues/:id/booking?date=YYYY-MM-DD` | Đặt vãng lai nhiều ô 30 phút hoặc đặt cố định theo các thứ đã chọn trong 30–90 ngày | `GET /api/venues/:id/availability?date=YYYY-MM-DD` |
| `/bookings` | Lịch sử đơn của tài khoản; liên kết Guest lưu trong phiên trình duyệt | `GET /api/me/bookings?page=1` cho tài khoản |
| `/bookings/:id` | Chi tiết, đếm ngược và bỏ giữ chỗ | `GET /api/bookings/:id`, `POST /api/bookings/:id/release` |

Trang `/` chuyển sang `/venues`. Trạng thái “đang hoạt động” không có nghĩa là sân còn trống. Giá lấy từ backend; frontend chỉ định dạng tiền. Giờ hiện tại do backend quy định chung 06:00–23:00, block 30 phút, múi giờ Việt Nam. Dữ liệu demo có giá ngày cụ thể 07/11/2026 cho sân đầu tiên của mỗi cụm.

## Kiểm tra build và lint

```powershell
npm run build:web
npm run build:api
npm run lint --workspace=@adspbooking/web
npm run lint --workspace=@adspbooking/api
npm run test:api
```

`npm run test:api` build backend và chạy bộ kiểm thử bằng Node.js. Khởi động MySQL và Redis của dự án trước khi chạy. Lệnh kiểm thử Sandbox thật được chạy riêng theo hướng dẫn bên dưới.

Các kiểm tra SSR dùng Vite có cache riêng trong `node_modules/.cache/vite-tests/`, không dùng cache của frontend dev. Mỗi tiến trình Vite cũng có cache riêng trong `ReactJS/node_modules/.vite/dev-PID/`, tránh một lần chạy Vite thứ hai sửa cache của server đang chạy trước khi báo trùng cổng. Sau khi cài/thêm thư viện frontend mà gặp `504 Outdated Optimize Dep`, dừng Vite rồi chạy `npm run dev --workspace=@adspbooking/web -- --force` ở thư mục gốc để tạo lại cache, sau đó tải lại trang trình duyệt. Lỗi này không cần reset database. Leaflet và MapLibre được khai báo sẵn trong `optimizeDeps.include` để tránh tối ưu muộn khi mở trang bản đồ.

`Port 5173 is already in use` nghĩa là cổng đã có server khác chạy. Chỉ giữ một terminal frontend; nếu đúng website đang chạy thì mở `http://localhost:5173`, không chạy thêm lệnh dev. Muốn chạy lại, dừng phiên cũ bằng Ctrl+C rồi mới chạy `npm run dev:web`. Trang bản đồ có lớp bắt lỗi tải module để hiện nút tải lại thay vì làm trắng toàn bộ ứng dụng.

Đã kiểm tra luồng trình duyệt máy tính ở 1280/1440 px: API thật, tìm kiếm và quay lại, mở trực tiếp/tải lại chi tiết, đổi sân/ngày và giá ngày cụ thể. Lỗi kết nối/thử lại, phân trang nhiều trang, lỗi/thiếu giá, cụm không có sân và phản hồi muộn được kiểm tra bằng dữ liệu mô phỏng trong trình duyệt, không sửa MySQL.

## Bản đồ cụm sân

Chọn **Xem bản đồ** trên trang danh sách, hoặc mở `/venues/map`. Guest và khách đăng nhập đều xem được. Cột trái tìm theo tên/địa chỉ; cột phải hiển thị bản đồ nền OpenFreeMap. Ghim lấy `kinhDo`, `viDo` từ bảng `cum_san` qua API NestJS, không lấy danh sách sân từ nhà cung cấp bản đồ. Cụm chưa có tọa độ vẫn ở danh sách thường nhưng không có ghim. Dữ liệu seed là địa điểm mẫu.

Chọn ghim hoặc cụm trong danh sách để mở popup có tên, địa chỉ, số sân, trạng thái hoạt động và giờ mở cửa. **Xem chi tiết** và **Đặt sân** mở các trang hiện có; khi quay lại bằng liên kết trong ứng dụng hoặc lịch sử trình duyệt, giữ từ khóa, bộ lọc vùng và cụm đang chọn. Trạng thái hoạt động không phải lịch còn trống. Các liên kết của danh sách vẫn dùng được nếu bản đồ nền lỗi hoặc WebGL không khả dụng.

API `GET /api/venues/map` không phân trang theo danh sách sáu mục. `bbox=west,south,east,north` dùng độ thập phân; phía server kiểm tra giới hạn và thứ tự, trả tối đa 200 cụm với `total`, `limit`, `truncated`. Chỉ trả các cặp tọa độ nằm trong vùng biểu diễn Mercator (vĩ độ khoảng ±85.0511°). Khi kéo/zoom, nhấn **Tìm trong khu vực này** để gửi yêu cầu mới; không gọi API liên tục trong khi kéo. Nếu vượt giới hạn, thu hẹp vùng hoặc từ khóa.

`npm run test:maps` kiểm tra MySQL/Redis thật với dữ liệu và tài khoản tạm: Guest/tài khoản, tọa độ 0, thiếu tọa độ, lọc tên/địa chỉ, biên vùng, tham số sai/lặp và giới hạn 200 độc lập với phân trang sáu mục. Chạy kiểm thử trình duyệt cho chọn ghim/danh sách, popup, tìm kiếm, không có kết quả, chi tiết/đặt sân/quay lại và thử lại khi API/bản đồ nền gián đoạn.

## Đặt sân vãng lai, đặt sân cố định và giữ chỗ

Từ chi tiết cụm sân, chọn **Đặt lịch trực quan**. Lịch hiển thị các sân theo hàng và giờ theo cột.

- **Đặt vãng lai.** Nhấn ô trống để thêm vào giỏ và nhấn lại để bỏ ô đó. Có thể chọn tối đa 200 ô ở nhiều sân trong cùng cụm, nhiều ngày hoặc nhiều khoảng giờ rời nhau. Chuyển ngày vẫn giữ các ô đã chọn.
- **Đặt lịch cố định.** Chọn sân, ngày và khung giờ của buổi đầu. Trong mục **Lặp lại**, chọn **Hằng ngày** hoặc **Chọn thứ trong tuần** (ví dụ thứ Hai, Tư và Sáu). Thời hạn mặc định là 30 ngày tính cả ngày đầu, tối đa 90 ngày. Hệ thống chỉ giữ chỗ và tính tiền cho các buổi khớp lịch, giảm 10% theo giá của từng khung giờ. Nếu có xung đột, giao diện báo ngày bị trùng để khách chọn lại. Một giao dịch VNPay thành công xác nhận toàn bộ lịch trong đơn.

Mỗi ô dài 30 phút trong giờ hoạt động 06:00–23:00 theo giờ Việt Nam. Chọn **Tiếp theo** để kiểm tra lịch và xem giá. Form giữ chỗ yêu cầu tên và số điện thoại. Khách đăng nhập được điền sẵn tên và số điện thoại nếu hồ sơ đã có. Guest có thể giữ chỗ mà không cần cung cấp email.

Khi khách chọn **Giữ chỗ 10 phút**, backend khóa các hàng sân theo thứ tự mã sân trong transaction MySQL, kiểm tra lại lịch và giá rồi mới ghi toàn bộ đơn. Chỉ một ô xung đột cũng từ chối cả đơn. Nếu giá thay đổi sau khi xem báo giá, khách cần kiểm tra lại trước khi giữ chỗ. Backend lưu giá và mức giảm đã chốt cho từng ô.

Đơn mới có trạng thái `PENDING_PAYMENT`, hạn giữ 600 giây. Tải lại trang hoặc gửi lại cùng yêu cầu không kéo dài hạn và không tạo thêm đơn. Backend cập nhật đơn hết hạn mỗi 15 giây; truy vấn lịch luôn xét hạn thực tế nên ô hết hạn có thể đặt lại ngay cả khi tác vụ cập nhật chưa chạy. Redis lưu metadata giữ chỗ có TTL; MySQL lưu dữ liệu và hạn chính thức. Mốc thời gian đơn do backend ghi là UTC, giao diện hiển thị theo Việt Nam.

Khách đăng nhập xem đơn trong `/bookings`; Guest được cấp liên kết bí mật dạng `/bookings/:id#access=...`. Token được gửi trong header khi đọc đơn, chỉ mã băm được lưu trong MySQL. Liên kết gần đây lưu trong sessionStorage của trình duyệt; cần sao chép liên kết nếu muốn mở lại sau khi đóng phiên. Chỉ chủ tài khoản hoặc người có liên kết Guest hợp lệ mới xem, thanh toán hoặc bỏ giữ chỗ được; biết mã đơn không đủ quyền. Khi bỏ giữ chỗ, toàn bộ ô được giải phóng và đơn chuyển `RELEASED`. Khi đã bắt đầu thanh toán và đang chờ kết quả, backend tạm chặn bỏ giữ chỗ; thời hạn giữ ban đầu vẫn được giữ nguyên.

API mới dùng cùng session/CSRF của chức năng xác thực:

- `GET /api/courts/:id/availability?date=YYYY-MM-DD`: lịch một sân.
- `GET /api/venues/:id/availability?date=YYYY-MM-DD`: lịch toàn cụm; không trả thông tin người đặt.
- `POST /api/bookings/quote` nhận `{slots: [{courtId, date, from}, ...]}` cho đơn vãng lai hoặc `{courtId, date, from, to, recurringDays, weekdays?}` cho đơn cố định. Ví dụ, `recurringDays: 30` áp dụng từ `date` đến hết 29 ngày tiếp theo. `weekdays: [1, 3, 5]` chọn thứ Hai, Tư, Sáu (Chủ nhật là 0) và phải bao gồm thứ của ngày đầu. Bỏ qua `weekdays` để đặt hằng ngày. Phản hồi gồm từng ô, tổng tiền và `quoteHash`, cùng tổng trước giảm đối với đơn cố định.
- `POST /api/bookings` nhận cùng dữ liệu chọn lịch, kèm `contactName`, `contactPhone`, `quoteHash` và `requestKey` (UUID). `contactEmail` là tùy chọn. Nếu bỏ trống, backend dùng email tài khoản đang đăng nhập hoặc lưu `NULL` cho Guest. Gửi lại cùng khóa và nội dung sẽ trả đơn cũ. Đổi nội dung với khóa cũ sẽ bị từ chối.
- `GET /api/bookings/:id`: chủ tài khoản hoặc Guest có header `X-Booking-Token`.
- `POST /api/bookings/:id/release`: `{}` cho tài khoản, `{accessToken}` cho Guest.
- `GET /api/me/bookings?page=1`: danh sách của tài khoản đang đăng nhập, 20 đơn/trang.

Nếu mất phản hồi sau khi gửi giữ chỗ, mở `/bookings` và chọn **Kiểm tra yêu cầu giữ chỗ** để lấy lại kết quả với cùng khóa. Việc phục hồi dùng bản yêu cầu lưu trong sessionStorage, không tạo yêu cầu mới.

`npm run test:bookings` build backend rồi kiểm tra đặt vãng lai, đặt cố định, quản lý đơn và yêu cầu hủy với MySQL/Redis. Các bài kiểm tra tự tạo cụm sân, tài khoản và đơn tạm, dùng namespace Redis riêng rồi dọn dữ liệu của mình. Bộ `npm run test:payments` kiểm tra thêm việc một callback VNPay có chữ ký xác nhận toàn bộ lịch cố định.

## Yêu cầu hủy đơn

Khách đăng nhập mở **Đơn đặt của tôi → Chi tiết đơn → Yêu cầu hủy đơn**. Mỗi đơn đã xác nhận được gửi một yêu cầu hủy toàn bộ trước giờ chơi đầu tiên. Đơn Guest không có nút yêu cầu hủy. Lịch vẫn được giữ trong lúc chờ.

STAFF và OWNER vào **Quản lý sân → Xem đơn đặt**, chọn bộ lọc **Yêu cầu hủy → Chờ duyệt hủy** để thấy các đơn cần xử lý. Mọi người được phân công vào cụm đều có thể xử lý từ chi tiết đơn. Người xử lý đầu tiên chốt kết quả. Duyệt trước giờ chơi đầu tiên hủy đơn và trả tất cả khung giờ về lịch trống. Từ chối giữ nguyên đơn và lịch. Người xử lý có thể ghi phản hồi để khách xem trong chi tiết đơn. Giao dịch đã thanh toán giữ nguyên kết quả, không hoàn tiền.

- `POST /api/bookings/:id/cancellation` nhận `{reason}` từ tài khoản đã đặt đơn.
- `POST /api/management/venues/:venueId/bookings/:bookingId/cancellation/decision` nhận `{decision: "APPROVED" | "REJECTED", response?}` từ STAFF hoặc OWNER của cụm.

## Cấu hình VNPay Sandbox

Đã áp dụng migration `20261105131608_vnpay_sandbox` và sinh Prisma Client cho bảng thanh toán. Backend nạp cấu hình `vnpay` qua NestJS Config. `PaymentsModule` tạo URL, nhận IPN, xử lý Return URL và đối chiếu QueryDr; React hiển thị thanh toán trong chi tiết đơn và trang `/payments/result`.

Các biến trong `.env` tại thư mục gốc của repo:

```dotenv
VNPAY_ENABLED=false
VNPAY_TMN_CODE=
VNPAY_HASH_SECRET=
VNPAY_PAYMENT_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
VNPAY_QUERY_URL=https://sandbox.vnpayment.vn/merchant_webapi/api/transaction
VNPAY_RETURN_URL=
VNPAY_IPN_URL=
PAYMENT_RESULT_URL=http://localhost:5173/payments/result
```

Đăng ký Merchant môi trường test tại [VNPay Sandbox](https://sandbox.vnpayment.vn/devreg) để nhận `vnp_TmnCode` và `vnp_HashSecret`, rồi điền vào `VNPAY_TMN_CODE` và `VNPAY_HASH_SECRET`. Khóa do VNPay cấp, không tự tạo. Giữ thông tin thật trong `.env` được Git bỏ qua; `.env.example` để trống khóa. Frontend tiếp tục dùng `VITE_API_URL=/api`; khóa VNPay chỉ nằm ở backend.

Mặc định `VNPAY_ENABLED=false`, nên chưa điền khóa và callback vẫn khởi động backend được. Khi bật `true`, backend kiểm tra đủ thông tin, các endpoint đúng môi trường Sandbox, callback HTTPS với đúng đường dẫn và trang kết quả thuộc `FRONTEND_ORIGINS`. Cấu hình dùng API 2.1.0, VND, tiếng Việt và múi giờ `Asia/Ho_Chi_Minh`. Không ghi khóa bí mật vào log hoặc trả cấu hình chứa khóa qua API. Hạn thanh toán lấy từ hạn giữ chỗ hiện có của đơn, không bắt đầu lại 10 phút.

### Luồng và API thanh toán

Trong đơn `PENDING_PAYMENT` còn hạn, chọn **Thanh toán VNPay Sandbox**. Backend lấy số tiền đã chốt trong MySQL, tạo mã tham chiếu riêng cho mỗi lần thử, ký URL bằng HMAC-SHA512 và chuyển khách sang cổng. Các yêu cầu đồng thời hoặc gửi lại sẽ dùng lại lần thanh toán đang chờ, không tạo thêm phiên thanh toán. Một đơn tối đa 10 lần thử; chỉ được thử lại sau kết quả thất bại/hủy rõ ràng và khi đơn còn hiệu lực.

Nếu rời trang VNPay khi chưa thanh toán rồi mở lại đơn, chọn **Tiếp tục thanh toán** để mở đúng URL đã lưu của giao dịch đang chờ. Backend kiểm tra lại quyền Guest/tài khoản, trạng thái đơn, sân và thời hạn trước khi trả URL; không tạo mã tham chiếu mới hoặc thay đổi hạn giữ chỗ/hạn thanh toán. Hành vi này vẫn đúng khi mở bằng phiên truy cập mới hoặc trình duyệt còn lưu mã yêu cầu của một lần thử cũ. Hết hạn hoặc đã xác nhận thanh toán thì không được tiếp tục. Nếu đã thanh toán tại cổng nhưng đơn chưa cập nhật, dùng **Tôi đã thanh toán — kiểm tra kết quả**; lỗi QueryDr không phải kết luận giao dịch thất bại.

| API | Quyền và tác dụng |
|---|---|
| `POST /api/bookings/:id/payments` | Chủ tài khoản hoặc Guest; `{provider: "VNPAY", requestKey: UUID, accessToken?: string}` |
| `POST /api/bookings/:id/payments/refresh` | Cùng quyền của đơn; `{accessToken?: string}`; kiểm tra lại với QueryDr |
| `POST /api/payments/vnpay/recover` | `{returnToken}`; khôi phục ngữ cảnh quay về, đơn tài khoản vẫn yêu cầu đúng phiên đăng nhập |
| `GET /api/payments/vnpay/result/:reference` | Cùng quyền của đơn; Guest gửi `X-Booking-Token`; mã tham chiếu không thay thế quyền truy cập |
| `GET /api/payments/vnpay/ipn` | Callback công khai, xác minh chữ ký và dữ liệu VNPay trước khi cập nhật |
| `GET /api/payments/vnpay/return` | Xác minh thông tin rồi chuyển trình duyệt về frontend; không cập nhật trạng thái thanh toán/đơn |

POST dùng session/CSRF như các chức năng hiện có. Callback GET của VNPay không yêu cầu phiên đăng nhập của khách, nhưng bắt buộc kiểm tra chữ ký, merchant, số tiền, mã tham chiếu và kết quả giao dịch. Backend phản hồi IPN sau khi transaction MySQL hoàn tất; thông báo lặp không tạo thanh toán hoặc xác nhận trùng. Các thao tác thanh toán, hết hạn và bỏ giữ chỗ khóa hàng sân theo cùng thứ tự, sau đó khóa đơn. Số tiền gửi sang cổng nhân 100 bằng Decimal; số tiền trong database vẫn theo VND.

Chỉ kết quả thành công đã xác thực qua IPN/QueryDr mới có thể chuyển đơn sang `CONFIRMED`. Nếu đơn đã hết hạn/được giải phóng, khung giờ đã bắt đầu hoặc có xung đột, giao dịch thành công vẫn được lưu `SUCCEEDED + NEEDS_REVIEW`, không tự phục hồi đơn hay lấy sân của người khác. Kết quả nghi ngờ/chưa kết luận cũng được đánh dấu cần kiểm tra và chặn trả tiền thêm. Không triển khai hoàn tiền.

Trước khi chuyển trang, trình duyệt lưu ngữ cảnh do backend mã hóa AES-GCM, tối đa 24 giờ, trong sessionStorage/localStorage. Ngữ cảnh gắn với đúng lần thanh toán và cho phép Guest mở lại liên kết đơn sau khi quay về, kể cả tab mới trong cùng trình duyệt/origin. Không đưa Guest token vào URL thanh toán, nội dung đơn gửi VNPay hoặc query của trang kết quả. Đổi trình duyệt/origin hoặc xóa bộ nhớ thì Guest cần dùng liên kết đơn đã sao chép; đơn của tài khoản cần đăng nhập lại đúng tài khoản.

Backend đối chiếu các lần thanh toán đang chờ/hết hạn trong 24 giờ gần nhất theo từng lô mỗi phút; mỗi lần thanh toán được truy vấn tối đa một lần/phút trên mỗi tiến trình. Nút **Kiểm tra kết quả thanh toán** dùng cùng cơ chế. Lỗi mạng, lỗi QueryDr hoặc phản hồi không xác thực không được coi là thanh toán thất bại. Giao diện tiếp tục lấy trạng thái từ backend.

`npm run test:payments` build backend rồi chạy kiểm tra tích hợp với MySQL/Redis thật và khóa merchant giả, không gửi giao dịch tới VNPay hay email thật. Bao gồm Guest/tài khoản, CSRF/phân quyền, nhiều sân, số tiền từ server, yêu cầu đồng thời, IPN lặp/sai chữ ký/sai số tiền, Return không xác nhận đơn, khôi phục Guest, thử lại sau thất bại/hủy, hết hạn, thành công về muộn, chống ghi nhận trùng mã cổng và QueryDr. Cần thử thêm thẻ test tại [trang demo chính thức](https://sandbox.vnpayment.vn/apis/vnpay-demo/) để xác nhận việc gửi IPN của merchant đã cấu hình.

Kết quả kiểm tra trên môi trường phát triển ngày 05/11/2026: VNPay Sandbox đã gửi IPN hợp lệ qua ngrok; đơn Guest và đơn của tài khoản đều chuyển `CONFIRMED`, giao dịch `SUCCEEDED / APPLIED`, backend phản hồi `RspCode=00`. Phát lại dữ liệu đã được cổng ký sau khi đơn hết hạn cũng đã được kiểm tra: giao dịch ghi nhận thành công/cần kiểm tra, đơn không được phục hồi. API QueryDr thực tế vẫn trả `99 / Unexpected error` tại thời điểm kiểm tra; chưa xác định được nguyên nhân phía cổng hoặc yêu cầu kết nối cụ thể của merchant. Luồng QueryDr đã được kiểm tra tự động với phản hồi mô phỏng có chữ ký, nhưng chưa xác minh thành công với endpoint sandbox thật. Cần đối chiếu điểm này với VNPay trước khi dựa vào QueryDr làm phương án thay thế IPN. Backend giữ nguyên trạng thái đã biết khi QueryDr lỗi, không kết luận thất bại và không xác nhận đơn từ Return URL.

### Việc cần kiểm tra lại trước khi hoàn thiện dự án

- [ ] **VNPay QueryDr vẫn trả mã `99` trên Sandbox.** Ngày 13/11/2026, truy vấn ba đơn đã thanh toán đều nhận HTTP `200` với mã `99` và phản hồi không có chữ ký. Ngày giao dịch khớp yêu cầu thanh toán gốc. Thử IP công khai và mã giao dịch VNPay cũng cho cùng kết quả. Cần đối chiếu log phía VNPay để xác định nguyên nhân.
- Dùng lệnh chỉ đọc `node test/querydr.sandbox.mjs --booking=ID_DON_SANDBOX` trong thư mục `NestJS` sau khi build. Thay `ID_DON_SANDBOX` bằng mã đơn có giao dịch Sandbox thành công. Công cụ in mã yêu cầu, thời điểm và mã phản hồi để đối chiếu log, không in khóa hoặc chữ ký và không cập nhật database.
- [ ] Kiểm tra tình huống khách đã thanh toán nhưng IPN không đến/chậm: QueryDr cần trả kết quả có chữ ký hợp lệ, đúng số tiền và đúng giao dịch trước khi xác nhận đơn. Nếu vẫn trả `99`, chuẩn bị thông tin yêu cầu đã loại bỏ khóa bí mật để nhờ VNPay đối chiếu log. Không coi kiểm thử mô phỏng là xác nhận QueryDr thật đã hoạt động.

Trong thời gian chờ kiểm tra lại, tiếp tục dùng IPN đã xác thực cho luồng xác nhận chính; giữ nguyên hạn giữ chỗ khi tiếp tục bằng URL cũ. Lỗi QueryDr không tạo giao dịch mới, không tự xác nhận đơn và không kết luận khách chưa thanh toán.

### Ngrok cho callback trên máy cá nhân

Cài ngrok trên Windows nếu chưa có:

```powershell
winget install ngrok -s msstore
```

Mở terminal mới sau khi cài, lấy authtoken từ [ngrok Dashboard](https://dashboard.ngrok.com), rồi chạy trên máy của bạn:

```powershell
ngrok version
ngrok config add-authtoken "YOUR_NGROK_AUTHTOKEN"
```

Chạy backend/frontend như hướng dẫn đầu README. Trong terminal riêng, dùng tên miền trong mục Domains của tài khoản ngrok để mở đường dẫn HTTPS cho backend cổng `3000`.

```powershell
ngrok http 3000 --url https://YOUR_DOMAIN
```

Ví dụ với tài khoản sở hữu tên miền đang dùng trong dự án:

```powershell
ngrok http 3000 --url https://shopper-march-playroom.ngrok-free.dev
```

Người chạy trên máy khác dùng tên miền gắn với tài khoản ngrok của mình. Giữ terminal mở và kiểm tra `https://YOUR_DOMAIN/api/health` trả `"status":"ok"`. Dùng cùng tên miền cho hai biến dưới đây. Website vẫn mở bằng `http://localhost:5173` và dùng proxy API hiện tại:

```dotenv
VNPAY_RETURN_URL=https://YOUR_DOMAIN/api/payments/vnpay/return
VNPAY_IPN_URL=https://YOUR_DOMAIN/api/payments/vnpay/ipn
```

Cần cung cấp/cập nhật IPN URL với VNPay theo [hướng dẫn tích hợp](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html) và email thông tin Merchant. Trang SIT là `https://sandbox.vnpayment.vn/vnpaygw-sit-testing/user/login`, dùng tài khoản Merchant của bạn. Chỉ điền `VNPAY_IPN_URL` trong `.env` không tự đăng ký URL với VNPay. Khi tên miền ngrok thay đổi, cập nhật cả callback trong `.env` và cấu hình IPN của VNPay. Điền đủ thông tin, đổi `VNPAY_ENABLED=true` rồi khởi động lại backend khi thử tích hợp. Ngrok có thể hiển thị trang **Visit Site** khi trình duyệt quay về lần đầu.

Tham khảo [cài ngrok trên Windows](https://ngrok.com/download/windows?tab=install). Không cần cài thêm thư viện npm cho VNPay; phần tích hợp dùng `node:crypto` và `fetch` của Node.js 22.

## Chat với cụm sân trước khi đặt

- Trang chi tiết cụm sân có nút **Chat với cụm sân** cho Guest và Customer. Không cần tạo đơn hoặc gửi yêu cầu hủy. Guest nhập tên; Customer dùng họ tên trong tài khoản.
- Customer mở lại hội thoại tại `/messages` hoặc trang cụm sân; mỗi tài khoản có một hội thoại cho mỗi cụm sân. Guest được cấp mã truy cập riêng, chỉ lưu mã băm trong MySQL; trình duyệt giữ mã trong `sessionStorage`, tối đa 20 hội thoại. Guest mở lại tại `/messages` trong cùng phiên/tab. Nếu đóng phiên hoặc xóa dữ liệu trình duyệt thì không có cách khôi phục bằng tên/số điện thoại; đăng nhập không tự gắn chat Guest vào tài khoản.
- STAFF/OWNER vào **Quản lý sân → Hộp thư cụm sân** (`/management/venues/:id/messages`). Mọi người được phân công thấy hội thoại chờ. Chỉ một người **Tiếp nhận trò chuyện** thành công; sau đó khách và đúng người phụ trách được đọc/gửi. Người khác không còn được xem nội dung. Nếu người phụ trách bị gỡ quyền/phân công, hội thoại trở lại hàng chờ cho người còn quyền tiếp nhận.
- Tin nhắn dùng lại bảng `tin_nhan`, hội thoại trong `hoi_thoai`. Chỉ thêm model `HoiThoai` so với bản chưa có chat cụm sân. Socket.IO namespace `/support` dùng chung transport `/api/booking-chat/socket.io`; sự kiện `support:updated` yêu cầu tải bù tin qua API có kiểm tra quyền. Tải lại trang hoặc kết nối lại không mất tin đã lưu; có phân trang lịch sử và chống lưu lặp khi gửi lại cùng yêu cầu. Đường dẫn transport được giữ để lịch sân realtime tiếp tục hoạt động.
- Có giới hạn 20 lượt bắt đầu chat/10 phút/IP, 30 lượt tiếp nhận/phút/tài khoản và 30 tin/phút/tài khoản hoặc mã chat Guest. API vẫn yêu cầu CSRF cho thao tác ghi. Mã Guest không đưa vào URL hay thông báo realtime. Cơ chế realtime hiện chạy trên một backend; nhiều backend cần adapter dùng chung.
- Khi cập nhật từ bản cũ, dừng backend đang chạy, sao lưu database rồi chạy `npm run db:migrate` và `npm run db:generate` với MySQL/Redis đã bật, sau đó khởi động lại backend. Migration `20261127100000_reuse_chat_messages` chuyển tin nhắn cụm sân sang `tin_nhan` trước khi bỏ bảng trùng `tin_nhan_ho_tro`. Hội thoại và mã truy cập Guest được giữ nguyên; mã tin nhắn chuyển sang có thể thay đổi nên cần tải lại trang chat. Lịch sử chat hủy đơn cũ vẫn được giữ trong `tin_nhan` với `maHoiThoai = NULL`, không công khai qua API chat cụm sân và không tự gộp vào hội thoại mới.

Kiểm thử: `npm run test:chat` kiểm tra chat cụm sân và xác nhận API chat hủy đơn đã được gỡ. `npm run test:api` cũng bao gồm bộ test này. Các test dùng dữ liệu tạm riêng, không gửi email hoặc thanh toán VNPay thật.

## Đăng ký, đăng nhập và phân quyền

| Trang | Chức năng |
|---|---|
| `/register` | Số điện thoại Việt Nam, email, họ tên, mật khẩu và nhập lại mật khẩu; tạo tài khoản sau khi xác thực OTP email |
| `/login` | Hai tab số điện thoại/email và mật khẩu; đăng nhập Google |
| `/verify-email` | Nhập OTP, đếm thời gian còn lại, gửi lại mã |
| `/forgot-password` | Yêu cầu OTP đặt lại mật khẩu qua email |
| `/reset-password` | Đặt mật khẩu mới sau bước OTP |
| `/account` | Xem và sửa họ tên, số điện thoại; đổi mật khẩu bằng mật khẩu hiện tại |
| `/management` | ADMIN xem mọi cụm sân; OWNER/STAFF chỉ xem các cụm được phân công |
| `/management/venues/:id` | Xem cụm trong phạm vi quản lý. OWNER được phân công có thể thêm sân, đổi tên, đổi trạng thái và quản lý bảng giá |
| `/admin/users` | ADMIN tìm/lọc tài khoản, xem chi tiết, sửa họ tên/số điện thoại, khóa/mở khóa, xóa tài khoản chưa có dữ liệu và phân quyền/phân công cụm sân |

Mật khẩu dài 8–128 ký tự, băm bằng Argon2id. Số điện thoại được chuẩn hóa về dạng `0xxxxxxxxx`; email chuyển về chữ thường. Đăng ký thông thường bắt buộc cả số điện thoại và email. Tài khoản mới luôn là CUSTOMER. Tài khoản Google mới có thể chưa có số điện thoại hoặc mật khẩu; nếu muốn dùng mật khẩu, người dùng có thể thực hiện quên mật khẩu bằng email đã xác thực.

OTP mặc định có 6 chữ số, hết hạn sau 5 phút, chờ 60 giây trước khi gửi lại và tối đa 5 lần nhập sai cho mỗi mã. OTP, yêu cầu xác thực và phiên đăng nhập nằm trong Redis; chỉ mã băm OTP được lưu. OTP và vé đặt lại mật khẩu ràng buộc với phiên trình duyệt, nên cần hoàn tất trên cùng trình duyệt và địa chỉ truy cập. Gửi lại OTP làm vô hiệu mã trước đó. Có giới hạn tần suất gửi mã và đăng nhập.

Session nằm trong Redis, cookie HttpOnly/SameSite=Lax, thời hạn đăng nhập mặc định 24 giờ. Đăng xuất hủy phiên cũ. Đổi mật khẩu hoặc quyền/phân công tăng phiên bản xác thực; phiên cũ bị từ chối ở lần kiểm tra tiếp theo. API kiểm tra quyền và phạm vi cụm sân ở backend. Không thể hạ quyền, khóa hoặc xóa ADMIN hoạt động cuối cùng qua API.

### Quản lý tài khoản bằng ADMIN

Tại `/admin/users`, ADMIN có thể lọc vai trò/trạng thái, xem thông tin và dữ liệu liên quan, sửa họ tên/số điện thoại, khóa/mở khóa và phân quyền. Email, mật khẩu và liên kết Google không sửa ở đây. Sửa thông tin bằng ADMIN hoặc khóa/mở khóa sẽ thu hồi các phiên cũ; người dùng cần đăng nhập lại. Khóa chặn cả đăng nhập mật khẩu và Google, không gửi OTP khôi phục cho tài khoản bị khóa, không phục hồi phiên cũ sau khi mở khóa. Chat của khách chuyển sang chỉ xem lịch sử nếu người xét duyệt bị khóa; không duyệt hồ sơ tạo cụm cho người gửi đang bị khóa.

Khóa cần lý do từ 2–500 ký tự. Không tự khóa/xóa tài khoản đang đăng nhập. Trước khi khóa OWNER, đổi vai trò hoặc gỡ phân công của OWNER, từng cụm bị ảnh hưởng phải có một OWNER khác đã xác thực và đang mở. Phân công người thay thế bằng **Phân quyền** trước khi thao tác. Đơn đặt, thanh toán và lịch sử được giữ nguyên.

Chỉ xóa vĩnh viễn tài khoản chưa có phân công, đơn đặt, tin nhắn, yêu cầu hủy, lịch sử đổi sân, hồ sơ đã gửi/xét duyệt hoặc ảnh đã tải. Form yêu cầu nhập lại đúng email; tài khoản có dữ liệu được hướng dẫn dùng chức năng khóa. Khóa ngoại và kiểm tra trong transaction bảo vệ dữ liệu khi có yêu cầu đồng thời.

Thông tin tài khoản có `version`; giao diện gửi phiên bản đã tải khi sửa/quản lý và báo `409` nếu tài khoản vừa thay đổi, yêu cầu tải lại trước khi thử tiếp. Không tự ghi đè thông tin từ tab cũ. Migration `20261120090000_admin_account_management` thêm trạng thái khóa, lý do/thời điểm và phiên bản quản lý, mặc định giữ tài khoản hiện có ở trạng thái mở. Sau khi pull code, chạy tại thư mục gốc rồi khởi động lại backend:

```powershell
npm run db:migrate
npm run db:generate
npm run dev:api
```

Không chạy reset hoặc seed để cập nhật tính năng này.

Google ID token được backend xác minh chữ ký, audience, email đã xác thực và nonce dùng một lần. Khi email đã có tài khoản, cần OTP trước khi liên kết Google để giữ nguyên tài khoản, mật khẩu và vai trò. Email Google không thuộc Gmail/Workspace cũng cần thêm OTP.

### SMTP và Google

Điền các biến trong `.env` local: `EMAIL_MODE=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `GOOGLE_CLIENT_ID`, `OTP_SECRET`, `SESSION_SECRET`. Gmail thường dùng `smtp.gmail.com`, cổng 465, `SMTP_SECURE=true` và App Password. Cổng 587 dùng `SMTP_SECURE=false` để kết nối STARTTLS. Không đưa App Password vào Git.

Sinh hai bí mật riêng, chạy lệnh sau hai lần rồi điền mỗi kết quả vào một biến:

```powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
```

Trong `ReactJS/.env.local`, đặt `VITE_GOOGLE_CLIENT_ID` giống `GOOGLE_CLIENT_ID`. Google OAuth client loại Web application cần khai báo Authorized JavaScript origins đúng địa chỉ sử dụng, ví dụ `http://localhost:5173` và `http://127.0.0.1:5173`. Dùng thống nhất một địa chỉ khi thực hiện OTP; cookie của localhost và 127.0.0.1 tách biệt. Thay `.env` cần khởi động lại tiến trình tương ứng.

### Tài khoản demo trong seed

Chạy `npm run db:seed` tại thư mục gốc của repo để bổ sung các tài khoản còn thiếu:

| Email đăng nhập | Vai trò | Phạm vi quản lý ban đầu |
|---|---|---|
| `admin@gmail.com` | ADMIN | Toàn hệ thống |
| `owner@gmail.com` | OWNER | AdSp Linh Trung |
| `staff@gmail.com` | STAFF | AdSp Linh Trung |
| `customer@gmail.com` | CUSTOMER | Không có quyền quản lý |

Mật khẩu chung ban đầu: `123456789abc`. Mật khẩu lưu trong MySQL bằng Argon2id. Đây là tài khoản demo cục bộ, được đánh dấu đã xác thực email để đăng nhập trực tiếp; seed không gửi email. Dùng tab Email tại `/login`. Các tài khoản này chưa có số điện thoại hoặc liên kết Google; để thử OTP, đăng nhập số điện thoại và Google, hãy đăng ký/liên kết bằng email và số điện thoại của bạn.

Chạy lại seed không tạo trùng tài khoản, không khôi phục mật khẩu, vai trò hoặc phân công đã được thay đổi. Nếu email đã tồn tại trước lần seed đầu tiên, tài khoản đó cũng được giữ nguyên.

### Cấp ADMIN cho tài khoản riêng

Đăng ký và xác thực email trên website trước. Sau đó, tại thư mục gốc của repo, chạy lệnh cục bộ sau với email của tài khoản đó:

```powershell
npm run auth:admin -- --email=your-email@example.com
```

Lệnh build backend rồi cấp ADMIN cho tài khoản đã tồn tại và xác thực; không tạo tài khoản hoặc mật khẩu mặc định. Đăng nhập lại rồi vào `/admin/users` để phân quyền STAFF/OWNER và chọn cụm sân cho các tài khoản khác đã đăng ký.

### API xác thực

`GET /api/auth/session` trả về người dùng hiện tại (hoặc null), CSRF token và trạng thái cấu hình Google. `GET /api/auth/me` có cùng cấu trúc phản hồi. Trước POST/PATCH/DELETE, client lấy session, giữ cookie và gửi JSON với `X-CSRF-Token`; Origin phải thuộc `FRONTEND_ORIGINS`. Frontend đã xử lý các bước này, không lưu session token vào localStorage.

- `POST /api/auth/register`: `{name, email, phone, password, confirmPassword}`.
- `POST /api/auth/login`: `{method: "email" | "phone", identifier, password}`.
- `POST /api/auth/logout`: `{}`.
- `POST /api/auth/forgot-password`: `{email}`; cùng thông báo cho email có/không có tài khoản.
- `POST /api/auth/otp/resend`: `{challengeId}`.
- `POST /api/auth/otp/verify`: `{challengeId, code}`.
- `POST /api/auth/reset-password`: `{resetToken, password, confirmPassword}`.
- `PATCH /api/users/me`: `{name, phone?}`; yêu cầu đăng nhập và CSRF. Họ tên từ 2–100 ký tự, số điện thoại Việt Nam được chuẩn hóa và không được trùng tài khoản khác; để trống hoặc `null` để bỏ số điện thoại. Bỏ trường `phone` thì giữ nguyên số hiện tại. Trả `{name, phone, session}` để đồng bộ thông tin tài khoản. Không sửa email hoặc quyền qua API này.
- `POST /api/auth/change-password`: `{currentPassword, password, confirmPassword}`; yêu cầu đăng nhập và CSRF. Mật khẩu mới từ 8–128 ký tự, khác mật khẩu hiện tại. Đổi thành công trả phiên đăng nhập mới cho thiết bị hiện tại và thu hồi các phiên cũ khác. Tài khoản Google chưa có mật khẩu dùng luồng đặt lại qua email/OTP để thiết lập.
- `GET /api/auth/google/challenge`, sau đó `POST /api/auth/google`: `{credential, nonce}`.
- `GET /api/management/venues`, `GET /api/management/venues/:id`: STAFF/OWNER/ADMIN.
- `GET /api/admin/users?q=&page=1&pageSize=10&status=all&role=`: ADMIN; `status` nhận `all/active/blocked`, `role` để trống hoặc `CUSTOMER/STAFF/OWNER/ADMIN`.
- `GET /api/admin/users/:id`: thông tin chi tiết, trạng thái/phiên bản, cụm được phân công, số dữ liệu liên quan và `canDelete`; chỉ ADMIN, không trả mật khẩu băm hoặc Google ID.
- `PATCH /api/admin/users/:id/profile`: `{name, phone?, version}`; ADMIN, cùng quy tắc họ tên/số điện thoại với hồ sơ cá nhân.
- `PATCH /api/admin/users/:id/status`: `{blocked, reason?, version}`; ADMIN, bắt buộc `reason` khi khóa.
- `DELETE /api/admin/users/:id`: JSON `{confirmationEmail, version}`; ADMIN, chỉ xóa khi chưa có dữ liệu liên quan.
- `PATCH /api/admin/users/:id/access`: `{role, venueIds, version}`; ADMIN. CUSTOMER/ADMIN dùng danh sách cụm rỗng. UI luôn gửi `version`; API tạm nhận thiếu phiên bản để tương thích client phân quyền cũ.

### Kiểm tra thủ công

1. Mở `/register`, nhập đủ thông tin, kiểm tra email và xác thực OTP; thử mã sai, gửi lại và email trùng.
2. Đăng nhập bằng email, đăng xuất, rồi đăng nhập bằng số điện thoại; tải lại trang để kiểm tra giữ phiên.
3. Thử quên mật khẩu và OTP; kiểm tra mật khẩu/phiên cũ không còn dùng được.
4. Đăng nhập Google thật; trường hợp trùng email cần xác nhận OTP để liên kết.
5. CUSTOMER không truy cập được khu vực quản lý; STAFF/OWNER chỉ thấy cụm được phân công; ADMIN cấp quyền tại `/admin/users`.
6. Mở `/account`, sửa họ tên/số điện thoại, lưu và tải lại; thử số sai hoặc trùng. Đổi mật khẩu với mật khẩu hiện tại đúng/sai, xác nhận thiết bị hiện tại giữ đăng nhập, các phiên cũ khác hết hiệu lực và mật khẩu mới dùng được khi đăng nhập lại. Email hiển thị chỉ đọc.
7. ADMIN mở `/admin/users`: thử sửa từ hai tab; khóa/mở khóa tài khoản đã đăng nhập bằng mật khẩu/Google; tự khóa/xóa; gỡ OWNER duy nhất; xóa tài khoản trống bằng email xác nhận và từ chối xóa tài khoản đã có đơn/hồ sơ/ảnh. Kiểm tra lịch sử đơn và thanh toán vẫn còn sau khi khóa.

Chạy `npm run test:account` để kiểm tra cập nhật hồ sơ, quản lý tài khoản ADMIN, CSRF, quyền truy cập, thay đổi đồng thời và thu hồi phiên với MySQL/Redis thật. Bài kiểm tra chỉ tạo và dọn dữ liệu tạm của riêng mình, không đổi tài khoản demo.

Kiểm tra tự động trong lúc triển khai dùng MySQL/Redis thật với tài khoản tạm và email/Google identity mô phỏng; không gửi thư thật. Cần kiểm tra nhận OTP trong hộp thư và popup Google bằng tài khoản thật trên môi trường của bạn.

Khi triển khai frontend lên hosting riêng, cấu hình SPA fallback về `index.html` để tải trực tiếp `/venues/:id` hoạt động và reverse proxy `/api` về backend. Vite proxy chỉ chạy khi phát triển. Đổi `VITE_API_URL` cần khởi động lại Vite khi phát triển hoặc build lại frontend khi triển khai; không đặt bí mật trong biến `VITE_`.

### Đăng ký chủ sân và quản lý thông tin cụm sân

Sau khi cập nhật code, chạy `npm run db:migrate` và `npm run db:generate` ở thư mục gốc, rồi khởi động lại backend. Migration bổ sung bảng hồ sơ, ảnh và trường liên hệ/công khai; không reset database. Cụm sân đã có vẫn công khai để giữ hoạt động hiện tại.

`npm run dev:api` tự chạy lại Prisma Generate trước khi mở chế độ watch. Sau khi thay schema/migration trong lúc backend đang chạy, vẫn cần dừng và khởi động lại backend để nạp Prisma Client mới; tải lại danh sách hồ sơ trên trình duyệt trước khi sửa/hủy/duyệt. Nếu API trả hồ sơ thiếu `version`, không dùng giá trị mặc định để duyệt vì có thể ghi đè thông tin mới.

1. CUSTOMER vào `/owner-registration` từ trang tài khoản, nhập tên cụm, địa chỉ đầy đủ, số điện thoại liên hệ và 1–6 ảnh. Không cần nhập kinh độ/vĩ độ: dùng **Tìm địa chỉ**, chọn kết quả hoặc click/kéo ghim trên bản đồ để lưu vị trí. Form đăng ký/gửi lại hồ sơ yêu cầu chọn ghim trước khi gửi, để cụm được duyệt có vị trí trên bản đồ. OWNER dùng cùng trang để đăng ký thêm cụm. Mỗi tài khoản chỉ có một hồ sơ đang chờ duyệt hoặc cần bổ sung.
2. ADMIN vào `/admin/owner-applications`, xem hồ sơ và ảnh, duyệt hoặc yêu cầu bổ sung/từ chối kèm lý do. Người gửi có thể sửa hồ sơ đang chờ, cần bổ sung hoặc bị từ chối rồi gửi lại. Nút **Đóng biểu mẫu** chỉ đóng phần nhập; nút **Hủy đăng ký** có bước xác nhận riêng để hủy hồ sơ đã gửi.
3. Duyệt hồ sơ tạo cụm riêng tư và phân công cho người gửi trong cùng transaction; CUSTOMER được chuyển thành OWNER và cần đăng nhập lại. Gửi lại yêu cầu duyệt không tạo thêm cụm.
4. OWNER vào `/management`, mở cụm để cấu hình sân và bảng giá, sửa thông tin/ảnh rồi bật công khai. Cần số liên hệ, ít nhất một ảnh và một sân hoạt động có bảng giá; không yêu cầu tọa độ. Cụm riêng tư không xuất hiện trong danh sách, bản đồ hoặc API đặt sân công khai. ADMIN có thể sửa thông tin/công khai; thao tác sân và giá vẫn theo quyền OWNER hiện có.

Các nút mở Google Maps trong hồ sơ, chi tiết cụm và trang bản đồ vẫn tìm theo địa chỉ đã nhập. Vị trí chọn trong form được lưu cùng địa chỉ vào hồ sơ, giữ khi duyệt tạo cụm và dùng để ghim trên bản đồ tổng quan sau khi công khai. Giữ nguyên độ chính xác Decimal 7 chữ số hiện có; không cần migration mới. Hồ sơ/cụm cũ thiếu tọa độ vẫn đọc và sửa được; để cụm như TPT có ghim, OWNER mở **Quản lý → cụm sân → Sửa thông tin cụm sân**, tìm/chọn vị trí rồi lưu.

Nếu chỉ lưu địa chỉ mà chưa chọn ghim, cụm vẫn ở danh sách công khai nhưng chưa có ghim. Khi tự sửa ô địa chỉ, form bỏ vị trí cũ để tránh ghim sai; chọn kết quả mới hoặc kéo bản đồ và bấm **Đặt ghim ở giữa bản đồ, giữ địa chỉ đã nhập** để giữ số nhà/hẻm tự điền. Khi tra địa chỉ ngược lỗi/không có dữ liệu, vị trí vừa chọn vẫn được giữ; không lấy tọa độ của đối tượng gần đó thay cho điểm click. API cũ không gửi tọa độ vẫn được hỗ trợ: giữ ghim khi địa chỉ không đổi, xóa ghim khi địa chỉ đổi. API mới gửi `longitude`/`latitude` cùng là số hoặc cùng `null`; không nhận nửa cặp hoặc giá trị ngoài giới hạn.

Form chọn vị trí dùng **Leaflet 1.9.4 (bản đồ 2D)**, không cần WebGL2/worker; trang bản đồ tổng quan `/venues/map` vẫn dùng MapLibre/OpenFreeMap. Sau khi pull phiên bản này, chạy `npm ci` tại thư mục gốc để cài dependencies và khởi động lại Vite. Các thao tác tìm địa chỉ, click/kéo ghim và lưu tọa độ không đổi. Nếu tải nền lỗi, nút **Thử tải lại bản đồ** giữ thông tin form và vị trí đã chọn; nút đặt ghim giữa bản đồ chỉ bật sau khi nền có ảnh tải thành công. Mở/đóng form sẽ dọn bản đồ, sự kiện và bộ theo dõi kích thước để tránh lỗi khởi tạo lại.

Bản đồ 2D mặc định dùng `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, hiển thị nguồn OpenStreetMap, dùng cache HTTP của trình duyệt và không có tính năng tải hàng loạt/offline. Không đặt Referrer-Policy chặn Referer. Xem [chính sách tiles](https://operations.osmfoundation.org/policies/tiles/). Có thể đổi `VITE_LOCATION_TILE_URL` và `VITE_LOCATION_TILE_ATTRIBUTION` trong `ReactJS/.env.local`; đổi biến cần khởi động lại Vite hoặc build lại frontend. Hai biến này riêng với `VITE_MAP_STYLE_URL` của bản đồ tổng quan. Ghim được vẽ bằng CSS để không phụ thuộc đường dẫn ảnh marker khi deploy. Leaflet dùng `[latitude, longitude]`; API/database vẫn dùng các trường `latitude` và `longitude` riêng, không đảo thứ tự.

Tìm địa chỉ dùng proxy Nominatim qua backend. **Không dùng autocomplete bằng Nominatim công khai**; chỉ gọi tìm kiếm khi nhấn nút, tra ngược sau click/kéo ghim (chờ 1,2 giây sau thao tác cuối). [Chính sách Nominatim](https://operations.osmfoundation.org/policies/nominatim/) giới hạn tổng lưu lượng toàn ứng dụng tối đa 1 request/giây, yêu cầu nhận diện ứng dụng, cache và ghi nguồn OpenStreetMap. Backend dùng Redis chung để cache 24 giờ, khóa một yêu cầu đang chạy và cách các lần bắt đầu ít nhất 1,1 giây; trả 429 khi bận, không tự gọi lặp. Khi triển khai nhiều backend, phải dùng chung Redis và dịch vụ geocoding. Tài khoản phải đăng nhập (CUSTOMER/OWNER/ADMIN) để dùng `GET /api/venue-locations/search?q=...` và `GET /api/venue-locations/reverse?longitude=...&latitude=...`; không dùng các API này làm dịch vụ tra địa chỉ công khai.

Không cần API key/thẻ thanh toán. Có thể đổi dịch vụ tương thích Nominatim bằng `GEOCODING_BASE_URL` (HTTPS) hoặc tắt bằng `GEOCODING_ENABLED=false`, rồi khởi động lại backend. Khi tắt vẫn chọn ghim/nhập địa chỉ bằng tay được. Chỉ gửi địa chỉ cơ sở công khai, không gửi thông tin cá nhân/bí mật. Dữ liệu OSM có thể thiếu số nhà/hẻm, vì vậy người dùng phải kiểm tra kết quả. Chọn ghim/tìm địa chỉ không tự sửa dữ liệu cũ hay phát sinh geocoding hàng loạt.

| Trạng thái hồ sơ | Người đăng ký | ADMIN |
|---|---|---|
| Chờ duyệt | Sửa rồi gửi lại, hoặc hủy đăng ký | Duyệt / yêu cầu bổ sung / từ chối |
| Cần bổ sung | Sửa gửi lại, hoặc hủy; vẫn chiếm một hồ sơ đang xử lý | Chờ người gửi bổ sung |
| Bị từ chối | Sửa gửi lại nếu chưa có hồ sơ đang xử lý khác, hoặc hủy | Xem lại lý do đã xử lý |
| Đã hủy | Xem lịch sử và đăng ký hồ sơ mới | Không thể duyệt hồ sơ đã hủy |
| Đã duyệt | Mở cụm được tạo để sửa; không sửa/hủy hồ sơ duyệt | Không tạo lại cụm khi bấm duyệt lặp |

Hủy đăng ký giữ hồ sơ/ảnh trong lịch sử, giải phóng quyền tạo hồ sơ mới, không xóa cụm hoặc đổi vai trò. Hồ sơ đang xử lý được trả riêng trong danh sách để luôn thấy dù đang ở trang lịch sử khác. Khi đăng ký hồ sơ mới, nhập thông tin và tải ảnh mới; ảnh hồ sơ cũ được giữ nguyên làm lịch sử.

Các API sửa/gửi lại (`PATCH /api/owner-applications/:id`), hủy (`POST /api/owner-applications/:id/cancel`) và duyệt (`POST /api/admin/owner-applications/:id/review`) yêu cầu `version` lấy từ hồ sơ vừa tải. Backend khóa theo người gửi và tăng phiên bản mỗi lần thay đổi; trả `409` khi tab dùng thông tin cũ. Do đó sửa/hủy và duyệt đồng thời chỉ có một kết quả hợp lệ; ADMIN phải tải lại nội dung mới trước khi duyệt. Không gửi lại thông tin cũ tự động khi gặp xung đột.

Kiểm tra hồi quy luồng hồ sơ gồm: sửa từ hai tab; ADMIN duyệt bản cũ; hủy và duyệt đồng thời; hủy lặp; sửa/hủy hồ sơ đã duyệt hoặc đã hủy; gửi lại hồ sơ bổ sung/từ chối; tạo mới sau hủy; một hồ sơ đang xử lý trên toàn bộ trang lịch sử; Guest, người khác và CSRF; giữ nguyên ảnh, quyền và cụm khi thao tác bị từ chối. Các kiểm tra sân/bảng giá, địa chỉ Google Maps, báo cáo và realtime tiếp tục chạy cùng bộ kiểm tra tích hợp.

Ảnh tải qua `POST /api/media/images` dùng phiên đăng nhập và CSRF, hỗ trợ JPEG/PNG/WebP tối đa 5 MB/ảnh. File lưu tại `NestJS/uploads/`, đã được bỏ qua trong Git; database lưu đường dẫn. Khi đổi máy/chia sẻ database phải chuyển cả thư mục ảnh. Chạy backend riêng trên hai máy không tự chia sẻ file ảnh; kho ảnh chung sẽ triển khai sau. Link ảnh có thể được xem bởi người có URL, vì vậy chỉ tải ảnh giới thiệu cơ sở, không tải giấy tờ riêng tư.

### Lịch sân cập nhật giữa các tab

Trang đặt sân dùng namespace Socket.IO `/availability` trên transport `/api/booking-chat/socket.io` hiện có. Sau khi giữ chỗ, bỏ giữ chỗ, hết hạn, xác nhận thanh toán, duyệt hủy hoặc đổi lịch, backend phát thông báo mã cụm sân và các tab tự tải lại lịch; không gửi danh tính hay nội dung đơn qua kênh công khai. Vẫn giữ tải lại định kỳ 10 giây khi mất kết nối. Cơ chế phát sự kiện hiện dùng cho một tiến trình backend; khi chạy nhiều instance cần adapter dùng chung. Reverse proxy khi deploy phải hỗ trợ WebSocket trên đường dẫn này.

### Báo cáo cho chủ sân

OWNER xem cụm được phân công, ADMIN xem toàn bộ tại `/management/venues/:id/reports`, chọn tối đa 366 ngày theo giờ Việt Nam:

- Tiền thanh toán: tổng giao dịch `SUCCEEDED` theo thời điểm thanh toán, kể cả đơn sau đó bị hủy; chưa trừ hoàn tiền. Phần cần đối chiếu được tách riêng, không coi là doanh thu đã chốt.
- Số đơn: theo ngày tạo, gồm các trạng thái được liệt kê trong báo cáo.
- Giờ đặt: tổng thời lượng các ô giờ còn hiệu lực của đơn `CONFIRMED`, theo ngày bắt đầu chơi; nhiều sân được cộng riêng. Chưa tính tỷ lệ lấp đầy.

Chạy `npm run test:bookings` để kiểm tra thêm realtime, hồ sơ, ảnh, công khai cụm và báo cáo với dữ liệu tạm trên MySQL/Redis local. Kiểm tra thủ công bằng hai tab đặt sân, và lần lượt dùng CUSTOMER → ADMIN → OWNER cho luồng đăng ký, duyệt và công khai.
