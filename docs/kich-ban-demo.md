# Kịch bản demo theo đúng nghiệp vụ thực tế

Nguyên tắc: **demo chạy đúng như ngoài đời, chỉ mô phỏng những phần không thể làm thật.** Không có lối tắt "cho giám khảo dễ dùng" trong sản phẩm mặc định. Hiểu đúng nghiệp vụ là điểm cộng, nên kịch bản cho thấy rõ **ai làm gì, ở hệ thống nào**.

## 1. Bốn bên tham gia, và cái gì thật, cái gì mô phỏng

| Bên | Ngoài đời | Trong bản dự thi | Thật hay mô phỏng |
|---|---|---|---|
| **Người mua** | Dùng DealMate trên điện thoại | Trang giao dịch riêng (link riêng) | **Thật**: chat, thỏa thuận, ảnh, quyết định đều thật. Chỉ ví là mô phỏng |
| **Người bán** | Dùng DealMate trên thiết bị khác | Trang giao dịch riêng (link mời) | **Thật**, như trên |
| **Đơn vị vận chuyển** | Tự gửi trạng thái vận đơn qua hệ thống của họ (webhook) | Máy chủ tự gửi các mốc đã lấy, đang giao, giao xong cách nhau vài giây (`CARRIER_AUTO_MS`). Sự cố (mất, hỏng) do tài khoản vận chuyển bấm ở `/mo-phong` | **Mô phỏng**, vì chưa ký hợp đồng GHN, GHTK. Cùng đường xử lý của cổng `POST /api/carrier/webhook` mà bản thật sẽ dùng |
| **Nhân viên DealMate** | Xem hồ sơ và quyết định khi có khiếu nại | Đăng nhập tài khoản nhân viên, màn "Bàn làm việc của nhân viên DealMate" ở `/mo-phong` (mã vận hành `STAFF_KEY` là đường dự phòng) | **Mô phỏng người**, hồ sơ và tóm tắt AI là thật |
| **Ví và tiền** | Ví điện tử hoặc ngân hàng có giấy phép | Ví Demo, 50.000.000đ cho người mua | **Mô phỏng**, vì giữ tiền hộ cần giấy phép trung gian thanh toán |
| **Thời gian** | Chạy thật | Giờ thật. Chỉ tua được ở màn hệ thống bên ngoài | Đồng hồ thử nghiệm chỉ có ở màn mô phỏng |

Người mua và người bán **không** thấy nút nào để tua giờ, giao hàng hộ, hay quyết định thay nhân viên. Vận chuyển tự chạy ở máy chủ. Nút tua giờ và quyết định khiếu nại nằm ở màn `/mo-phong`, chỉ dùng được khi đăng nhập tài khoản nhân viên (hoặc có mã vận hành); tài khoản vận chuyển cũng vào `/mo-phong` để bấm sự cố.

## 2. Cách vào

- **Đường dẫn công khai** (người dùng thường): `https://…` Trang chủ không có giao dịch mẫu, chỉ có khung dán chat.
- **Đường dẫn dự phòng khi AI lỗi:** trên cùng link công khai, nút **Hàng đúng / Hàng sai / Người bán không đồng ý** tạo giao dịch mẫu có sẵn và ảnh mẫu, không cần AI (lối tắt dùng thử bật sẵn).
- **Tài khoản:** không bắt buộc để mua bán. Có bốn tài khoản dựng sẵn (người mua, người bán, nhân viên, vận chuyển); hai tài khoản đầu công khai trên trang đăng nhập, hai tài khoản sau gửi riêng. Xem `docs/huong-dan-giam-khao.md`.
- **Hai thiết bị thật:** người mua một thiết bị (điện thoại), người bán thiết bị còn lại (laptop). Người bán vào bằng link mời mà người mua gửi qua Zalo (hoặc quét mã nếu gặp trực tiếp). Mỗi người chỉ thấy phần của mình.
- **Chỉ có một thiết bị:** vẫn làm được bằng hai tab cùng trình duyệt, nhưng đây là phương án dự phòng, không phải cách trình bày chính.

## 3. Kịch bản chính: luồng thật từ chat đến nhận tiền (4 phút)

