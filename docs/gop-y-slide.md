Góp ý slide DealMate (03/12)

Yến ơi, mình rà file DealMate.pdf (10 trang) và so với bản web đang chạy ở dealmate-escrow.vercel.app. Góp ý xếp theo mức gấp; số trong ngoặc là số trang.

1. PHẢI SỬA (sai hoặc cũ, giám khảo làm theo sẽ bị kẹt)

- (1, 6, 10) Link dùng thử còn ghi escrowagent-escrow-app.vercel.app. Link này đã chết (báo 404). Đổi thành dealmate-escrow.vercel.app ở cả 3 trang. Mã QR trang 10 đã đúng link mới.
- (6, 10) Bỏ dòng "Dự phòng: /?judge=1". Các nút dùng thử giờ có sẵn trên link chính.
- (6) "Link mời không cần TK" không còn đúng, bản nộp bắt buộc đăng nhập. Ghi: "Đăng nhập tài khoản mẫu; người bán mở link mời trong cửa sổ ẩn danh".
- (6, 10) Mới có tài khoản mua và bán. Thêm nhanvien@dealmate.demo (phân xử) và vanchuyen@dealmate.demo (sự cố vận chuyển), hoặc ghi "xem file hướng dẫn giám khảo". Mật khẩu có trong file hướng dẫn.
- (6) Con dấu "ĐÃ NHẢ TIỀN" trên web đã đổi thành "ĐÃ CHUYỂN TIỀN". Ảnh chụp cần khớp.
- (5) Tên model "gpt-4.1-mini" đã cũ. Gợi ý ghi chung là "mô hình ngôn ngữ lớn (LLM)", khỏi ghi tên cụ thể.
- (5, 9) "17 bước" đổi thành "17 trạng thái" (trang 7 đã ghi đúng).
- (9) "50tr/tài khoản" sửa thành "50tr mỗi giao dịch".
- (7) "273+ bài test" sửa thành "290+ bài test".

2. NÊN SỬA (nói quá so với sản phẩm, giám khảo dễ hỏi vặn)

- (3) Bảng so sánh ghi DealMate "gắn thẳng chat Zalo/FB". Thực tế người dùng dán đoạn chat vào, không kết nối Zalo hay FB. Ghi: "Dán chat Zalo/FB, không cần cài thêm".
- (4) "AI hỗ trợ hòa giải" sửa thành "AI tóm tắt hồ sơ trung lập cho nhân viên". AI không hòa giải và không phán quyết.
- (4) "Không đạt bắt buộc lý do/ảnh" sửa thành "bắt buộc ghi lý do". Sản phẩm chưa bắt buộc ảnh.
- (4) "Webhook GHN/GHTK" dễ bị hiểu là đã nối hãng thật. Ghi: "Cổng webhook sẵn sàng nối hãng vận chuyển; demo mô phỏng khoảng 12 giây".
- (5) "0 ca nhả tiền nhầm" là cam kết tuyệt đối. Ghi: "Có test tự động bảo vệ; AI không có đường nào ghi vào sổ cái".
- (7) "Chống prompt injection 100%" thì cần ghi số ca thử. Hiện mới thử 1 ca chèn lệnh (đạt), nên ghi "1/1 ca thử" hoặc bỏ số %.
- (7) "0 log chat/ảnh" chỉ nên ghi nếu đã kiểm log thật. Nếu chưa, ghi "không ghi nội dung chat và ảnh vào log (theo thiết kế)".
- (10) "Chốt giao dịch trong 15 giây" sửa thành "Lập cam kết từ chat trong khoảng 15 giây". Chốt cả giao dịch còn cần hai bên đồng ý và đặt tiền.
- (10) "AI gom bằng chứng 6 chặng" sửa thành "Ảnh bằng chứng 3 chặng và nhật ký đầy đủ".
- (8) Phí 40k (slide) và 35k (proposal) là hai cỡ đơn khác nhau (10 triệu và 15 triệu), không sai. Chỉ cần thêm chú thích "đơn trung bình 10 triệu" cho khỏi bị hiểu lầm. Phép tính hòa vốn và bảng doanh thu mình đã kiểm, đều đúng.
- (2) Các số >8.000 tỷ, ~7.200 tỷ, 78%: ghi rõ nguồn (tên báo cáo, năm). Mình không tự kiểm được các số này.

