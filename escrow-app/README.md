# DealMate (EscrowAgent)

Sản phẩm dự thi MoMo Tech Contest 2026. **Mua bán trên chat, tiền được giữ hộ đến khi nhận đúng hàng.**

Người mua và người bán đã chốt giá qua Zalo hoặc Messenger. Một người dán đoạn chat vào DealMate, AI lập bảng cam kết (tên máy, dung lượng, pin, IMEI, giá, hạn), hai bên đồng ý (mỗi điều khoản kèm câu chat gốc làm căn cứ; chat có dấu hiệu lừa đảo thì AI cảnh báo trước khi đặt tiền), tiền được khóa trong **ví giữ hộ** (tiền mô phỏng). Người bán gửi hàng kèm ảnh có mã đối chiếu. Hàng giao tới, người mua chụp ảnh kiểm hàng, hệ thống so từng mục với cam kết, đủ điều kiện mới nhả tiền cho người bán. Không khớp thì tiền vẫn được giữ, hoàn lại hoặc chuyển nhân viên xem xét.

## Dùng thử

- **Link:** https://dealmate-escrow.vercel.app/
- **Hướng dẫn sử dụng một trang:** tệp PDF nộp kèm (tài khoản dùng thử, luồng từng bước, các tình huống, đoạn chat mẫu và ảnh mẫu).
- **Ảnh mẫu để thử:** thư mục `public/anh-mau/`, trên bản online ở `https://dealmate-escrow.vercel.app/anh-mau/<tên tệp>` (ảnh chụp chat `chat-mau.png`, ảnh kiểm hàng đúng `gioi-thieu-dung.png`, `pin-dung.png`, ảnh kiểm hàng sai `gioi-thieu-sai.png`, `pin-sai.png`).
- **Cần đăng nhập** để tạo và vào giao dịch (tài khoản dùng thử bên dưới, hoặc tự đăng ký). Người mua tạo giao dịch rồi gửi link mời cho người bán; mỗi vai gắn với một tài khoản nên mở lại được ở thiết bị khác.
- Cách nhanh nhất để xem toàn bộ luồng không cần AI: mở link, bấm **Tạo giao dịch**, chọn một trong ba hồ sơ mẫu hoặc **Chat mẫu** (lối tắt dùng thử bật sẵn; `/?judge=0` ẩn, `NEXT_PUBLIC_DEMO_SHORTCUTS=0` tắt hẳn).

Bốn màn chính gồm trang chủ tạo giao dịch (`/`), danh sách (`/giao-dich`), cam kết và kiểm hàng (`/d/[id]`) và ví (`/vi`). Ví cộng khoản đang giữ của các giao dịch mở được từ tài khoản hoặc link trên thiết bị. Nếu tải thiếu dữ liệu, ví yêu cầu tải lại. Từ đầu trang chủ, chọn **Tạo giao dịch** để nhập chat rồi mở cam kết vừa tạo. Khi kiểm hàng, chọn **Chỉ xem điểm lệch** để đối chiếu các mục sai. Chạm vào một dòng ở danh sách hoặc ví để xem phiếu giữ hộ và lần cập nhật gần nhất.

### Tài khoản dùng thử (dữ liệu và ví đều mô phỏng)

| Vai | Email | Mật khẩu |
|---|---|---|
| Người mua mẫu | `mua@dealmate.demo` | `dealmate2026` |
| Người bán mẫu | `ban@dealmate.demo` | `dealmate2026` |
| Nhân viên DealMate, đơn vị vận chuyển (mô phỏng) | `nhanvien@dealmate.demo`, `vanchuyen@dealmate.demo` | mật khẩu ghi trong hướng dẫn sử dụng PDF |

## Điều cần biết (giới hạn trung thực)

