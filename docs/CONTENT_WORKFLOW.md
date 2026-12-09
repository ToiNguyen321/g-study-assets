# Quy trình biên soạn và phát hành

## Quy trình hiện hành: sửa và phát hành theo lô nhỏ

1. Đọc `reports/progress.json` và `reports/review-state.json`; không duyệt lại file có checksum đã PASS.
2. Chỉ xử lý mục bị báo lỗi hoặc có thay đổi. Sửa trực tiếp JSON và đồng bộ nguồn biên soạn nếu có. Plugin chỉ dùng cho chỗ khó, không gọi lại toàn kho.
3. Đọc lại phần sửa cùng ngữ cảnh, đáp án và ví dụ liên quan. Cập nhật một receipt ngắn với checksum cuối; không tạo hàng đợi chứa bản sao học liệu hoặc lưu phản hồi plugin dài.
4. Chạy validation, kiểm tra receipt và build catalog một lượt. Mục chưa đạt giữ nội bộ; xóa mục vô nghĩa hoặc trùng cốt theo registry.
5. Người dùng đã cho phép public sau PASS ngày2026-12-09. Chuyển mục đạt vào `learning-content/en-vi`, ghi đúng quyền public được cấp, không tự gán CC/MIT hay quyền tái sử dụng không được cấp. Push từ checkout `main` sạch, không push lịch sử nhánh nội bộ.

Báo cáo vận hành chỉ cần tiến độ và danh sách lỗi còn lại. Các receipt checksum hiện có phục vụ tránh kiểm duyệt lặp. Hai pack gốc và repository app vẫn giữ nguyên.

## Data contract

`schemas/lesson.schema.json` và `schemas/deck.schema.json` mô tả JSON độc lập tương thích trường dữ liệu của `starter-draft.json` và `full-draft.json`. Hai pack gốc và repository app chỉ được đọc. `schemas/legacy-inventory.json` lưu ID và fingerprint của 30 bài/10 bộ cũ, không sao chép nội dung gốc. SHA-256 của hai pack giúp kiểm tra lại nguồn đối chiếu.

Bài đọc: sourceText, một segment/câu và bản dịch VI, 5–10 từ trọng tâm, 3 câu hỏi/4 lựa chọn, khóa đáp án và giải thích VI. Deck: đúng 20 mục, từ loại, nghĩa, ví dụ EN/VI. IPA là trường tùy chọn; chỉ điền sau khi đối chiếu nguồn phát âm en-US, ghi nguồn trong review. Không tạo IPA từ phỏng đoán. Không tái chế nguyên ví dụ; từ có thể tái xuất hiện trong ngữ cảnh học khác nhưng không được tạo nguyên bộ trùng.

Mục có `phonetic` phải kèm `phoneticLocale: "en-US"` và `phoneticVerification` gồm `sourceName`, `sourceUrl` (HTTPS), `verifiedAt` (YYYY-MM-DD), `verifiedBy`, `locale: "en-US"`. Đây là metadata bổ sung, không thay đổi các trường app hiện dùng. Validator kiểm tra hồ sơ có thể truy vết; người kiểm duyệt AI vẫn phải đọc nguồn và đối chiếu đúng từ, nghĩa, biến thể Mỹ. URL tồn tại trong dữ liệu không tự chứng minh IPA đúng hay cấp quyền phân phối.

ID mới: `ext-{a1|a2|b1|b2|c1}-{r|d}NNN`, file `{id}-v{version}.json`. Không đổi ID sau khi người dùng có tiến độ. Không ghi đè version đã phát hành. Offset tính theo UTF-16 code units, trùng `String.prototype.slice` trong JavaScript. `wordCount` dùng số cụm phân cách bằng whitespace, giống pack gốc. Nội dung tiếng Anh Mỹ.

## Biên tập

