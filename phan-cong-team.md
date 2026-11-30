# Phân công team: DealMate (EscrowAgent)

> Bản 29/11/2026, cập nhật 30/11 (tên DealMate; vận chuyển mô phỏng; QA 25 test của Yến). Chia việc theo **những gì BTC yêu cầu nộp**. Chi tiết kỹ thuật từng task (T0–T15) ở [escrow-plan.md](escrow-plan.md); hành vi sản phẩm ở [escrow-spec.md](escrow-spec.md). Repo: https://github.com/tuankiet18-dev/EscrowAgent (để riêng tư).

> **Phân công code chi tiết cho Trí và Kiệt (file, thứ tự, bàn giao):** [phan-cong-code.md](phan-cong-code.md).

## 1. BTC yêu cầu nộp gì

| # | Sản phẩm nộp | Giới hạn của BTC | Người chịu trách nhiệm chính | Hỗ trợ |
|---|---|---|---|---|
| N1 | **Sản phẩm chạy online** (link) | Chạy được khi nộp và **liên tục đến hết 11/12** | Kiệt | Trí |
| N2 | **Mã nguồn `.zip` + README** | README có cách chạy, công nghệ, **tài sản có sẵn, thư viện mã nguồn mở, công cụ AI đã dùng**, nguồn dữ liệu mô phỏng | Kiệt | Trí (phần AI), Yến (đọc lại) |
| N3 | **Hướng dẫn sử dụng PDF** | Tối đa **1 trang A4**, có link sản phẩm, tài khoản dùng thử nếu cần (mình không cần đăng nhập) | Yến | Kiệt (link, ảnh chụp màn hình) |
| N4 | **Slide PDF** | Tối đa **10 trang**, vấn đề và giải pháp; dùng cho chung kết, **không sửa được sau khi nộp** | Yến | Trí (kiến trúc, số liệu đo) |
| N5 | **Video MP4** | Tối đa **3 phút** (phần quá 3 phút không được xem), quay sản phẩm chạy thật | Yến | Kiệt (quay màn hình), Trí (lời thoại kỹ thuật) |
| N6 | **Nộp bài trên techday.momo.vn** | Hạn **23:59:59 03/12**; mục tiêu **trước 20:00** | Kiệt | Cả team kiểm tra |

**Mốc cứng:** freeze tính năng **12:00 ngày 02/12**. Sau khi nộp không sửa code, dữ liệu, slide, bản deploy.

## 2. Vai

| Người | Vai | Phụ trách trong `escrow-plan.md` | Sở hữu |
|---|---|---|---|
| **Trí** (IT) | **Động cơ (toàn bộ máy chủ)** | `act`, `db`, `session`, `view`, mọi route API, máy trạng thái, sổ cái, vận chuyển phía máy chủ, dữ liệu preset, AI (`llm`, `mask`, `extract`, `readEvidence`, `summary`), `smoke` | `lib/domain/`, `lib/ai/`, `lib/service.ts`, `lib/view.ts`, `lib/session.ts`, `lib/presets/`, `app/api/`, `scripts/eval-*`, `scripts/smoke.ts` |
| **Kiệt** (IT) | **Trưởng nhóm, người nộp bài. Mặt tiền (người dùng, hạ tầng)** | Khung ứng dụng, `config.ts`, `api-types.ts`, T0 deploy, `MockBackend`, toàn bộ giao diện, bảng vận chuyển, chế độ giám khảo, README, T14 đóng gói | `app/page.tsx`, `app/components/`, `lib/client/`, `lib/api-types.ts`, `lib/config.ts`, `package.json`, Vercel, Neon, biến môi trường và key trên server, README, N1, N2, N6, quyết định cắt tính năng |
| **Yến** (Biz) | Dữ liệu, người dùng, câu chuyện | T12 dữ liệu và phỏng vấn, **QA 25 test nghiệp vụ**, T14 slide, video, hướng dẫn | `tests/fixtures/chats.json` và `expected.json`, `docs/interview-notes.md`, `docs/user-test-60s.md`, N3, N4, N5 |
| Cả hai IT | Kiểm tra cuối | T13 chất lượng và bảo mật, T15 ngày nộp | |

