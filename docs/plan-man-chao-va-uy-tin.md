# Plan: màn chào cho người được mời và uy tín người bán

Ngày 03/12/2026. Nộp bài 20:00 cùng ngày. Nhánh đề xuất: `kiet-invite-trust`.

## Vì sao làm

- **Người được mời** nhận một link lạ từ người lạ, mở ra vào thẳng trang giao dịch, không có lời giới thiệu. Bên kia không đồng ý thì giao dịch không bắt đầu được.
- **Trang giữ tiền giả mạo** là một kiểu lừa đảo có thật: kẻ gian gửi link trang "trung gian" giả để nạn nhân chuyển tiền. AI đã cảnh báo phía chat ("đòi chuyển trước", "đổi kênh"); phía link chưa có gì.
- **Uy tín**: người mua muốn biết người bán đã từng giao dịch tử tế chưa. Đây là dữ liệu chỉ một dịch vụ giữ tiền mới có, vì nó thấy kết quả thật của từng giao dịch.

## Phạm vi

| # | Tính năng | Ai thấy | Ước lượng |
|---|---|---|---|
| A | Màn chào cho người được mời | Bên được mời, lần đầu mở link, khi giao dịch còn ở bước thỏa thuận | 1,5 giờ |
| B | Cách nhận biết link thật | Màn chào và trang giao dịch của cả hai bên | 0,5 giờ |
| C | Tin mời kèm tóm tắt cam kết | Người tạo, ở thẻ mời | 0,5 giờ |
| D | Uy tín của bên kia | Cả hai bên, trên màn chào và cột bên của trang giao dịch | 2 giờ |
| | Thử, sửa, tài liệu, PR | | 1 giờ |

Tổng khoảng 5,5 giờ. Thứ tự làm C → B → A → D để nếu hết giờ thì vẫn có phần đã xong và merge được.

**Không làm:** điểm sao hoặc nhận xét bằng chữ; xác minh danh tính; xếp hạng công khai; AI chấm uy tín. Uy tín chỉ là con số đếm từ kết quả giao dịch, code tính, AI không tham gia.

## Thiết kế từng phần

### C. Tin mời kèm tóm tắt cam kết

- Thẻ "Mời người bán vào giao dịch" có thêm nút **Sao chép tin mời** cạnh nút sao chép link.
- Hàm thuần `inviteMessage(view, link)` trong `lib/client/labels.ts` dựng đoạn văn từ dữ liệu cam kết:

  ```
  Mình tạo giao dịch giữ tiền trên DealMate cho iPhone 15 Pro 256GB, giá 15.000.000đ.
  Điều kiện chính: pin từ 90%, IMEI đuôi 8842, khung không trầy. Hạn giao: 05/12.
  Tiền do người mua đặt trước, DealMate giữ đến khi kiểm hàng đúng cam kết.
  Mở link để xem và đồng ý: <link>
  Mã giao dịch: d2-1opejs. DealMate không bao giờ yêu cầu chuyển khoản vào tài khoản cá nhân.
  ```

- Tối đa 3 điều kiện, ưu tiên mục "Tự kiểm bằng ảnh". Tên sản phẩm lấy từ `APP_NAME` trong `lib/config.ts`, không viết cứng.

### B. Cách nhận biết link thật

- Khối nhỏ **Link này có đúng là DealMate?** với 3 dòng:
  - Tên miền chính thức: `dealmate-escrow.vercel.app` (hằng số mới `APP_HOST` trong `lib/config.ts`).
  - Mã giao dịch: `d2-1opejs`. Hai bên đối chiếu mã này trong chat.
  - DealMate không bao giờ yêu cầu chuyển khoản vào tài khoản cá nhân hay gửi mã OTP.
- Nếu `location.host` khác `APP_HOST` và không phải `localhost` hoặc bản xem trước `*.vercel.app` của nhóm, khối chuyển sang cảnh báo đỏ: "Bạn đang không ở trang chính thức của DealMate."
- Hiện trên màn chào (A) và gập gọn trong cột bên của trang giao dịch.