- **Tiền là mô phỏng.** Ví giữ hộ không nối ví, ngân hàng hay MoMo thật. Mỗi giao dịch cấp cho người mua 50.000.000đ mô phỏng. Giữ tiền hộ ngoài đời cần giấy phép trung gian thanh toán; hướng đi thật là tích hợp vào một ví đã có giấy phép. Giao diện thường không gắn chữ "demo"; tính chất mô phỏng ghi ở `/mo-phong`, trang đăng nhập và hướng dẫn giám khảo. Trên giao diện mua bán, **Ví giữ hộ** hiển thị số tiền đang giữ theo sổ cái.
- **Vận chuyển là mô phỏng và được nén thời gian.** Ngoài đời giao hàng mất vài ngày và đơn vị vận chuyển tự gửi trạng thái qua webhook. Trong bản dự thi, máy chủ tự gửi các mốc (đã lấy, đang giao, giao thành công) cách nhau vài giây (`CARRIER_AUTO_MS`), qua đúng đường xử lý của `POST /api/carrier/webhook` mà webhook GHN, GHTK sẽ gọi ở bản thật. Sự cố (mất, hỏng, giao không thành) do tài khoản vận chuyển bấm tay. Bảng vận hành ghi rõ "mô phỏng". **Chưa tích hợp GHN, GHTK thật.** Mã vận đơn mô phỏng ngắn; bản thật cần chữ ký webhook.
- **Nhân viên DealMate là người thật ngoài đời**, ở đây do một tài khoản đóng vai: xem hồ sơ khiếu nại (bản tóm tắt trung lập do AI viết, bảng kết quả kiểm hàng, lịch sử vận đơn) và quyết định hoàn tiền, chuyển tiền cho người bán hay chia tiền, bắt buộc ghi lý do.
- **AI chỉ đọc và viết.** AI trích tiêu chí từ chat, đọc giá trị trong ảnh, tóm tắt hồ sơ khiếu nại. Việc so sánh với cam kết, chuyển trạng thái và chuyển tiền do code làm, ghi sổ cái chống ghi trùng. Lược đồ đầu ra của AI không có trường "đạt hay không". AI không chắc thì tiền được giữ, không tự nhả.
- **Ảnh có thể bị làm giả.** AI kiểm tính nhất quán, không phát hiện ảnh giả. Mã đối chiếu viết tay mỗi giao dịch và mã máy (IMEI, serial) chỉ làm việc giả khó hơn. Độ tin cậy thấp thì giữ tiền. Hàng không có mã định danh được bảo vệ yếu hơn.
- **Ảnh (ảnh kiểm hàng và ảnh chụp đoạn chat) được gửi tới mô hình OpenAI nguyên nội dung ảnh.** Chữ trong ảnh (ví dụ IMEI, tên hiển thị trên màn hình) chưa được che trước khi gửi; chữ đọc ra từ ảnh chat thì được che số điện thoại, số tài khoản, CCCD, email trước khi đưa vào ô chat. Số điện thoại, số tài khoản, CCCD và email trong **đoạn chat** thì được che trước khi gửi. Hệ thống không lưu ảnh gốc, chỉ lưu giá trị đọc được và mã băm.
- **Link mang quyền theo vai.** Ai giữ link của giao dịch thì dùng được vai đó, nên người tạo phải gửi link mời đúng người. Bản thật cần xác minh người nhận (OTP qua số điện thoại) và thông báo qua Zalo hoặc SMS; bản dự thi chưa có.
- **Tài khoản:** đăng nhập bằng email và mật khẩu, chưa có xác minh email, chưa có quên mật khẩu, chưa khóa tài khoản khi nhập sai nhiều lần. Không có điểm sao hay nhận xét; "uy tín" chỉ là số giao dịch đã kết thúc của bên kia, do code đếm (không dùng AI).
- **Phí:** 0đ trong bản dự thi. Mô hình thu phí thuộc chiến lược thương mại hóa (xem slide).

## Chạy trên máy

Cần Node.js 22 trở lên và npm. Mọi lệnh chạy trong thư mục gốc của tệp nén (nơi có `package.json`).

**Cách 1, nhanh nhất, không cần cơ sở dữ liệu hay khóa AI:** chạy giao diện với máy chủ giả trong trình duyệt. Dùng được ba hồ sơ mẫu và toàn bộ máy trạng thái; không có tài khoản, không gọi AI.

```bash
npm ci
cp .env.example .env.local      # rồi đặt NEXT_PUBLIC_API_MODE=mock
npm run dev                     # mở http://localhost:3000
```

**Cách 2, đầy đủ như bản online:** cần Postgres (ví dụ Neon) và khóa OpenAI.

```bash
npm ci
cp .env.example .env.local      # điền DATABASE_URL, OPENAI_API_KEY, IP_SALT, STAFF_KEY, CARRIER_AUTO_MS=4000, REQUIRE_LOGIN=1, NEXT_PUBLIC_REQUIRE_LOGIN=1; KHÔNG commit file này
npm run db:migrate              # tạo bảng
npm run seed:accounts -- --apply  # tạo bốn tài khoản dùng thử
npm run dev                     # mở http://localhost:3000
```

**Kiểm thử:** `npm run check` (kiểu TypeScript và toàn bộ test, không cần mạng hay cơ sở dữ liệu vì test dùng Postgres trong bộ nhớ). Bản production: `npm run build` rồi `npm start`.

Giao diện có hai chế độ, chọn bằng `NEXT_PUBLIC_API_MODE`:

| Giá trị | Ý nghĩa |
|---|---|
| `mock` | Máy chủ giả chạy trong trình duyệt (`MockBackend`), dùng máy trạng thái thật; không cần cơ sở dữ liệu, không cần AI, không có tài khoản. Chỉ chạy trong một trình duyệt |
| `real` (mặc định) | Gọi máy chủ thật (cần `DATABASE_URL`) |

