# Frontend AdSpBooking

Ứng dụng nằm trong ReactJS, được quản lý dưới workspace @adspbooking/web tại thư mục project. Công nghệ hiện tại: React + TypeScript + Vite và CSS thuần. Node.js hỗ trợ: nhánh 22 từ 22.12; phiên bản đã kiểm tra là 22.23.2.

## Các lệnh từ thư mục project

```powershell
npm install
npm run dev:web
npm run build:web
npm run lint --workspace=@adspbooking/web
```

## Cấu hình giao diện

- Plugin Vite chỉ dùng @vitejs/plugin-react.
- Alias @ trỏ tới ReactJS/src, được khai báo trong Vite và TypeScript.
- ReactJS/src/index.css chứa font hệ thống, màu nền và các quy tắc toàn cục.
- ReactJS/src/App.css chứa CSS thuần cho trang minh họa và các kích thước màn hình.
- ReactJS/src/App.tsx dùng React hooks, input/label/button HTML và dialog gốc của trình duyệt.
- Hộp thoại hỗ trợ đóng bằng Escape hoặc nút Đóng. Nút Nhập lại xóa các ô nhập. Thông tin chưa gửi tới backend.
- Đã gỡ Tailwind CSS, shadcn/ui, Radix, thư viện icon, font và các tiện ích chỉ dùng cho bộ UI cũ theo yêu cầu người dùng.
- Các component tái sử dụng sau này sẽ được viết bằng React/CSS khi có nhu cầu thực tế.

## Quản lý thư viện

node_modules và package-lock.json tại gốc project được npm workspaces quản lý. Chỉ thay đổi phụ thuộc thông qua npm; không tự di chuyển hoặc sửa mã trong node_modules.