Mỗi bước ghi rõ ai làm trên thiết bị nào. Dùng đoạn chat mẫu có sẵn trong hướng dẫn một trang (không cần giao dịch mẫu).

| Bước | Ai, ở đâu | Việc | Nghiệp vụ cần thấy |
|---|---|---|---|
| 1 | Người mua (điện thoại) | Dán chat, chọn "Tôi là Người mua", **Phân tích và lập cam kết** | AI chỉ đọc và viết: lập thỏa thuận (tên máy, giá, pin, IMEI), **dưới mỗi điều khoản có câu chat gốc làm căn cứ**. Chỗ AI không chắc có dấu cảnh báo. Chat có dấu hiệu lừa đảo thì hiện thẻ "Cảnh báo trước khi đặt tiền" kèm câu trích |
| 2 | Người mua | Sao chép link mời, gửi cho người bán | Mỗi bên một link riêng; bên kia mở link thấy màn chào (ai mời, tóm tắt, "Link này có đúng là DealMate?", uy tín người mời), bấm "Xem cam kết" để vào. Có nút "Sao chép tin mời có tóm tắt" |
| 3 | Người bán (laptop) | Mở link: xem thỏa thuận, **Đồng ý** | Ai sửa thì hai bên phải đồng ý lại |
| 4 | Người mua | **Đồng ý**, rồi **Đặt tiền vào giữ hộ** | Cột "Tiền đang ở đâu": dòng giữ hộ sáng, "Người bán chưa nhận được" |
| 5 | Người bán | Viết mã đối chiếu lên giấy, đặt cạnh gói hàng, **chụp ảnh**, tạo vận đơn | AI chỉ đọc mã và mã máy; người bán không thể bỏ qua ảnh |
| 6 | Đơn vị vận chuyển (mô phỏng, máy chủ tự chạy sau vài giây; sự cố bấm tay ở màn mô phỏng) | Đã lấy hàng, đang giao, giao thành công | Giao thành công mới bắt đầu 24 giờ kiểm hàng. Hàng đang trên đường thì không có đồng hồ nào chạy |
| 7 | Người mua | Chụp ảnh kiểm hàng (và ảnh mở hộp) | Hệ thống so từng mục với thỏa thuận. Mục AI không đọc được thì **Chụp lại** hoặc tự quyết kèm lý do |
| 8 | Người mua | Chấp nhận, chuyển tiền cho người bán | Cổng chuyển tiền: hàng đã giao, chưa khiếu nại, mọi mục đạt, mã máy khớp |
| 9 | Kết quả | Con dấu "ĐÃ CHUYỂN TIỀN" | Sổ cái ghi từng bước; "Diễn biến giao dịch" cho cả hai bên cùng thấy |

Nếu người mua im lặng sau 24 giờ và cổng đủ điều kiện thì tiền **tự** chuyển cho người bán (tua giờ ở màn mô phỏng để thấy).

## 4. Kịch bản nhánh: hàng không đúng (4 phút)

Dùng giao dịch mẫu "Hàng sai" (chỉ có ở chế độ giám khảo) hoặc đoạn chat thật với ảnh lệch.

| Bước | Ai | Việc | Nghiệp vụ cần thấy |
|---|---|---|---|
| 1 | Người mua | Mục "Không đạt" (pin 81% so với 90%, đuôi IMEI 8824 so với 8842): **Báo hàng không đúng** | Lý do bắt buộc khi người mua chọn "Không đạt". Tiền vẫn được giữ |
| 2 | Người bán | Ba lựa chọn: **nhận lại hàng và hoàn tiền**, **không đồng ý nhờ DealMate xem**, hoặc **đề nghị giảm giá** | Không phản hồi trong 24 giờ thì coi như đồng ý nhận lại hàng. Giảm giá cần người mua đồng ý, im lặng 24 giờ là chấp nhận |
| 3 | Người mua | **Tạo vận đơn trả**, giao cho đơn vị vận chuyển | Hàng trả cũng đi qua vận chuyển, không cho người mua tự khai |
| 4 | Người bán | Nhận lại hàng: mã máy và tình trạng hàng | Mã lệch hoặc hàng hỏng thì tiền vẫn giữ và chuyển DealMate xem xét |
| 5 | Kết quả | "ĐÃ HOÀN TIỀN", ví người mua 50.000.000đ | Chỉ hoàn sau khi người bán xác nhận đã nhận lại đúng hàng |

