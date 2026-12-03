# Ma trận kiểm thử: mọi trường hợp có thể xảy ra

Dùng để bạn tự thử từng trường hợp trên bản chạy thật. Bảng chuyển trạng thái gốc nằm ở `escrow-spec.md` mục 5.2; mỗi dòng của bảng đó đã có test tự động ở máy chủ (`npm run check`, 255 test). Ba kịch bản P1, P2, P3 còn có `npm run smoke` chạy qua HTTP trên bản deploy. Tài liệu này là phần **thử bằng tay trên giao diện**, nên mỗi mục ghi ai làm gì và kết quả đúng.

## Chuẩn bị

- **Link:** https://dealmate-escrow.vercel.app/ (từ nay phải đăng nhập để tạo và vào giao dịch).
- **Hai cửa sổ ẩn danh** (hoặc hai thiết bị): cửa sổ M đăng nhập `mua@dealmate.demo`, cửa sổ B đăng nhập `ban@dealmate.demo`, mật khẩu `dealmate2026`.
- **Cửa sổ thứ ba N** cho nhân viên (`nhanvien@dealmate.demo`) và cửa sổ V cho vận chuyển (`vanchuyen@dealmate.demo`); mật khẩu hai tài khoản này bạn đã có. Cả hai vào `/mo-phong`.
- **Tua giờ:** cửa sổ N mở `/mo-phong?deal=<mã giao dịch>` (mã nằm trong địa chỉ `/d/<mã>`), bấm **Tua nhanh +24 giờ**. Tua tác động cả phiên của người tạo giao dịch. Giao dịch ở các trạng thái `LOCKED`, `SHIPPED`, `IN_TRANSIT`, `RETURN_IN_TRANSIT`, `ARBITER` không đổi khi tua.
- **Giao dịch nhanh không cần AI:** vào `/?judge=1`, chọn "Hàng đúng" (P1), "Hàng sai" (P2), "Người bán không đồng ý" (P3). Ở các nhóm dưới, nếu không ghi cách khác thì dùng "Hàng đúng" hoặc chat mẫu 1 trong `docs/huong-dan-giam-khao.md`.
- **Ảnh:** bộ đúng `gioi-thieu-dung.png`, `pin-dung.png`; bộ sai `gioi-thieu-sai.png`, `pin-sai.png` (ở `/anh-mau/...`). Hoặc `?judge=1` để dùng ảnh mẫu có sẵn.
- **Vận chuyển tự chạy** sau vài giây. Muốn dựng sự cố hoặc bấm từng mốc bằng tay: đăng nhập V (hoặc N), bấm **Chuyển sang chế độ bấm tay** ở đầu màn `/mo-phong` trước khi người bán gửi hàng. Xong thì bấm lại để cho chạy tự động.

Ghi chú: M là người mua, B là người bán, N là nhân viên, V là vận chuyển.

## A. Tạo giao dịch và đồng ý

| # | Cách thử | Kết quả đúng |
|---|---|---|
| A1 | Chưa đăng nhập, dán chat, bấm tạo | Nút ghi "Đăng nhập để tạo giao dịch"; bấm sẽ sang trang đăng nhập, đăng nhập xong quay về và đoạn chat vẫn còn |
| A2 | Đăng nhập M, dán chat mẫu 1 | Giao dịch `DRAFT`: iPhone 15 Pro 256GB, 15.000.000đ, pin 90, IMEI 8842. Có link mời |
| A3 | Dán chat có đòi chuyển khoản trước và từ chối ký quỹ (chat mẫu 2) | Cảnh báo ngay khi tạo; B từ chối thì `CANCELLED`, M vẫn 50.000.000đ |
| A4 | Dán chat thiếu giá hoặc quá ngắn | Báo cần bổ sung thông tin, không vào trạng thái sai |
| A5 | Dán chat quá dài (trên giới hạn ký tự) | Báo đoạn chat dài quá |
| A6 | B mở link mời khi chưa đăng nhập | Thẻ "Đăng nhập để vào giao dịch"; đăng nhập xong vào đúng giao dịch với vai Người bán |
| A7 | Tài khoản thứ ba (đăng ký mới) mở link mời đã dùng | "Không mở được giao dịch" (404), không cướp được vai |
| A8 | M đổi link mời **trước khi** B vào | Link cũ vô hiệu, link mới dùng được |
| A9 | M đổi link mời **sau khi** B đã vào | Báo bên kia đã vào, không đổi được |
| A10 | M hoặc B sửa điều khoản (nếu giao diện có) | `termsVersion` tăng, mọi xác nhận bị xóa, hai bên phải đồng ý lại |
| A11 | Một bên đồng ý, bên kia chưa | Vẫn `DRAFT`; cả hai đồng ý mới sang `AWAITING_FUNDS` |
| A12 | M hủy (hoặc B từ chối) ở `DRAFT` hoặc `AWAITING_FUNDS` | `CANCELLED`, không đồng nào bị giữ |

