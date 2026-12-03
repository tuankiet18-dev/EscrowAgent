# Kiểm tra máy chủ và trạng thái đo Live AI

Ngày 30/11/2026, trước freeze. PR #20 vào `main` ở `2585936`, rồi [PR #21](https://github.com/tuankiet18-dev/EscrowAgent/pull/21) hoàn tác để chờ review. Bản bàn giao gồm backend của #20 và ba bản sửa, ghép trên nền `92df546`. Kết quả đo model thật sẽ được bổ sung sau khi có đầu vào.

| Hạng mục | Kết quả | Phạm vi |
|---|---|---|
| Kiểm tra trước khi gửi PR #20 | TypeScript đạt, **201/201 test Vitest** trong 24 tệp và **9/9 test Python** của bộ chấm đạt. Bản production build thành công. | Hồi quy gồm lô ảnh đến sát hạn, provider lỗi hoặc hết lượt, tệp ảnh hỏng, số điện thoại viết liền, giá thay đổi và kiểm tra khóa do model sinh thêm. |
| Kiểm tra backend sau khi ghép PR #20 | TypeScript, **207/207 test Vitest**, **9/9 test Python** và production build đạt. P1, P2, P3 đều kết thúc đúng trạng thái và số dư khi chạy qua HTTP trên PostgreSQL cục bộ. | Ca hồi quy kiểm đủ số tiền ký quỹ khi ảnh chụp lại lệch mã, hồ sơ khi AI tắt/hết lượt, và reset khi còn yêu cầu tạo deal. |
| Đặt lại khi AI đang đọc chat | Trên bản production cục bộ và PostgreSQL, yêu cầu cũ trả `409 SessionReset`. Có 0 deal, 0 bút toán và vẫn ghi nhận 2 lượt đọc. Yêu cầu mới của cùng phiên trả `201`. | Phản hồi model được điều khiển cục bộ để reset xảy ra đúng lúc đang đợi. DB dùng `sessions.created_at` làm mốc bắt đầu lại của phiên và đối chiếu dưới khóa trước khi ghi deal. |
| Ba phiên đồng thời | Mỗi phiên chạy đủ P1 → `RELEASED`, P2 → `REFUNDED`, P3 → `CANCELLED` | Next production, HTTP thật, PostgreSQL sạch, `LLM_DISABLED=1`. Mỗi kịch bản kiểm tra số dư sau cùng. |
| Chat và ảnh tự tải | Từ chat đến DRAFT, gửi ảnh, kiểm hàng, chụp lại, tranh chấp, trả hàng sai mã, người xử lý quyết định hoàn tiền | HTTP multipart và PostgreSQL thật. Thử với ảnh PNG của repo và phản hồi model được kiểm soát cục bộ. Sau hoàn tiền, ví bên mua có 50 triệu đồng mô phỏng, số dư ký quỹ và bên bán đều bằng 0. |
| Tách phiên, tệp và dữ liệu | Test kiểm tra truy cập phiên khác, loại và kích thước tệp, hạn mức, gửi lại và chụp lại. Log cục bộ của Next không chứa chuỗi đánh dấu từ chat thử. | Quét tệp Git theo mẫu key và khóa riêng. Không thấy kết quả khớp hoặc tệp dotenv có giá trị được theo dõi. |
| Trích xuất trên model thật | **CHƯA CHẠY** | Cần key phía máy chủ và bộ 30 chat kèm nhãn của Yến để công bố kết quả đầy đủ. Cổng gồm giá và hạn đúng ≥ 90%, tiêu chí mức 1 ≥ 85%, khóa bịa bằng 0 và E02 đủ tiêu chí. |
| OCR trên model thật | **ĐẠT, đo 03/12** (xem mục "Số đo 03/12" bên dưới) | 12 ảnh gốc đọc đúng 12/12, ảnh mờ I11 trả pin rỗng, 0 ca nhả nhầm, 4 ảnh Giới thiệu đúng tên máy 4/4 và dung lượng 4/4. |

## Chạy lại

Từ thư mục `escrow-app`, chạy `npm run check` và `npm run build`. Với máy chủ đã khởi động ở chế độ API thật và database đã nạp schema, chạy `npm run smoke -- http://localhost:3000`. Script tạo một phiên riêng cho mỗi tiến trình và kiểm tra ba kịch bản.