A1: thông tin cụ thể, câu ngắn, từ quen thuộc. A2: tình huống thường nhật, trình tự và nguyên nhân đơn giản. B1: văn bản liên kết, giải thích lựa chọn và trải nghiệm. B2: lập luận, đánh đổi và suy luận có căn cứ. C1: lập trường ngầm, nhượng bộ, giới hạn của bằng chứng và cấu trúc lập luận phức tạp. Độ dài chỉ là hướng dẫn biên tập, không quyết định CEFR. Tham chiếu: [CEFR descriptors, Council of Europe](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors), truy cập 2026-12-08. Không có chứng nhận hay hiệu chuẩn chính thức.

Agent biên soạn ghi vào thư mục riêng theo level. Agent kiểm duyệt độc lập đọc toàn bộ bài, câu hỏi, bản dịch và ví dụ từ; ghi manifest dưới `reports/editorial/` với SHA-256 của file đã đọc. Chỉnh sửa sau review làm checksum cũ mất hiệu lực. `npm run check:reviews` phát hiện manifest thiếu file, sai ID hoặc checksum cũ; thêm `--require-all` khi cần bắt buộc mọi học liệu mới đã được kiểm duyệt độc lập. AI review được chấp nhận; không bắt buộc người thật duyệt từng bài. Kiểm duyệt ngôn ngữ không phải xác nhận quyền phân phối.

Bài vô nghĩa, thiếu mạch logic, dịch sai ý nghiêm trọng hoặc có câu hỏi mơ hồ không thể sửa đạt yêu cầu phải được xóa khỏi tập học liệu mới và nguồn biên soạn tương ứng. Ghi `id`, `reason`, người đánh giá và checksum cũ trong `reports/content-rejections.json` (mảng `items`); cập nhật manifest kiểm duyệt liên quan. Không giữ bản văn bị loại trong catalog và không tái sử dụng ID đã loại. Validator chặn ID bị khôi phục; công cụ tiến độ bỏ qua ID đó khi đề xuất ID tiếp theo. Lỗi diễn đạt có thể khắc phục được sửa trước khi duyệt. Không tự kết luận bài vô nghĩa chỉ vì thiếu metadata IPA hoặc chưa có quyền phân phối.

## Kiểm tra và catalog

Chạy từ bất kỳ working directory (Node 22+, không dependency ngoài):

```sh
npm test
npm run validate
npm run check:reviews
npm run build:internal
node scripts/build-catalog.mjs --internal --check
npm run build
node scripts/build-catalog.mjs --check
node scripts/check-legacy.mjs --source /path/to/original/packs
node scripts/audit-legacy.mjs --source /path/to/original/packs --report
```

`audit-legacy` chỉ đọc hai pack gốc, đối chiếu SHA-256, kiểm tra ID và data contract. Báo cáo tách kết quả đầy đủ khỏi phép kiểm tra cấu trúc trên bản sao trong bộ nhớ đã bỏ IPA để tìm lỗi bị che bởi lỗi bằng chứng phát âm đầu tiên. Phép chẩn đoán này không sửa nguồn và không xác nhận IPA đúng. Kết quả đọc ngôn ngữ của AI được lưu riêng trong các báo cáo `reports/legacy-review-*.json`.

`validate` kiểm tra JSON schema, ID/namespace, tên file, level directory, UTF-16/surrogate pairs, coverage, trường bản dịch không rỗng/không sao chép câu tiếng Anh, đáp án hợp lệ, từ trong câu nguồn, số mục và trùng lặp. Tiếng Việt hợp lệ có thể không có dấu thanh (ví dụ “cam”), nên script không phán đoán ngôn ngữ chỉ từ dấu. So sánh 5-word shingles cho bài; so sánh tập từ cho deck; so sánh cặp từ/ví dụ với kho cũ và kho mới. Đây là bộ phát hiện trùng gần bằng từ ngữ, không phát hiện chắc chắn mọi diễn đạt lại hay thay tên nhân vật. Review AI chịu trách nhiệm ngữ nghĩa bản dịch, đáp án, CEFR và đa dạng nội dung. Không gọi script-check là xác minh ngữ nghĩa.