**Chỗ hai IT gặp nhau:** chỉ **một đường: API HTTP và kiểu `DealView`** (`lib/api-types.ts`). Mỗi người test được phía mình (Trí bằng PGlite và `npm run smoke`; Kiệt bằng `MockBackend` dùng `transition` thật của Trí), rồi **ghép ba lần** (xem [phan-cong-code.md](phan-cong-code.md)).

## 3. Lịch theo ngày

Họp nhanh **22:00 mỗi tối, 15 phút**: mỗi người nói xong gì, mai làm gì, đang kẹt gì. Kiệt (trưởng nhóm) ghi quyết định vào spec hoặc plan ngay trong buổi họp.

### 29/11 (đã qua)

Chưa có dòng code nào; việc 29/11 chủ yếu là spec, rà proposal của Yến, tên và quyết định mới. Lịch T0–T3 dời sang 30/11 (xem [escrow-plan.md](escrow-plan.md), mục "Tình trạng lúc viết").

### 30/11 (hôm nay)

| Người | Việc theo thứ tự | Cuối ngày phải có |
|---|---|---|
| Kiệt | Khung ứng dụng và `config.ts` (45 phút) → `api-types.ts` → T0 deploy, đo giới hạn → `lib/client/api.ts` + `MockBackend` → giao diện bước 1–3 | `main` có khung, `check` xanh; giao diện bước 1–3 chạy trên `MockBackend`; link `*.vercel.app` |
| Trí | `act`, `db`, `session`, `view` → route của P1 → máy trạng thái cấp 2 → dữ liệu preset → `smoke` P1 | Máy chủ chạy P1 đến `RELEASED` qua HTTP |
| Cả hai | **Ghép 1** (45 phút) trước họp 22:00 | P1 từ giao diện qua máy chủ thật đến `RELEASED` |
| Yến | Proposal bản cuối (18:00); 15 chat đầu; phỏng vấn 5–10 người; ảnh thật; dàn ý slide và kịch bản video (vận chuyển ghi là mô phỏng); tra nhãn hiệu DealMate | Chat, ghi chú phỏng vấn, ảnh, dàn ý |
| Họp 22:00 (C1) | Ghép 1 xong chưa? Chốt quyết định 22–30 với Yến | |

### 01/12

| Người | Việc theo thứ tự | Cuối ngày phải có |
|---|---|---|
| Kiệt | Giao diện bước 4–5, bảng vận chuyển, người xử lý → chế độ giám khảo, Giao nhanh, đặt lại, tua, 360 px → README nháp | Ba kịch bản bấm trọn trên `MockBackend` và sau Ghép 2, 3 trên máy chủ thật |
| Trí | Route còn lại, máy trạng thái cấp 3, carrier, `smoke` P2, P3 → AI: `extract` + `eval-extract` → `readEvidence` + `eval-ocr` → route AI | P1, P2, P3 qua HTTP; eval đạt cổng, nhả nhầm = 0 |
| Cả hai | **Ghép 2** ~14:00, **Ghép 3** ~18:00 (C3: quyết có cắt bảng vận chuyển không) | Ba kịch bản và Live AI qua máy chủ thật; deploy bản gần cuối; gửi Yến link trước 17:00 |
| Yến | Bài thử 60 giây; **từ 17:00 chạy 25 test nghiệp vụ** (plan, Phụ lục B), gửi lỗi trước 21:00; slide bản nháp 1 | Kết quả thử 60 giây; danh sách lỗi QA; slide nháp |
| Họp 22:00 (C4) | Lỗi QA nào nghiêm trọng? Chat tự dán và ảnh tự tải gọi AI thật được chưa? | |

### 02/12 (freeze 12:00)