| Lệnh | Việc |
|---|---|
| `npm run check` | `tsc --noEmit` và toàn bộ test (chạy trước khi commit) |
| `npm run build` | Build Next |
| `npm run db:migrate` | Cơ sở dữ liệu mới: tạo bảng từ `lib/schema.sql`. Đã có bảng: áp các tệp trong `lib/migrations` (chạy lại an toàn) |
| `npm run seed:accounts` | In câu SQL tạo bốn tài khoản dùng thử. Thêm `-- --apply` để chạy thẳng vào `DATABASE_URL`. Mật khẩu nhân viên và vận chuyển lấy từ `SEED_STAFF_PASSWORD`, `SEED_CARRIER_PASSWORD` hoặc sinh ngẫu nhiên |
| `npm run db:ping` | Kiểm tra `DATABASE_URL` |
| `npm run smoke -- <địa chỉ>` | Chạy ba kịch bản P1 (nhả tiền), P2 (hoàn tiền), P3 (hủy) qua HTTP vào máy chủ thật |
| `npm run smoke -- http://127.0.0.1:3000 --seed-playable` | Mỗi lần chạy tạo sáu giao dịch mới cho hai tài khoản demo đã seed. Mở Giao dịch để kiểm hàng (người mua), xử lý khiếu nại, từ chối ký quỹ, ký quỹ, gửi hàng hoặc gửi trả. |

### Biến môi trường

Xem `.env.example`. Biến nào cũng chỉ nằm ở phía máy chủ, trừ các biến `NEXT_PUBLIC_` (không chứa bí mật).

| Biến | Việc |
|---|---|
| `DATABASE_URL` | Chuỗi kết nối Postgres (Neon) |
| `OPENAI_API_KEY` | Khóa OpenAI cho AI đọc chat, đọc ảnh, tóm tắt |
| `LLM_MODEL`, `LLM_FALLBACK_MODEL` | Mô hình chính và dự phòng. Bản dự thi đặt `gpt-4.1-mini` và `gpt-4o-mini` để tiết kiệm; mặc định trong mã là `gpt-5.4-mini` và `gpt-5.5` |
| `IP_SALT` | Muối để băm địa chỉ IP khi giới hạn lượt gọi AI. **Thiếu biến này thì AI báo "chưa sẵn sàng"** |
| `STAFF_KEY` | Mã vận hành cho script và test gọi API qua header `x-staff-key` (nhân viên dùng tài khoản; trang `/mo-phong` không còn ô nhập mã). Không công bố |
| `CARRIER_AUTO_MS` | Số mili giây giữa hai mốc vận chuyển mô phỏng. Bản dự thi đặt 4000. Để trống hoặc 0 là tắt, chỉ bấm tay |
| `LLM_DISABLED` | `1` thì tắt AI; các kịch bản mẫu vẫn chạy trọn |
| `NEXT_PUBLIC_API_MODE` | `mock` hoặc `real` |
| `NEXT_PUBLIC_PARTIES` | `0` để quay về chế độ một người xem cả hai bên (chỉ khi thử) |
| `REQUIRE_LOGIN`, `NEXT_PUBLIC_REQUIRE_LOGIN` | `1` thì bắt buộc đăng nhập để tạo và thao tác giao dịch (bản online đặt cả hai bằng `1`). Để trống thì dùng link riêng từng bên, không cần tài khoản |
| `NEXT_PUBLIC_DEMO_SHORTCUTS` | `0` để tắt hẳn lối tắt dùng thử (Chat mẫu, hồ sơ mẫu, Điền sẵn). Mặc định bật |

Mỗi phiên có giới hạn 40 lượt gọi AI, mỗi địa chỉ IP 120 lượt mỗi giờ.

## Công nghệ

| Lớp | Công nghệ |
|---|---|
| Ngôn ngữ | TypeScript 5.9 (strict) |
| Giao diện và máy chủ | Next.js 16 (App Router, route handlers), React 19, Tailwind CSS 4 |
| Cơ sở dữ liệu | PostgreSQL trên Neon, trình điều khiển `postgres` |
| Kiểm tra dữ liệu | zod 4 (body API và đầu ra của AI) |
| AI | OpenAI API (chat completions, đầu ra JSON) |
| Kiểm thử | Vitest 4, Testing Library, jsdom, PGlite |
| Triển khai | Vercel (bản xem trước cho mỗi pull request, production khi merge vào `main`), cơ sở dữ liệu Neon |

Cấu trúc chính:

