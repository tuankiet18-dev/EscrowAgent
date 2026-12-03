# Phân tích nội dung hiển thị: bỏ chữ của dev, nói bằng lời người dùng

Chưa sửa code. Tài liệu này phân tích chữ trên giao diện (mọi chữ người dùng đọc), chỉ ra vì sao chưa thân thiện, đề xuất bảng từ và câu viết lại, và nói rõ phần nào tôi tự sửa được, phần nào cần Trí đồng ý.

## 1. Người đọc là ai

Người 20 đến 45 tuổi mua bán đồ cũ trên Zalo hoặc Facebook (điện thoại, laptop, giày, đồ gia dụng). Họ **không** biết "ký quỹ", "webhook", "IMEI đuôi", "mức tiêu chí". Họ đang lo một điều duy nhất: **"mình có bị lừa không, tiền mình đang ở đâu?"** Mỗi màn hình phải trả lời hai câu: *tiền đang ở đâu* và *tôi cần làm gì tiếp*. Mọi chữ khác là thừa.

Quy tắc viết:
1. Nói bằng lời nói thường, xưng "bạn", câu ngắn (dưới 20 chữ), một ý một câu.
2. Mỗi màn hình có đúng một việc cần làm và một dòng "tiền đang ở đâu".
3. Không lộ chữ nội bộ: webhook, tiêu chí, mức 1/2/3, TICK, ARBITER, "hệ thống tự chấm".
4. Nói kết quả đối với **họ**, không nói cơ chế ("Bạn sẽ nhận lại tiền" thay vì "hệ thống hoàn tiền theo bút toán").
5. Số liệu đặt cạnh nhau cho dễ so ("Bạn thỏa thuận 90%, ảnh cho thấy 81%").
6. Giữ nhãn ví và vận chuyển mô phỏng trong giao diện vận hành (mục 4).

## 2. Vấn đề tìm thấy

### 2.1 Chữ của dev và của cuộc thi lộ ra người dùng

| Đang hiện | Vì sao khó |
|---|---|
| "MÔ PHỎNG · Bảng này thay cho tín hiệu của đơn vị vận chuyển (như GHN, GHTK). Bản thật nhận tự động qua **webhook**." | Người dùng không biết webhook; câu nói về hệ thống của mình chứ không về họ |
| Chân trang: "Sản phẩm dự thi MoMo Tech Contest 2026…" | Người dùng thật không cần biết cuộc thi; còn gây hiểu nhầm có liên quan chính thức với MoMo |
| "Bạn đang đóng cả hai vai. Dùng công tắc ở trên…", "Ví Demo · dữ liệu mô phỏng · bạn đóng cả hai vai" | Nói về cách demo, không phải cách dùng |
| "AI chỉ đọc giá trị trong ảnh. Việc so với cam kết do hệ thống tính. Kết quả không chắc sẽ giữ tiền, không tự nhả." | Giải thích kiến trúc; ba câu trong một dòng |
| "Cổng nhả tiền khi hết 24 giờ" | "Cổng" và "nhả tiền" là chữ kỹ thuật |
| Dòng thời gian: "Hết hạn: hệ thống tự xử lý", "Chốt kết quả kiểm hàng" | Đọc như nhật ký máy |
| Tab "Vận chuyển (mô phỏng)", "Người xử lý", "Hệ thống" | Vai nội bộ, người dùng thường không có |

### 2.2 Từ khó hoặc trừu tượng