| Giờ | Trí | Kiệt | Yến |
|---|---|---|---|
| Đến 12:00 | Sửa lỗi từ bài thử 60 giây phần logic; chạy lại bộ thử, ghi `docs/eval-final.md` | Sửa lỗi giao diện từ bài thử 60 giây | Hoàn thiện slide trừ số liệu; gắn nguồn có ngày cho số liệu thị trường; tra nhãn hiệu DealMate |
| **12:00** | **Freeze.** Từ đây chỉ sửa lỗi nghiêm trọng, cả hai IT đồng ý mới merge | | |
| 12:00–14:00 | Gửi Yến **số liệu đo** (trích xuất, đọc ảnh, chống chèn lệnh) đúng câu chữ "trên bộ test tự xây N mẫu" | T13: bảo mật, khởi động nguội, điện thoại 360 px | Điền số liệu vào slide |
| 14:00–18:00 | T13: 3 phiên song song, quét key | Quay màn hình theo kịch bản video trên **bản freeze online** | Dẫn quay video, thu lời thoại, dựng video ≤ 3 phút |
| 18:00–22:00 | Đọc lại slide, kiểm tra từng câu kỹ thuật | T14: README hoàn chỉnh, zip, giải nén ở thư mục khác chạy `npm ci && npm test` | Hướng dẫn 1 trang A4; xuất slide PDF |
| 22:00 | Họp: cả team xem video và slide từ đầu đến cuối, ghi sửa | | |

### 03/12 (ngày nộp)

| Giờ | Việc | Ai |
|---|---|---|
| 09:00 | Chạy lại danh sách T13 trên bản deploy cuối | Trí, Kiệt |
| 09:00–14:00 | Sửa slide, video, hướng dẫn theo ghi chú tối qua | Yến |
| 15:00 | Mỗi người tự thử kịch bản 1, 2, 3 trên máy và mạng khác nhau | Cả team |
| 17:00 | Chốt 4 file nộp, kiểm theo mục 4 bên dưới | Cả team |
| **Trước 20:00** | **Nộp** trên techday.momo.vn, chụp màn hình xác nhận | Kiệt |
| Ngay sau nộp | Tắt tự động deploy từ Git trên Vercel; đặt cảnh báo chi phí | Kiệt |
| 04/12 – 11/12 | Mỗi ngày mở link một lần, kiểm tra hạn mức key | Kiệt (ngày chẵn), Trí (ngày lẻ) |

## 4. Kiểm tra trước khi nộp (17:00 ngày 03/12)

| File | Kiểm | Người kiểm (không phải người làm) |
|---|---|---|
| Hướng dẫn PDF | Đúng 1 trang A4; link bấm được; 3 bước dùng thử; ghi "không cần đăng nhập" | Kiệt |
| Slide PDF | ≤ 10 trang; số liệu khớp `docs/eval-final.md`; không dùng logo, tên, màu MoMo; có trang giới hạn trung thực **ghi rõ vận chuyển là mô phỏng**; cổng giải ngân ghi 4 điều kiện; số liệu thị trường có nguồn có ngày | Trí |
| Video MP4 | ≤ 3:00; mở được trên máy khác; quay trên bản online thật; tiếng rõ | Trí |
| `source.zip` | Không có `.env`, `node_modules`, `.next`; README đủ 5 mục BTC yêu cầu; giải nén chạy `npm ci && npm test` được | Trí |
| Link sản phẩm | Mở bằng điện thoại 4G; 3 kịch bản chạy hết; nút đặt lại chạy | Yến |

## 5. Bàn giao giữa các người