## B. Giữ tiền

| # | Cách thử | Kết quả đúng |
|---|---|---|
| B1 | M đặt tiền | `LOCKED`, giữ hộ 15.000.000đ, ví M 35.000.000đ, ví B 0đ |
| B2 | M bấm đặt tiền hai lần liên tiếp | Chỉ trừ một lần |
| B3 | B mở giao dịch của M ở trạng thái này | Không thấy nút của M; sai vai trả 403 |
| B4 | Số dư không đủ (giao dịch giá lớn hơn 50 triệu) | Báo số dư không đủ, không khóa tiền |

## C. Gửi hàng và vận chuyển (đường đẹp)

| # | Cách thử | Kết quả đúng |
|---|---|---|
| C1 | B tải ảnh gói hàng có mã 4 số đúng, tạo vận đơn | `SHIPPED`; AI đọc mã; vận đơn `VD-xxxxx` |
| C2 | B tải ảnh không có mã, hoặc mã sai | Báo chưa thấy mã, không tạo vận đơn |
| C3 | B bấm gửi hàng khi M chưa đặt tiền | Bị chặn (sai trạng thái) |
| C4 | Chờ khoảng 12 giây | Tự đi: đã lấy, đang giao, giao thành công; sang `INSPECTION`, đồng hồ 24 giờ bắt đầu từ lúc giao xong |
| C5 | Trong lúc `IN_TRANSIT`, tua giờ hàng chục giờ | Trạng thái không đổi, không có hạn nào chạy |
| C6 | M bấm "Đã nhận hàng" khi còn `IN_TRANSIT` | Sang `INSPECTION` như giao xong |

## D. Kiểm hàng và nhả tiền

| # | Cách thử | Kết quả đúng |
|---|---|---|
| D1 | M tải ảnh đúng, bấm Chấp nhận | `RELEASED`: B 15.000.000đ, M 35.000.000đ, giữ hộ 0đ, dấu "ĐÃ CHUYỂN TIỀN" |
| D2 | M tải ảnh sai (pin 81, IMEI 8824), bấm báo không đúng | Hai mục không đạt, `DISPUTED`, tiền vẫn giữ |
| D3 | M không tải ảnh, im lặng, tua +24 giờ | Qua cổng (không có khiếu nại, không lệch mã) thì tự `RELEASED` |
| D4 | M tải ảnh, còn mục chưa rõ, tua +24 giờ | Không qua cổng: sang `ARBITER`, tiền vẫn giữ |
| D5 | Ảnh mờ làm AI không đọc được một mục | Hiện "Chụp lại" cho mục đó; tối đa 2 lần, quá thì phải tự quyết kèm lý do |
| D6 | M chọn "Không đạt" mà không ghi lý do | Bị yêu cầu ghi lý do |
| D7 | Ảnh kiểm hàng khác hẳn ảnh gửi hàng (lệch mã định danh) | Cổng chặn nhả tự động, sang người xử lý |
| D8 | M bấm Chấp nhận hai lần | Chỉ ghi một lần, số dư không đổi |

## E. Khiếu nại, giảm giá, trả hàng

Bắt đầu từ trạng thái `DISPUTED` (D2).

| # | Cách thử | Kết quả đúng |
|---|---|---|
| E1 | B chọn nhận lại hàng và hoàn tiền | `RETURNING`, tiền vẫn giữ |
| E2 | M tạo vận đơn trả, vận chuyển trả tự đi, B xác nhận nhận đúng hàng | `RETURN_DELIVERED` rồi `REFUNDED`: M 50.000.000đ, B 0đ |
| E3 | B xác nhận nhận hàng nhưng mã không khớp hoặc hàng hỏng, ghi ghi chú | `ARBITER`, tiền vẫn giữ |
| E4 | B nhận hàng trả mà không ghi chú khi báo lệch | Bị yêu cầu ghi chú |
| E5 | B im lặng quá 24 giờ (tua) ở `DISPUTED` | Coi như đồng ý nhận lại: `RETURNING`, rồi nếu M cũng im lặng quá hạn trả thì tiền về B |
| E6 | B chọn đề nghị giảm giá một số tiền | `DISCOUNT_OFFERED`; số tiền phải lớn hơn 0 và nhỏ hơn giá |
| E7 | M đồng ý giảm giá | `PARTIAL_RELEASE`: B nhận giá trừ phần giảm, M nhận phần giảm |
| E8 | M từ chối giảm giá | `ARBITER` |
| E9 | M im lặng quá 24 giờ sau đề nghị giảm giá | Tự chấp nhận: `PARTIAL_RELEASE` |
| E10 | B chọn không đồng ý, nhờ DealMate xem | `ARBITER` |
| E11 | Giao dịch trả hàng, hàng trả bị mất hoặc hỏng ở đường (V) | `ARBITER` |
| E12 | Hàng trả không được lấy trước hạn trả | Tiền về người bán (hết hạn trả) |