| Từ | Người dùng hiểu thế nào | Đề xuất |
|---|---|---|
| ký quỹ, khóa tiền vào ký quỹ | Ít người hiểu | **giữ tiền hộ**, **đặt tiền vào giữ hộ** |
| Bảng cam kết, cam kết | Nặng chất pháp lý | **Thỏa thuận mua bán**, **đã thỏa thuận** |
| nhả tiền | Lạ | **chuyển tiền cho người bán** |
| tiêu chí, mức 1/2/3 | Từ nội bộ | **mục kiểm** (và ẩn mức) |
| "Đọc được bằng chữ" / "Cần nhìn" | Khó hiểu ai làm gì | **Tự kiểm bằng ảnh** / **Bạn tự xem** |
| IMEI đuôi, Serial cuối | Ít người biết | **4 số cuối IMEI** kèm mẹo "bấm \*#06# để xem" |
| Mã xác thực 4821 | Không rõ để làm gì | **Mã đối chiếu**: "Viết mã này lên giấy, đặt cạnh hàng khi chụp để chứng minh ảnh chụp hôm nay" |
| mở tranh chấp | Hơi căng thẳng | **Báo hàng không đúng** |
| Người xử lý | Là ai? | **DealMate xem xét** (kèm "chúng tôi sẽ xem ảnh và lịch sử rồi quyết định") |
| Bên mua, Bên bán | Văn bản hợp đồng | **Người mua, Người bán** |
| vận đơn | Hơi chuyên ngành nhưng quen thuộc | giữ, nhưng thêm "mã vận đơn" lần đầu |

### 2.3 Câu dài, nhiều ý, chưa nói việc tiếp theo

Ví dụ: "Giao dịch đang chờ người xử lý. Tiền vẫn được giữ." (không nói bao lâu, ai làm gì); "Còn 2 ngày 23 giờ. Không xác nhận: hệ thống hoàn tiền cho bên mua." (đọc như điều khoản). Tiêu đề màn hình thường là danh từ ("Hồ sơ cho người xử lý", "Nhận lại hàng trả") thay vì nói việc cần làm.

### 2.4 Ba chỗ làm người dùng hoang mang

1. **Màn đầu** có tiêu đề trừu tượng ("giữ tiền có điều kiện"), nút "Lập hợp đồng ký quỹ" nghe nặng nề, và không nói vì sao nên làm.
2. **Màn kiểm hàng** trộn "AI", "hệ thống", "cổng", "Đọc được: 81 · cam kết 90" trong một thẻ.
3. **Màn tranh chấp** và các màn sau dùng chữ như văn bản pháp lý, trong lúc người dùng đang lo mất tiền (đúng lúc cần dịu và rõ nhất).

## 3. Bảng chữ viết lại

Chữ trên nút giữ ngắn, động từ đầu câu.

### 3.1 Trang chủ

| Chỗ | Hiện tại | Đề xuất |
|---|---|---|
| Tiêu đề | Mua bán qua chat? Giữ tiền có điều kiện, kiểm tra hàng theo cam kết. | **Mua hàng qua chat, không lo mất tiền oan.** |
| Phụ đề | Mua bán trên chat, tiền được giữ hộ đến khi nhận đúng hàng. | **Tiền của bạn được giữ hộ, chỉ chuyển cho người bán khi bạn nhận đúng hàng.** |
| Dòng nhỏ trên tiêu đề | Ký quỹ cho mua bán trên chat | **Giữ tiền hộ khi mua bán trên Zalo, Facebook** |
| Ô dán chat | Dán đoạn chat Zalo hoặc Facebook vào đây | **Dán đoạn chat với người bán vào đây** |
| Nút chính | Lập hợp đồng ký quỹ | **Phân tích và lập cam kết** |
| Thử nhanh | Chưa có chat? Thử nhanh: Giao đúng hàng · Giao sai hàng · Bên bán từ chối ký quỹ | **Chưa có chat? Xem thử một giao dịch mẫu:** Hàng đúng · Hàng sai · Người bán không đồng ý |
| Quy trình, tiêu đề | Tiền chỉ đi khi mọi bước đã rõ ràng | **Từ dán chat đến nhận tiền hoặc hoàn tiền, chỉ năm bước** |
| Nguyên tắc, tiêu đề | AI đọc, code quyết, tiền luôn có chỗ để nằm. | **Mỗi bước đều rõ: tiền đang ở đâu, ai quyết định** |
| Hỏi đáp, tiêu đề | Nói thẳng giới hạn | **Bạn có thể thắc mắc** |

