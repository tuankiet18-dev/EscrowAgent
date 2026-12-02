# Góp ý slide cho Yến (rà tối 02/12/2026)

Rà hai file: `Lộ Trình DealMate Và Trải Nghiệm Ngay.pdf` (bản ảnh, 17:27) và `DealMate.pdf` (bản có chữ, 21:36). Cả hai đều 10 trang, đúng giới hạn tối đa 10 trang. Dưới đây ghi theo bản mới `DealMate.pdf`, số trang giống nhau; chỗ nào chỉ lỗi ở bản cũ thì có ghi.

Mọi đối chiếu với sản phẩm dựa trên bản đang chạy tại `https://dealmate-escrow.vercel.app` và mã nguồn trên `main`.

## A. Phải sửa (sai hoặc lỗi thời, giám khảo làm theo sẽ bị kẹt)

| # | Trang | Vấn đề | Sửa thành |
|---|---|---|---|
| A1 | 1, 6, 10 | Link dùng thử ghi `escrowagent-escrow-app.vercel.app`. Tên miền này **đã ngừng hoạt động** (trả 404). Mã QR ở trang 10 thì đã đúng tên miền mới, nên chữ và QR đang mâu thuẫn nhau. | `dealmate-escrow.vercel.app` ở cả ba trang |
| A2 | 6, 10 | "Dự phòng: `/?judge=1`" đã lỗi thời. Các nút dùng thử giờ bật sẵn trên link chính. | Bỏ dòng này, hoặc ghi "Dự phòng không AI: bấm hồ sơ mẫu Hàng đúng / Hàng sai ở trang chủ" |
| A3 | 6 | "hoặc Link mời không cần TK" sai. Bản nộp **bắt buộc đăng nhập**. | "Đăng nhập tài khoản mẫu; người bán mở link mời trong cửa sổ ẩn danh" |
| A4 | 6, 10 | Mới ghi hai tài khoản mua và bán. Muốn xem phân xử và sự cố vận chuyển còn cần tài khoản nhân viên và vận chuyển. | Thêm `nhanvien@dealmate.demo`, `vanchuyen@dealmate.demo` hoặc ghi "xem hướng dẫn giám khảo (PDF)". Mật khẩu có trong PDF hướng dẫn. |
| A5 | 6 | Con dấu kết quả ghi "ĐÃ NHẢ TIỀN". Giao diện đã đổi thành **"ĐÃ CHUYỂN TIỀN"** (sửa 02/12). Ảnh chụp màn hình sẽ lệch chữ. | "ĐÃ CHUYỂN TIỀN" |
| A6 | 5 | Mô hình AI ghi "gpt-4.1-mini (dự phòng gpt-4o-mini)". Mặc định trong mã là **gpt-5.4-mini, dự phòng gpt-5.5**. Production còn đặt biến `LLM_MODEL` (bí mật) nên mình không đọc được model đang chạy thật. | Nhờ Trí xác nhận model đang chạy trên Vercel rồi ghi đúng |
| A7 | 5, 9 | "Máy trạng thái 17 **bước**". Đúng là 17 **trạng thái** (trang 7 đã ghi "17 trạng thái"). | Đổi "bước" thành "trạng thái" |
| A8 | 9 | "Ví Demo mô phỏng (50tr/**tài khoản**)". Thực tế cấp 50 triệu mô phỏng **mỗi giao dịch** cho người mua. | "50tr mỗi giao dịch" |
| A9 | 7 | "273+ bài test". Hiện là **291 test** (chạy xanh). | "290+ bài test" |
| A10 | Bản cũ trang 4 và 5 | Số trang đánh ngược: trang Workflow ghi "05", trang Architecture ghi "04". (Bản mới không in số trang.) | Nếu in số trang, đánh đúng thứ tự |
| A11 | Bản cũ trang 9 | Lỗi chính tả "ví điện tử hoặc **nũng** hàng" (bản mới đã sửa thành "ngân hàng"). | Dùng chữ "ngân hàng" |
| A12 | Bản cũ trang 10 | Hai tiêu đề lệch nhau: "LỘ TRÌNH 3 GIAI ĐOẠN" và "LỘ TRÌNH 3 ĐẠI ĐOẠN". | Thống nhất "giai đoạn" |

## B. Nên sửa (nói quá so với sản phẩm, giám khảo có thể hỏi vặn)

