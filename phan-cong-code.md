# Phân công code v2: mỗi người tự code trọn một phía, ghép ở API

> Bản 30/11/2026, thay bản sáng cùng ngày (nhiều bàn giao qua lại). Đọc cùng [escrow-plan.md](escrow-plan.md) (chi tiết từng task, test) và [escrow-spec.md](escrow-spec.md) (hành vi).
>
> **Một câu:** Trí code **toàn bộ phía máy chủ** (logic, tiền, AI, API). Kiệt code **toàn bộ phía người dùng** (giao diện, hạ tầng, nộp bài). Hai phía chỉ nối nhau bằng **một đường duy nhất: API HTTP và kiểu `DealView`**. Mỗi người test được phía mình mà không cần phía kia. Sau đó **ghép nối ba lần** (mục "Ba lần ghép").

## Hai phía

| | **Trí: Động cơ (máy chủ)** | **Kiệt: Mặt tiền (người dùng và hạ tầng)** |
|---|---|---|
| Là gì | Mọi thứ chạy ở máy chủ: máy trạng thái, sổ cái, `act`, mọi route API, vận chuyển mô phỏng (phía máy chủ), AI, dữ liệu kịch bản mẫu | Mọi thứ người dùng thấy và chạm: toàn bộ giao diện, bảng vận chuyển mô phỏng, chế độ giám khảo; cùng hạ tầng, deploy, bộ nộp bài |
| Thư mục sở hữu | `lib/domain/**`, `lib/ai/**`, `lib/db.ts`, `lib/session.ts`, `lib/service.ts`, `lib/view.ts`, `lib/http.ts`, `lib/presets/**`, `lib/preset-actions/**`, `app/api/**`, `scripts/eval-*`, `scripts/smoke.ts`, `tests/domain`, `tests/ai`, `tests/api`, `tests/service` | `app/page.tsx`, `app/components/**`, `app/styles/**`, `lib/client/**` (gọi API, `MockBackend`), `lib/api-types.ts`, `lib/config.ts`, `package.json`, cấu hình Next và Vercel, `scripts/migrate.ts`, `README.md`, `submission/**`, `tests/ui` |
| Test bằng gì | Vitest với PGlite; gọi thẳng hàm route (như `tests/api/preset-p1.test.ts` đã làm); `npm run smoke` chạy P1–P3 qua HTTP | Vitest cho thành phần; chạy giao diện với `MockBackend` (trong bộ nhớ, dùng **máy trạng thái thật của Trí**), không cần máy chủ |
| Không đụng | `app/components`, `app/page.tsx`, hạ tầng | `lib/domain`, `lib/ai`, `lib/service.ts`, `app/api/**` |

## Đường nối duy nhất: hợp đồng API

Chỉ **hai thứ** hai bên cùng dựa vào. Đổi một trong hai thì **nhắn người kia trước**.

