# GStudy English Assets

Kho tài nguyên tập trung của GStudy English.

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

## Công cụ và dữ liệu

Node.js 22+, không cần cài dependency. `npm test` chạy kiểm thử; `npm run validate` kiểm tra học liệu; `npm run build` tạo catalog public; `npm run build:internal` tạo catalog kiểm thử cục bộ. Quy trình và data contract: [docs/CONTENT_WORKFLOW.md](docs/CONTENT_WORKFLOW.md).

Học liệu chưa xác nhận quyền chỉ lưu cục bộ, kể cả thư mục drafts, catalog nội bộ và script tác giả chứa nội dung. Không push các file này lên GitHub Public. AI review được chấp nhận nhưng không thay thế xác nhận quyền phân phối. Catalog public chỉ chứa học liệu đủ điều kiện phát hành. Công cụ kiểm tra lịch sử outbound: `npm run check:public-push`.

Tiến độ thực tế được lưu cục bộ trong `reports/progress.json` khi chạy `node scripts/update-progress.mjs`. Mục tiêu mở rộng là 1.000 bài đọc và 500 bộ từ; mốc ưu tiên đầu tiên là 100 bài và 100 bộ. Không tính 30 bài/10 bộ gốc hoặc draft có sẵn vào số lượng biên soạn mới.

## Remote updates

`npm run build:updates` sinh manifest từ config và catalog public. Revision tự tăng khi metadata thay đổi; chạy `npm run check:updates` và gate hiện có. Xem [quy trình](docs/CONTENT_WORKFLOW.md). CI trên main tự sinh và commit metadata public đã qua validation; không tự duyệt học liệu.

### Nội dung nhắc học T23

`updates/config.json` đặt `studyReminders: null`: dùng catalog đóng gói trong app, chưa phân phối content thông báo từ repo assets. Generator không xuất section `studyReminders` và không tăng revision khi payload public không đổi. Không điền descriptor/path/hash giả. Xem quy trình T23 trong [CONTENT_WORKFLOW](docs/CONTENT_WORKFLOW.md).
