# Phân tích sâu: EscrowAgent và MandateVault

Cập nhật: 28/11/2026 · Dựa trên hồ sơ 6 dự án (tab 4 Google Docs), cộng research bổ sung ngày 28/11. Còn khoảng 5 ngày đến hạn nộp 03/12.

## Kết luận nhanh

- **Cả hai đều đáng làm**, nhưng mạnh ở hai chỗ khác nhau. EscrowAgent mạnh ở **tác động và độ hoàn thiện**. MandateVault mạnh ở **sáng tạo và tầm nhìn tương lai**, yếu ở **AI là lõi** và **tác động**.
- **Nghiêng về EscrowAgent**, với điều kiện thiết kế lại phần nghiệm thu ảnh (xem mục 2.4). Chọn MandateVault nếu cả team thật sự muốn thắng bằng sáng tạo và chấp nhận rủi ro về tác động.
- Research bổ sung làm **cả hai bớt "mới" hơn hồ sơ nghĩ**:
  - Ký quỹ cho đồ cũ **đã có** ở Chợ Tốt (Thanh Toán Đảm Bảo, kết hợp ví MoMo, Payoo).
  - MandateVault bám sát **giao thức AP2 của Google**, và đã có nghiên cứu cho thấy tấn công prompt injection đi vòng được lớp chữ ký.
- Điều này không loại idea nào, nhưng **slide phải nói trước** về hai điểm này. Giám khảo MoMo chắc chắn biết Chợ Tốt, và đội AI/Data chắc chắn biết AP2.

## 1. Bảng so sánh theo tiêu chí chấm (Điều 18 thể lệ)

Điểm 1–5 là đánh giá của mình, không phải từ ban tổ chức. Thể lệ không công bố trọng số.

| Tiêu chí | EscrowAgent | MandateVault | Lý do ngắn |
|---|---|---|---|
| Sáng tạo | 3–4 | 4–5 | Ký quỹ đã có ở Chợ Tốt, nhưng AI lập hợp đồng từ chat và nghiệm thu bằng ảnh thì mới. MandateVault dựa trên AP2 nhưng ít sản phẩm ở Việt Nam làm theo hướng này |
| Chất lượng, hoàn thiện (kịp 5 ngày) | 3–4 | 3 | Escrow: máy trạng thái + 2 tác vụ AI. MandateVault: agent mua sắm chạy ổn định và demo phải lặp lại được, khó hơn tưởng vì LLM không ổn định |
| Tiềm năng tác động | 4 | 2–3 | Mua bán Zalo/Facebook là thật và lớn. Người dùng Việt chưa giao tiền cho AI agent, nên tác động của MandateVault là "tương lai" |
| **AI là lõi (điều kiện bắt buộc của đề)** | 4 | 2–3 | MandateVault: giá trị chính là bộ kiểm duyệt bằng code. Đây là rủi ro lớn nhất của nó |
| Khớp giám khảo MoMo | 4–5 | 3–4 | Ký quỹ là tính năng ví có thể ra mắt. Ví cũng là nơi hợp lý để cấp "ủy quyền" cho AI, nhưng đó là suy luận của mình |

## 2. EscrowAgent

### 2.1 Sản phẩm trong một đoạn
Hai bên chốt giao dịch trên Zalo/Facebook, dán đoạn chat vào. AI lập hợp đồng ký quỹ kèm bảng tiêu chí nghiệm thu (màu, pin, IMEI, thời hạn...). Hai bên xác nhận, bên mua nạp tiền vào ví ký quỹ. Bên bán giao hàng và nộp bằng chứng. AI đối chiếu bằng chứng với tiêu chí và đề xuất nhả tiền hoặc giữ tiền. Tiền chỉ di chuyển theo máy trạng thái bằng code, AI không có quyền đụng vào số dư.

### 2.2 Bối cảnh và đối thủ (research bổ sung)

