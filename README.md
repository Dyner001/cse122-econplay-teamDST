# EconPlay — Phase 1–3

EconPlay là frontend web application học kinh tế tương tác, được xây dựng bằng HTML semantic, CSS variables và JavaScript modules thuần. Các phase đầu tập trung vào trải nghiệm khách, học tập sinh viên và công cụ giảng viên.

## Đã hoàn thành

- Trang chủ với hero, biểu đồ cung cầu minh họa, feature cards, chủ đề và CTA.
- Trang giới thiệu học thuật, tối giản.
- Trang preview có slider giá và cập nhật lượng cầu/lượng cung, trạng thái cân bằng, thiếu hụt hoặc dư thừa.
- Đăng ký có validation và lưu user mới vào localStorage.
- Đăng nhập với 3 tài khoản demo và chuyển role về dashboard tương ứng (các dashboard sẽ được bổ sung ở Phase 2–4).
- Header/footer dùng render function chung; responsive desktop/tablet/mobile.
- Sinh viên có biểu đồ cung cầu, mô phỏng thuế/trợ cấp/giá trần/giá sàn, bài tập có lời giải và trang lịch sử.
- Giảng viên có dashboard, CRUD khái niệm/mô phỏng/bài tập và màn hình ghi điểm/nhận xét.
- Admin có dashboard thống kê, quản lý tài khoản theo role/trạng thái và cấu hình hệ thống.
- Chuỗi text được chuẩn hóa Unicode NFC ở tầng storage và trước khi render DOM.
- Dashboard sinh viên tổng hợp chủ đề, số bài hoàn thành, điểm trung bình và hoạt động gần đây.
- Profile có menu tài khoản, avatar chữ cái/ảnh, cập nhật tên/email/số điện thoại và lưu trên trình duyệt; đăng ký cho chọn Sinh viên hoặc gửi yêu cầu Giảng viên chờ admin duyệt.
- Dashboard là trang đích sinh viên duy nhất; menu không còn mục “Tổng quan” trùng với Dashboard.
- Mô phỏng Khám phá cập nhật đường giá, lượng cầu/lượng cung, phần thiếu hụt/dư thừa và điểm cân bằng theo thanh trượt.
- Ảnh học tập, thị trường, tài chính và thương mại dùng URL ảnh Unsplash được tối ưu kích thước; các ảnh tải dưới màn hình dùng lazy loading.
- Danh sách tác giả và nguồn ảnh: `IMAGE_SOURCES.md`.
- `js/api.js` cung cấp mock API async CRUD để có thể thay bằng backend mà ít sửa phần giao diện.
- Phân hệ giáo trình có hai lộ trình vi mô/vĩ mô, mỗi lộ trình gồm 10 chương được mô tả trong `data/curriculum.json`. Toàn bộ 20 chương đã có nội dung: 69 bài học (Vi mô 33 bài, Vĩ mô 36 bài), mỗi chương 3–4 bài, giữ nguyên 4 bài mẫu `micro-2-1`–`micro-2-4`. Mỗi bài có tình huống mở đầu, giải thích khái niệm, công thức, ví dụ tính toán, mô phỏng/đồ thị SVG theo chủ đề, nhiều câu kiểm tra, bài tập có lời giải, tổng kết và liên kết bài trước/sau; tiến độ lưu trên trình duyệt. Nội dung JSON được nạp trực tiếp ở runtime.
- **Mỗi chương một trang học duy nhất**: `student-chapter.html?course=<courseId>&chapter=<chapterId>` (ví dụ `student-chapter.html?course=macroeconomics&chapter=macro-ch01`) đọc trực tiếp `data/curriculum.json` + `data/lessons.json` và render toàn bộ bài của chương theo đúng thứ tự, không sao chép nội dung sang JSON mới. Đầu chương có tên khóa, số/tên chương, mô tả, mục tiêu tổng hợp, thời gian dự kiến và tiến độ; mục lục bên trái (desktop, sticky, làm nổi bật mục đang đọc) hoặc thu gọn bằng `<details>` (≤900px) cuộn tới anchor từng phần (`#chapter-video`, `#macro-1-1`, …, `#chapter-summary`) trên cùng trang và cập nhật URL, kèm nút “Lên đầu chương”. Mỗi bài là một phần nội dung đầy đủ (mục tiêu, tình huống, khái niệm, công thức, ví dụ, mô phỏng, câu hỏi kiểm tra, bài tập, tóm tắt, nguồn) với ID riêng cho từng quiz/mô phỏng; cuối chương có tổng kết, thuật ngữ, công thức, câu hỏi ôn tập, tiến độ, nút hoàn thành chương và chuyển chương trước/tiếp theo cùng khóa. Tiến độ vẫn lưu bằng `econplay_lessonProgress` theo ID bài học như cũ (hoàn thành 2/3 bài = 67%). Trang chi tiết khóa học có nút “Học chương” cho từng chương; liên kết cũ `student-lesson.html?id=<lessonId>` tự chuyển hướng tới trang chương chứa bài và cuộn đúng anchor; URL không hợp lệ hiển thị thông báo kèm liên kết về giáo trình. Dashboard sinh viên có thêm khối “Tiến độ học theo khóa” tổng hợp từ `lessonProgress`.
- Mô phỏng và đồ thị theo chủ đề (32 loại đang dùng): cung cầu/cân bằng/dịch chuyển, giá trần–sàn, thuế–trợ cấp, thặng dư, độ co giãn, đường ngân sách, lựa chọn tiêu dùng, sản xuất–chi phí, cạnh tranh hoàn hảo, độc quyền, lý thuyết trò chơi, ngoại tác, thị trường lao động, PPF, xếp loại khái niệm, chu kỳ kinh doanh, thành phần GDP, giảm phát GDP, giỏ CPI, lãi suất thực, thất nghiệp, AD–AS, số nhân tài khóa, đường nợ công, số nhân tiền, chính sách tiền tệ, tăng trưởng dài hạn và tỷ giá hối đoái. Logic tính toán tách khỏi hiển thị trong `js/learning-calculations.js`; renderer nằm ở `js/lesson-simulations.js` và `js/learning.js`.
- Bảng đối chiếu nguồn 20 chương: `docs/source-alignment.md`. Tài liệu dự án khác: `docs/project-proposal.md`, `docs/screen-list.md`, `docs/team-assignment.md`.
- Video mở đầu chương gắn theo dữ liệu: chương có trường `video` trong `data/curriculum.json` sẽ tự hiển thị trình phát ở đầu trang chương (mục “Video mở đầu” đầu tiên trong mục lục, kèm mô tả). Hiện có hai video (20 giây, 854×480, 24 fps, thuyết minh tiếng Việt, phụ đề in sẵn trong video): Vi mô chương 1 — “Chi phí cơ hội” (`video/chi-phi-co-hoi-20s.mp4`, ảnh bìa `video/chi-phi-co-hoi-poster.webp`) và Vĩ mô chương 1 — “Khi mọi người cùng giảm chi tiêu” (`video/giam-chi-tieu-20s.mp4`, ảnh bìa `video/giam-chi-tieu-poster.webp`), hiển thị một lần ở đầu trang chương nên có mặt trước cả 3 bài `macro-1-1`–`macro-1-3`. Riêng Chương 2 Kinh tế vi mô (`student-chapter.html?course=microeconomics&chapter=micro-ch02`) nhúng trực tiếp video Cung – Cầu (`video/cung-cau-20s.mp4`, ảnh bìa `video/poster.webp`) vào mục `#chapter-video` ở đầu trang, chỉ gồm khung video và thanh điều khiển mặc định của trình duyệt (không tiêu đề, mô tả, thông số hay danh sách cảnh); mục lục chương có liên kết “Video minh họa” tới `#chapter-video`. Trang video Cung – Cầu riêng đã được loại bỏ; liên kết từ trang chủ trỏ thẳng tới `#chapter-video` của chương 2. `tools/build-lessons.mjs` chép metadata `video` sang `data/chapters.json`; `tools/verify-learning.mjs` kiểm tra đường dẫn, tệp tồn tại và giá trị `placement` (vẫn giữ trong dữ liệu để tương thích).