1. **`lib/domain/types.ts`**: đã có trên `main` (PR #2 của Trí). Chứa `DealState`, `DealEvent`, `Term`, `ReadValue`, `ExtractResult`...
2. **`lib/api-types.ts`**: kiểu `DealView`, lỗi API, và `zod` cho mọi body gửi lên, theo spec mục 10. **Kiệt viết trong 30 phút đầu** (chép từ spec), Trí đọc xác nhận. **Từ đó DealView là luật:** Trí làm máy chủ trả đúng nó; Kiệt vẽ giao diện đúng nó.
   - Giao diện cần thêm trường: Kiệt thêm trường **tùy chọn** vào `api-types.ts`, nhắn Trí, Trí điền.
   - Máy chủ muốn trả khác: không được. Nhắn Kiệt, đổi `api-types.ts` rồi mới đổi code.

Danh sách route và body ở spec mục 10 (đã đầy đủ). Máy chủ trả lỗi dạng `{error, message}`; mã HTTP ở `lib/http.ts` của Trí.

## Việc đầu tiên, trước cả hai phía (Kiệt, khoảng 45 phút)

`main` hiện có code của Trí nhưng **chưa có khung ứng dụng**, nên Trí chưa chạy được `npm run check` trong repo (PR #2 phải dựng bộ kiểm tra cô lập). Kiệt đẩy **khung** lên `main` trước:

- [ ] `escrow-app/package.json` (script `check` = `tsc --noEmit && vitest run`, `dev`, `build`, `smoke`, `db:migrate`), `tsconfig.json` strict, `vitest.config.ts`, Next App Router trống, `.gitignore`, `.env.example`.
- [ ] **`lib/config.ts` đúng tên Trí đã dùng:** `DEFAULT_SHIP_MS`, `NOT_RECEIVED_AFTER_MS`, `INSPECT_MS`, `DISPUTE_MS`, `OFFER_MS`, `RETURN_MS`, `CONF_MIN`, `START_BALANCE`, `PRICE_MIN`, `PRICE_MAX`, thêm `APP_NAME`, `APP_TAGLINE`, `APP_SUBTITLE` (giá trị ở plan, S0).
- [ ] `lib/schema.sql` chép từ spec mục 12.
- [ ] Chạy `npm run check` trên `main` xanh với test của Trí (32 test). Báo Trí kéo về.

Trong 45 phút đó Trí tiếp tục code (máy trạng thái cấp 2, 3; `act`) không phụ thuộc gì.

---

## TRÍ: Động cơ

Nhánh theo task, pull request, **Kiệt xem rồi merge**. Đã xong: S0 kiểu dữ liệu, máy trạng thái cấp 1 (đường P1), sổ cái, so sánh, bốn route preset (PR #2, đã merge).

| # | Việc theo thứ tự | Giờ | Xong khi |
|---|---|---|---|
| 1 | **`lib/service.ts` (`act`), `lib/db.ts`, `lib/session.ts`, `lib/view.ts`, `lib/http.ts`.** `act` theo plan S0 bước 8: khóa dòng, vòng `TICK` đến khi `NotYet`, kiểm vai, `transition`, `applyEffect`, ghi sự kiện, trả `DealView`. Xuất `withLockedPresetDeal` cho 4 route preset đã có | 4 | `tests/service/act.test.ts`: hai yêu cầu đồng thời chỉ một thắng; sai vai `Forbidden`; xong khi P1 của PR #2 chạy qua `act` thật |
| 2 | **Route còn lại, theo spec mục 10:** `session`, `session/advance`, `deals` (tạo từ preset), `GET deals/:id`, `terms`, `confirm`, `decline`, `fund`, `cancel`, `receive`, `not-received`, `respond`, `discount-answer`, `decide`, `return-ship`, `return-receive`, **`carrier/webhook`** | 5 | Mỗi route có test; `DealView` luôn qua `DealViewSchema` |
| 3 | **Máy trạng thái cấp 2, 3** (tranh chấp, giảm giá, trả hàng, sự cố, cổng nhả tiền) song song với việc 2 | 3 | Mỗi dòng bảng spec 5.2 một test |
| 4 | **Vận chuyển phía máy chủ** `lib/domain/carrier.ts` (`createShipment`, `applyCarrierEvent`, bảng đổi mã GHN/GHTK, chống lặp) | 2 | Test plan T10b |
| 5 | **Dữ liệu kịch bản mẫu** `lib/presets/p1,p2,p3` (chat, `ExtractResult`, `ReadValue` từng ảnh) | 1,5 | Với `LLM_DISABLED=1` ba kịch bản chạy trọn qua HTTP |
| 6 | **`scripts/smoke.ts`**: chạy P1, P2, P3 qua HTTP vào một địa chỉ bất kỳ, kiểm trạng thái cuối và số dư | 1,5 | `npm run smoke -- http://localhost:3000` xanh. **Đây là bài thi ghép nối** |
| 7 | **AI:** `llm.ts`, `mask.ts` → `extract.ts` + `eval-extract` → `readEvidence.ts` + `eval-ocr` → `summary.ts` | 10 | Cổng ở plan T4, T5, T8, T10; nhả nhầm = 0 |
| 8 | Route AI: tạo deal từ chat tự dán, `ship`, `evidence`, `evidence/retake` với ảnh thật | 2 | Chat và ảnh tự tải gọi AI thật được |

**Thứ tự gợi ý:** 1 → 2 và 3 → 4 → 5 → 6, rồi 7 → 8. Làm 1 đến 6 trước vì chúng quyết định ghép được hay không. AI (7, 8) đẩy sau, vì giao diện không chờ nó.

**Giữ một mối nối giả cho AI:** `extractTerms` và `readEvidence` trả dữ liệu preset khi `LLM_DISABLED=1` hoặc deal tạo từ preset. Nhờ vậy 1 đến 6 chạy trọn mà chưa có AI.

---

## KIỆT: Mặt tiền

Nhánh theo task, pull request, **Trí xem rồi merge**.

| # | Việc theo thứ tự | Giờ | Xong khi |
|---|---|---|---|
| 0 | **Khung ứng dụng** (mục "Việc đầu tiên" ở trên) | 0,75 | `npm run check` xanh trên `main` |
| 1 | **`lib/api-types.ts`** (DealView, lỗi, body từng route, `zod`) từ spec mục 10 | 0,5 | Trí đọc xác nhận |
| 2 | **T0 hạ tầng:** Neon, Vercel, `/api/health`, `scripts/migrate.ts`, **đo giới hạn** (route chờ 30 giây, ảnh 3 MB) → `docs/platform-limits.md` | 2 | Link `*.vercel.app` mở được bằng điện thoại |
| 3 | **`lib/client/api.ts`** (một hàm gọi mỗi route, kiểm bằng `zod`, biến `API_MODE=mock\|real`) và **`MockBackend`** (trong bộ nhớ, **dùng `transition` thật** của Trí, số dư đơn giản, dữ liệu preset) | 2,5 | Giao diện chạy được khi chưa có máy chủ |
| 4 | **Giao diện bước 1–3** (dán chat, xác nhận, khóa tiền) (bố cục tạm bằng Tailwind; **thiết kế đồ họa do Kiệt làm lại sau**, không lấy mockup HTML làm mẫu) | 4 | P1 đến bước khóa tiền trên `MockBackend` |
| 5 | **Giao diện bước 4–5**: gửi hàng, theo dõi vận đơn, **bảng vận chuyển mô phỏng**, kiểm hàng, cổng nhả tiền, giảm giá, trả hàng, người xử lý | 8 | P1 và P2 đến trạng thái cuối trên `MockBackend` |
| 6 | **Chế độ giám khảo:** nút kịch bản mẫu, Giao nhanh, đặt lại, tua đồng hồ, câu chữ (spec 4.3); điện thoại 360 px | 3 | Ba kịch bản bấm trọn bằng chuột |
| 7 | **README**, ảnh chụp cho slide, hỗ trợ quay video, `source.zip`, nộp bài | | Plan T13–T15 |

**`MockBackend` là cầu nối:** vì nó dùng `transition` của Trí, giao diện của Kiệt bị bắt đúng các lỗi trạng thái thật (ví dụ hết hạn, `Forbidden`), và mỗi lần Trí đẩy máy trạng thái mới (cấp 2, 3), giao diện nhận ngay các nhánh mới.

---

## Ba lần ghép (cả hai ngồi cùng, mỗi lần khoảng 45 phút)

Mỗi lần ghép làm đúng ba bước: **(1)** Trí chạy `npm run smoke -- <địa chỉ>` trên máy chủ đang chạy; **(2)** Kiệt đổi `API_MODE=real` và bấm P1, P2, P3 trên giao diện; **(3)** sửa lệch theo quy tắc bên dưới.

| Lần | Khi nào | Phạm vi | Điều kiện để ghép |
|---|---|---|---|
| **Ghép 1** | Tối 30/11, trước họp 22:00 (C1) | P1 đến `RELEASED` | Trí xong việc 1, 2 (các route của P1), 5; Kiệt xong việc 0 đến 4 |
| **Ghép 2** | 01/12 khoảng 14:00 | P1, P2 đến trạng thái cuối, vận chuyển hai chiều | Trí xong 1 đến 6; Kiệt xong 5 |
| **Ghép 3** | 01/12 khoảng 18:00 (C3) | Cả ba kịch bản + Live AI | Trí xong 7, 8; Kiệt xong 6 |

**Quy tắc khi lệch lúc ghép (ai sửa):**
- Máy chủ trả sai hình dạng so với `DealView`: **Trí sửa**.
- Giao diện đọc sai hoặc đọc trường không có trong `DealView`: **Kiệt sửa**.
- `DealView` thiếu cái giao diện cần: Kiệt thêm trường tùy chọn vào `api-types.ts`, Trí điền, **cùng sửa trong buổi ghép**.
- Hành vi nghiệp vụ sai (ví dụ hết hạn nhầm): **theo spec**; Trí sửa nếu ở máy chủ.

**Nếu một lần ghép trễ:** cắt theo plan ("Điểm quyết định" và spec mục 15), **không lùi ghép 3 qua 18:00 ngày 01/12**.

## Cân tải và van an toàn

Ước lượng: Trí khoảng 27 giờ (nặng ở AI), Kiệt khoảng 22 giờ (nặng ở giao diện). Con số này mình ước lượng.

- **Trí chậm ở mốc C1 (22:00 30/11):** Kiệt nhận `lib/ai/llm.ts`, `mask.ts`, `extract.ts` và `eval-extract` (spec và plan T4, T5 đã đủ chi tiết, không cần hỏi thêm).
- **Kiệt xong giao diện sớm:** nhận `summary.ts` (tóm tắt tranh chấp) và nối nó vào hồ sơ người xử lý.
- **Cả hai trễ:** cắt theo spec mục 15; **thứ tự cắt đã chốt, không bàn lại lúc gấp**.

## Ghi chú rà PR #2 của Trí (đã merge)

32/32 test xanh khi chạy lại ở thư mục tạm; tsc strict sạch; logic tiền (khóa dòng, `idem_key`, tách SPLIT hai dòng) đúng. Ba điều cần để ý, không chặn merge:

1. **So khớp tên máy bằng nhau toàn bộ** (spec mục 7 đã sửa): chặt hơn bản cũ. Nhưng bước trích xuất có quy tắc "thiếu `model` thì điền bằng `san_pham`", và `san_pham` hay có dung lượng ("iPhone 15 Pro 256GB") còn ảnh đọc ra "iPhone 15 Pro", nên có thể ra **Không đạt oan**. Chưa gây mất tiền (chỉ dẫn tới tranh chấp), nhưng **Trí đo ở eval T5 và T8**; nếu xảy ra thì bỏ dung lượng khỏi chuỗi so tên máy.
2. **Hàm `withLockedPresetDeal` và `lib/config.ts` chưa tồn tại** trên `main`: việc 1 của Trí và việc 0 của Kiệt ở trên lấp hai chỗ này.
3. **Bốn route preset chỉ nhận `usePreset:true`**, chưa nhận ảnh tải lên: việc 8 của Trí.

## Làm việc hằng ngày

- Test trước, code sau; `npm run check` xanh mới push. Commit tiếng Anh ngắn; **không dòng đồng tác giả, không "generated with"**.
- Key OpenAI từ biến môi trường của mỗi người; không dán, không ghi, không commit. Thử bằng model rẻ.
- Họp 22:00, 15 phút: xong gì, mai làm gì, kẹt gì, lần ghép tiếp theo còn thiếu gì.
- Thấy spec và plan lệch: sửa plan theo spec. Muốn đổi quyết định: nói trong nhóm, sửa spec trước, rồi code.