Năm bước (tên ngắn, nói việc người dùng làm):

| # | Hiện tại | Đề xuất |
|---|---|---|
| 1 | Dán chat: Dán đoạn chat, AI lập bảng cam kết. | **Dán chat.** DealMate tóm tắt: bán gì, giá bao nhiêu, hàng phải đúng ra sao. |
| 2 | Hai bên xác nhận | **Hai bên đồng ý.** Người bán xem bản tóm tắt và đồng ý. Ai sửa thì bên kia phải đồng ý lại. |
| 3 | Khóa tiền | **Đặt tiền giữ hộ.** Người mua đặt tiền vào. Người bán thấy tiền đã sẵn nên yên tâm gửi hàng. |
| 4 | Giao và kiểm hàng | **Nhận và kiểm hàng.** Nhận hàng, chụp ảnh kiểm trong 24 giờ. |
| 5 | Kết quả | **Hoàn tất.** Đúng hàng: tiền sang người bán. Sai hàng: tiền về lại người mua. |

Ba thẻ nguyên tắc:

| Hiện tại | Đề xuất |
|---|---|
| AI chỉ đọc và viết | **AI giúp đọc, không tự quyết.** AI đọc chat và ảnh giúp bạn đỡ gõ. Việc đúng hay sai hàng luôn được so với thỏa thuận bằng quy tắc rõ ràng. |
| Code so sánh, chuyển tiền | **Không chắc thì giữ tiền.** Khi chưa rõ, tiền vẫn nằm yên và DealMate xem xét, không tự chuyển cho ai. |
| Ví Demo, tiền mô phỏng | **Bản dùng thử, tiền mô phỏng.** Ví trong ứng dụng là ví mô phỏng, chưa nối ngân hàng hay ví điện tử thật. |

Hỏi đáp (rút gọn, bỏ chữ kỹ thuật):

| Câu hỏi | Trả lời |
|---|---|
| Tiền trong DealMate có thật không? | Chưa. Đây là bản dùng thử, ví và tiền đều mô phỏng. Muốn giữ tiền thật cần giấy phép và kết nối với ví hoặc ngân hàng đã được cấp phép. |
| Thông tin giao hàng lấy từ đâu? | Bản dùng thử mô phỏng bước vận chuyển. Khi nối đơn vị vận chuyển thật, trạng thái sẽ tự cập nhật. |
| Nếu máy đọc ảnh sai thì sao? | Không sao. Máy không quyết định gì. Khi chưa chắc, tiền vẫn được giữ và DealMate xem xét. Mục nào cần bạn tự nhìn thì bạn bấm Đạt hoặc Không đạt kèm lý do. |
| Ảnh của tôi có bị lưu không? | Không lưu ảnh gốc. Chỉ giữ thông tin đọc được. Số điện thoại, số tài khoản, CCCD, email được che trước khi gửi cho AI. |
| Có thể bị làm giả ảnh không? | Có thể. Mã đối chiếu và mã máy (IMEI, serial) giúp việc giả khó hơn nhưng không loại bỏ hoàn toàn. |

### 3.2 Trong ứng dụng

