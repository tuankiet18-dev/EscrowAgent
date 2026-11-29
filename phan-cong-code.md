# Phân công code: Trí và Kiệt

> Bản 30/11/2026. Đọc cùng [escrow-plan.md](escrow-plan.md) (chi tiết từng task, test, giá trị cụ thể) và [escrow-spec.md](escrow-spec.md) (hành vi). File này chỉ trả lời: **ai làm file nào, theo thứ tự nào, giao gì cho ai, khi nào, xong thế nào.**

## Đã đủ để code chưa

**Đủ để bắt đầu ngay.** Spec có 30 quyết định, bảng chuyển trạng thái, API, dữ liệu, câu chữ. Plan có từng task với test cụ thể. Còn 4 chỗ **chưa viết**, mỗi chỗ đã có người nhận:

| Chỗ chưa có | Ai viết | Khi nào |
|---|---|---|
| Prompt đọc ảnh (`lib/ai/prompts/readEvidence.txt`): lấy từ `spike/ocr/run_and_score.py`, bỏ trường kết luận | Trí | T8, 01/12 |
| Prompt tóm tắt tranh chấp | Trí | T10, 01/12 |
| Dữ liệu 3 kịch bản mẫu (`lib/presets/*.json`: chat, `ExtractResult`, `ReadValue` từng ảnh) | Kiệt (Trí kiểm giá trị) | 30/11, trong lúc chờ T0 |
| Bản cuối proposal của Yến (có thể đổi nghiệp vụ) | Yến gửi 18:00 hôm nay | Họp 22:00 chốt; **không code theo thay đổi chưa vào spec** |

Hai điều **chưa đo**, đo ở task tương ứng: giới hạn Vercel (T0) và việc model đọc đúng `model`, `dung_luong_gb` trên ảnh (T8).

## Ai sở hữu thư mục nào (tránh đụng nhau)

| Thư mục, file | Chủ | Người kia được sửa không |
|---|---|---|
| `lib/domain/types.ts`, `roles.ts`, `lib/api-types.ts`, `lib/config.ts`, `lib/schema.sql` | **Cả hai** (S0) | Sửa phải báo trước, vì cả hai dựa vào |
| `lib/domain/machine.ts`, `ledger.ts`, `terms.ts` | **Trí** | Không; mở issue hoặc nhắn |
| `lib/ai/**`, `scripts/eval-*`, `tests/ai/`, `tests/domain/` | **Trí** | Không |
| `lib/service.ts` (`act`), `lib/view.ts`, `lib/session.ts`, `lib/http.ts`, `lib/db.ts` | **Kiệt** | Trí duyệt `act` |
| `lib/domain/carrier.ts`, `lib/presets/**` | **Kiệt** | Trí kiểm giá trị preset |
| `app/components/**`, `app/page.tsx` | **Kiệt** | Không |
| Route `app/api/**` | Chia theo bảng dưới | Theo bảng |
| `tests/api/`, `tests/ui/`, `tests/service/` | Người viết route tương ứng | |

**Route nào của ai** (mỗi route mỏng: kiểm đầu vào bằng `zod`, gọi `act`, trả `DealView`):

- **Kiệt:** `health`, `session`, `session/advance`, `deals` (tạo), `deals/[id]` (GET), `terms`, `confirm`, `decline`, `fund`, `cancel`, `carrier/webhook`.
- **Trí:** `ship`, `receive`, `evidence`, `evidence/retake`, `answer`, `inspect`, `respond`, `discount-answer`, `decide`, `not-received`, `return-ship`, `return-receive`.

`settleDue` **nằm trong `act`** (Kiệt): vòng lặp thử `TICK`, dừng khi `transition` ném `NotYet`. Trí chỉ cần `transition` ném `NotYet` đúng ở mọi trạng thái không có hẹn giờ (`LOCKED`, `SHIPPED`, `IN_TRANSIT`, `RETURN_IN_TRANSIT`, `ARBITER`).

## Cả hai, làm cùng nhau: S0 (90 phút, đầu buổi 30/11)

Chi tiết ở plan, mục S0. Xong khi `npm run check` chạy được trên `main`. Trí gõ `types.ts` và `roles.ts`, Kiệt gõ `schema.sql`, `config.ts`, `api-types.ts`, stubs; đọc chéo nhau; Trí xác nhận chữ ký `act`.

---

## TRÍ

Nhánh: `t2-machine`, `t3-ledger`, `t1-terms`, `t4-llm`, `t5-extract`, `t8-evidence`, `t10-dispute`. Người duyệt: Kiệt.

