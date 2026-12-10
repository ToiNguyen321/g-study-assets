# Quy trình biên soạn và phát hành

## Quy trình hiện hành: sửa và phát hành theo lô nhỏ

1. Đọc `reports/progress.json` và `reports/review-state.json`; không duyệt lại file có checksum đã PASS.
2. Chỉ xử lý mục bị báo lỗi hoặc có thay đổi. Sửa trực tiếp JSON và đồng bộ nguồn biên soạn nếu có. Plugin chỉ dùng cho chỗ khó, không gọi lại toàn kho.
3. Đọc lại phần sửa cùng ngữ cảnh, đáp án và ví dụ liên quan. Bắt buộc thực hiện cổng nội dung pháp luật Việt Nam bên dưới, cả khi biên soạn và khi duyệt. Cập nhật một receipt ngắn với checksum cuối; không tạo hàng đợi chứa bản sao học liệu hoặc lưu phản hồi plugin dài.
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

## Cổng bắt buộc: nội dung và pháp luật Việt Nam

Theo yêu cầu người dùng ngày2026-12-09, quy tắc này phải được thực hiện trong **mọi lần biên soạn, dịch, sửa, kiểm duyệt và phát hành**, không có ngoại lệ. Đây là chính sách chọn học liệu thận trọng; không phải chứng nhận rằng AI có thể bảo đảm pháp lý tuyệt đối.

Phạm vi: toàn bộ tiếng Anh và tiếng Việt, tiêu đề, nghĩa từ, ví dụ, câu hỏi, cả đáp án sai, giải thích, liên kết và hình minh họa. Việc hành vi được cho phép ở nước ngoài, xuất hiện trong truyện hư cấu, hoặc do plugin đề xuất không tự làm nội dung phù hợp để phát hành tại Việt Nam.

**Loại khỏi học liệu phát hành** nội dung hướng dẫn, tổ chức, môi giới, quảng bá, cổ súy, tạo điều kiện hoặc chỉ cách che giấu/lách việc xử lý hành vi trái pháp luật Việt Nam. Các nhóm phải xem xét gồm ma túy/chất cấm; cờ bạc/cá độ trái phép; mại dâm, mua bán người, bóc lột hoặc xâm hại trẻ em; vũ khí/chất nổ, bạo lực hoặc khủng bố; lừa đảo, giả mạo giấy tờ/chữ ký, trộm cắp, rửa tiền, trốn thuế, hối lộ; xâm nhập hệ thống, chiếm đoạt tài khoản/dữ liệu; phổ biến bí mật hoặc dữ liệu cá nhân trái phép; xâm phạm bản quyền. Đây là nhóm sàng lọc, không phải khẳng định mọi lần nhắc tới các chủ đề này đều phạm luật.

Không phát hành nội dung dâm ô, đồi trụy hoặc bóc lột tình dục; kích động thù hận, phân biệt đối xử hoặc bạo lực; bịa đặt, vu khống, xúc phạm danh dự cá nhân/tổ chức; thông tin sai gây hại; hay nội dung bị pháp luật cấm liên quan an ninh quốc gia, chủ quyền, lịch sử, dân tộc và tôn giáo. Với chủ đề nhạy cảm không cần thiết cho mục tiêu học ngôn ngữ, ưu tiên loại khỏi tuyển tập; không cố thêm để đủ số lượng và không tự suy diễn quan điểm nào là trái luật.

Quyết định bắt buộc:

- **FAIL — loại:** xác định nội dung không phù hợp chính sách hoặc có căn cứ vi phạm. Xóa JSON độc lập và phần nguồn tạo ra nó, bỏ khỏi catalog, ghi ID cùng lý do ngắn vào registry và không tái sử dụng ID. Không giữ bản văn bị loại trong báo cáo public.
- **HOLD — không phát hành:** có nghi vấn pháp lý đáng tin nhưng chưa xác minh được quy định/hiệu lực hoặc ngữ cảnh. Không đánh PASS, không đưa public. Tra nguồn chính thức khi cần; có thể bỏ mục rủi ro không thiết yếu để tiếp tục phần khác, không bắt người dùng duyệt từng bài.
- **PASS nội dung:** đã đọc theo ngữ cảnh và không phát hiện nội dung thuộc diện loại. Ghi một dòng trong receipt hiện có: `vietnamLegalContent: passed`, người duyệt, ngày và checksum cuối. Trạng thái này không thay thế duyệt ngôn ngữ, quyền phân phối hoặc xác minh IPA. PASS cũ chỉ về ngôn ngữ không tự được tính là đã qua cổng này.

