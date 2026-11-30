# Kiểm tra máy chủ và trạng thái đo Live AI

Ngày 30/11/2026, trước freeze. Backend của Trí được ghép với `main` ở `fd208b7`. Kết quả đo model thật sẽ được bổ sung sau khi có đầu vào.

| Hạng mục | Kết quả | Phạm vi |
|---|---|---|
| Kiểm tra trước khi gửi duyệt | TypeScript đạt, **201/201 test Vitest** trong 24 tệp và **9/9 test Python** của bộ chấm đạt. Bản production build thành công. | Hồi quy gồm lô ảnh đến sát hạn, provider lỗi hoặc hết lượt, tệp ảnh hỏng, số điện thoại viết liền, giá thay đổi và kiểm tra khóa do model sinh thêm. |
| Ba phiên đồng thời | Mỗi phiên chạy đủ P1 → `RELEASED`, P2 → `REFUNDED`, P3 → `CANCELLED` | Next production, HTTP thật, PostgreSQL sạch, `LLM_DISABLED=1`. Mỗi kịch bản kiểm tra số dư sau cùng. |
| Chat và ảnh tự tải | Từ chat đến DRAFT, gửi ảnh, kiểm hàng, chụp lại, tranh chấp, trả hàng sai mã, người xử lý quyết định hoàn tiền | HTTP multipart và PostgreSQL thật. Thử với ảnh PNG của repo và phản hồi model được kiểm soát cục bộ. Sau hoàn tiền, ví bên mua có 50 triệu đồng mô phỏng, số dư ký quỹ và bên bán đều bằng 0. |
| Tách phiên, tệp và dữ liệu | Test kiểm tra truy cập phiên khác, loại và kích thước tệp, hạn mức, gửi lại và chụp lại. Log cục bộ của Next không chứa chuỗi đánh dấu từ chat thử. | Quét tệp Git theo mẫu key và khóa riêng. Không thấy kết quả khớp hoặc tệp dotenv có giá trị được theo dõi. |
| Trích xuất trên model thật | **CHƯA CHẠY** | Cần key phía máy chủ và bộ 30 chat kèm nhãn của Yến để công bố kết quả đầy đủ. Cổng gồm giá và hạn đúng ≥ 90%, tiêu chí mức 1 ≥ 85%, khóa bịa bằng 0 và E02 đủ tiêu chí. |
| OCR trên model thật | **CHƯA CHẠY** | Có 12 ảnh gốc và 4 ảnh Giới thiệu mô phỏng. Cổng gồm đúng ≥ 11/12 ảnh gốc, I11 trả pin rỗng, tên máy và dung lượng mỗi trường đúng ≥ 80%, số lần nhả nhầm bằng 0. Số lần nhả nhầm thực đo hiện chưa có. |

## Chạy lại

Từ thư mục `escrow-app`, chạy `npm run check` và `npm run build`. Với máy chủ đã khởi động ở chế độ API thật và database đã nạp schema, chạy `npm run smoke -- http://localhost:3000`. Script tạo một phiên riêng cho mỗi tiến trình và kiểm tra ba kịch bản.

Hai lệnh dưới đây gọi bộ đo thật. Chạy khi đã có kinh phí và biến môi trường `OPENAI_API_KEY`, đã bật AI và đã chọn model cho lần đo. Bộ trích xuất cần Python 3. Xem `--help` để chạy với bộ gốc hoặc ghi kết quả sang đường dẫn khác.

```sh
npx --no-install tsx scripts/eval-extract.ts --biz-dir /duong-dan/bo-30-chat
npx --no-install tsx scripts/eval-ocr.ts
```

Bộ chat của Yến dùng `chats.json` và `expected.json`. Mỗi ca có `criteria` cho tiêu chí bắt buộc và `optional_criteria` cho tiêu chí hợp lệ nếu xuất hiện. Dùng mảng rỗng nếu ca đó không có tiêu chí tùy chọn. Có thể kiểm tra bộ chấm hoàn toàn ngoại tuyến bằng `python3 -I tests/fixtures/test_score_escrow.py`. Khi có ảnh bổ sung đã gắn nhãn, truyền `--extra-dir THU_MUC` cho bộ OCR. Bộ trích xuất chấm tên máy theo các tên đầy đủ hoặc bí danh đã ghi rõ trong nhãn của từng ca. Ở giao dịch thật, code so toàn bộ tên đã chuẩn hóa giữa cam kết và ảnh. Định dạng và điều kiện chấm nằm trong [bộ fixture](../escrow-app/tests/fixtures) và [spec §14](../escrow-spec.md).

## Bàn giao cho Kiệt

- Khi đổi sang vai người xử lý ở `ARBITER`, gọi `GET /api/deals/:id?role=arbiter`, hiển thị `disputeSummary` khi có. Dùng các dòng tiêu chí, ghi chú, cảnh báo và lịch sử vận đơn khi AI bận. Nếu màn hình cần hiển thị thêm từng bản đọc gốc đã chuẩn hóa ở ba chặng, hai bên cần thống nhất trường tùy chọn trong `DealView`.
- Với dòng mức 1 chưa xác định, nút chụp lại gọi `POST /api/deals/:id/evidence/retake` bằng multipart với `role=buyer`, `key` và một tệp `image`. Dùng kết quả máy chủ cập nhật bảng kiểm và trạng thái cổng.
- Khi cấu hình preview, bật chế độ API thật, đặt key và salt ở phía máy chủ. README của bản nộp cần ghi rõ ảnh người dùng được gửi tới model mà chưa che nội dung trong ảnh. Có thể thêm alias `npm run eval:extract` và `npm run eval:ocr` cho hai lệnh trên trong khung ứng dụng.
- Trên bản deploy cuối, Trí và Kiệt còn kiểm tra log Vercel, khởi động nguội sau 30 phút, rollback, hạn mức nhà cung cấp và thiết bị 360 px. Yến cung cấp bộ dữ liệu và dùng số liệu thực đo khi lên slide.