| Chỗ | Hiện tại | Đề xuất |
|---|---|---|
| Thanh bước | Dán chat · Hai bên xác nhận · Khóa tiền · Giao và kiểm hàng · Kết quả | Dán chat · Hai bên đồng ý · Đặt tiền · Nhận và kiểm hàng · Hoàn tất |
| Vai | Bên mua / Bên bán / Vận chuyển (mô phỏng) / Người xử lý | Người mua / Người bán / (chỉ chế độ giám khảo: Vận chuyển mô phỏng, DealMate xem xét) |
| Tiêu đề thẻ | Bảng cam kết | **Thỏa thuận mua bán** |
| Phụ đề thẻ | Hai bên cùng xem. Ai sửa bảng thì xác nhận của cả hai bên bị xóa, phải xác nhận lại. | **Cả hai bên cùng xem. Nếu có ai sửa, hai bên phải đồng ý lại.** |
| Nút | Xác nhận và gửi cho bên bán | **Đồng ý và gửi cho người bán** |
| Nút | Khóa 15.000.000đ vào ký quỹ | **Đặt 15.000.000đ vào giữ hộ** |
| Ghi chú khóa tiền | Toàn bộ giá trị hàng được giữ hộ… Bạn không cần chuyển cọc riêng. Khoản đã chuyển ngoài hệ thống không được bảo vệ. | **Bạn đặt đủ giá hàng. Tiền nằm ở DealMate, người bán chưa nhận được. Đừng chuyển thêm tiền riêng cho người bán: khoản đó không được bảo vệ.** |
| Gửi hàng (người bán) | Viết mã lên giấy… Chụp thêm màn hình Cài đặt → Giới thiệu để ghi mã định danh. | **Viết mã đối chiếu lên giấy, đặt cạnh gói hàng rồi chụp. Nếu là điện thoại, chụp thêm màn Cài đặt → Giới thiệu.** |
| Chờ lấy hàng | Bên bán đã tạo vận đơn VD-48213. Đang chờ đơn vị vận chuyển lấy hàng. Tiền vẫn được giữ hộ. | **Người bán đã gửi hàng (mã vận đơn VD-48213). Tiền của bạn vẫn đang được giữ hộ.** |
| Đang giao | Hàng đang trên đường giao. Thời gian kiểm hàng 24 giờ chỉ bắt đầu khi hàng được giao thành công. | **Hàng đang trên đường. Bạn có 24 giờ để kiểm hàng, tính từ lúc nhận.** |
| Kiểm hàng, phụ đề | AI chỉ đọc giá trị trong ảnh… | **Chụp ảnh theo hướng dẫn. DealMate đọc ảnh rồi so với thỏa thuận. Chưa chắc thì tiền vẫn được giữ.** |
| Một mục kiểm | Pin tối thiểu (%) · cam kết 90 · Đọc được: 81 · Không đạt | **Pin: thỏa thuận từ 90%, ảnh cho thấy 81%. Chưa đạt.** |
| Khối cổng | Cổng nhả tiền khi hết 24 giờ | **Nếu không có gì thay đổi, sau 24 giờ tiền sẽ chuyển cho người bán khi:** hàng đã giao · chưa có khiếu nại · mọi mục đều đạt |
| Mở tranh chấp | Mở tranh chấp | **Báo hàng không đúng** |
| Người bán phản hồi | Nhận lại hàng và hoàn tiền / Không đồng ý, nhờ người xử lý / Đề nghị giảm giá | **Nhận lại hàng, hoàn tiền / Tôi không đồng ý, nhờ DealMate xem / Đề nghị giảm giá** |
| Chờ xử lý | Giao dịch đang chờ người xử lý. Tiền vẫn được giữ. | **DealMate đang xem xét. Tiền vẫn được giữ, chưa chuyển cho ai. Chúng tôi sẽ cập nhật ngay khi có quyết định.** |
| Kết quả | Đã chuyển tiền cho bên bán / Đã hoàn tiền cho bên mua / Giao dịch đã hủy | **Người bán đã nhận tiền / Bạn đã được hoàn tiền / Giao dịch đã hủy** |
| Dòng thời gian | Chốt kết quả kiểm hàng · Hết hạn: hệ thống tự xử lý | **Bạn đã kiểm xong hàng · Hết hạn nên DealMate tự xử lý theo quy định** |
| Chân trang của giao diện vận hành | Sản phẩm dự thi MoMo Tech Contest 2026. Ví Demo dùng tiền mô phỏng… | **DealMate · bản dùng thử. Tiền và vận chuyển trong ứng dụng là mô phỏng, chưa kết nối ví, ngân hàng hay đơn vị vận chuyển thật.** |
| Nút trên thanh | Giao dịch mới | giữ |