| Từ | Cho | Cái gì | Hạn |
|---|---|---|---|
| Yến | Trí | 30 chat + đáp án | 15 chat tối 29/11, đủ 30 tối 30/11 |
| Yến | Trí, Kiệt | Ảnh thật từ điện thoại | Tối 30/11 |
| Yến | Kiệt, Trí | Proposal bản cuối (Yến đang sửa) để đối chiếu với spec | 18:00 30/11 |
| Kiệt | Yến | Link bản xem trước có luồng vận chuyển mô phỏng để chạy 25 test | 17:00 01/12 |
| Yến | Kiệt, Trí | Danh sách lỗi từ 25 test nghiệp vụ | 21:00 01/12 |
| Trí | Kiệt | `transition`, `applyEffect`, `balances` chạy được | Tối 29/11 |
| Trí | Kiệt | `extractTerms` | Tối 30/11 |
| Trí | Kiệt | `readEvidence`, `settleDue`, `summarizeDispute` | Trưa 01/12 |
| Kiệt | Yến | Link bản online có đủ luồng để thử 60 giây | Sáng 01/12 |
| Yến | Kiệt | Danh sách lỗi giao diện từ bài thử 60 giây | 18:00 01/12 |
| Trí | Yến | Số liệu đo cho slide | 14:00 02/12 |
| Kiệt | Yến | Bản freeze để quay video | 14:00 02/12 |

## 6. Làm việc chung trên Git

- Nhánh `main` **luôn deploy được**: Vercel tự deploy `main`.
- Mỗi task một nhánh (`t5-extract`, `t7-ui-1-3`), mở pull request, **IT còn lại xem và merge**. Việc gấp của chính mình: tự merge được nếu `npm test` xanh, báo trong nhóm.
- Yến đẩy file dữ liệu và tài liệu vào `docs/` và `tests/fixtures/` (qua GitHub web là đủ), hoặc gửi file cho Trí.
- Không commit `.env`, key, ảnh có thông tin cá nhân thật. Mỗi IT dùng key OpenAI của mình khi chạy ở máy; key trên Vercel do Kiệt đặt.
- Slide, video để trong thư mục chung của team (Drive), **không** để trong repo; chỉ file PDF cuối mới chép vào `submission/` (đã bỏ qua trong `.gitignore`).

## 7. Ai lo điểm nào trong tiêu chí chấm

| Tiêu chí (Điều 18) | Bằng chứng mình đưa ra | Ai |
|---|---|---|
| Sáng tạo | Ký quỹ ngoài sàn cho giao dịch trên chat; AI lập hợp đồng từ chat; AI chỉ đọc, code quyết | Yến (câu chuyện), Trí (giải thích kỹ thuật) |
| Chất lượng và mức độ hoàn thiện | Bản online ổn định; 3 kịch bản chạy không cần AI; số liệu đo; test | Kiệt, Trí |
| Tiềm năng tác động | Phỏng vấn thật, số người thử, hướng tích hợp vào ví có giấy phép | Yến |

## 8. Khi có người kẹt

- **Trí trễ phần AI:** Kiệt nhận `llm.ts`, `mask.ts`, `extract.ts` và tiếp tục giao diện trên `MockBackend`; cắt theo thứ tự trong `escrow-plan.md` (người xử lý → giảm giá → trích xuất hai lần → …). Kiệt quyết định cắt cùng Trí, ghi vào buổi họp tối.
- **Kiệt trễ giao diện:** Trí đã xong máy chủ thì nhận bảng vận chuyển và thẻ theo dõi (T10b phía giao diện); không cắt gì trước khi hỏi Kiệt.
- **Bảng vận chuyển mô phỏng chưa xong lúc 18:00 ngày 01/12:** bỏ vai vận chuyển, dùng hai nút của bên mua ("Tôi đã nhận hàng", "Chưa nhận được hàng"); quy tắc "không có hẹn giờ nào đẩy sang kiểm hàng" vẫn giữ; slide nói vận chuyển là hướng tích hợp (spec mục 15, dòng 9).
- **Yến thiếu người phỏng vấn:** phỏng vấn 3 người là tối thiểu, ghi đúng số; không bịa số liệu. Thiếu ảnh thật thì dùng ảnh mô phỏng và ghi rõ trên slide.
- **Ai đó ốm ngày 02–03/12:** mọi file nộp nằm trong Drive chung từ tối 02/12, người khác xuất được.
