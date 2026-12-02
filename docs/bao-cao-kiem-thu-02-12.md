# Báo cáo kiểm thử luồng và giao diện (02/12)

Phạm vi: chạy `npm run check`, rồi chạy app ở chế độ mock (`NEXT_PUBLIC_API_MODE=mock`, hai tab = hai bên) trên máy. **Chưa test được bản deploy trên Vercel** (bị chặn truy cập từ phiên này) và **chưa test chế độ real** (AI thật, tài khoản, nhân viên thật, webhook thật). Phần real chỉ dựa vào 283 test tự động.

## Đã chạy

| Hạng mục | Kết quả |
|---|---|
| `npm run check` (tsc và vitest, 37 file, 283 test) | Xanh |
| Hàng đúng: tạo, hai bên đồng ý, giữ tiền, gửi hàng, vận chuyển mô phỏng, kiểm hàng, nhận tiền | Chạy trọn. Ví người mua 50 → 35 triệu, người bán 0 → 15 triệu, khoản giữ về 0đ |
| Hàng sai: kiểm hàng lệch, báo hàng không đúng, người bán không đồng ý, nhân viên hoàn tiền, người mua được yêu cầu trả hàng | Chạy đúng, tiền vẫn giữ 15 triệu cho đến khi trả hàng |
| Hai tab đồng bộ trạng thái | Đúng |
| Mobile 375px trang chủ | Không tràn ngang, bố cục ổn |
| Luồng "người bán từ chối", trả hàng, tranh chấp có chia tiền, hết hạn | **Chưa chạy tay**, chỉ có test tự động |

## Lỗi và điểm nên sửa (xếp theo mức quan trọng)

1. **Thiếu ghi chú "tiền mô phỏng" trên giao diện thường (quan trọng nhất).** AGENTS.md và README nói tính chất mô phỏng nằm ở chân trang, trang đăng nhập và hướng dẫn giám khảo. Thực tế: `ProductFooter` (`app/components/product-nav.tsx`) chỉ có logo và "Hỏi đáp"; trang chủ, danh sách, ví, màn giao dịch không có chữ "mô phỏng" nào; trang đăng nhập chỉ ghi khi `judge=1`; FAQ cũng không nhắc. Màn ví hiện "Ví của bạn 35.000.000đ" trông như tiền thật. Nên thêm một dòng ở chân trang, ví dụ "Bản dùng thử: ví và vận chuyển đều mô phỏng, không phải tiền thật, không liên quan MoMo".
2. **README lệch AGENTS.md:** README vẫn viết dải "VÍ DEMO" hiện trong giao diện vận hành, còn AGENTS.md nói đã bỏ ngày 02/12. Sửa README cho khớp.
3. **Chọn "Không đạt" ở hai mục liên tiếp làm mất lựa chọn đầu.** Bấm "Không đạt" cho Màu rồi bấm tiếp "Không đạt" cho Tình trạng khung (chưa lưu lý do) thì form lý do đổi sang mục sau, mục Màu quay về chưa chọn, không có báo gì.
4. **Dòng "Ảnh cho thấy" của Màu lặp câu về khung** ("Khung titan, không thấy vết trầy", "Khung có vài vết trầy nhẹ") và vẫn được tính "Khớp". Nguyên nhân: kịch bản mẫu chỉ có một `mo_ta` dùng chung cho cả hai mục (`lib/client/mock/presets.ts:57` và bản preset phía máy chủ). Nên cho `mo_ta` nhắc cả màu, ví dụ "Màu titan tự nhiên, khung không thấy vết trầy".
5. **Câu "Còn mục chưa đạt: tiền vẫn được giữ…" hiện cả khi chỉ có mục đang chờ người mua xác nhận**, chưa có mục nào bị đánh dấu lệch. Nên đổi thành "Còn mục cần bạn xác nhận".
6. **Nhật ký ghi "Kiểm hàng xong" cho cả lúc người mua báo hàng không đúng.** Nên có nhãn riêng ("Người mua báo hàng không đúng"), và nhật ký của nhân viên hiện "DealMate quyết định: <lý do>" mà không nói quyết định là hoàn tiền, nhả tiền hay chia.
7. **Chữ kỹ thuật còn lại:** huy hiệu "ĐÃ NHẢ TIỀN" (tài liệu `docs/noi-dung-hien-thi.md` đã đề xuất "chuyển tiền cho người bán"), FAQ dùng "mở tranh chấp" trong khi nút là "Báo hàng không đúng", nút nhân viên "Nhả tiền". Câu "Họ mở link, đăng nhập (hoặc không cần)…" ở bước mời người bán đọc vấp.
8. **Nhỏ:** `<title>` giống nhau ở mọi trang trừ đăng nhập; "Dung lượng: Cam kết 256GB, ghi nhận 256" thiếu đơn vị; dòng ví của giao dịch đã xong ghi 0đ nhưng nhãn "Đã thanh toán" (nên hiện 15.000.000đ cho khớp danh sách); trang mô phỏng hiển thị đường dẫn `/api/carrier/webhook` (ổn cho giám khảo, bỏ nếu muốn gọn).

