# MockAPI.io trong EconPlay

Base URL là `https://6b338fc9bd82a1468496323e.mockapi.io/api/v1`, khai báo trong `js/api.js`.
Project cần hai resource `concepts` và `exercises`. Tạo chúng trong dashboard MockAPI.io
với `id` tự sinh và các trường bên dưới.

| Resource | Trường |
|---|---|
| concepts | title, description, formula, example (String), topicId (Number) |
| exercises | title, question, type, options, correctAnswer, explanation, difficulty (String), topicId (Number) |

`options` là chuỗi JSON như `["10","20","30","40"]`. Ứng dụng cũng đọc được mảng.
Đáp án đúng phải trùng nội dung một lựa chọn.

## Luồng dữ liệu

HTML → `js/teacher.js` hoặc `js/exercise.js` → `js/api.js` → `fetch` → MockAPI.io.
GET tải danh sách, POST thêm, PUT sửa và DELETE xóa. Sau thao tác thành công,
danh sách trong bộ nhớ trang được cập nhật. Khi tải lại trang, ứng dụng đọc lại từ API.

Users, topics, simulations, submissions và tiến độ vẫn dùng LocalStorage.
Dữ liệu giáo trình và video giữ nguyên. Các khóa concepts/exercises cũ trong
LocalStorage được giữ lại nhưng không dùng làm nguồn dữ liệu cho hai resource này.
Không có thao tác nhập hoặc xóa dữ liệu cũ tự động.

## Demo

Chạy bằng Live Server, đăng nhập giảng viên và mở trang Khái niệm hoặc Bài tập.
Thêm một bản ghi mẫu, sửa, tải lại trang để thấy thay đổi, rồi xóa bản ghi mẫu đó.
Trang sinh viên lấy các bài tập có lựa chọn hợp lệ từ `exercises`.
Nếu API lỗi, kiểm tra kết nối và tên resource rồi tải lại trang.

Để chuyển dữ liệu mẫu cũ, nhập thủ công các trường kinh tế cần thiết qua dashboard
hoặc form giảng viên. Kiểm tra bản ghi hiện có trước khi thêm để tránh trùng.

## Kiểm tra

Chạy `node --test tests/mock-api.test.mjs` để kiểm tra luồng API bằng fetch giả lập.
Chạy `node tools/verify-learning.mjs` để kiểm tra giáo trình.
MockAPI.io là dịch vụ trực tuyến; thao tác ghi thay đổi dữ liệu của project trên dịch vụ.

## File thay đổi khi chuyển sang MockAPI.io

- `js/api.js`, `js/main.js` — kết nối, tải dữ liệu và xử lý lỗi.
- `js/teacher.js`, `teacher-exercise-build.html` — CRUD và tiêu đề bài tập.
- `js/exercise.js`, `js/admin.js` — bài tập sinh viên và số liệu dashboard.
- `tests/mock-api.test.mjs` — kiểm thử với fetch giả lập.
- `docs/mock-api.md` — hướng dẫn này.
