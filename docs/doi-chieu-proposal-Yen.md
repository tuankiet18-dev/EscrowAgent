# Đối chiếu proposal của Yến với spec (sản phẩm tên DealMate)

> Rà ngày 29/11/2026 tối, trên `docs/proposal_trust_ecosystem.md` và bản Word `Proposal_BetweenUs_DealMate_MoMoTechContest2026.docx`. Kết quả đã ghi vào `escrow-spec.md` (quyết định 22–30) và `escrow-plan.md`. Dùng file này để họp chốt sáng 30/11.

## Tóm tắt một đoạn

Phần kinh doanh, câu chữ và bộ 25 test của Yến được nhận gần như nguyên vẹn. Ba lỗi Yến bắt được trong thiết kế cũ là lỗi thật và đã sửa: giảm giá một phía, hết 24 giờ vẫn nhả tiền khi còn mục chưa rõ, nhận hàng trả không kiểm tình trạng. Ý "tách đang vận chuyển và đã giao thành công" cũng được nhận: demo có **vai vận chuyển mô phỏng**, đúng chỗ mà webhook GHN/GHTK sẽ gọi vào ở bản thật. Những phần không kịp code trong 4 ngày chuyển sang slide.

## 1. Sáu việc "Must Have" trong code (Chương 10.1)

| # | Đề xuất của Yến | Quyết định | Ghi ở spec |
|---|---|---|---|
| 1 | Tách "đang vận chuyển" và "đã giao thành công"; chỉ đếm 24 giờ kiểm hàng khi đã giao; nút "Chưa nhận được hàng" | **Nhận.** Thêm vai "Vận chuyển (mô phỏng)" với các nút Đã lấy hàng, Đang giao, Giao thành công, Sự cố, Giao nhanh. Hàng đang đi thì không có hẹn giờ nào. Nút "Chưa nhận được hàng" mở sau 3 ngày kể từ lúc lấy hàng, bấm thì sang người xử lý | QĐ 22, 23 |
| 2 | Smart Release Gate: hết 24 giờ không tự nhả nếu còn mục chưa xác định hoặc đang tranh chấp | **Nhận, gọn lại thành 4 điều kiện** (xem mục 3 bên dưới) | QĐ 24 |
| 3 | Hàng trả: tách vận chuyển trả khỏi 3 ngày kiểm; kiểm cả mã định danh và tình trạng | **Nhận.** Trả hàng là vận đơn mới do bên mua gửi; 3 ngày của bên bán tính từ lúc giao trả thành công; bên bán xác nhận riêng hai mục | QĐ 26, 27 |
| 4 | Giảm giá cần bên mua đồng ý | **Nhận.** Từ chối thì sang người xử lý. Thêm: bên mua im lặng 24 giờ thì coi như đồng ý, câu này hiện ngay trên đề nghị | QĐ 25 |
| 5 | Live AI chạy thật song song kịch bản mẫu | **Đã có từ đầu** (chat tự dán và ảnh tự tải đều gọi AI thật) | QĐ 13 |
| 6 | Bấm đúp chỉ tính 1 lần, tổng 3 ô = 50 triệu, không chia vượt giá | **Đã có từ đầu** (sổ cái chống lặp, test tính chất) | Mục 8 |

## 2. Việc "Should Have"

| Đề xuất | Quyết định | Lý do |
|---|---|---|
| Khóa sửa bảng sau khi khóa tiền | Đã có (chỉ sửa được ở bước 2) | |
| Trích dẫn câu chat gốc cho từng tiêu chí | **Để sau, chỉ làm nếu còn giờ** | Phải đổi prompt và đo lại bộ thử trích xuất; rủi ro cho 4 ngày |
| Gợi ý tiêu chí còn thiếu | Đã có ("Thông tin còn thiếu") | |
| Bắt lý do khi tự chấm "Không đạt" và khi người xử lý quyết | **Nhận** | QĐ 29 |
| Bắt buộc mã định danh với điện thoại, laptop | **Giữ cảnh báo, không chặn** | Ảnh không đọc được mã thì người dùng bị kẹt. Việc chống tráo hàng đã có: so mã khi kiểm và khi trả, lệch thì sang người xử lý |

## 3. "Cổng 7 điều kiện" thành "cổng 4 điều kiện"

Trong 7 điều kiện của proposal có 3 điều luôn đúng hoặc chưa ai định nghĩa: "hai bên đã xác nhận" và "tiền đã khóa đủ" luôn đúng khi đã tới bước kiểm hàng; "không có cảnh báo rủi ro gian lận chưa xử lý" chưa có định nghĩa để code kiểm. Nếu slide ghi 7 mà code chỉ kiểm 4, giám khảo hỏi là lộ. Spec chốt **4 điều kiện**, code kiểm đúng 4:

1. Hàng đã được xác nhận giao (vận chuyển báo giao thành công, hoặc bên mua tự bấm đã nhận).
2. Không có tranh chấp đang mở.
3. Không còn tiêu chí "Không đạt" hoặc "Chưa xác định" trong phần bên mua đã kiểm.
4. Không có cảnh báo mã định danh lệch.

Đủ 4: nhả tiền cho bên bán. Thiếu: chuyển người xử lý, tiền vẫn giữ. Giao diện hiện 4 dòng ✓/✗ ngay dưới đồng hồ kiểm hàng.

## 4. Câu chữ (Mục 14, 13 câu)