| # | Trang | Vấn đề | Gợi ý |
|---|---|---|---|
| B1 | 3 | Bảng so sánh: dòng "Gắn thẳng chat Zalo/FB" ghi DealMate "Có". Sản phẩm **không kết nối** Zalo hay Facebook; người dùng **dán** đoạn chat. | "Dán chat Zalo/FB, không cần cài thêm" hoặc "Dùng ngay trên chat (dán đoạn chat)" |
| B2 | 4 | Cấp 2 "AI hỗ trợ **hòa giải**". AI chỉ **tóm tắt** hồ sơ cho nhân viên (tối đa 120 từ, không phán quyết), không hòa giải giữa hai bên. | "AI tóm tắt hồ sơ trung lập cho nhân viên" |
| B3 | 4 | "Tự chấm Không đạt bắt buộc **lý do/ảnh**". Sản phẩm bắt buộc **lý do bằng chữ**, chưa bắt buộc ảnh. | "bắt buộc ghi lý do" |
| B4 | 4 | "**Webhook GHN/GHTK**; demo tự chạy ~12s". Dễ hiểu là đã nối hãng thật. | "Cổng webhook sẵn sàng cho GHN/GHTK; demo mô phỏng ~12 giây" |
| B5 | 5 | "**0 ca** nhả tiền nhầm ở cấp mã nguồn" là cam kết tuyệt đối. | "Có test tự động bảo vệ (291 test); AI không có đường ghi vào sổ cái" |
| B6 | 7 | "Chống Prompt Injection: 100% chặn". Chưa nói số ca thử. | Ghi số ca, ví dụ "N/N ca thử" |
| B7 | 7 | "0 log chat/ảnh". Biên bản kiểm tra ngày 30/11 ghi Trí và Kiệt còn phải kiểm log Vercel trên bản deploy cuối. | Chỉ ghi khi đã kiểm log Vercel; nếu chưa, ghi "không ghi nội dung chat và ảnh vào log (theo thiết kế)" |
| B8 | 10 | "Chốt giao dịch an toàn trong **15 giây**". Chỉ bước AI lập cam kết mất khoảng 5 đến 15 giây; chốt cả giao dịch cần hai bên đồng ý và đặt tiền. | "Lập cam kết từ chat trong khoảng 15 giây" |
| B9 | 10 | "AI gom bằng chứng **6 chặng**". Bản chạy có 3 chặng ảnh (gửi hàng, kiểm hàng, nhận hàng trả) cộng nhật ký sự kiện. | "Ảnh bằng chứng 3 chặng và nhật ký đầy đủ" |
| B10 | 8 | Phí biến đổi: slide ghi 40k (đơn trung bình 10 triệu); proposal ghi 35k cho đơn 15 triệu. Đây là hai cỡ đơn khác nhau, **không mâu thuẫn**, nhưng người đọc dễ tưởng sai. | Thêm chú thích "đơn trung bình 10 triệu" ở slide cho rõ. Phép tính trong slide (hòa vốn 1.500 đơn, bảng doanh thu và chi phí) đã kiểm lại và **tính đúng**. |
| B11 | 2 | Con số nền: ">8.000 tỷ" thiệt hại (Bộ Công an 2025), "~7.200 tỷ chặn qua SIMO" (NHNN, đến 11/2026), "78% không thu hồi" (GASA). Mình **không kiểm chứng được** các con số này. | Ghi nguồn đầy đủ (tên báo cáo, năm); nếu có đường dẫn công khai thì để ở chú thích hoặc video |

## C. Lộ trình (trang 10)

Đã trao đổi riêng, ghi lại để Yến sửa cùng lúc:
1. **Pilot có người thật dùng nhưng tiền ở đâu?** Ví đối tác có phép chỉ nằm ở Phase 3. Ghi rõ pilot dùng ví đối tác ở môi trường thử, hạn mức nhỏ, hoặc chuyển "kết nối ví đối tác (môi trường thử)" lên Phase 2.
2. **Phase 3 chưa có mốc thời gian.** Gợi ý "sau pilot, 6 đến 12 tháng". Ghi rõ điều kiện **giấy phép trung gian thanh toán** (hoặc hợp tác với ví đã có phép).
3. **Chưa có tiêu chí "pilot đạt".** Một dòng là đủ, ví dụ "50 giao dịch thật; tỷ lệ khiếu nại dưới X%; thời gian xử lý dưới Y giờ".
4. **Phase 1 nói ít hơn đã làm.** Gợi ý: "Chỉ chuyển tiền khi đủ 4 điều kiện", "Web online 24/7 (2 thiết bị hoặc 2 cửa sổ)", thêm "Trả hàng, giảm giá, nhân viên phân xử".

## D. Còn thiếu hoặc chưa điền