- **Chợ Tốt đã có "Thanh Toán Đảm Bảo"**, kết hợp ví MoMo, Payoo ([Doanh nhân Plus](https://doanhnhanplus.vn/cho-tot-ra-mat-tinh-nang-thanh-toan-dam-bao-tang-cuong-an-toan-cho-mua-ban-do-cu-598244.html), [MoMo](https://momo.vn/tin-tuc/khuyen-mai/cho-tot-co-thanh-toan-dam-bao-san-do-tot-tha-ga-2917)). Chương trình hoàn tiền kèm theo chạy từ tháng 6–7/2022, nên tính năng có từ ít nhất thời điểm đó. Mình chưa tìm ra ngày ra mắt chính xác và chi tiết cơ chế (ai xác nhận nhận hàng, tranh chấp xử lý thế nào).
- **Khoảng trống còn lại:** giao dịch diễn ra **ngoài nền tảng**, trong chat Zalo/Facebook, giữa hai người không qua sàn. Mình không tìm thấy dịch vụ giữ tiền hộ nào dành riêng cho trường hợp này. Đây là chỗ EscrowAgent đứng, nhưng "không tìm thấy" chưa phải "không có". Cần kiểm tra thêm.
- **Hệ quả cho slide:** nói thẳng "Chợ Tốt đã có ký quỹ trong sàn của họ. Chúng tôi làm cho giao dịch **ngoài sàn**, và dùng AI để tự lập tiêu chí và nghiệm thu". MoMo từng hợp tác với Chợ Tốt, giám khảo gần như chắc chắn biết điều này.

### 2.3 Pháp lý (phải xử lý trong slide)

- Nghị định 52/2024/NĐ-CP liệt kê các dịch vụ trung gian thanh toán gồm chuyển mạch tài chính, bù trừ điện tử, ví điện tử, hỗ trợ thu hộ chi hộ, cổng thanh toán điện tử. **Ký quỹ không nằm tên trong danh mục**. Nhưng cung ứng dịch vụ trung gian thanh toán khi chưa có giấy phép của Ngân hàng Nhà nước là bị cấm ([Thư viện pháp luật](https://thuvienphapluat.vn/van-ban/Tien-te-Ngan-hang/Nghi-dinh-52-2024-ND-CP-thanh-toan-khong-dung-tien-mat-427855.aspx), [điều kiện cấp phép](https://thuvienphapluat.vn/phap-luat-doanh-nghiep/bai-viet/dieu-kien-cung-ung-dich-vu-trung-gian-thanh-toan-tu-01-7-2024-7938.html)).
- **Mình không biết** việc giữ tiền giữa hai bên trong giao dịch mua bán có cần giấy phép riêng hay không. Kết quả tìm kiếm không trả lời được. Cần hỏi người có chuyên môn pháp lý trước khi nói chắc điều gì.
- **Cách làm an toàn cho cuộc thi:**
  - Chỉ dùng **ví mô phỏng**, ghi rõ "Demo / không phải tiền thật" trên mọi màn hình có số tiền.
  - Không viết "chúng tôi giữ tiền của bạn". Viết "mô phỏng cơ chế ký quỹ; triển khai thật cần tổ chức đã được cấp phép, ví dụ một ví điện tử hoặc ngân hàng".
  - Đây còn là điểm khớp với MoMo: sản phẩm là **lớp thông minh** đặt lên trên hạ tầng ví có giấy phép.

### 2.4 Điểm yếu lớn nhất: ai cung cấp bằng chứng?

Hồ sơ để **bên bán** tải ảnh và ảnh chụp thông số, rồi AI chấm. Vấn đề:

- Ảnh pin 91%, ảnh IMEI có thể là của máy khác hoặc chỉnh sửa. AI chỉ kiểm tra được ảnh **có khớp tiêu chí không**, không kiểm tra được **ảnh có thật không**.
- Bên bán gian lận sẽ gửi ảnh hàng tốt, giao hàng xấu. Hồ sơ đã nhận ra điều này và đề xuất giải ngân 2 chặng. Mình đồng ý, và nên làm hướng đó là mặc định:

| Thiết kế trong hồ sơ | Thiết kế nên chọn |
|---|---|
| Bên bán nộp ảnh → AI chấm → nhả tiền | Bên bán nộp ảnh đóng gói và vận đơn (chặng 1) → **bên mua nộp video mở hộp liền mạch** (chặng 2) → AI chấm bảng tiêu chí trên bằng chứng của **bên mua** → nhả hoặc giữ |
| AI quyết định nhả tiền | AI **đề xuất kèm độ tin cậy**; độ tin cậy thấp hoặc có tiêu chí không đạt thì **giữ tiền và mở tranh chấp**, do người quyết |

- **Nguyên tắc thiết kế:** AI sai theo hướng "giữ tiền nhầm" là chấp nhận được. AI sai theo hướng "nhả tiền nhầm" là thảm họa. Phải đặt ngưỡng nghiêng về giữ, và **báo riêng tỷ lệ nhả nhầm (false accept)** trong số liệu đo, đừng chỉ báo độ chính xác chung.
- Không tuyên bố AI phát hiện ảnh giả hay deepfake. Nếu giám khảo hỏi, trả lời thẳng: AI kiểm tra tính nhất quán với tiêu chí, độ tin cậy thấp thì chuyển người xem.

### 2.5 Một insight có thể biến thành điểm mạnh
Kẻ lừa đảo **hầu như luôn từ chối ký quỹ** ("chuyển khoản luôn cho nhanh", "ký quỹ mất công"). Vậy **việc bên kia từ chối ký quỹ tự nó là tín hiệu cảnh báo**. Có thể thêm một dòng nhỏ: nếu người bán từ chối sau khi được mời dùng ký quỹ, sản phẩm gợi ý "đây là dấu hiệu rủi ro". Cách này ghép được ý "bảo vệ từ sớm" của Phút Thứ 1 mà không phải làm thêm sản phẩm. Đây là suy luận của mình, chưa có số liệu hỗ trợ, và cần hỏi người từng mua bán qua Zalo/Facebook.

### 2.6 Giám khảo tự thử thế nào?
Vấn đề thực tế: ký quỹ cần **hai người**, nhưng giám khảo thử một mình. Giải pháp:
- **Chế độ "đóng cả hai vai"**: màn hình chia đôi, bên trái người mua, bên phải người bán, giám khảo bấm chuyển qua lại.
- Có sẵn 3 kịch bản mẫu (chat + bộ ảnh): giao dịch đúng cam kết, giao dịch sai pin và IMEI, giao dịch đáng ngờ (bên bán từ chối ký quỹ).
- Cho phép tự dán chat của mình và tự tải ảnh lên.
- Tài khoản dùng thử không cần đăng nhập, hoặc một link dùng chung.

### 2.7 MVP cho 5 ngày

| Giữ lại | Cắt |
|---|---|
| Dán chat → AI lập hợp đồng và bảng tiêu chí → hai bên xác nhận | Đăng nhập đầy đủ, nhiều người dùng |
| Ví demo + máy trạng thái (khởi tạo → khóa → chờ nghiệm thu → giải ngân/tranh chấp) | Tích hợp vận đơn thật |
| Nộp bằng chứng (ảnh) → AI chấm đạt/không đạt kèm độ tin cậy | Phản tố tranh chấp tự động |
| Chế độ giám khảo đóng cả hai vai + 3 kịch bản mẫu | Xử lý nhiều loại hàng hóa (chỉ làm điện thoại/phụ kiện và 1 dịch vụ freelance) |
| (Phụ) cảnh báo khi bên bán từ chối ký quỹ | Thông báo qua Zalo/Messenger |

### 2.8 Đo lường cần có trước 03/12
- Độ chính xác trích xuất tiêu chí trên khoảng 30 đoạn chat tự viết (cả chat rõ và chat lộn xộn, viết tắt).
- Chấm ảnh trên khoảng 20 bộ ảnh: **tỷ lệ nhả nhầm** và tỷ lệ giữ nhầm, báo riêng.
- Phỏng vấn 10 người: có mua bán qua Zalo/Facebook không, từng bị lừa cọc chưa, có dùng ký quỹ nếu có sẵn không.

### 2.9 Câu hỏi giám khảo và cách trả lời

| Câu hỏi | Trả lời |
|---|---|
| "Chợ Tốt đã có ký quỹ rồi" | Của họ chỉ trong sàn. Chúng tôi làm cho giao dịch ngoài sàn trên chat, và AI lập tiêu chí, nghiệm thu |
| "Giữ tiền có cần giấy phép không?" | Bản thi mô phỏng. Triển khai thật qua tổ chức có giấy phép, ví dụ ví điện tử. Sản phẩm là lớp thông minh bên trên |
| "Ảnh có thể giả" | AI kiểm tra khớp tiêu chí, không tuyên bố phát hiện ảnh giả. Bằng chứng chính do bên mua nộp ở chặng 2. Độ tin cậy thấp thì giữ tiền |
| "Bỏ AI đi thì sao?" | Mất hai thứ: tự động lập tiêu chí từ chat tiếng Việt đời thường, và đối chiếu ảnh với tiêu chí. Hai bên giao dịch qua chat thường không soạn hợp đồng và không có tiêu chí nghiệm thu rõ ràng |
| "Bên bán lừa đảo đâu chịu dùng ký quỹ?" | Đúng, và đó chính là tín hiệu cảnh báo (xem 2.5) |

## 3. MandateVault

### 3.1 Sản phẩm trong một đoạn
Người dùng nói bằng tiếng Việt cho AI agent việc cần mua ("đặt vé và khách sạn Đà Nẵng, tối đa 8 triệu, 24 giờ"). AI biên dịch thành một bản ủy quyền có cấu trúc (hạn mức, danh mục, hạn dùng, nhà cung cấp tin cậy). Người dùng ký bản đó bằng khóa mật mã trong trình duyệt. Agent mua sắm tìm và gửi yêu cầu thanh toán. Một **bộ kiểm duyệt bằng code, nằm ngoài AI**, kiểm tra 5 điều kiện (chữ ký, hạn, tổng tiền cộng dồn, mã ngành người bán, nhà cung cấp tin cậy). Sai một điều kiện thì chặn và ngắt quyền của agent.

### 3.2 Đây có phải ý tưởng mới không?

Hồ sơ dùng các tên **IntentMandate, CartMandate**, trùng với thuật ngữ của **AP2 (Agent Payments Protocol) của Google**. Theo các nguồn mình đọc:
- AP2 bản đầu mô tả chuỗi ba "mandate" có chữ ký: Intent (yêu cầu và giới hạn), Cart (giỏ hàng cụ thể), Payment ([AP2](https://ap2-protocol.net/en/), [Zinc](https://www.zinc.com/blog/what-is-ap2)).
- Một số nguồn cho rằng bản **v0.2 đã thay** bằng hai mandate Checkout và Payment, dùng SD-JWT thay vì W3C Verifiable Credentials ([Replyant](https://replyant.com/lab/ap2-agent-payments-protocol/)). **Các nguồn không thống nhất**, cần đọc spec hiện hành trước khi viết slide.
- Vậy MandateVault là **một bản triển khai demo của ý tưởng AP2 cho người dùng Việt Nam**, không phải phát minh mới. Điều này vẫn có giá trị (chuẩn mới, ít người làm sản phẩm), nhưng slide **phải ghi rõ** mình dựa trên AP2, và nói phần mình thêm là gì. Nếu không, giám khảo AI/Data của MoMo sẽ tự chỉ ra.

### 3.3 Bộ kiểm duyệt chặn được gì, không chặn được gì

Đây là phần cần nói trung thực nhất.

- **Chặn được:** giao dịch vượt hạn mức, sai danh mục, sai nhà cung cấp, quá hạn, bị sửa bản ủy quyền. Ví dụ trong hồ sơ (trang bán hàng gài lệnh ẩn ép agent mua voucher crypto 12 triệu) là đúng kiểu tấn công này. Palo Alto Unit 42 mô tả kịch bản tương tự (giỏ hàng bị thêm mục gift card ẩn), nhưng đó là **kịch bản do nhóm nghiên cứu dựng**, chưa phải sự cố thật được ghi nhận ([Unit 42](https://unit42.paloaltonetworks.com/retail-fraud-agentic-ai/)).
- **Không chặn được:** nghiên cứu [Whispers of Wealth](https://arxiv.org/abs/2601.22569) (01/2026) red-team AP2 bằng prompt injection và cho thấy các tấn công **thao túng xếp hạng sản phẩm** và **trích xuất dữ liệu người dùng** nằm **trước** các kiểm tra mandate. Nghĩa là agent vẫn có thể bị dụ chọn **một sản phẩm tệ hơn nhưng vẫn trong hạn mức và đúng danh mục**, hoặc bị dụ tiết lộ dữ liệu. Chính hồ sơ cũng đã nhận ra điều này (mục lưu ý của dự án 1: gian hàng giả, giá bị đẩy cao).
- **Cách nói đúng khi pitch:** bộ kiểm duyệt **giới hạn thiệt hại tối đa** (blast radius), không ngăn được mọi sự thao túng. Đừng nói "chặn mọi tấn công". Các con số kiểu "tấn công thành công 42–68%" mình thấy trên mạng chỉ từ nguồn thứ cấp chưa kiểm chứng, **không nên đưa vào slide**.

### 3.4 Điểm yếu lớn nhất: AI chưa phải lõi

Phần AI trong hồ sơ: (1) biên dịch yêu cầu tiếng Việt thành JSON, (2) agent mua sắm gọi công cụ tìm sản phẩm. Giá trị chính nằm ở bộ kiểm duyệt bằng code. Đề yêu cầu *"AI là thành phần cốt lõi tạo ra giá trị của sản phẩm, không chỉ là tính năng phụ"*. Giám khảo có thể hỏi: bỏ AI đi, thay bằng một form điền hạn mức thì sản phẩm còn làm được không? Câu trả lời thật hiện tại là gần như có.

**Cách tăng vai trò AI (đề xuất của mình, chưa nằm trong hồ sơ):**
- **Chế độ "tấn công thử":** một AI đóng vai kẻ tấn công, sinh hàng loạt đoạn chèn lệnh ẩn (trong mô tả sản phẩm, hóa đơn, đánh giá), bắn vào agent. Hệ thống đếm số lần bộ kiểm duyệt chặn được. Có hai lợi ích: AI thật sự nằm ở giữa sản phẩm, và có **con số đo được** ("chặn X/Y tấn công mô phỏng").
- Agent mua sắm **giải thích vì sao chọn** và **vì sao bị chặn** bằng ngôn ngữ dễ hiểu.
- Tự động đề xuất hạn mức hợp lý từ yêu cầu ("đi công tác 2 ngày thường tốn khoảng...") thay vì người dùng tự nghĩ.

### 3.5 Tác động: người dùng là ai?
Hồ sơ nhắm cá nhân dùng trợ lý AI và bộ phận tài chính/thu mua doanh nghiệp. Ở Việt Nam hiện **chưa có số liệu** cho thấy người dùng giao tiền cho AI agent tự mua. Vì vậy tác động nằm ở "tương lai". Có hai lập luận ủng hộ, cả hai là suy luận của mình:
- Đề bài tự nhấn mạnh "Imagine the Future Workspace" và nhóm Trợ lý AI "hành động thay người dùng". Nhiều đội sẽ làm agent, **ít đội làm lớp kiểm soát cho agent**.
- Ví điện tử là chỗ tự nhiên để cấp và quản lý "ủy quyền" cho agent. Nếu MoMo sau này cho agent thanh toán, cần đúng loại hạ tầng này.

Ngược lại, nếu giám khảo hỏi "bao nhiêu người Việt hôm nay cần cái này?", câu trả lời trung thực là rất ít.

### 3.6 Thiết kế kỹ thuật: điều đáng giữ, điều nên cân nhắc
- **Đáng giữ:** tách bạch AI và code kiểm duyệt; chữ ký ECDSA bằng Web Crypto (không cần blockchain, làm trong nửa ngày); danh mục cửa hàng mô phỏng có một sản phẩm chứa lệnh ẩn; biên lai kiểm toán ghi chuỗi Intent → Cart → Payment.
- **Rủi ro demo:** agent dựa trên LLM không ổn định. Giám khảo tự gõ yêu cầu của họ, agent có thể làm sai ở chỗ không liên quan tới bộ kiểm duyệt, khiến demo trông hỏng. Cần đặt nhiệt độ thấp, có kịch bản chạy sẵn, danh mục đủ lớn (khoảng 50 sản phẩm trở lên), và thông báo lỗi rõ.
- **Lưu khóa:** trong demo, khóa nằm ở trình duyệt. Thực tế cần passkey hoặc app ví. Nói rõ trong slide.

### 3.7 Câu hỏi giám khảo và cách trả lời

| Câu hỏi | Trả lời |
|---|---|
| "Đây chỉ là AP2 của Google?" | Dựa trên AP2, và đây là bản triển khai demo cho người dùng Việt, kèm chế độ tấn công thử và bảng đo số lần chặn. Nói rõ phần nào là của AP2 |
| "Bộ kiểm duyệt có chống được prompt injection không?" | Giới hạn thiệt hại tối đa, không ngăn thao túng xếp hạng hay lộ dữ liệu. Có nghiên cứu cho thấy phần đó nằm trước lớp mandate. Đây là hướng mở |
| "Bỏ AI thì sao?" | Mất khả năng dịch tiếng Việt tự nhiên thành ủy quyền, agent tìm và so sánh, giải thích lý do chặn, và AI tấn công thử |
| "Có ai dùng không?" | Hiện chưa nhiều. Đây là hạ tầng cho giai đoạn AI agent thanh toán mà ví điện tử sắp phải đối mặt |

## 4. So sánh trực tiếp

| | EscrowAgent | MandateVault |
|---|---|---|
| Người dùng hôm nay | Người mua bán qua Zalo/Facebook, freelance | Rất ít (chưa phổ biến) |
| Điều khiến giám khảo "ồ" | AI tự đọc chat ra hợp đồng; nghiệm thu bằng ảnh | Chặn được lệnh ẩn ngay trước mắt |
| Đối thủ/tiền lệ | Chợ Tốt Thanh Toán Đảm Bảo (trong sàn) | AP2 của Google, Visa, Mastercard |
| Rủi ro pháp lý | Giữ tiền hộ, chưa rõ cần phép, giải bằng mô phỏng | Thấp |
| Rủi ro "AI không phải lõi" | Thấp | **Cao** |
| Rủi ro demo | Trung bình (ảnh, hai vai) | Cao (LLM không ổn định) |
| Đo lường rõ ràng | Độ chính xác trích xuất, tỷ lệ nhả nhầm | Tỷ lệ chặn tấn công mô phỏng |
| Điểm yếu cần nói thật | Ảnh có thể giả | Không chặn thao túng xếp hạng/lộ dữ liệu |

## 5. Khuyến nghị và điều kiện

**Chọn EscrowAgent nếu:**
- Hai bạn IT tự tin làm máy trạng thái ký quỹ và phần AI chấm ảnh trong 2 ngày.
- Team ưu tiên tác động và độ hoàn thiện hơn sáng tạo.
- Chấp nhận thiết kế lại nghiệm thu theo hai chặng với bằng chứng của bên mua.

**Chọn MandateVault nếu:**
- Team thích bảo mật và muốn khác biệt hẳn với phần lớn đội.
- Bổ sung được chế độ "tấn công thử" để AI thật sự là lõi và có con số đo.
- Chấp nhận trả lời trung thực về tác động hiện tại còn nhỏ và về giới hạn của lớp kiểm duyệt.

**Không nên:** làm cả hai, hoặc gộp hai idea. Chỉ còn 5 ngày.

Hai câu hỏi để chốt hôm nay:
1. *Với IT:* "Trong 2 ngày, ai làm được phần nào chắc chắn: máy trạng thái, AI chấm ảnh, agent mua sắm ổn định?"
2. *Với cả team:* "Mình muốn thắng bằng tác động thực tế hay bằng sáng tạo?"

## 6. Việc cần làm ngay hôm nay

- [ ] Chốt idea và phân vai (IT 1 AI core, IT 2 frontend và deploy, biz dữ liệu, kịch bản và slide).
- [ ] **Escrow:** viết 30 đoạn chat và chuẩn bị 3 bộ ảnh mẫu. **MandateVault:** dựng danh mục khoảng 50 sản phẩm và 10 kiểu chèn lệnh ẩn.
- [ ] Hạn gửi câu hỏi làm rõ đề cho ban tổ chức (23:59 ngày 27/11) **đã qua**. Mọi giả định (dữ liệu mô phỏng, ví demo, nguồn dữ liệu) tự ghi rõ trong README và slide.
- [ ] Hỏi một người có chuyên môn pháp lý (nếu có thể) về ký quỹ, nếu chọn EscrowAgent.
- [ ] Đọc spec AP2 hiện hành, nếu chọn MandateVault.
- [ ] Deploy sơ bộ trong ngày mai, dù chưa hoàn thiện.

## Điều chưa kiểm chứng

- Ngày ra mắt và cơ chế chi tiết của Chợ Tốt Thanh Toán Đảm Bảo.
- Việc ký quỹ mua bán có cần giấy phép trung gian thanh toán riêng hay không.
- Phiên bản AP2 hiện hành (v0.1 với ba mandate hay v0.2 với hai mandate).
- Mọi số liệu thị trường trong hồ sơ 6 dự án (GASA, Sumsub, SIMO, Thông tư 77...).
- Các điểm số trong bảng so sánh là đánh giá của mình, không phải từ ban tổ chức.