## Kết quả xử lý (Kiệt, tối 02/12)

| # | Việc | Kết quả |
|---|---|---|
| 1 | Thêm ghi chú "tiền mô phỏng" vào giao diện thường | **Không làm**, theo quyết định của Kiệt: giao diện không gắn chữ "demo". Tính chất mô phỏng ghi ở `/mo-phong`, trang đăng nhập (ô tài khoản dùng thử) và hướng dẫn giám khảo. |
| 2 | README lệch AGENTS.md về dải "VÍ DEMO" | Đã sửa README, spec, plan, nghiệp vụ, thiết kế FE, ma trận kiểm thử. |
| 3 | "Không đạt" hai mục liên tiếp mất lựa chọn đầu | Đã sửa: nút của mục khác bị khóa khi đang ghi lý do, có dòng nhắc; có test. |
| 4 | Mô tả ảnh Màu lặp câu về khung | Đã sửa mô tả ở chế độ mock; kịch bản phía máy chủ không có mô tả, giao diện thật hiện "bạn tự xem". |
| 5 | "Còn mục chưa đạt" khi chỉ còn mục chờ xác nhận | Đã sửa: "Còn mục cần bạn xác nhận"; có test. |
| 6 | Nhật ký "Kiểm hàng xong" và "DealMate quyết định" | Đã sửa: máy chủ trả thêm `events[].detail`; nhật ký ghi "Người mua báo hàng không đúng" hay "chấp nhận hàng" và "quyết định hoàn tiền, chuyển tiền cho người bán hay chia tiền"; có test. |
| 7 | Chữ kỹ thuật | Đã đổi "ĐÃ NHẢ TIỀN" thành "ĐÃ CHUYỂN TIỀN", nút "Nhả tiền" thành "Chuyển tiền cho người bán", FAQ và cảnh báo thành "báo hàng không đúng", câu ở bước mời người bán gọn lại. |
| 8 | `<title>`, đơn vị, dòng ví, đường dẫn webhook | Đã sửa cả bốn: tiêu đề riêng mỗi trang, "256GB" và "92%", ví giao dịch đã xong hiện số đã chuyển, trang mô phỏng không còn đường dẫn webhook. |

Sau khi sửa: `npm run check` xanh (291 test). Bản deploy trên Vercel và chế độ real (AI thật) đã được kiểm riêng ở `docs/ghi-chu-test-cho-tri.md`.

## Ghi chú về công cụ

- Chế độ mock lưu danh tính từng tab bằng sessionStorage: mở link mời ở tab đang là người mua sẽ biến tab đó thành người bán. Khi test mock hãy dùng hai tab.
- Mình đã tạo `.claude/launch.json` để chạy thử và đã xóa sau khi xong.