### A. Màn chào cho người được mời

- **Khi hiện:** người xem không phải người tạo, giao dịch ở `DRAFT`, người xem chưa đồng ý, và chưa bấm "Xem cam kết" ở giao dịch này (nhớ theo `sessionStorage`, khóa theo mã giao dịch).
- **Biết ai là người tạo:** thêm trường tùy chọn `creatorRole` vào `DealView` (`lib/api-types.ts`). Máy chủ lấy từ sự kiện `DEAL_CREATED` đã có sẵn `creatorRole`. `MockBackend` điền tương tự.
- **Nội dung:**
  - Tiêu đề: "Người mua mời bạn vào giao dịch giữ tiền".
  - Thẻ tóm tắt: tên hàng, giá, số điều kiện, hạn giao.
  - Ba bước ngắn, đúng với vai người xem. Với người bán: người mua đặt đủ tiền trước; bạn gửi hàng khi thấy tiền đã được giữ; bạn nhận tiền khi người mua kiểm đúng cam kết. Với người mua thì đảo lại.
  - "Tham gia không mất phí." (Phí hiện là 0đ, đúng với dòng "Phí" ở bước đặt tiền.)
  - Khối B và uy tín của người tạo (D).
  - Nút **Xem cam kết** (chính) và **Từ chối** (chỉ người bán, gọi đúng `decline` đã có).
- Không thêm trạng thái mới, không đổi máy trạng thái. Màn chào chỉ là một lớp giao diện trước thẻ thỏa thuận.

### D. Uy tín của bên kia

- **Định nghĩa** (code tính, chỉ đếm):
  - Chỉ tính giao dịch mà cả hai vai đều gắn với tài khoản đăng nhập (`deal_access.account_id`), **hai tài khoản khác nhau** (chặn tự giao dịch với chính mình), và **không phải hồ sơ mẫu** (`deals.preset IS NULL`).
  - Chỉ tính giao dịch đã kết thúc. `RELEASED` là "hoàn tất". `REFUNDED` là "hoàn tiền cho người mua". `PARTIAL_RELEASE` là "chia tiền". Không tính `CANCELLED`, vì hủy trước khi đặt tiền không nói gì về uy tín.
  - Thêm "tham gia từ" là tháng tạo tài khoản.
- **Máy chủ:** hàm mới `reputationOf(tx, accountId)` trong `lib/reputation.ts`, một câu SQL gộp. `partyView` thêm trường tùy chọn `counterparty: { reputation: Reputation | null }`, với `null` khi bên kia chưa đăng nhập hoặc chưa vào.
- **Riêng tư:** chỉ trả số đếm và tháng tham gia. Không trả tên, email, mã giao dịch khác. Chỉ người đang ở trong giao dịch mới thấy uy tín của bên kia.
- **Hiển thị:**
  - Thẻ nhỏ "Người bán trên DealMate" (hoặc "Người mua"): "8 giao dịch hoàn tất · 1 hoàn tiền · tham gia 11/2026".
  - Chưa có giao dịch nào thì ghi trung tính: "Giao dịch đầu tiên trên DealMate". Không dùng màu đỏ, không cảnh báo.
  - Bên kia chưa vào hoặc chưa đăng nhập: "Chưa có thông tin, bên kia chưa mở link."
  - Một dòng nhỏ: "Số liệu đếm từ các giao dịch đã kết thúc trên DealMate."
- **Chế độ mô phỏng:** `MockBackend` trả `null` (không có tài khoản), giao diện hiện dòng "chưa có thông tin".

## Test viết trước (theo AGENTS.md)