## 4. Phần phải giữ (trung thực, không rút gọn)

- Bảng vận hành (`/app`, `/mo-phong`) giữ dải **"VÍ DEMO – tiền mô phỏng, không phải tiền thật"** (AGENTS.md, nguyên văn).
- Bảng vận hành ghi nguồn vận chuyển mô phỏng. Trên bốn màn mua bán, dùng “Ví giữ hộ”, số tiền theo sổ cái, trạng thái vận đơn và thời điểm thực tế được ghi nhận.
- Câu "Khoản đã chuyển ngoài hệ thống không được bảo vệ" (giữ ý, đổi cách nói như bảng trên).
- Không dùng logo, tên, màu của MoMo, GHN, GHTK. Riêng chân trang bỏ "Sản phẩm dự thi MoMo Tech Contest 2026" cho người dùng thường và **đưa sang trang giới thiệu cuộc thi** hoặc README, chỉ hiện ở chế độ giám khảo (`?judge=1`).

## 5. Ai sửa được gì

| Nhóm | Ví dụ | Ai | Ghi chú |
|---|---|---|---|
| **A. Chữ giao diện** (của Kiệt) | Trang chủ, thanh bước, tiêu đề thẻ, nút, dòng thời gian, tên vai, mục kiểm, chân trang | Kiệt sửa ngay | Phải cập nhật test (test tìm theo chữ) |
| **B. Văn bản cố định trong spec 4.3** | Tiêu đề màn đầu, ghi chú cọc, dòng nhắc AI, nhãn bảng vận chuyển, chờ lấy hàng, đang vận chuyển, hết hạn…, footer | **Cần Trí đồng ý**, sửa `escrow-spec.md` mục 4.3 | Spec ghi "câu cố định"; quy tắc nhóm: không tự đổi quyết định. Phần lớn là chữ giao diện (`labels.ts`) |
| **C. Cảnh báo từ máy chủ** | "Chưa thấy mã xác thực trong ảnh…", "Mã nhận diện không khớp…", lỗi API | **Trí sửa** trong `lib/` (cảnh báo do máy chủ sinh) | Gửi Trí danh sách câu mới; giao diện chỉ hiển thị |

Đề xuất: Kiệt sửa nhóm A ngay. Nhóm B và C gửi Trí cùng bảng ở mục 3 để thống nhất một lần.

## 6. Kế hoạch

1. Sửa nhóm A: `labels.ts`, `landing/content.ts`, `Sections.tsx`, `HeroForm.tsx`, `Steps123.tsx`, `Steps45.tsx`, `App.tsx`, `Aside.tsx`; đưa chân trang "dự thi" và các dòng demo vào chế độ giám khảo.
2. Cập nhật test theo chữ mới (đổi truy vấn theo chữ, giữ nguyên hành vi). `npm run check` phải xanh.
3. Gửi Trí danh sách nhóm B và C kèm mục 3.
4. Kiểm tra bằng cách đọc to cả luồng từ trang chủ đến kết quả cho một người không biết dự án, xem có chỗ nào phải hỏi lại.

## 7. Cần Kiệt xác nhận

1. Đổi tiêu đề trang chủ thành "Mua hàng qua chat, không lo mất tiền oan."? (Tiêu đề hiện tại là câu cố định trong spec.)
2. Đổi "Bên mua, Bên bán" thành "Người mua, Người bán" toàn bộ?
3. Đổi "ký quỹ" thành "giữ tiền hộ" ở mọi nơi người dùng thấy (giữ "ký quỹ" chỉ trong tài liệu kỹ thuật)?
4. Chân trang bỏ câu "Sản phẩm dự thi MoMo Tech Contest 2026", chuyển sang chế độ giám khảo?