3. ĐIỀN SỐ ĐO THẬT (trang 7)

Đã đo ngày 03/12, Yến điền thẳng vào:
- Đọc ảnh: đúng 12/12 ảnh, ảnh mờ thì AI để trống chứ không đoán, 0 ca nhả tiền nhầm.
- Đọc chat (đo trên 10 chat mẫu): giá 10/10, tiền cọc 10/10, hạn giao 9/10, điều khoản chính 20/21. Chat không dấu đọc đúng, chat chèn lệnh không bị lừa.
- Lưu ý: còn 1 lỗi nhỏ (AI xếp 1 ý vào mục "khác"), nên đừng ghi "đạt 100%". Ghi đúng các số trên là được.
- Cảnh báo lừa đảo chưa đo độ chính xác, nên đừng ghi tỷ lệ % cho phần này.
- "Phỏng vấn, bài thử 60s" và "QA 25 tình huống": điền số thật, hoặc bỏ mục nếu chưa có.

4. LÀM AI NỔI BẬT HƠN (đề yêu cầu "AI là thành phần cốt lõi")

Web vừa thêm hai tính năng nhìn thấy được, Yến đưa vào trang 3, 5, 6:
- AI chỉ ra căn cứ: dưới mỗi điều khoản và dưới giá có câu chat gốc ("Trích từ chat: ..."). Hệ thống tự kiểm câu đó có thật trong chat; câu AI bịa bị bỏ.
- AI cảnh báo lừa đảo trước khi đặt tiền: 5 loại dấu hiệu (đòi chuyển trước, né giữ hộ, hối thúc, rủ sang kênh khác, giá thấp bất thường), mỗi dấu hiệu kèm câu trích. Chỉ cảnh báo, không chặn, không đụng tới tiền.
- Câu chốt nên có trên slide: "AI đọc và cảnh báo, code quyết định trạng thái và tiền."
- Trang 6 nên có ảnh chụp thẻ "Cảnh báo trước khi đặt tiền". Mình gửi ảnh sau, hoặc Yến tự chụp bằng hồ sơ mẫu "Người bán không đồng ý".
- Trang 5 (kiến trúc): mình đang làm lại sơ đồ kiến trúc mới, gửi Yến thay vào.

5. LỘ TRÌNH (trang 10)

- Pilot có người thật dùng, nhưng ví đối tác có phép lại nằm ở Phase 3. Ghi rõ pilot dùng ví đối tác ở môi trường thử với hạn mức nhỏ, hoặc chuyển việc nối ví lên Phase 2.
- Phase 3 chưa có mốc thời gian. Gợi ý "sau pilot 6 đến 12 tháng", kèm điều kiện có giấy phép trung gian thanh toán (hoặc hợp tác với ví đã có phép).
- Thêm 1 dòng tiêu chí "pilot đạt", ví dụ "50 giao dịch thật, tỷ lệ khiếu nại dưới X%".
- Phase 1 đang ghi ít hơn những gì đã làm. Thêm: "Chỉ chuyển tiền khi đủ 4 điều kiện", "Trả hàng, giảm giá, nhân viên phân xử".

6. CÒN THIẾU

- Ảnh thật cho kịch bản P2 (hàng sai) và P3 (người bán từ chối); hiện mới có chữ mô tả.
- Chủ đề cuộc thi "Trợ lý AI và Chống lừa đảo" nên có một dòng ở trang 1 hoặc 3.
- Xác nhận họ tên đầy đủ của Trí.

7. ĐÃ ĐÚNG, GIỮ NGUYÊN

Cổng 4 điều kiện chuyển tiền, các mốc thời gian ở trang 4, ba kịch bản P1/P2/P3, mục giới hạn trung thực ở trang 9, phần bảo mật, phép tính kinh doanh trang 8, và tên nhóm "3 bé bé 3".