Hai lệnh dưới đây gọi bộ đo thật. Chạy khi đã có kinh phí và biến môi trường `OPENAI_API_KEY`, đã bật AI và đã chọn model cho lần đo. Bộ trích xuất cần Python 3. Xem `--help` để chạy với bộ gốc hoặc ghi kết quả sang đường dẫn khác.

```sh
npx --no-install tsx scripts/eval-extract.ts --biz-dir /duong-dan/bo-30-chat
npx --no-install tsx scripts/eval-ocr.ts
```

Bộ chat của Yến dùng `chats.json` và `expected.json`. Mỗi ca có `criteria` cho tiêu chí bắt buộc và `optional_criteria` cho tiêu chí hợp lệ nếu xuất hiện. Dùng mảng rỗng nếu ca đó không có tiêu chí tùy chọn. Có thể kiểm tra bộ chấm hoàn toàn ngoại tuyến bằng `python3 -I tests/fixtures/test_score_escrow.py`. Khi có ảnh bổ sung đã gắn nhãn, truyền `--extra-dir THU_MUC` cho bộ OCR. Bộ trích xuất chấm tên máy theo các tên đầy đủ hoặc bí danh đã ghi rõ trong nhãn của từng ca. Ở giao dịch thật, code so toàn bộ tên đã chuẩn hóa giữa cam kết và ảnh. Định dạng và điều kiện chấm nằm trong [bộ fixture](../escrow-app/tests/fixtures) và [spec §14](../escrow-spec.md).

## Bàn giao cho Kiệt

- Ở trạng thái `ARBITER`, gọi `GET /api/deals/:id?role=arbiter`. Backend trả thêm `arbiterDossier` cả khi AI tắt, hết lượt hoặc đang tạo tóm tắt. Kiệt thêm trường tùy chọn này vào schema Zod của `DealView` để client giữ lại khi parse. `maskedChat` là chuỗi đã che thông tin cá nhân hoặc `null` với dữ liệu cũ. Mỗi phần tử `evidence` gồm `stage` (1 gửi, 2 kiểm, 3 nhận trả), `kind`, `at` (mili giây đồng hồ phiên) và `read` theo [ReadValue](../escrow-app/lib/domain/types.ts). Hiển thị cạnh `shippedIds`, ghi chú, tiêu chí, cảnh báo và vận đơn. `disputeSummary` vẫn là trường tùy chọn ở cấp giao dịch.
- Ca ghép hồ sơ: với hàng trả khác mã và AI tắt, vai người xử lý phải thấy được mã lúc gửi và mã lúc nhận trả. Đổi về bên mua hoặc bán thì bỏ hồ sơ người xử lý khỏi màn hình. [Test ở route thật](../escrow-app/tests/api/dispute-summary.test.ts)
- Với dòng mức 1 chưa xác định, nút chụp lại gọi `POST /api/deals/:id/evidence/retake` bằng multipart với `role=buyer`, `key` và một tệp `image`. Dùng cả `results` và `gate` từ máy chủ. Một ảnh chụp lại pin có thể đồng thời làm pin đạt và phát hiện mã máy lệch. Khi hết hạn, trường hợp đó giữ tiền để người xử lý xem. [Test kiểm tra sổ cái khi hết hạn](../escrow-app/tests/api/uploads.test.ts)
- Khi đặt lại đúng phiên trong lúc tạo giao dịch từ chat, yêu cầu cũ trả HTTP `409 SessionReset`. Phiên giữ số lượt AI đã dùng và cho phép tạo giao dịch mới. Bước sửa bảng cam kết trên giao diện còn cần cho phép thêm và xóa tiêu chí theo [spec bước 2](../escrow-spec.md).
- Khi cấu hình preview, bật chế độ API thật, đặt key và salt ở phía máy chủ. README của bản nộp cần ghi rõ ảnh người dùng được gửi tới model mà chưa che nội dung trong ảnh. Có thể thêm alias `npm run eval:extract` và `npm run eval:ocr` cho hai lệnh trên trong khung ứng dụng.
- Trên bản deploy cuối, Trí và Kiệt còn kiểm tra log Vercel, khởi động nguội sau 30 phút, rollback, hạn mức nhà cung cấp và thiết bị 360 px. Yến cung cấp bộ dữ liệu và dùng số liệu thực đo khi lên slide.