| Phần | File | Kiểm |
|---|---|---|
| C | `tests/ui/invite-message.test.ts` | Đủ tên hàng, giá, tối đa 3 điều kiện ưu tiên mức 1, link, mã giao dịch, câu chống giả mạo; không có điều kiện thì bỏ dòng "Điều kiện chính" |
| B | `tests/ui/link-check.test.tsx` | Đúng tên miền thì trung tính; sai tên miền thì cảnh báo; `localhost` và bản xem trước không cảnh báo |
| A | `tests/ui/invite-welcome.test.tsx` | Người được mời ở `DRAFT` thấy màn chào; người tạo không thấy; bấm "Xem cam kết" thì vào thẻ thỏa thuận và tải lại không hiện nữa; người bán bấm "Từ chối" gọi `decline` |
| A | `tests/api/deal-links.test.ts` (thêm ca) | `creatorRole` trả đúng vai người tạo cho cả hai bên |
| D | `tests/api/reputation.test.ts` | Đếm đúng `RELEASED`, `REFUNDED`, `PARTIAL_RELEASE`; bỏ `CANCELLED`, hồ sơ mẫu, giao dịch tự với chính mình, giao dịch chưa kết thúc; bên kia chưa đăng nhập thì `null`; không lộ tên hay email |
| D | `tests/ui/reputation-card.test.tsx` | Ba trạng thái hiển thị: có số, giao dịch đầu tiên, chưa có thông tin |

`npm run check` phải xanh trước mỗi commit.

## Thứ tự làm và mốc

| Giờ | Việc | Kết quả để bạn xem |
|---|---|---|
| 14:00–14:30 | C: test và cài `inviteMessage`, nút sao chép | Thẻ mời ở `localhost:3200` |
| 14:30–15:00 | B: test và cài khối nhận biết link | Cột bên trang giao dịch |
| 15:00–16:30 | A: `creatorRole` (máy chủ và mock), màn chào | Mở link mời ở cửa sổ ẩn danh |
| 16:30–18:30 | D: `reputationOf`, `counterparty`, thẻ uy tín | Cần bản xem trước vì mock không có tài khoản |
| 18:30–19:15 | Thử trên bản xem trước, sửa, cập nhật spec và hướng dẫn giám khảo | PR |
| 19:15–19:30 | Merge, kiểm production | Production |

Mốc dừng: **18:30 chưa xong D thì bỏ D**, merge A, B, C, và đưa D vào lộ trình trên slide.

## Việc cần chốt trước khi code

1. **Trí đồng ý:** `lib/deal-access.ts`, `lib/view.ts`, `lib/service.ts` và `app/api/**` thuộc phần của Trí. Phần A cần đọc `creatorRole`, phần D cần `reputationOf` và trường mới trong `partyView`. Theo AGENTS.md, đổi `DealView` phải báo cả hai người.
2. **Spec:** thêm quyết định 31 (màn chào, nhận biết link, tin mời) và quyết định 32 (uy tín: định nghĩa đếm, riêng tư, không AI) vào `escrow-spec.md`, kèm câu chữ ở mục 4.3.
3. **Số liệu demo trên production:** hai tài khoản demo `mua@` và `ban@` đã có nhiều giao dịch thật với nhau trong lúc thử, nên uy tín của `ban@` có thể hiện số lớn. Chọn một trong hai: để nguyên (nói rõ với giám khảo là dữ liệu thử), hoặc dọn các giao dịch thử trước giờ nộp (cần bạn xác nhận vì là xóa dữ liệu).

## Rủi ro

- **Tự tạo uy tín giả** bằng hai tài khoản của cùng một người. Điều kiện "hai tài khoản khác nhau" chỉ chặn được trường hợp đơn giản nhất. Bản thật cần xác minh số điện thoại hoặc danh tính: ghi vào lộ trình.
- **Đổi `DealView` gần giờ nộp:** chỉ thêm trường tùy chọn nên giao diện cũ không gãy, và test hợp đồng (`ContractMismatch`) sẽ bắt nếu lệch.
- **Màn chào che mất nút đồng ý** với người đã quen: có nút "Xem cam kết" một chạm, và chỉ hiện một lần cho mỗi giao dịch.