| # | Task | Giờ | Giao gì | Cho ai, khi nào | Xong khi |
|---|---|---|---|---|---|
| 1 | **T2 máy trạng thái** `lib/domain/machine.ts`, test `tests/domain/machine.test.ts` | 2 | `transition(state, event, ctx)` | Kiệt. **Đợt 1 (đường hạnh phúc + hủy) lên `main` trước trưa 30/11**; đợt 2 (tranh chấp, trả hàng) và đợt 3 (sự cố, cổng) trước 01/12 sáng | Mỗi dòng bảng spec 5.2 có một test; `TICK` ở trạng thái không hẹn giờ ném `NotYet`; `actor:'ai'` ném `IllegalTransition` |
| 2 | **T3 sổ cái** `lib/domain/ledger.ts`, `lib/db.ts` phần PGlite | 1,5 | `applyEffect`, `balances`, `createWallets` | Kiệt, trưa 30/11 | Test tính chất 200 chuỗi: tổng ba ô = 50.000.000đ, không âm; cùng `idemKey` 10 lần một dòng |
| 3 | **T1 so sánh** `lib/domain/terms.ts` | 1,5 | `tierOf`, `compareTerm`, `idsOf`, `sameItem` | T5, T8 (chính Trí dùng) | Test theo plan T1; pin 90 đạt, 89 không; `do_tin_cay` 0,79 chưa xác định |
| 4 | **T4** `lib/ai/llm.ts`, `lib/ai/mask.ts` | 1,5 | `callJson`, `maskPii` | Chính Trí | Không gửi `temperature`; lỗi không lộ key; gọi thật một lần với key của mình |
| 5 | **T5 trích xuất** `lib/ai/extract.ts`, `scripts/eval-extract.ts` | 3 | `extractTerms(chat, date)` | Kiệt, **sáng 01/12 nhất** (nếu trễ thì C1 hoãn) | `npm run eval:extract` đạt cổng: giá và hạn ≥ 9/10, tiêu chí mức 1 ≥ 85%, khóa bịa = 0, E02 không bỏ sót |
| 6 | **T8 đọc ảnh** `lib/ai/readEvidence.ts`, route `ship`, `receive`, `evidence`, `answer`, `inspect`, `scripts/eval-ocr.ts` | 4 | `readEvidence(buf, mime)`; cờ `inspect_flags` | Kiệt, **trước 14:00 01/12** | Đọc đúng ≥ 11/12; **nhả nhầm = 0**; ảnh mờ I11 → `null`; đo `model`, `dung_luong_gb` (dưới 80% thì hạ xuống mức 2) |
| 7 | **T10 tranh chấp** `lib/ai/summary.ts`, route `respond`, `discount-answer`, `decide`, `not-received`, `return-ship`, `return-receive` | 4 | `summarizeDispute`; luồng giảm giá, trả hàng | Kiệt, trước 17:00 01/12 | Test plan T10: tua +25, +73, +200 giờ; hàng trả lệch mã hoặc hỏng → `ARBITER` |
| 8 | **Duyệt** `act` của Kiệt; ghép `transition` thật vào `act` thay stub | 0,5 | | | `tests/service/act.test.ts` xanh với máy thật |
| 9 | 02/12: số liệu đo gửi Yến trước 14:00; **T13**; đọc lại slide từng câu kỹ thuật | | `docs/eval-final.md` | Yến | |

**Thứ tự tuyệt đối:** T2 → T3 → T1 → T4 → T5 → T8 → T10. Không làm T5 trước T2.

---

## KIỆT

Nhánh: `t0-scaffold`, `t6-api`, `t7-ui-1-3`, `t10b-carrier`, `t9-ui-4-5`, `t11-judge`. Người duyệt: Trí.

