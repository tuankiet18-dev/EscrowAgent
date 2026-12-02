# DealMate: hướng dẫn thử cho giám khảo (một trang)

**DealMate giữ tiền hộ khi mua bán qua chat.** Dán đoạn chat mua bán, AI lập bảng cam kết, hai bên đồng ý, tiền bị khóa trong ví mô phỏng, chỉ chuyển cho người bán khi hàng đã giao và ảnh kiểm hàng khớp cam kết. Hết luồng mất khoảng 5 phút.

**Link:** https://escrowagent-escrow-app.vercel.app/
**Cần:** hai thiết bị (điện thoại và máy tính), hoặc hai cửa sổ ẩn danh của cùng một trình duyệt. Người mua một bên, người bán một bên, giống ngoài đời.

```
Người mua  ──tiền──▶  DealMate giữ hộ  ──khi nhận đúng hàng──▶  Người bán
                          ▲
        Đơn vị vận chuyển (mô phỏng) · Nhân viên DealMate (mô phỏng)
```

## Thử luồng chính

| Bước | Ai | Làm gì |
|---|---|---|
| 1 | Người mua | Mở link, bấm **Tạo giao dịch**, dán **đoạn chat mẫu 1** bên dưới, chọn "Tôi là Người mua", bấm **Tạo giao dịch an toàn**. Khi hiện cam kết vừa tạo, bấm **Mở giao dịch**. |
| 2 | Người mua | Bấm **Sao chép link mời**, gửi qua Zalo hoặc dán sang thiết bị thứ hai. |
| 3 | Người bán | Mở link mời, xem bảng cam kết, bấm **Đồng ý**. |
| 4 | Người mua | Bấm **Đồng ý**, rồi **Đặt tiền vào giữ hộ**. Cột "Tiền đang ở đâu" cho thấy 15.000.000đ đang được giữ. |
| 5 | Người bán | Viết **mã 4 số** hệ thống đưa lên tờ giấy, đặt cạnh món hàng, chụp ảnh, tải lên, tạo vận đơn. |
| 6 | (tự động) | Đơn vị vận chuyển mô phỏng gửi: đã lấy, đang giao, giao thành công, mỗi bước vài giây. Giao xong mới bắt đầu 24 giờ kiểm hàng. |
| 7 | Người mua | Tải **ảnh mẫu đúng** (bên dưới) làm ảnh kiểm hàng. Hệ thống đọc và so từng mục với cam kết. |
| 8 | Người mua | Bấm **Chấp nhận**. Tiền chuyển cho người bán, hiện dấu **ĐÃ NHẢ TIỀN**. |

**Thử nhánh hàng không đúng:** làm lại từ bước 1 với đoạn chat mẫu 1, nhưng ở bước 7 tải **ảnh mẫu sai** (pin 81% thay vì 90%, đuôi IMEI 8824 thay vì 8842). Hệ thống báo mục không đạt, tiền vẫn được giữ; người bán chọn nhận lại hàng và hoàn tiền, hoặc nhờ DealMate xem xét. Hàng trả cũng đi qua vận chuyển; chỉ hoàn tiền sau khi người bán xác nhận đã nhận lại đúng hàng.

**Thử người bán đòi chuyển khoản trước:** dán **đoạn chat mẫu 2**. Trang cảnh báo ngay khi tạo, người bán có thể từ chối và giao dịch hủy, chưa có đồng nào bị giữ.

## Ảnh mẫu (tải về, dùng ở bước 7)

- Hàng đúng: [giới thiệu máy](https://escrowagent-escrow-app.vercel.app/anh-mau/gioi-thieu-dung.png) và [tình trạng pin](https://escrowagent-escrow-app.vercel.app/anh-mau/pin-dung.png)
- Hàng sai: [giới thiệu máy](https://escrowagent-escrow-app.vercel.app/anh-mau/gioi-thieu-sai.png) và [tình trạng pin](https://escrowagent-escrow-app.vercel.app/anh-mau/pin-sai.png)

## Đoạn chat mẫu

**1. Hàng đúng**
```
Người bán: Máy iPhone 15 Pro 256GB còn bảo hành 6 tháng, pin 90%, IMEI đuôi 8842. Giá 15 triệu nhé.
Người mua: Ok chốt, mình dùng DealMate giữ tiền nhé.
```
**2. Người bán đòi chuyển khoản trước**
```
Người bán: Mình bán AirPods Pro 2 giá 4 triệu, còn hộp, bảo hành 5 tháng.
Người bán: Bạn chuyển khoản trước 500k cọc vào STK của mình nhé, mình giữ hàng.
Người mua: Mình muốn dùng DealMate giữ tiền được không?
Người bán: Không, mình không dùng ký quỹ gì hết, ai chuyển trước thì có hàng.
```

## Tài khoản (không bắt buộc)

Không cần tài khoản để mua bán; link là đủ. Có tài khoản thì mở lại giao dịch ở thiết bị khác. Trang **Đăng nhập** có nút điền sẵn:

- Người mua mẫu `mua@dealmate.demo`, người bán mẫu `ban@dealmate.demo`, mật khẩu `dealmate2026`.
- **Nhân viên DealMate** và **đơn vị vận chuyển (mô phỏng)**: tài khoản gửi riêng. Nhân viên đăng nhập rồi mở `/mo-phong` để xem hồ sơ khiếu nại và quyết định; tài khoản vận chuyển cũng ở `/mo-phong` để gửi trạng thái vận đơn, kể cả sự cố (mất, hỏng).

## Cái gì thật, cái gì mô phỏng

| | Thật | Mô phỏng |
|---|---|---|
| Chat, bảng cam kết, đồng ý hai bên | ✔ AI đọc chat thật | |
| Ảnh gửi hàng và kiểm hàng | ✔ AI đọc ảnh thật, so từng mục bằng code | |
| Máy trạng thái, sổ cái, hạn, hoàn tiền | ✔ chạy thật trên cơ sở dữ liệu | |
| Tiền | | **Ví Demo.** Giữ tiền hộ cần giấy phép trung gian thanh toán |
| Vận chuyển | | Máy chủ tự gửi trạng thái sau vài giây, qua đúng cổng webhook mà GHN, GHTK sẽ gọi |
| Nhân viên DealMate | | Tài khoản đóng vai; hồ sơ và tóm tắt AI là thật |
| Thời gian | Giờ thật | Tài khoản nhân viên tua giờ ở `/mo-phong` |

## Điều nên biết

- **AI chỉ đọc và viết.** Đạt hay không do code so sánh, chuyển tiền do máy trạng thái và sổ cái. AI không chắc thì tiền vẫn được giữ.
- **Ảnh có thể bị làm giả.** Mã 4 số viết tay mỗi giao dịch và mã máy (IMEI) làm việc giả khó hơn nhưng không loại bỏ được.
- **Ảnh được gửi tới mô hình AI (OpenAI).** Chữ trong ảnh chưa được che; số điện thoại, số tài khoản, CCCD và email trong đoạn chat thì được che. Hệ thống không lưu ảnh gốc.
- **Link mang quyền theo vai**, nên người tạo gửi link mời đúng người. Bản thật cần xác minh người nhận qua OTP.
- **Gặp lỗi "AI chưa sẵn sàng":** thử lại sau vài giây. Hoặc thêm `?judge=1` vào cuối địa chỉ trang chủ để dùng ba giao dịch mẫu và ảnh mẫu có sẵn, không cần AI.