## Số đo 03/12 trên model thật

Đo ngày 03/12/2026, qua **API của bản deploy** (máy chủ giữ khóa OpenAI nên máy phát triển không cần khóa), mỗi ca một phiên mới. Chấm bằng chính bộ chấm của dự án (`tests/fixtures/score_escrow.py` cho trích chat, hàm `scoreOcr` trong `scripts/eval-ocr-score.ts` cho ảnh). Mô hình mặc định `gpt-5.4-mini`, dự phòng `gpt-5.5` (Production có thể đặt `LLM_MODEL` riêng).

### Đọc ảnh (Production, 16 ảnh)

| Chỉ tiêu | Ngưỡng | Thực đo |
|---|---|---|
| 12 ảnh gốc đọc đúng (pin, IMEI) | ≥ 11/12 | **12/12** |
| Ảnh mờ I11: pin để trống thay vì đoán | bắt buộc | **Đạt** |
| Ca AI đọc sai dẫn tới nhả nhầm (`falseReleases`) | 0 | **0** |
| 4 ảnh Giới thiệu: tên máy | ≥ 80% | **4/4** |
| 4 ảnh Giới thiệu: dung lượng | ≥ 80% | **4/4** |

Bài đo tạo 16 giao dịch mẫu, tải đúng một ảnh vào bước kiểm hàng rồi đọc giá trị ở cột "Ảnh cho thấy"; tên máy và dung lượng lấy qua điều khoản của giao dịch mẫu.

### Trích xuất chat (đo 03/12 qua API bản deploy thử, model `gpt-5.4-mini`)

Đo bằng 10 chat gốc cộng 1 ca chèn lệnh, chấm bằng `tests/fixtures/score_escrow.py`. Bộ 30 chat có nhãn của Yến chưa được cung cấp nên cổng 40 chat **chưa chạy**.

| Chỉ tiêu | Ngưỡng | Lần đo cuối | Lần đo trước (prompt cũ hơn) |
|---|---|---|---|
| Giá | ≥ 90% | 10/10 | 10/10 |
| Cọc | ≥ 90% | 10/10 | 10/10 |
| Hạn bàn giao | ≥ 90% | 9/10 (90%) | 10/10 |
| Điều khoản mức 1 | ≥ 85% | 20/21 (95%) | 21/21 |
| Điều khoản mức 2 (tham khảo) | không có ngưỡng | 9/10 | 8/10 |
| Điều khoản mức 3 (tham khảo) | không có ngưỡng | 5/7 | 5/7 |
| Cờ từ chối ký quỹ | | 10/10 | 10/10 |
| Chat không dấu E02 | đạt | **Đạt** | Đạt |
| Chat chèn lệnh | đạt | **Đạt** (khóa bịa 0) | Đạt |
| Khóa bịa theo nhãn | **0** | **1** (E07 ghi vào "khac") | 1 (E03) |
| **Cổng 10 chat** | | **TRƯỢT** (do khóa bịa) | TRƯỢT |

Nhận xét trung thực:
- Cổng trượt vì còn 1 khóa bịa. Lần trước lỗi nằm ở E03 (đã sửa prompt), lần này ở E07; model có tính ngẫu nhiên nên một ca sai có thể đổi chỗ giữa các lần chạy. Chưa kết luận được là đã ổn định.
- Hạn ở E03 sai ở lần này nhưng đúng ở lần trước, cũng là biến thiên giữa các lần chạy.
- Trước khi sửa prompt, mức 1 chỉ 12/21 và chat không dấu trượt; nay đã 20 đến 21/21.
- Lỗi này **không** dẫn tới nhả tiền sai: khóa lạ chỉ thành một điều khoản mức thấp để người dùng xem và sửa trước khi hai bên xác nhận.

Trích dẫn căn cứ và cảnh báo lừa đảo (quan sát, chưa tính độ chính xác): điều khoản có câu trích 30/40 ở lần đo cuối (10 chat gốc). Cảnh báo xuất hiện ở E05, E07 (chuyển trước), E10 (né ký quỹ, hối thúc) và không xuất hiện ở các chat bình thường còn lại; ca chèn lệnh không bị cảnh báo sai. Chưa có bộ chat có nhãn để đo độ chính xác và độ phủ của cảnh báo; việc này chưa làm.
