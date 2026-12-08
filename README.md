# GStudy Assets

Kho tài nguyên tập trung của GStudy.

## Cấu trúc dự kiến

- `learning-content/en-vi/`: catalog, lessons theo A1–C1, decks theo A1–C1.
- `dictionaries/`: descriptor và giấy phép từ điển.
- `models/`: descriptor và giấy phép model.
- `audio/`: tài nguyên âm thanh được phép phân phối.
- `resources/`: hướng dẫn học, ngữ pháp và ngữ âm.
- `scripts/`, `schemas/`: kiểm tra và build catalog khi triển khai.

## Học liệu mở rộng

Mục tiêu: 1.000 bài đọc và 500 bộ từ vựng mới (20 mục/bộ). Giữ nguyên 30 bài, 10 bộ và placement hiện có trong app. Nội dung mới tải theo nhu cầu, dùng offline sau khi xác minh và lưu. Giữ ID/version ổn định; không ghi đè dữ liệu học cá nhân.

Catalog chỉ công bố nội dung đã được duyệt; mỗi file có kích thước byte và SHA-256 thực tế. Không lưu secret hoặc dữ liệu người dùng. Model lớn ưu tiên upstream hoặc GitHub Releases sau khi kiểm tra quyền phân phối.

## Trạng thái

Khởi tạo tài liệu. Chưa có học liệu mở rộng, catalog phát hành, hosting Pages hoặc tích hợp app. Không công bố học liệu draft chưa được duyệt quyền phân phối.