| # | Trang | Việc |
|---|---|---|
| D1 | 7 | Ô "Thực đo" của **eval-extract** và **eval-ocr** còn "[Điền số thật]". **Đã đo ngày 03/12, số thật trong `docs/eval-final.md`**: đọc ảnh **12/12** ảnh gốc, 4/4 ảnh Giới thiệu, 0 ca nhả nhầm; trích chat (10 chat gốc) giá 10/10, cọc 10/10, hạn 9/10, mức 1 20/21, chat không dấu và chèn lệnh đạt, nhưng **còn 1 khóa bịa nên cổng 10 chat chưa đạt**. Đề nghị ghi đúng các số này, đừng ghi "đạt". Bộ 30 chat có nhãn của Yến chưa có nên ghi "đo trên 10 chat gốc". |
| D2 | 7 | "Phỏng vấn và bài thử 60s: [Điền số thật nếu có]". Điền số người đã thử hoặc bỏ mục. |
| D3 | 7 | "QA 25 tình huống nghiệp vụ": cần kết quả (bao nhiêu đạt). |
| D4 | Bản cũ trang 1 | Ba vòng tròn ảnh thành viên đang trống. Bản mới bỏ hẳn vùng ảnh; nếu muốn có ảnh thì bổ sung. Tên "Trí" đang ghi một chữ, cần xác nhận họ tên đầy đủ. |
| D5 | Bản cũ trang 6 | Ba khung "[Dán ảnh chụp thật ...]" còn trống. Bản mới đã có ảnh bước 1 và 2 và bảng `/mo-phong`; bước 2 (người bán) và bước 3 còn mỏng. Nên chụp lại sau khi sản phẩm ổn định, dùng giao diện mới (chữ "ĐÃ CHUYỂN TIỀN"). |
| D6 | cả file | Chưa thấy nhắc rõ **chủ đề cuộc thi** ("Trợ lý AI và Chống lừa đảo") và **liên kết Future Workspace** ngoài ô "Tác động Future Workspace" ở trang 10. Có thể thêm một dòng ở trang 1 hoặc trang 3. |
| D7 | 6 | Chưa có ảnh P2 (hàng sai) và P3 (người bán từ chối) thật, chỉ có chữ mô tả. |

## E. Đã đúng với sản phẩm (Yến yên tâm giữ nguyên)

- Cổng 4 điều kiện: hàng đã giao, chưa khiếu nại, mọi mục đạt, mã máy khớp. Đúng bản chạy.
- Quy trình trang 4: hủy hoàn nếu quá 3 ngày chưa gửi, nút "Chưa nhận được hàng" sau 3 ngày kể từ lúc lấy hàng, kiểm hàng 24 giờ tính từ lúc giao thành công, trả hàng trong 3 ngày, đang vận chuyển không chạy hẹn giờ.
- Ba kịch bản P1, P2, P3 và kết quả (P1 nhả tiền, P2 hoàn tiền sau khi trả hàng, P3 hủy, 0đ bị giữ).
- Giới hạn trung thực (trang 9): ví mô phỏng, vận chuyển mô phỏng, ảnh có thể làm giả, ảnh gửi OpenAI chưa che chữ trong ảnh, chưa có OTP và eKYC. Khớp với README.
- Bảo mật: token link băm SHA-256, mật khẩu scrypt, che SĐT, STK, CCCD và email trong chat, không lưu ảnh gốc, đạt chuẩn di động 360px.
- Phép tính kinh doanh (trang 8): 0,8% của đơn 15 triệu là 120k, chia hai mỗi bên 60k; hòa vốn 1.500 đơn mỗi tháng; các cột doanh thu và chi phí 500, 1.500, 2.000, 5.000 giao dịch đều tính đúng.
- Lộ trình khớp bảng 20 lỗ hổng trong proposal: Trust Profile và One-Link ở Phase 2; ví có phép, eKYC, kiểm định và bảo hiểm, phí và gói Pro, B2B ở Phase 3.
- Tên nhóm "3 bé bé 3" và hai tên thành viên Lương Tuấn Kiệt, Nguyễn Hải Yến.

## E. Làm AI nổi bật hơn (đề bài: "AI là thành phần cốt lõi")

Sản phẩm đã thêm hai thứ nhìn thấy được, nên slide 3, 5 và 6 nên nhắc:
1. **AI chỉ ra căn cứ:** dưới mỗi điều khoản và dưới giá có câu chat gốc ("Trích từ chat: ..."). Hệ thống kiểm câu đó có thật trong chat, câu bịa bị bỏ.
2. **AI cảnh báo lừa đảo trước khi đặt tiền:** năm loại dấu hiệu (chuyển trước, né giữ hộ, hối thúc, đổi kênh, giá bất thường), mỗi dấu kèm câu trích. Chỉ cảnh báo, không chặn, không đụng tới tiền.

Nên nói thẳng trên slide: AI **đọc và cảnh báo**, code mới quyết định chuyển trạng thái và tiền. Chưa đo độ chính xác của cảnh báo lừa đảo (chưa có bộ chat có nhãn); đừng ghi tỷ lệ cho phần này. Ảnh chụp thẻ "Cảnh báo trước khi đặt tiền" nên đưa vào trang 6.