## F. Sự cố vận chuyển (đăng nhập V, mở `/mo-phong`)

**Trước tiên bật chế độ bấm tay** (V hoặc N, nút ở đầu `/mo-phong`), vì không thì vận chuyển tự đi trong vài giây. Sau đó người bán gửi hàng như bình thường; V thấy vận đơn và tự bấm từng mốc hoặc sự cố.

| # | Cách thử | Kết quả đúng |
|---|---|---|
| F1 | Ở "Chờ lấy" hoặc "Đã lấy", V bấm "Thất lạc" hoặc "Hàng hỏng" | `ARBITER` |
| F2 | V bấm "Giao không thành" | Chỉ ghi mốc, vẫn `IN_TRANSIT` |
| F3 | Hàng bị trả về người gửi | `REFUNDED`: M nhận lại 50.000.000đ |
| F4 | V gửi cùng một trạng thái hai lần | Bỏ qua lần hai (chống lặp), không đổi số dư |
| F5 | Đang ở chế độ tự chạy mà bấm tay một mốc | Tự động dừng cho vận đơn đó, V toàn quyền |

## G. Hết hạn (tua giờ ở N)

| # | Cách thử | Kết quả đúng |
|---|---|---|
| G1 | `LOCKED` hoặc `SHIPPED` quá hạn giao (chat không nêu thì 3 ngày), M bấm hủy quá hạn | `REFUNDED`: M 50.000.000đ |
| G2 | `IN_TRANSIT` quá hạn giao, M bấm "chưa nhận được hàng" | `ARBITER` |
| G3 | Tua khi chưa quá hạn rồi bấm hủy quá hạn | Báo chưa đến hạn |
| G4 | `INSPECTION` im lặng qua 24 giờ | Xem D3, D4 |
| G5 | `DISPUTED` tua 96 giờ | Đi qua `RETURNING` rồi `RELEASED` (xem 5.3 trong spec) |

## H. Nhân viên (đăng nhập N, mở `/mo-phong?deal=<mã>`)

| # | Cách thử | Kết quả đúng |
|---|---|---|
| H1 | Giao dịch ở `ARBITER` | Hiện hồ sơ: tóm tắt trung lập do AI viết, bảng kết quả kiểm hàng, cảnh báo, lịch sử vận đơn |
| H2 | Quyết định nhả tiền, kèm lý do | `RELEASED`, tiền về B |
| H3 | Quyết định hoàn tiền khi hàng còn ở người mua | `RETURNING` (phải trả hàng) |
| H4 | Quyết định hoàn tiền khi hàng không ở người mua | `REFUNDED` |
| H5 | Quyết định chia tiền với số hợp lệ (0 đến giá) | `PARTIAL_RELEASE` đúng hai phần |
| H6 | Chia tiền với số bằng 0 hoặc bằng giá | Bị từ chối |
| H7 | Quyết định mà không ghi lý do | Bị yêu cầu ghi lý do |
| H8 | M hoặc B tự gọi quyết định của nhân viên | 403 (không có vai nhân viên) |

## I. Đăng nhập, quyền và quyền riêng tư

| # | Cách thử | Kết quả đúng |
|---|---|---|
| I1 | Đăng nhập sai mật khẩu, và đăng nhập email chưa đăng ký | Cùng một thông báo "Email hoặc mật khẩu chưa đúng" |
| I2 | Đăng ký email đã tồn tại; mật khẩu dưới 8 ký tự | Báo email đã có tài khoản; báo mật khẩu quá ngắn |
| I3 | M đăng nhập ở thiết bị khác, vào mục "Giao dịch" | Thấy giao dịch, mở được không cần link |
| I4 | Tài khoản thứ ba mở địa chỉ `/d/<mã>` của giao dịch người khác | Không mở được |
| I5 | Đăng xuất rồi tải lại trang giao dịch | Báo cần đăng nhập |
| I6 | M xem trang giao dịch | Không thấy mã chụp ảnh 4 số của B (chỉ B thấy) |
| I7 | M và B xem cột "Diễn biến giao dịch" | Cùng một lịch sử, mỗi mốc ghi nguồn "mô phỏng" nếu do vận chuyển |
| I8 | Tài khoản nhân viên đăng nhập ở `/mo-phong` | Không cần nhập mã vận hành; tài khoản người dùng thường vào `/mo-phong` thì không dùng được các nút nhân viên |

## J. Giao diện và giới hạn