Nhận cả 13 câu, sửa 3 câu cho khớp hành vi thật:

| Câu | Proposal | Spec | Vì sao |
|---|---|---|---|
| 9. Hết hạn kiểm | "Nếu đủ điều kiện… nếu chưa đủ…" | Tách hai câu: một câu khi qua cổng, một câu khi không qua | Màn hình chỉ hiện câu đúng với điều vừa xảy ra |
| 10. Hết hạn gửi trả | "Hệ thống sẽ xem xét bằng chứng…" | "Hàng trả không được giao cho đơn vị vận chuyển trong 3 ngày. Hệ thống đã chuyển tiền cho bên bán." | Có vận đơn rồi thì "chưa được lấy" là bằng chứng khách quan, không cần người xem |
| 11. Hết hạn xác nhận trả | "Tiền chỉ được hoàn khi đủ điều kiện…" | "Hàng trả đã giao cho bên bán 3 ngày mà bên bán chưa xác nhận. Hệ thống đã hoàn tiền cho bên mua." | Vận chuyển đã xác nhận giao trả, bên bán im lặng thì bên bán chịu |

Thêm 12 câu mới cho vận chuyển, cổng và giảm giá (spec mục 4.3).

## 5. Đối tác vận chuyển (Mục 13, quyết định 15)

Mình đã đọc tài liệu API công khai của GHN và GHTK ngày 29/11:

| Điều proposal viết | Tài liệu nói | Cách dùng |
|---|---|---|
| Hãng báo "đã lấy hàng", "giao thành công" qua API | **Đúng.** Cả hai đẩy trạng thái đơn qua webhook | Demo mô phỏng đúng các trạng thái này |
| Hãng báo thất lạc, hư hỏng | GHN có mã `lost`, `damage`. GHTK không có mã riêng (có "đơn hàng bồi hoàn") | Demo có nút Sự cố; slide nói "theo chính sách bồi thường của hãng" |
| Cho người mua xem hàng khi giao | **Có** (GHN "cho xem hàng không cho thử", GHTK nhãn "Cho xem hàng") | Slide: bản thật bật tùy chọn này |
| Đồng kiểm và **tem niêm phong mã riêng** | Đồng kiểm chỉ thấy dưới dạng phí, không có tham số khi tạo đơn. **Không có khái niệm mã niêm phong** trong API | Slide ghi là **đề xuất hợp tác**, không ghi là tính năng có sẵn. Demo dùng mã 4 số và ảnh mã định danh của mình |
| Lấy hàng trả từ người mua | Không có API riêng; trả hàng sau khi đã giao là **vận đơn mới do bên mua gửi** | Demo làm đúng như vậy |

## 6. Chuyển sang slide, không code

Trust Profile, eKYC, One-Link, Dynamic Inspection Period (24/48/72 giờ theo ngành), AI Inspection Copilot đầy đủ, Product Fingerprint nhóm B/C/D, ba gói Basic/Verified/Expert, phí 0,8% (sàn 9.000đ, trần 199.000đ, chia 50/50), unit economics, bảo hiểm, tích hợp ví thật. Phần tính toán phí và hòa vốn mình đã kiểm, đều đúng.

## 7. Yến cần làm trước khi đưa lên slide

1. **Gắn nguồn có ngày** cho mọi số liệu: 8.000 tỷ (Bộ Công an), 6.000 tỷ (NCA), 7.200 tỷ (SIMO, tính đến 11/2026), 73% và 22% (GASA). Không có nguồn thì ghi "ước tính" hoặc bỏ.
2. **Sửa số thứ tự lỗ hổng** ở Chương 10: "Lỗ hổng 16" (giảm giá một phía) trong bảng 20 lỗ hổng là số 14; "Lỗ hổng 24" không có trong bảng.
3. **Mục 11 (bài nộp):** README ghi model AI là OpenAI (`gpt-5.4-mini`, dự phòng `gpt-5.5`), không phải Gemini.
4. **Lịch QA:** freeze tính năng 12:00 ngày 02/12, nên chạy 25 test case từ **17:00 ngày 01/12** trên bản preview; chiều 02/12 chỉ chạy lại để chụp ảnh cho slide.
5. **Câu nói trong video** khi chuyển sang vai vận chuyển: "Bảng này mô phỏng tín hiệu của đơn vị vận chuyển; bản thật nhận tự động qua webhook."

## 8. Cần chốt ở buổi họp 30/11

| # | Việc | Người |
|---|---|---|
| 1 | ~~Tên và slogan~~ **Đã chốt 30/11: DealMate, "Giao dịch an tâm, kết nối xứng tầm."** Còn: tra nhãn hiệu (Yến) và quyết slogan đặt ở đâu (đề xuất: bìa slide và chân trang web) | Yến, Kiệt |
| 2 | Đồng ý các quyết định 22–30 ở trên | Cả nhóm |
| 3 | Nếu 18:00 ngày 01/12 bảng vận chuyển chưa chạy: dùng phương án dự phòng (nút "Tôi đã nhận hàng" và "Chưa nhận được hàng", không có vai vận chuyển) | Trí, Kiệt |

## Xem thêm

- Mẫu giao diện bấm thử được: `docs/mockups/van-chuyen-mo-phong.html` (mở bằng trình duyệt; chọn ảnh mẫu P1 hoặc P2, đổi vai, bấm "Giao nhanh", tua đồng hồ).
- Sơ đồ luồng: `docs/luong-he-thong.md`.