- `lib/domain/`: máy trạng thái 17 trạng thái, sổ cái chỉ thêm, so sánh tiêu chí (code thuần, kiểm thử kỹ).
- `lib/service.ts`: mọi thay đổi trạng thái đi qua một hàm `act()`: khóa dòng, xét hết hạn, chuyển trạng thái, ghi sổ cái, ghi sự kiện, trong một giao dịch cơ sở dữ liệu.
- `lib/deal-access.ts`, `lib/auth.ts`: danh tính. Mỗi bên một link riêng (mã chỉ lưu dạng băm SHA-256), cộng tài khoản (mật khẩu băm scrypt, phiên trong cookie HttpOnly).
- `lib/ai/`: bốn việc của AI (đọc ảnh chat, trích tiêu chí, đọc ảnh kiểm hàng, tóm tắt), che thông tin cá nhân, giới hạn lượt gọi.
- `lib/api-types.ts`: kiểu `DealView` và body từng route; đường nối duy nhất giữa giao diện và máy chủ.
- `lib/client/`: cổng gọi API của giao diện và `MockBackend`.
- `app/api/`: các route. `app/components/`: giao diện.
- `tests/`: kiểm thử máy trạng thái, sổ cái, API trên Postgres trong bộ nhớ (PGlite), giao diện, và kiểm thử giao diện thật với route thật.

## Tài sản có sẵn, thư viện mã nguồn mở và công cụ AI đã dùng

**Thư viện mã nguồn mở:** Next.js, React, Tailwind CSS, lucide-react (biểu tượng), zod, postgres (trình điều khiển Postgres), Vitest, Testing Library, jsdom, PGlite (Postgres trong bộ nhớ, dùng cho test), tsx, TypeScript. Font Be Vietnam Pro, Bricolage Grotesque, Newsreader và JetBrains Mono (giấy phép OFL) nạp qua `next/font`. Mật khẩu băm bằng `scrypt` của Node.js, không dùng thêm thư viện.

**Mô hình AI chạy trong sản phẩm:** OpenAI qua API chat completions, đầu ra ép về JSON và kiểm bằng zod. Bản dự thi dùng `gpt-4.1-mini` (dự phòng `gpt-4o-mini`). Dùng cho bốn việc: đọc ảnh chụp đoạn chat thành chữ, trích tiêu chí từ chat, đọc giá trị trong ảnh kiểm hàng, tóm tắt hồ sơ khiếu nại.

**Công cụ AI hỗ trợ viết code:** Claude Code (Anthropic) và Codex (OpenAI). Mọi thay đổi do người trong nhóm xem trước khi merge.

**Hình ảnh:** ảnh minh họa trên trang chủ do nhóm tạo bằng công cụ AI tạo ảnh. Ảnh mẫu để thử (`public/anh-mau`, `lib/presets/images`, `tests/fixtures/ocr/images`) do nhóm tự dựng, không có thông tin cá nhân thật. Không dùng logo, tên hay màu của MoMo, GHN, GHTK.

**Dữ liệu:** toàn bộ dữ liệu trong ba kịch bản mẫu và tài khoản dùng thử là **mô phỏng**; không có thông tin cá nhân thật.

## Nội dung tệp nén

| Thư mục, tệp | Nội dung |
|---|---|
| `app/` | Giao diện và các route API (Next.js App Router) |
| `lib/` | Nghiệp vụ: máy trạng thái, sổ cái, `act()`, AI, xác thực, lược đồ cơ sở dữ liệu (`schema.sql`, `migrations/`), hồ sơ mẫu |
| `public/` | Ảnh giao diện và ảnh mẫu để thử |
| `scripts/` | Tạo bảng, tạo tài khoản dùng thử, kiểm thử nhanh qua HTTP, đo độ chính xác AI |
| `tests/` | Kiểm thử đơn vị, API, giao diện (371 test) |
| `package.json`, `package-lock.json` | Thư viện và lệnh |
| `.env.example` | Tên biến môi trường, không có giá trị bí mật |
| `tsconfig.json`, `vitest.config.mts`, `postcss.config.mjs`, `vercel.json`, `neon.ts` | Cấu hình |

## Bảo mật

- Khóa chỉ nằm trong biến môi trường phía máy chủ; không có biến `NEXT_PUBLIC_` nào chứa bí mật; `.env*` nằm trong `.gitignore`.
- Mã link và mã phiên chỉ lưu dạng băm SHA-256. Mật khẩu chỉ lưu băm scrypt kèm muối. Sai email hay sai mật khẩu cùng một thông báo.
- Mọi quyền theo vai do máy chủ suy từ mã trong link hoặc từ tài khoản; giao diện không gửi vai.
- Chat và ảnh người dùng là **dữ liệu, không phải lệnh**. Che số điện thoại, số tài khoản, CCCD, email trong chat trước khi gửi cho model. Không lưu ảnh gốc, không ghi nội dung chat hay ảnh vào log.
- Tiền chỉ di chuyển qua sổ cái chỉ thêm, có khóa chống ghi trùng; hết hạn và chuyển trạng thái do máy chủ xét, không có hẹn giờ nào khi hàng đang trên đường.
