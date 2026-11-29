# Phân công team: Giữ Hộ (EscrowAgent)

> Bản 29/11/2026. Chia việc theo **những gì BTC yêu cầu nộp**. Chi tiết kỹ thuật từng task (T0–T15) ở [escrow-plan.md](escrow-plan.md); hành vi sản phẩm ở [escrow-spec.md](escrow-spec.md). Repo: https://github.com/tuankiet18-dev/EscrowAgent (để riêng tư).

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
| **Trí** (IT) | AI và logic tiền | T1 khóa và so sánh, T2 máy trạng thái, T3 sổ cái, T4 lớp gọi model, T5 trích xuất, T8 đọc ảnh, T10 tranh chấp và hết hạn | `lib/domain/`, `lib/ai/`, `scripts/eval-*`, prompt và model, số liệu đo cho slide |
| **Kiệt** (IT) | **Trưởng nhóm, người nộp bài.** Hạ tầng, API, giao diện | T0 dựng và deploy, T6 API và phiên, T7 giao diện bước 1–3, T9 giao diện bước 4–5, T11 chế độ giám khảo và kịch bản mẫu, T14 đóng gói zip | `app/`, `lib/session.ts`, `lib/presets/`, Vercel, Neon, biến môi trường và key trên server, README, N1, N2, N6, quyết định cắt tính năng |
| **Yến** (Biz) | Dữ liệu, người dùng, câu chuyện | T12 dữ liệu và phỏng vấn, T14 slide, video, hướng dẫn | `tests/fixtures/chats.json` và `expected.json`, `docs/interview-notes.md`, `docs/user-test-60s.md`, N3, N4, N5 |
| Cả hai IT | Kiểm tra cuối | T13 chất lượng và bảo mật, T15 ngày nộp | |

**Chỗ hai IT gặp nhau:** Kiệt gọi các hàm của Trí qua giao diện hàm đã ghi trong plan (`transition`, `applyEffect`, `extractTerms`, `readEvidence`, `compareTerm`). Trong lúc chờ, Kiệt dùng **bản giả** trả dữ liệu của kịch bản mẫu P1, nên không phải đợi Trí xong mới dựng giao diện.

## 3. Lịch theo ngày

Họp nhanh **22:00 mỗi tối, 15 phút**: mỗi người nói xong gì, mai làm gì, đang kẹt gì. Kiệt (trưởng nhóm) ghi quyết định vào spec hoặc plan ngay trong buổi họp.

### 29/11 (hôm nay)

| Người | Việc | Cuối ngày phải có |
|---|---|---|
| Trí | Clone repo. T1, T2, T3 (test trước, code sau) | Máy trạng thái và sổ cái chạy test xanh |
| Kiệt | Push repo, mời Trí và Yến vào repo. T0: tạo `escrow-app`, Neon, Vercel, `/api/health` chạy online; **đo giới hạn Vercel** (route chờ 30 giây, ảnh 3 MB), ghi `docs/platform-limits.md`. Dựng khung trang (thanh bước, công tắc vai, banner Ví Demo) | Link `*.vercel.app` mở được từ điện thoại; biết Vercel đạt hay phải chuyển Render |
| Yến | Đọc `escrow-spec.md` mục 0–4 (hiểu sản phẩm, không cần đọc phần code). Viết **15/30 chat** mẫu theo T12a (sạch, không dấu, mơ hồ, đổi giá, từ chối ký quỹ) kèm đáp án. Lên danh sách 5–10 người để phỏng vấn | 15 chat + đáp án trong repo hoặc gửi file cho Trí |

### 30/11

