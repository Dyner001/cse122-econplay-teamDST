# Screen List – EconPlay

## I. Giới thiệu

### Mục đích

Tài liệu này kiểm kê các màn hình HTML có thật trong mã nguồn EconPlay, mô tả ngắn chức năng, nhóm người dùng, người phụ trách và mức độ triển khai. Đây là căn cứ để rà soát phạm vi giao diện và lên kế hoạch phát triển tiếp.

### Phạm vi

EconPlay là website hỗ trợ học và dạy Kinh tế vi mô, Kinh tế vĩ mô thông qua giáo trình, bài học, biểu đồ cung cầu, mô phỏng thị trường và bài tập. Danh sách dưới đây được đối chiếu với các file HTML ở thư mục gốc, module JavaScript trong `js/`, dữ liệu trong `data/` và CSS trong `css/`.

### Nhóm người dùng

- **Khách (Guest):** xem trang giới thiệu và bản khám phá; đăng nhập hoặc đăng ký.
- **Sinh viên (Student):** truy cập dashboard học tập, giáo trình, bài học và công cụ luyện tập.
- **Giảng viên (Lecturer):** quản lý nội dung, tạo bài tập/mô phỏng và chấm bài.
- **Quản trị viên (Admin):** xem dashboard, quản lý tài khoản và cấu hình.
- **Dùng chung:** hồ sơ cá nhân dành cho người dùng đã đăng nhập thuộc các vai trò.

Trạng thái mô tả mức độ thể hiện trong mã nguồn hiện tại. “Thử nghiệm” chỉ chức năng có tương tác nhưng còn dựa trên dữ liệu giả lập/trình duyệt, chưa phải dịch vụ vận hành hoàn chỉnh.

## II. Danh sách màn hình theo vai trò

### 1. Khách (Guest)

| STT | Tên màn hình | Tên file | Chức năng chính | Người phụ trách | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| 1 | Trang chủ | `index.html` | Giới thiệu EconPlay, dẫn tới các nội dung khám phá, giới thiệu và đăng ký. | LÊ VĂN SƠN | Hoàn thành |
| 2 | Giới thiệu EconPlay | `about.html` | Trình bày mục tiêu và giá trị của nền tảng học kinh tế. | LÊ VĂN SƠN | Hoàn thành |
| 3 | Khám phá mô phỏng thị trường | `visitor-preview.html` | Cho khách thay đổi mức giá và quan sát cung, cầu, trạng thái cân bằng trên mô hình minh họa. | LÊ VĂN SƠN | Thử nghiệm |
| 4 | Đăng nhập | `login.html` | Nhập thông tin đăng nhập và truy cập theo vai trò. | LÊ VĂN SƠN | Thử nghiệm |
| 5 | Đăng ký | `register.html` | Tạo tài khoản sinh viên hoặc gửi yêu cầu tài khoản giảng viên. | LÊ VĂN SƠN | Thử nghiệm |

### 2. Sinh viên (Student)

| STT | Tên màn hình | Tên file | Chức năng chính | Người phụ trách | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| 1 | Dashboard học tập | `student-dashboard.html` | Hiển thị tổng quan học tập, tiến độ/hoạt động gần đây và đường dẫn tới công cụ học. | LÊ VĂN SƠN | Thử nghiệm |
| 2 | Danh sách giáo trình | `student-courses.html` | Hiển thị các khóa Kinh tế vi mô và Kinh tế vĩ mô cùng tiến độ bài có nội dung. | LÊ VĂN SƠN | Đang phát triển |
| 3 | Chi tiết khóa học | `student-course.html` | Hiển thị mục tiêu, tiến độ và các chương; chương chưa có bài chi tiết được đánh dấu đang phát triển. | LÊ VĂN SƠN | Đang phát triển |
| 4 | Chương học | `student-chapter.html` | Trang học duy nhất cho mỗi chương: đầu chương, mục lục cuộn nội bộ, toàn bộ bài học (mục tiêu, khái niệm, công thức, ví dụ, mô phỏng, câu hỏi kiểm tra, bài tập, tóm tắt), tổng kết chương và tiến độ. `student-lesson.html?id=...` chuyển hướng tới đúng anchor của bài trong trang chương. | LÊ VĂN SƠN | Thử nghiệm |
| 5 | Biểu đồ cung cầu | `student-graph.html` | Điều chỉnh tham số và quan sát đường cung, cầu cùng điểm cân bằng. | LÊ VĂN SƠN | Thử nghiệm |
| 6 | Mô phỏng chính sách thị trường | `student-market-sim.html` | Mô phỏng tác động của thuế, trợ cấp, giá trần và giá sàn lên thị trường. | LÊ VĂN SƠN | Thử nghiệm |
| 7 | Bài tập kinh tế | `student-exercise.html` | Làm câu hỏi trắc nghiệm và nhận phản hồi/kết quả. | LÊ VĂN SƠN | Thử nghiệm |
| 8 | Kết quả học tập | `student-result.html` | Xem lịch sử kết quả luyện tập được lưu cho người dùng. | LÊ VĂN SƠN | Thử nghiệm |