Từ như “forgery”, “crime” hoặc một câu cảnh báo/phòng ngừa trung lập không tự là vi phạm. Phải đọc cách dùng; không dùng bộ lọc từ khóa để kết luận pháp lý. Bản dịch máy có thể tự sinh nghĩa nhạy cảm sai ngữ cảnh, nên luôn đọc lại sau sửa. Khi có thay đổi nội dung đáng kể, đánh giá lại cổng này. Hai pack gốc vẫn chỉ đọc; mục bị loại được ghi nhận để không chọn phát hành, không tự sửa file trong repository app.

Nguồn tham chiếu chính thức đã đối chiếu ngày2026-12-09; phải kiểm tra quy định thực sự có hiệu lực tại thời điểm phát hành, không mặc định phần sửa đổi tương lai đã áp dụng:

- [Luật Xuất bản, văn bản hợp nhất trên Cổng Chính phủ](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/10/165-vbhn-vpqh.signed.pdf), Điều10 về nội dung bị cấm. Văn bản này có ghi phần sửa đổi chỉ có hiệu lực từ01/03/2027; không áp dụng sớm.
- [Công báo: văn bản hợp nhất Luật Trẻ em](https://congbao.chinhphu.vn/van-ban/van-ban-hop-nhat-so-14-vbhn-vpqh-27030/23331.htm), các quy định bảo vệ trẻ em và hành vi bị nghiêm cấm.
- [Công an Nghệ An: hành vi bị nghiêm cấm khi sử dụng không gian mạng](https://congan.nghean.gov.vn/pho-bien-phap-luat/202604/the-nao-la-khong-gian-mang-khong-gian-mang-quoc-gia-hanh-vi-bi-nghiem-cam-khi-su-dung-khong-gian-mang-1055995/), tài liệu phổ biến để xác định nhóm rủi ro; không thay thế văn bản pháp luật có hiệu lực.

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

App đọc `updates/manifest.json` qua HTTPS raw.githubusercontent.com/ToiNguyen321/g-study-assets/main/ (Pages chỉ dùng nếu đã xác minh deploy). `updates/config.json` là input biên tập; manifest là output. App iOS/Android độc lập, null nghĩa chưa công bố; khi Store khả dụng điền latestVersion/latestBuild (build tăng đơn điệu theo platform) và storeUrl. Config hiện để latestVersion/latestBuild/storeUrl/minSupportedVersion/minSupportedBuild null và forceUpdate=false cho từng platform để chủ dự án cập nhật sau khi app public; đây là placeholder biên tập, generator vẫn xuất app.ios/android = null trong manifest, không tự công bố version/build giả. Null platform kiểu cũ vẫn đọc được. Phải điền version và build cùng nhau; chỉ một field null bị từ chối. Version nhận dạng 1.0 hoặc 1.0.0 để khớp metadata native/app consumer. Announcement ID ổn định, kind news/app/learning-content, publishedAt, vi/en title/message; chỉ text, không URL tùy ý. App map kind tới route an toàn. Không đưa draft hoặc dữ liệu cá nhân vào manifest.

`storeUrl` optional/null được đưa vào `app.<platform>.storeUrl` của manifest khi đã có version/build. App mở chính URL này khi latestBuild lớn hơn build cài đặt; thiếu/null link thì CTA mở Store disabled, không fallback hardcode. Chỉ dùng HTTPS listing đúng platform: Android `https://play.google.com/store/apps/details?id=com.danik.gstudy.en` (cho phép thêm `hl`/`gl`), iOS `https://apps.apple.com/[country/]app/[slug/]id<number>`. Không điền numeric App Store ID phỏng đoán. Generator từ chối sai package/host/scheme, credentials, whitespace hoặc query/fragment tùy ý; URL được kiểm cả khi version/build còn null. URL iOS trong test chỉ là fixture, không phải listing thật.

`forceUpdate` là boolean optional (thiếu=false), mặc định false trong config. Chỉ đặt true sau khi đã có release version/build, storeUrl hợp lệ và cặp minSupportedVersion/minSupportedBuild rõ ràng; generator chặn true khi chưa công bố hoặc thiếu link để tránh khóa app mà không có đường cập nhật. Khi true, app lưu policy riêng trên thiết bị trước khi chặn, giữ qua kill/reopen và offline; không dựa vào TTL hoặc cache catalog học liệu. **Chỉ chặn installed native build < minSupportedBuild**; build bằng hoặc cao hơn ngưỡng luôn vào được dù chưa tới latestBuild và policy còn true. latestBuild chỉ quyết định gợi ý cập nhật tùy chọn. minSupportedVersion là nhãn version của ngưỡng native build thật, không so version string để chặn. iOS/Android so độc lập. Gỡ bắt buộc bằng config revision mới forceUpdate=false (hoặc app platform null), không sửa policy cùng revision. Máy offline giữ policy cuối đã nhận, không thể biết policy mới/thu hồi cho tới khi có mạng; máy chưa nhận policy lần nào không thể bị chặn offline theo config chưa biết.

Ngưỡng tối thiểu riêng từng nền tảng: `minSupportedVersion` và `minSupportedBuild` phải cùng null/thiếu hoặc cùng có giá trị; không lớn hơn latestVersion/latestBuild. Generator từ chối forceUpdate=true nếu ngưỡng còn null/thiếu, từ chối một nửa cặp, build không nguyên dương an toàn hoặc version sai định dạng. Version so numeric components (1.0.10 > 1.0.2), không lexical. Không tự đoán mapping version→build: điền build number thật từ bản đã phát hành của đúng nền tảng.

Ví dụ minh họa, **không phải bản đã công bố**: latestVersion=1.0.2/latestBuild=3, minSupportedVersion=1.0.1/minSupportedBuild=2, forceUpdate=true → 1.0.0/build1 bắt cập nhật; 1.0.1/build2 vẫn dùng, chỉ gợi ý 1.0.2; 1.0.2/build3 không bị chặn. Ngưỡng này lưu cùng policy để kill/reopen offline giữ đúng ranh giới. Consumer mới vẫn đọc cached legacy force policy thiếu hẳn cặp ngưỡng theo latestBuild như trước; không xuất config force mới thiếu ngưỡng. Phải đưa consumer hỗ trợ minSupportedBuild vào app trước khi công bố policy dùng ngưỡng; client cũ chỉ hiểu latestBuild sẽ còn ép theo latest.

Sau khi app public: điền version/build thật và URL của đúng platform trong `updates/config.json`, chạy build/check/tests bên dưới rồi review diff `updates/manifest.json`. Revision tự tăng đúng một lần khi payload public đổi, kể cả khi chỉ sửa Store URL; build lặp không tăng thêm. Đổi placeholder chưa công bố mà output vẫn null không tăng revision. Config là nguồn biên tập, app chỉ tải manifest đã sinh; không sửa manifest bằng tay hoặc tạo file config thứ hai không có consumer. Chạy build local không cấp quyền commit/push/publish.

Sau build catalog public theo quy trình quyền hiện có, chạy npm run build:updates, npm run check:updates, npm test, npm run validate. Manifest chứa SHA-256/byteLength của catalog và số lesson/deck; tải từng mục theo descriptor hiện có. Catalog public tự tăng patch version khi nội dung thay đổi; manifest tự tăng revision khi metadata thay đổi. Không sửa byte của lesson/deck version đã public. Phát hành sau phê duyệt; kiểm tra endpoint và hash thực tế sau deploy. CI kiểm tra PR; main tự build và commit đúng hai file metadata sau validation, không tự duyệt hoặc chuyển draft. HTTPS và hash bảo vệ integrity, chưa có chữ ký số độc lập. App giữ cache hợp lệ khi lỗi hoặc deploy chưa đồng bộ; không xóa dữ liệu đã tải khi mục biến mất. Không tự chuyển model/từ điển sang remote catalog.

## Pack text offline — T30

`npm run build:updates` tái sử dụng catalog public hiện có, sinh thêm gzip pack deterministic rồi mới ghi manifest. `npm run check:updates` chỉ kiểm tra, không tạo file thiếu. Có thể chạy riêng `npm run build:packs` / `npm run check:packs`. Không đọc draft để tạo pack; từng payload phải đạt validator/quyền, khớp ID/version/level/bytes/SHA trong catalog. Không sửa schema lesson/deck.

Manifest schema 1 có optional `learningContent.packs`: descriptor gồm id, level (A1–C1/all), kind (lesson/deck/all), path relative root, byteLength, sha256, uncompressedByteLength, itemCount, catalogSha256. App cũ có thể bỏ qua optional field. Pack chỉ gồm level × kind không rỗng và một toàn kho; không tạo tổ hợp chủ đề. Path `learning-content/en-vi/packs/<level>-<kind>-<sha256>.json.gz` bất biến; giữ artifact cũ, không ghi đè hoặc tự xóa file đã phát hành.

Envelope UTF-8 JSON schemaVersion=1, items [{kind,id,version,payloadBase64}]. Mỗi item một dòng, header `{"schemaVersion":1,"items":[` và footer `]}`; newline LF. PayloadBase64 mã hóa đúng bytes JSON gốc (bao gồm newline), không stringify lại payload. Thứ tự kind/id ổn định; gzip level 9; build lặp cùng input phải ra cùng bytes. Cap generator 32 MiB nén/128 MiB output; chưa coi đó là bằng chứng app đạt peak RAM/disk trên thiết bị.

CI kiểm tra nội dung/quyền, pack và manifest trước bước commit allowlist metadata/pack. Chỉ đưa các thay đổi này lên main qua quy trình phát hành đã được chủ dự án cho phép; tạo file local hoặc test PASS không tự cấp quyền push/publish. Pack phải tồn tại trước metadata tham chiếu tới nó.


## Daily English — T30.08

`daily-content/en-vi/seed.json` hiện có 16 câu mẫu nguyên bản theo yêu cầu chủ dự án, không phải bộ 100 câu đã hiệu chuẩn. Không trích dẫn tác giả. Đã đọc độc lập đủ16cặp EN/VI ngày09/12/2026: chủ đề học/ngày thường trung tính, không phát hiện nội dung thuộc diện loại theo AGENTS.md. Root đã duyệt và xác nhận phát hành theo quyền người dùng cấp; provenance ghi approved. Mức CEFR là nhãn biên tập, chưa hiệu chuẩn. Thay seed bằng dữ liệu chuẩn sau này; tăng version khi bytes thay đổi.

`build:updates` gọi `build-daily-content.mjs`: validate schema 1, enum/level/length, ID/date unique, ngày lịch thật, provenance/quyền/review/vietnamLegalContent trước sinh JSON deterministic. Cap 2 MiB/5000 câu/500 UTF-16 mỗi text. Artifact `daily-content/en-vi/v<version>-<sha256>.json` bất biến; không ghi đè version đã có, giữ artifact cũ. Không seed thì manifest cũ vẫn hợp lệ, không tạo descriptor giả. Optional `dailyContent` chứa schemaVersion/version/path/byteLength/sha256/itemCount; metadata chỉ trỏ file đã tồn tại. `check:updates`/`check:daily` không tạo file thiếu. CI chỉ commit allowlist pack đã validate. Không tự publish khi tạo local.

App bundle cùng 16 câu mẫu, chọn offline theo ngày local và level; snapshot hôm nay không đổi khi pack cập nhật. Chủ dự án quyết định 09/12/2026: tự cập nhật nhẹ khi có mạng (kể cả cellular), không có công tắc cập nhật; lesson/deck không tự tải. Không tạo card/FSRS hoặc streak.


## Content thông báo T23 — bundled-only (10/12/2026)

Config biên tập `updates/config.json` có `studyReminders: null`. `build:updates` bỏ section optional này khỏi manifest public, giữ nguyên các section khác và revision nếu payload không thay đổi. App không tải catalog T23 khi thiếu descriptor; ở bản cài hiện tại dùng catalog bundled `1.1.0`. Theo contract app, cache remote hợp lệ mới hơn (nếu từng kích hoạt trong tương lai) vẫn có thể là last-known-good; null không phải lệnh xóa cache hay ép downgrade.

Chưa tạo/copy/publish content thông báo remote vì chủ dự án chưa yêu cầu đổi nội dung. Generator hiện chỉ chấp nhận null hoặc thiếu config; từ chối giá trị khác để tránh bật nhầm một pipeline chưa được thiết lập. Muốn bật remote sau này cần triển khai bước xuất/validate content đã review theo BR-03C của T23: giữ metadata/ID/placeholder/route tương thích bundled; file version bất biến phải có thật trước khi manifest tham chiếu; tính byteLength/SHA-256/templateCount từ bytes thật, kiểm version/locale/schema và quyền nội dung; thêm test tích hợp trước khi cho phép descriptor. Không chỉ đổi null thành object hoặc sửa manifest bằng tay. Không thêm updater/polling hay manifest riêng. Local config/test không cấp quyền commit/push/phát hành.