Catalog nội bộ: `drafts/learning-content/en-vi/catalog.json`, có `internalOnly: true`, chỉ dùng kiểm thử. Catalog public: `learning-content/en-vi/catalog.json`. Mỗi download có đường dẫn tương đối, byteLength và SHA-256 thật. Build public từ chối bất kỳ học liệu chưa đủ điều kiện nằm trong public tree, dù file đó không được liệt kê trong catalog.

## Quyền và Git

Đối với nội dung chưa được người dùng cấp quyền: `license: null`, `rightsStatus: pending-owner-confirmation`, `releaseEligible: false`. Không suy diễn quyền từ yêu cầu biên soạn hoặc AI review. Không tự chọn CC0, CC-BY hoặc giấy phép khác. Chỉ đưa học liệu đã xác nhận quyền/license và đã review vào public tree.

**Không push draft, catalog nội bộ, script tác giả chứa nội dung, hoặc báo cáo biên tập có trích nội dung lên GitHub Public.** Thư mục `drafts` trong một repository public vẫn public. Nội dung local có thể được commit để bảo toàn công việc, nhưng commit đó và mọi descendant phải được giữ local cho đến khi có quy trình phát hành hợp lệ. Xóa file ở commit sau không xóa nội dung trong lịch sử trước đó.

`node scripts/check-public-push.mjs --range origin/main..HEAD` kiểm tra từng commit outbound. Có thể cài hook local:

```sh
printf '#!/bin/sh\nexec node scripts/check-public-push.mjs "$@"\n' > .git/hooks/pre-push
chmod +x .git/hooks/pre-push
```

Hook chặn drafts, scripts/authoring, reports và file public chưa có quyền. Report kiểm tra có thể chứa trích đoạn lỗi nên cũng chỉ lưu local. Không dùng `--no-verify`. Không cherry-pick commit dữ liệu lên nhánh public. Đẩy commit công cụ trước khi commit dữ liệu local, hoặc dùng nhánh sạch chỉ chứa công cụ. Các draft đã tồn tại trong upstream trước phiên này không được xem là bằng chứng đã xác nhận quyền.

## Remote updates (schema 1)

App đọc `updates/manifest.json` qua HTTPS raw.githubusercontent.com/ToiNguyen321/g-study-assets/main/ (Pages chỉ dùng nếu đã xác minh deploy). `updates/config.json` là input biên tập; manifest là output. App iOS/Android độc lập, null nghĩa chưa công bố; khi Store khả dụng điền latestVersion/latestBuild (build tăng đơn điệu theo platform). Announcement ID ổn định, kind news/app/learning-content, publishedAt, vi/en title/message; chỉ text, không URL tùy ý. App map kind tới route an toàn. Không đưa draft hoặc dữ liệu cá nhân vào manifest.

Sau build catalog public theo quy trình quyền hiện có, chạy npm run build:updates, npm run check:updates, npm test, npm run validate. Manifest chứa SHA-256/byteLength của catalog và số lesson/deck; tải từng mục theo descriptor hiện có. Catalog public tự tăng patch version khi nội dung thay đổi; manifest tự tăng revision khi metadata thay đổi. Không sửa byte của lesson/deck version đã public. Phát hành sau phê duyệt; kiểm tra endpoint và hash thực tế sau deploy. CI kiểm tra PR; main tự build và commit đúng hai file metadata sau validation, không tự duyệt hoặc chuyển draft. HTTPS và hash bảo vệ integrity, chưa có chữ ký số độc lập. App giữ cache hợp lệ khi lỗi hoặc deploy chưa đồng bộ; không xóa dữ liệu đã tải khi mục biến mất. Không tự chuyển model/từ điển sang remote catalog.