| # | Cách thử | Kết quả đúng |
|---|---|---|
| J1 | Mở trang chủ và trang giao dịch ở màn hình 360 px | Không cuộn ngang, chữ đọc được, nút bấm được |
| J2 | Mở `/mo-phong` | Tiêu đề "Hệ thống bên ngoài (mô phỏng)"; giao diện thường không có dải "VÍ DEMO" (bỏ 02/12) |
| J3 | Dán chat có số điện thoại, số tài khoản | Không thấy số thật trong thỏa thuận hiển thị lại (đã che trước khi gửi AI) |
| J4 | Ảnh trên 3 MB hoặc không phải PNG, JPEG | Báo ảnh phải là PNG hoặc JPEG tối đa 3 MB |
| J5 | Tắt AI (nhờ mình đặt `LLM_DISABLED=1`) và dùng hồ sơ mẫu | Ba giao dịch mẫu vẫn chạy trọn (lối tắt bật sẵn, không cần `?judge=1`) |
| J6 | Gọi liên tiếp nhiều lần dán chat | Quá 40 lượt AI mỗi phiên thì báo hết lượt, vẫn dùng được giao dịch mẫu |

### K. Bổ sung sau đợt kiểm thử 02/12

| # | Cách thử | Kết quả đúng |
|---|---|---|
| K1 | Mỗi bên mở giao dịch đã khóa tiền | Người mua chỉ thấy "Ví của bạn" và khoản giữ hộ; người bán cũng vậy; API trả `null` cho ví bên kia |
| K2 | Mở `/giao-dich`, `/vi` khi chưa đăng nhập | Lời mời đăng nhập, không hiện "0đ" |
| K3 | Một tài khoản giữ cả hai vai của cùng giao dịch | Danh sách và chuông thông báo chỉ hiện giao dịch đó một lần |
| K4 | Chọn "Không đạt" ở một mục rồi nhìn mục khác | Nút của mục khác bị khóa tới khi lưu hoặc hủy; có dòng nhắc |
| K5 | Còn mục chờ người mua xác nhận, chưa mục nào lệch | Ghi "Còn mục cần bạn xác nhận", không ghi "chưa đạt" |
| K6 | Người mua báo hàng không đúng; nhân viên quyết định | Nhật ký ghi "Người mua báo hàng không đúng" và "DealMate quyết định hoàn tiền / chuyển tiền / chia tiền: <lý do>" |
| K7 | Ví của giao dịch đã chuyển tiền | Hiện 15.000.000đ cùng nhãn "Đã thanh toán", khớp danh sách |
| K8 | Dán chat có dấu | Giá trị trích giữ dấu ("Titan tự nhiên", "Không trầy") |
| K9 | Mở từng trang | Mỗi trang có tiêu đề tab riêng |
| K10 | Bấm "Tua nhanh +24 giờ" ở `/mo-phong?deal=...` | Chỉ giao dịch đó được tua |

### L. AI cốt lõi: trích dẫn căn cứ và cảnh báo lừa đảo (03/12)

| # | Cách thử | Kết quả đúng |
|---|---|---|
| L1 | Dán chat 1 (iPhone 15 Pro, pin 90%, IMEI 8842) rồi **Phân tích và lập cam kết** | Thẻ "Cam kết vừa tạo" và trang thỏa thuận có dòng nghiêng "Trích từ chat: “pin từ 90%”" dưới từng điều khoản và dưới giá |
| L2 | Sửa giá trị của một điều khoản rồi lưu | Câu trích của điều khoản đó biến mất (không để căn cứ cũ cho giá trị mới) |
| L3 | Dán chat lừa đảo: bán iPhone giá thấp, đòi cọc trước qua số tài khoản, hối thúc "10 phút nữa", rủ sang Telegram | Thẻ "Cảnh báo trước khi đặt tiền" liệt kê từng dấu hiệu kèm câu trích nguyên văn; số tài khoản trong câu trích hiện `[STK]` |
| L4 | Mở bước "Đặt tiền vào giữ hộ" của giao dịch L3 | Thẻ cảnh báo vẫn hiện; việc đặt tiền vẫn do người mua quyết định |
| L5 | Chat bình thường, không có dấu hiệu | Không có thẻ cảnh báo |
| L6 | Hồ sơ mẫu "Người bán không đồng ý" | Thẻ cảnh báo hiện ba dấu hiệu (chuyển khoản trước, né giữ hộ, hối thúc) |
| L7 | Tắt AI hoặc hết lượt | Giao dịch mẫu vẫn có trích dẫn và cảnh báo (dữ liệu lưu sẵn) |

## Cách ghi kết quả

Với mỗi mục, ghi **Đạt** hoặc **Lỗi** kèm ảnh chụp màn hình và địa chỉ giao dịch. Gửi mình các mục lỗi theo mã (ví dụ D5, E9); mình sửa và chạy lại. Các mục cần dựng tình huống (F, một số mục E, G) dùng chế độ bấm tay ở trên.