| Người | Việc | Cuối ngày phải có |
|---|---|---|
| Trí | T4 (lớp gọi model, che thông tin), T5 (trích xuất, chạy bộ thử với 10 chat cũ + chat của Yến) | `npm run eval:extract` đạt cổng; gửi lỗi trích xuất cho Yến xem chat nào khó |
| Kiệt | T6 (API tạo deal, xác nhận, khóa tiền, phiên), T7 (giao diện bước 1–3) | **Luồng dán chat → xác nhận → khóa tiền chạy trên bản online** bằng kịch bản mẫu |
| Yến | 15 chat còn lại. **Phỏng vấn 5–10 người** (câu hỏi ở T12b), ghi nguyên văn. Chụp ảnh thật từ điện thoại của team: Cài đặt → Pin và Cài đặt → Giới thiệu (5–10 ảnh). Viết **dàn ý slide 10 trang** (theo plan A8) và **kịch bản video** từng giây | 30 chat; ghi chú phỏng vấn; ảnh; dàn ý slide và kịch bản video gửi nhóm đọc trong buổi họp tối |

### 01/12

| Người | Việc | Cuối ngày phải có |
|---|---|---|
| Trí | T8 (đọc ảnh, so sánh, đo thêm `model` và `dung_luong_gb` với ảnh Giới thiệu), T10 (tranh chấp, hết hạn, đồng hồ, tóm tắt) | Bộ thử ảnh đạt cổng, nhả nhầm = 0 |
| Kiệt | T9 (giao diện bước 4–5), T11 (3 kịch bản mẫu chạy không cần AI, đặt lại, tua đồng hồ). Bản nháp README | **Luồng đầy đủ kể cả tranh chấp và hết hạn chạy online** |
| Yến | **Bài thử 60 giây** với 5–10 người trên bản online (T12c): ghi số người trả lời được, thời gian làm kịch bản 1, câu hỏi họ hỏi. Gửi lỗi giao diện cho Kiệt trước 18:00. Slide **bản nháp 1** (chưa có số liệu đo) | Kết quả thử 60 giây; slide nháp |

### 02/12 (freeze 12:00)

| Giờ | Trí | Kiệt | Yến |
|---|---|---|---|
| Đến 12:00 | Sửa lỗi từ bài thử 60 giây phần logic; chạy lại bộ thử, ghi `docs/eval-final.md` | Sửa lỗi giao diện từ bài thử 60 giây | Hoàn thiện slide trừ số liệu |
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
| Slide PDF | ≤ 10 trang; số liệu khớp `docs/eval-final.md`; không dùng logo, tên, màu MoMo; có trang giới hạn trung thực | Trí |
| Video MP4 | ≤ 3:00; mở được trên máy khác; quay trên bản online thật; tiếng rõ | Trí |
| `source.zip` | Không có `.env`, `node_modules`, `.next`; README đủ 5 mục BTC yêu cầu; giải nén chạy `npm ci && npm test` được | Trí |
| Link sản phẩm | Mở bằng điện thoại 4G; 3 kịch bản chạy hết; nút đặt lại chạy | Yến |

## 5. Bàn giao giữa các người

| Từ | Cho | Cái gì | Hạn |
|---|---|---|---|
| Yến | Trí | 30 chat + đáp án | 15 chat tối 29/11, đủ 30 tối 30/11 |
| Yến | Trí, Kiệt | Ảnh thật từ điện thoại | Tối 30/11 |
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

- **Trí trễ phần AI:** Kiệt làm tiếp giao diện bằng bản giả; cắt theo thứ tự trong `escrow-plan.md` (người xử lý → giảm giá → trích xuất hai lần → …). Kiệt quyết định cắt cùng Trí, ghi vào buổi họp tối.
- **Kiệt trễ giao diện:** Trí nhận T11 (kịch bản mẫu) sau khi xong T8.
- **Yến thiếu người phỏng vấn:** phỏng vấn 3 người là tối thiểu, ghi đúng số; không bịa số liệu. Thiếu ảnh thật thì dùng ảnh mô phỏng và ghi rõ trên slide.
- **Ai đó ốm ngày 02–03/12:** mọi file nộp nằm trong Drive chung từ tối 02/12, người khác xuất được.