### 3. Giảng viên (Lecturer)

| STT | Tên màn hình | Tên file | Chức năng chính | Người phụ trách | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| 1 | Dashboard giảng viên | `teacher-dashboard.html` | Tổng quan hoạt động/bài nộp và lối tắt tới các công cụ giảng viên. | ĐỖ ĐẠI DƯƠNG | Thử nghiệm |
| 2 | Quản lý khái niệm | `teacher-concept-manage.html` | Tạo, xem, sửa hoặc quản lý các khái niệm kinh tế. | ĐỖ ĐẠI DƯƠNG | Thử nghiệm |
| 3 | Xây dựng mô phỏng | `teacher-sim-build.html` | Tạo, xem trước và lưu cấu hình mô phỏng. | ĐỖ ĐẠI DƯƠNG | Thử nghiệm |
| 4 | Soạn bài tập | `teacher-exercise-build.html` | Tạo và quản lý nội dung bài tập. | ĐỖ ĐẠI DƯƠNG | Thử nghiệm |
| 5 | Chấm bài | `teacher-grading.html` | Xem bài nộp, nhập điểm và phản hồi. | ĐỖ ĐẠI DƯƠNG | Thử nghiệm |

### 4. Quản trị viên (Admin)

| STT | Tên màn hình | Tên file | Chức năng chính | Người phụ trách | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| 1 | Dashboard quản trị | `admin-dashboard.html` | Hiển thị tổng quan hệ thống và điều hướng tới quản lý người dùng/cấu hình. | NGUYỄN TIẾN THÀNH | Thử nghiệm |
| 2 | Quản lý người dùng | `admin-user-management.html` | Lọc và quản lý tài khoản, trạng thái; xử lý yêu cầu kích hoạt tài khoản giảng viên. | NGUYỄN TIẾN THÀNH | Thử nghiệm |
| 3 | Cấu hình hệ thống | `admin-config.html` | Xem và cập nhật các tùy chọn cấu hình có trong giao diện quản trị. | NGUYỄN TIẾN THÀNH | Thử nghiệm |

### 5. Màn hình dùng chung cho người dùng đã đăng nhập

| STT | Tên màn hình | Tên file | Chức năng chính | Người phụ trách | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| 1 | Hồ sơ cá nhân | `profile.html` | Xem và chỉnh sửa thông tin hồ sơ cá nhân của tài khoản hiện tại. | NGUYỄN TIẾN THÀNH (tích hợp dùng chung) | Thử nghiệm |

## III. Các thành phần giao diện dùng chung

Các thành phần dưới đây được xác nhận qua `js/main.js`, `js/profile.js`, `css/style.css`, `css/responsive.css` và cấu trúc HTML:

- **Header và điều hướng:** `js/main.js` dựng header theo trạng thái đăng nhập/vai trò; điều hướng hiển thị các liên kết phù hợp. Khi đã đăng nhập, menu khách như Trang chủ/Giới thiệu/Khám phá được thay bằng điều hướng theo vai trò và dashboard.
- **Menu tài khoản:** header có menu tài khoản cho người dùng đăng nhập, dẫn tới hồ sơ và đăng xuất.
- **Footer:** được dựng dùng chung bởi `js/main.js` tại các vị trí `[data-component="footer"]`.
- **Bảo vệ trang theo vai trò/đăng nhập:** `js/main.js` kiểm tra quyền sinh viên, giảng viên, quản trị viên hoặc yêu cầu đăng nhập trước khi hiển thị trang tương ứng.
- **Thành phần trình bày tái sử dụng:** `css/style.css` định nghĩa các quy tắc chung cho nút, thẻ nội dung, biểu mẫu, bảng, vùng chứa và các thành phần header/footer.
- **Responsive:** `css/responsive.css` xử lý menu header trên màn hình nhỏ, bố cục và footer thích ứng theo kích thước màn hình.

Không thấy một sidebar dùng chung cho các dashboard; điều hướng vai trò được triển khai trong header và các lối tắt/nội dung riêng của từng trang.

## IV. Tổng hợp số lượng màn hình

| Nhóm phân loại | Số màn hình |
| --- | ---: |
| Tổng số file HTML trong dự án | 22 |
| Khách (Guest) | 5 |
| Sinh viên (Student) | 8 |
| Giảng viên (Lecturer) | 5 |
| Quản trị viên (Admin) | 3 |
| Dùng chung | 1 |
| **Tổng các nhóm, không đếm trùng** | **22** |