| # | Task | Giờ | Giao gì | Cho ai, khi nào | Xong khi |
|---|---|---|---|---|---|
| 1 | **T0** dựng `escrow-app/`, Neon, Vercel, `/api/health`; đo giới hạn (route chờ 30 giây, ảnh 3 MB), `docs/platform-limits.md`; script `check` | 2 | Link `*.vercel.app` | Cả nhóm | Mở được bằng điện thoại, mạng khác; biết Vercel đạt hay chuyển Render |
| 2 | **Preset** `lib/presets/p1,p2,p3.json` + ảnh trong `lib/presets/images/` (tái dùng `spike/ocr/images` I01–I04; xem plan A7) | 1,5 | Dữ liệu cho lát cắt A | Chính Kiệt, Trí kiểm giá trị | Với `LLM_DISABLED=1`, `ExtractResult` và `ReadValue` mọi ảnh có sẵn |
| 3 | **T6 API** `lib/service.ts` (`act`), `lib/view.ts`, `lib/session.ts`, `lib/http.ts`, route của Kiệt | 4 | `act`, `buildView` | **`act` với stub trước 12:00**, để Trí duyệt và để route của Trí gắn vào | Test plan T6, gồm **hai yêu cầu đồng thời** và lỗi → mã HTTP |
| 4 | **T7 giao diện bước 1–3** theo mockup `docs/mockups/van-chuyen-mo-phong.html` | 3 | Dán chat, xác nhận, khóa tiền | | **Lát cắt A, tối 30/11:** P1 đến `RELEASED` trên link online |
| 5 | **T10b vận chuyển mô phỏng** `lib/domain/carrier.ts`, route `carrier/webhook`, `ShipmentCard`, `CarrierPanel` | 3 | Bảng vận chuyển; thẻ theo dõi | | Test plan T10b; tua 200 giờ ở `IN_TRANSIT` không đổi gì |
| 6 | **T9 giao diện bước 4–5**: kiểm hàng, cổng nhả tiền 4 dòng, giảm giá, trả hàng, người xử lý | 5 | | | P2 đến `REFUNDED` bằng giao diện |
| 7 | **T11 chế độ giám khảo**: nút kịch bản mẫu, đặt lại, tua nhanh, "Giao nhanh"; **ngắt mạng và tắt key, 3 kịch bản vẫn chạy** | 3 | | | **Lát cắt B (18:00 01/12)**; gửi Yến link xem trước **trước 17:00** |
| 8 | README nháp; 02/12: **T13**, quay video trên bản freeze, **T14** zip, 03/12 nộp trước 20:00 | | | | |

**18:00 ngày 01/12 (C3):** nếu P2 chưa chạy, Kiệt quyết cắt theo spec mục 15, dòng (8), (9), (10).

---

## Chỗ hai người gặp nhau (bàn giao chính xác)

| Từ | Cho | Cái gì | Hạn | Kiểm bằng |
|---|---|---|---|---|
| Trí | Kiệt | `transition` đợt 1 (cấp 1) | Trưa 30/11 | Kiệt đổi import từ `lib/stubs/machine.ts`, `tests/service/act.test.ts` xanh |
| Trí | Kiệt | `applyEffect`, `balances`, `createWallets` | Trưa 30/11 | `FUND` hai lần một dòng sổ cái |
| Kiệt | Trí | `act` (với stub) | 12:00 30/11 | Trí duyệt: khóa dòng, thứ tự 1–7 đúng plan S0 bước 8 |
| Trí | Kiệt | `extractTerms` | Sáng 01/12 | Chat tự dán tạo được deal |
| Kiệt | Trí | `act` hoàn chỉnh + `buildView` | Trưa 30/11 | Route của Trí gắn vào được |
| Trí | Kiệt | `readEvidence`, route T8 | 14:00 01/12 | `/evidence` với preset và ảnh tự tải |
| Trí | Kiệt | Route T10, `summarizeDispute` | 17:00 01/12 | P2 đến `REFUNDED` |
| Kiệt | Yến | Link bản xem trước | 17:00 01/12 | Yến chạy 25 test (plan, Phụ lục B) |

## Cài đặt máy (mỗi người, một lần)

```powershell
git clone https://github.com/tuankiet18-dev/EscrowAgent.git
cd EscrowAgent\escrow-app
npm ci
copy .env.example .env.local
```

Điền `.env.local` tay (không dán key vào chat, không commit). Khi chạy lệnh cần key: `$env:OPENAI_API_KEY = [Environment]::GetEnvironmentVariable('OPENAI_API_KEY','User')`. Dùng model rẻ khi thử.

```powershell
npm run check
```

## Làm việc hằng ngày

- Test trước, code sau; `npm run check` xanh mới push.
- Mỗi task một nhánh, pull request, **người kia duyệt rồi merge**; việc gấp tự merge nếu `check` xanh và báo trong nhóm.
- Commit tiếng Anh ngắn (`feat: state machine`); không thêm dòng đồng tác giả hay "generated with".
- **Họp 22:00, 15 phút** (C1 30/11, C4 01/12): xong gì, mai làm gì, kẹt gì.
- Thấy spec và plan lệch nhau: sửa plan theo spec, ghi vào commit. Muốn đổi quyết định: nói trong nhóm, sửa spec trước, rồi mới code.
