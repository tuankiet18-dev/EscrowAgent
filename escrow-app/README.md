# DealMate (EscrowAgent)

Sản phẩm dự thi MoMo Tech Contest 2026. **Mua bán trên chat, tiền được giữ hộ đến khi nhận đúng hàng.** Dán đoạn chat mua bán, AI lập bảng cam kết, hai bên xác nhận, tiền bị khóa trong **Ví Demo** (tiền mô phỏng), chỉ chuyển cho bên bán khi hàng đã giao và ảnh kiểm hàng khớp cam kết.

> Bản nháp, sẽ hoàn thiện trước khi nộp. Mục nào ghi **(chưa có)** là phần đang làm.

## Dùng thử

- Link: https://escrowagent-escrow-app.vercel.app/ . Không cần đăng nhập; bạn đóng cả hai vai bằng công tắc ở đầu trang.
- Cách nhanh nhất: bấm một trong ba kịch bản mẫu ở màn hình đầu (Giao đúng hàng, Giao sai pin / IMEI, Bên bán từ chối ký quỹ).
- Có nút **Tua nhanh +24 giờ** để xem chuyện gì xảy ra khi hết hạn, và **Đặt lại** để bắt đầu lại.

## Điều cần biết (giới hạn trung thực)

- **Tiền là mô phỏng.** Ví Demo không nối ví, ngân hàng hay MoMo thật. Giữ tiền hộ ngoài đời cần giấy phép trung gian thanh toán; hướng đi thật là tích hợp vào một ví đã có giấy phép.
- **Vận chuyển là mô phỏng.** Vai "Vận chuyển (mô phỏng)" là một bảng có vài nút, thay cho tín hiệu của đơn vị vận chuyển. Mỗi nút gửi một sự kiện tới `POST /api/carrier/webhook`, cùng điểm nhận mà webhook GHN hoặc GHTK sẽ gọi ở bản thật. **Chưa tích hợp GHN, GHTK thật.**
- **AI chỉ đọc và viết.** Việc so sánh với cam kết, chuyển trạng thái và chuyển tiền do code làm. AI không chắc thì tiền được giữ, không tự nhả.
- **Tải ảnh:** trình duyệt tự thu nhỏ (cạnh dài tối đa 1.600 px) và nén JPEG trước khi gửi, vì Vercel nhận tối đa khoảng 4,5 MB mỗi yêu cầu. Ở chế độ `mock`, ảnh tự chọn chưa được AI đọc; dùng ảnh mẫu.
- Ảnh có thể bị làm giả; mã xác thực 4 số và mã định danh (IMEI, serial) chỉ làm việc giả khó hơn.
- Hàng không có mã định danh được bảo vệ yếu hơn.
- Không có đăng nhập, không có điểm uy tín.

## Chạy trên máy

Cần Node 22 trở lên.

```bash
npm ci
cp .env.example .env.local      # điền giá trị, KHÔNG commit file này
npm run dev                     # http://localhost:3000
```

Giao diện có hai chế độ, chọn bằng `NEXT_PUBLIC_API_MODE`:

| Giá trị | Ý nghĩa |
|---|---|
| `mock` | Máy chủ giả chạy trong trình duyệt (`MockBackend`), dùng máy trạng thái thật; không cần cơ sở dữ liệu, không cần AI |
| `real` | Gọi máy chủ thật (cần `DATABASE_URL`) |

| Lệnh | Việc |
|---|---|
| `npm run check` | `tsc --noEmit` và toàn bộ test (chạy trước khi commit) |
| `npm run build` | Build Next |
| `npm run db:migrate` | Cơ sở dữ liệu mới: tạo bảng từ `lib/schema.sql`. Đã có bảng: áp các tệp trong `lib/migrations` (chạy lại an toàn). Chạy lại mỗi khi cập nhật code có migration mới |
| `npm run db:ping` | Kiểm tra `DATABASE_URL` |
| `npm run smoke -- <địa chỉ>` | Chạy kịch bản qua HTTP vào máy chủ thật |

Biến môi trường (xem `.env.example`): `DATABASE_URL`, `STAFF_KEY` (mã vận hành cho `/mo-phong`), `OPENAI_API_KEY`, `LLM_MODEL`, `LLM_FALLBACK_MODEL`, `IP_SALT`, `CARRIER_AUTO_MS` (bản dự thi đặt 4000: vận đơn tự đi lấy, đang giao, giao xong sau vài giây, để trống là tắt và chỉ bấm tay ở `/mo-phong`), `LLM_DISABLED`, `NEXT_PUBLIC_API_MODE`. Đặt `LLM_DISABLED=1` thì ba kịch bản mẫu vẫn chạy trọn mà không cần AI.

## Công nghệ

TypeScript, Next.js (App Router), React, Tailwind CSS, Postgres (Neon), zod, Vitest.

Cấu trúc chính:

- `lib/domain/`: máy trạng thái, sổ cái chỉ thêm, so sánh tiêu chí (code thuần, kiểm thử kỹ).
- `lib/api-types.ts`: kiểu `DealView` và body từng route; **đường nối duy nhất giữa giao diện và máy chủ**.
- `lib/client/`: cổng gọi API của giao diện và `MockBackend`.
- `app/components/`: giao diện.

## Tài sản có sẵn, thư viện mã nguồn mở và công cụ AI đã dùng

**Thư viện mã nguồn mở:** Next.js, React, Tailwind CSS, lucide-react (biểu tượng), zod, postgres (trình điều khiển Postgres), Vitest, Testing Library, jsdom, PGlite (Postgres trong bộ nhớ, dùng cho test), tsx, TypeScript. Font Be Vietnam Pro (giấy phép OFL) nạp qua `next/font`.

**Mô hình AI chạy trong sản phẩm:** OpenAI, mặc định `gpt-5.4-mini`, dự phòng `gpt-5.5`, qua API của OpenAI, đầu ra ép về JSON và kiểm bằng zod. Dùng để trích tiêu chí từ chat, đọc giá trị trong ảnh và tóm tắt tranh chấp **(phần AI chưa nối vào máy chủ, cập nhật khi xong)**.

**Công cụ AI hỗ trợ viết code:** Claude Code và Codex (OpenAI). Mọi thay đổi do người trong nhóm duyệt trước khi merge.

**Dữ liệu:** toàn bộ dữ liệu trong ba kịch bản mẫu là **mô phỏng**; không có thông tin cá nhân thật. Ảnh dùng để thử đọc ở thư mục `spike/ocr/images` là ảnh tự dựng.

## Bảo mật

- Khóa chỉ nằm trong biến môi trường phía máy chủ; không có biến `NEXT_PUBLIC_` nào chứa bí mật; `.env*` nằm trong `.gitignore`.
- Chat và ảnh người dùng được coi là **dữ liệu, không phải lệnh**. Che số điện thoại, số tài khoản, CCCD, email trước khi gửi cho model. Không lưu ảnh gốc, không ghi nội dung chat hay ảnh vào log.