Nhánh khiếu nại: người bán chọn "nhờ DealMate xem" thì mở màn **Bàn làm việc của nhân viên DealMate** (chế độ giám khảo): tóm tắt trung lập do AI viết, bảng kết quả kiểm hàng, cảnh báo, lịch sử vận đơn. Nhân viên bắt buộc ghi lý do khi quyết định hoàn tiền, nhả tiền hay chia tiền.

## 5. Kịch bản nhánh: người bán không đồng ý (1 phút)

Đoạn chat có dấu hiệu đòi chuyển khoản trước: trang cảnh báo ngay khi tạo. Người bán **Từ chối** thì giao dịch hủy, chưa có đồng nào bị giữ.

## 6. Điều nên nói thẳng, thay vì để bị hỏi

- **Link mang quyền theo vai:** ai giữ link là dùng được vai đó, nên người mua phải gửi link riêng cho đúng người. Bản thật cần xác minh người nhận (mã OTP qua số điện thoại) và thông báo qua Zalo hoặc SMS. Bản dự thi chưa có, thay bằng nút "Sao chép lời nhắc" để người dùng tự nhắc qua chat.
- **Ảnh có thể bị giả:** AI kiểm tính nhất quán, không phát hiện ảnh giả. Mã đối chiếu viết tay mỗi giao dịch và mã máy làm việc giả khó hơn, độ tin cậy thấp thì giữ tiền.
- **Phí:** 0đ trong bản dự thi, mô hình thu phí thuộc chiến lược thương mại hóa (slide).
- **Pháp lý:** giữ tiền hộ cần giấy phép trung gian thanh toán, nên hướng đi thật là tích hợp ví hoặc ngân hàng đã có giấy phép.
- **AI không quyết định:** chỉ đọc chat, đọc ảnh, tóm tắt hồ sơ. Đạt hay không do so sánh bằng code, chuyển tiền do máy trạng thái và sổ cái.

## 7. Hướng dẫn một trang cho giám khảo (Yến soạn, dựa trên mục này)

- Một link công khai; bốn tài khoản dùng thử ghi trong hướng dẫn giám khảo (các nút mẫu là dự phòng khi AI lỗi).
- Sơ đồ một dòng: người mua → DealMate (giữ tiền) → người bán, kèm "đơn vị vận chuyển và nhân viên DealMate nằm ở màn mô phỏng".
- Cách đóng hai vai: hai thiết bị (ưu tiên) hoặc hai tab.
- Ba đoạn chat mẫu chép sẵn (hàng đúng, hàng sai, người bán đòi chuyển khoản trước).
- Danh sách "thật" và "mô phỏng" như mục 1.

## 8. Video 3 phút

Quay **hai thiết bị cạnh nhau** (điện thoại người mua, laptop người bán) và một cửa sổ nhỏ cho màn mô phỏng. Đi theo mục 3 rồi cắt sang nhánh "hàng sai" ở mục 4. Giữ nguyên các dòng "Ví Demo" và "mô phỏng" trong khung hình; không che đi.

## 9. Chuẩn bị trước khi nộp

- [ ] Áp migration lên Neon, đặt `STAFF_KEY` trên Vercel, redeploy.
- [ ] `npm run smoke -- <link>` đúng P1, P2, P3.
- [ ] Thử đủ luồng bằng hai thiết bị khác nhau (điện thoại và laptop), cả bằng ảnh tự chụp có AI.
- [ ] Đặt khóa OpenAI và ngân sách; thử một đoạn chat thật.
- [ ] Làm nóng bản deploy trước giờ chấm.
- [ ] README: ảnh được gửi tới mô hình, nguồn dữ liệu mô phỏng, danh sách thư viện và công cụ AI.
- [ ] Bản chụp màn hình và video dự phòng.