## Chạy local

Mở thư mục dự án bằng VS Code và dùng Live Server, hoặc chạy một static server bất kỳ (ví dụ `python -m http.server 8000` hoặc `npx serve .`) rồi mở `index.html` qua địa chỉ local. Vì dùng JavaScript module và `fetch` dữ liệu JSON, cần chạy qua local server thay vì mở trực tiếp bằng `file://`.

## Tài khoản demo

| Role | Email | Password |
|---|---|---|
| Student | student@econplay.vn | 123456 |
| Teacher | teacher@econplay.vn | 123456 |
| Admin | admin@econplay.vn | 123456 |

## Cấu trúc

`css/style.css` chứa quy tắc dùng chung và giới hạn theo class trang; `css/responsive.css` chứa media queries. `js/` chứa component UI, authentication, storage abstraction, graph/simulation/exercise engine và module giảng viên. `js/learning.js` là bộ render dùng chung cho danh sách khóa học, chi tiết khóa học, trang chương (`student-chapter.html`), chuyển hướng `student-lesson.html` và khối tiến độ trên dashboard; `js/lesson-simulations.js` nhận `anchorId`/`prefix` để nhiều mô phỏng trên cùng trang hoạt động độc lập (mỗi mô phỏng truy vấn DOM trong container của riêng nó). `data/` chứa mock data ban đầu, danh mục giáo trình, nội dung từng chương trong `data/lessons-src/` và dữ liệu đã build `data/lessons.json`.

## Soạn nội dung và kiểm thử

- Nội dung bài học được soạn theo từng chương tại `data/lessons-src/<khóa>-chNN.json` (ví dụ `micro-ch02.json`, `macro-ch10.json`).
- `node tools/build-lessons.mjs` — validate dữ liệu nguồn, tự nối `previousLessonId`/`nextLessonId` theo thứ tự khóa → chương → bài, ghi `data/lessons.json`, cập nhật `data/courses.json` (`availableChapters`, `chapterCount`) và `data/chapters.json` (`lessonIds`, `nextChapterId`). Script báo lỗi và thoát mã 1 nếu dữ liệu không hợp lệ.
- `node tools/verify-learning.mjs` — kiểm tra toàn bộ 20 chương/69 bài (JSON, ID/slug trùng, chapterId/courseId, liên kết trước/sau, answerIndex, nội dung tạm, nguồn, cấu hình và kết quả mọi mô phỏng) và chạy unit test số học kèm trường hợp biên (mẫu số 0, tham số âm, tham số vượt khoảng) cho các hàm trong `js/learning-calculations.js`.

## Lưu ý bảo mật

Authentication, profile, phê duyệt giảng viên và phân quyền hiện chỉ là mô phỏng frontend bằng localStorage; người dùng có thể sửa dữ liệu từ trình duyệt. Không dùng để bảo vệ quyền truy cập thật. Production cần API xác thực phía server, lưu mật khẩu đã băm, kiểm tra quyền theo từng request và luồng phê duyệt được ghi nhận phía server.
