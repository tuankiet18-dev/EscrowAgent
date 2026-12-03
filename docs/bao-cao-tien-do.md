# Báo cáo tiến độ DealMate

**Cập nhật 11:06 ngày 01/12/2026.** Freeze tính năng: **12:00 ngày 02/12** (còn khoảng 25 giờ). Hạn nộp: **20:00 ngày 03/12**. Chung kết: 11/12 (nếu vào Top 5).

## 0. Cập nhật tối 02/12/2026 (các bảng bên dưới là tình hình sáng 01/12)

- Bản nộp chạy ở **https://dealmate-escrow.vercel.app**, bốn tài khoản dùng thử công khai, một link duy nhất cho giám khảo.
- Đã gộp vào `main`: giao diện sản phẩm mới của Trí, ví riêng từng bên, danh sách giao dịch nhanh hơn, trang tạo giao dịch riêng, chuông thông báo, nút chat mẫu (AI đọc chat thật, ảnh mẫu), bỏ dải "VÍ DEMO" và ô mã vận hành, sửa tua giờ, sửa các lỗi trong `docs/bao-cao-kiem-thu-02-12.md`.
- Hướng dẫn giám khảo: `docs/huong-dan-giam-khao.pdf` (một trang A4, đã xong); nguồn `docs/huong-dan-giam-khao.html`.
- **Còn lại trước 20:00 ngày 03/12:** dọn giao dịch thử của `mua@` và `ban@`, gói zip nộp bài (không `.env*`, `node_modules`, `.next`, `.docx`), ảnh chụp dự phòng, slide và video (Yến).

## 1. Tình hình một câu

Phần lõi nghiệp vụ và máy chủ đã chạy đúng ba kịch bản. Giao diện hai người dùng đã làm xong và đã ghép với máy chủ mới của Trí ở mức kiểm thử tự động. **Còn thiếu ba việc nền tảng (đẩy mã, áp migration, đặt khóa trên Vercel) và một rủi ro lớn (AI thật chưa chạy thử trên bản deploy)**; sau đó là kiểm cuối và gói nộp.

## 2. Đã xong

| Hạng mục | Trạng thái | Ở đâu |
|---|---|---|
| Spec, plan, phân công, tài liệu nghiệp vụ cho Yến | Xong, đã cập nhật chữ giao diện (mục 4.3) | `main` |
| Máy trạng thái, sổ cái chống lặp, so sánh tiêu chí, ba kịch bản P1 P2 P3, vận chuyển mô phỏng qua một cửa webhook | Xong, chạy trên Vercel và Neon | `main` |
| Tải ảnh thật (nén ở trình duyệt, multipart), AI đọc chat, đọc ảnh, tóm tắt khiếu nại | Máy chủ xong (Trí), chưa đo chất lượng thật | PR #24 |
| Trang chủ, trang giao dịch theo link riêng từng bên, danh sách giao dịch, màn hệ thống bên ngoài | Xong | `main` (PR #25) |
| Máy chủ hai người dùng: token theo giao dịch, vai suy từ token, ví theo giao dịch, quyền nhân viên | Xong, 226 test của Trí | PR #24 (draft) |
| Giao diện mới "DealMate làm chứng trong cuộc trò chuyện" (xám lạnh, khung chat, bỏ hai bàn tay) | Xong, chạy thử trên máy | nhánh của Kiệt, chưa đẩy |
| Ghép giao diện với máy chủ của Trí: bảng `deal_access` và migration, Bearer, bỏ `role`, `join`, đổi link mời, mã nhân viên, chụp lại ảnh, hồ sơ nhân viên, lời nhắc | Xong, **240 test xanh**, có test chạy P1 trọn vẹn bằng hai danh tính trên máy chủ thật | nhánh của Kiệt, chưa đẩy |
| Lối tắt demo (từ 02/12 bật sẵn, `?judge=0` để ẩn); kịch bản demo viết lại theo bốn bên | Xong | `docs/kich-ban-demo.md` |

## 3. Còn lại, theo thứ tự

### A. Phải xong trước freeze (02/12 12:00)

| # | Việc | Ai | Điều kiện | Ước lượng |
|---|---|---|---|---|
| 1 | Đẩy nhánh `kiet-integrate-links` lên GitHub, mở PR vào nhánh của Trí, Trí duyệt, merge PR #24 vào `main` | Kiệt, Trí | Kiệt đồng ý đẩy | 1 giờ |
| 2 | Áp migration lên Neon (`npm run db:migrate`) | Kiệt | **Cần Kiệt cho phép và chỉ cơ sở dữ liệu** | 5 phút |
| 3 | Đặt `STAFF_KEY` (chuỗi dài ngẫu nhiên) trên Vercel, redeploy | Kiệt | Kiệt tự đặt, không dán vào chat | 10 phút |
| 4 | Thử P1, P2, P3 bằng **hai thiết bị khác nhau** trên bản deploy (điều kiện merge của Trí) | Kiệt, Trí | Sau 1, 2, 3 | 1 giờ |
| 5 | **Đặt khóa OpenAI và ngân sách** trên Vercel, thử một đoạn chat thật và ảnh tự chụp | Trí, Kiệt | Khóa và ngân sách của Yến, nhóm | 1 đến 2 giờ |
| 6 | Sửa các lỗi phát sinh khi thử thật (đặc biệt cổng AI, thời gian chờ, 4,5 MB ảnh trên Vercel) | Trí (máy chủ), Kiệt (giao diện) | Sau 4 và 5 | linh hoạt |

### B. Sau khi merge, trước khi nộp (03/12 20:00)

| # | Việc | Ai |
|---|---|---|
| 7 | `npm run smoke -- <link>` trên bản deploy: P1, P2, P3 đúng | Trí |
| 8 | Thử trên điện thoại thật (360px), làm nóng bản deploy, đo khởi động nguội | Kiệt |
| 9 | Rà bảo mật: không có khóa trong git, không biến `NEXT_PUBLIC_` chứa bí mật, header an toàn, log không chứa chat hay ảnh | Kiệt, Trí |
| 10 | README hoàn chỉnh: cách chạy, công nghệ, danh sách thư viện và **công cụ AI đã dùng** (Claude Code, Codex), mô hình OpenAI chạy trong sản phẩm, nguồn dữ liệu mô phỏng, **ghi chú ảnh được gửi tới mô hình mà chưa che nội dung trong ảnh** | Kiệt |
| 11 | Gói nộp: file zip mã nguồn (không `.env`, `node_modules`, `.next`, `.docx`), bản chụp màn hình dự phòng | Kiệt |
| 12 | **Phần của Yến:** hướng dẫn một trang A4 (một link công khai, bốn tài khoản dùng thử; Kiệt đã làm bản `docs/huong-dan-giam-khao.pdf`), slide tối đa 10 trang, video tối đa 3 phút (quay hai thiết bị cạnh nhau), ba đoạn chat mẫu, tra trùng nhãn hiệu DealMate, 25 ca kiểm thử chất lượng AI | Yến |
| 13 | Nộp trước 20:00 qua nền tảng techday.momo.vn, chụp màn hình xác nhận | Kiệt (trưởng nhóm) |

### C. Làm nếu còn thời gian, không chặn việc nộp

- Thiết kế lại riêng `/mo-phong` và `/giao-dich` (hiện chỉ đổi màu và phông theo token chung).
- Biên bản giao dịch để in hoặc tải ở màn kết quả.
- Đo chất lượng AI trên dữ liệu thật của Yến, ghi số liệu vào slide.
- Link dự phòng chạy chế độ mock (chạy được trong một trình duyệt, không cần máy chủ hay AI) nếu máy chủ hoặc AI lỗi đúng lúc chấm. **Chờ quyết định của nhóm.**

## 4. Rủi ro, theo mức độ

| Rủi ro | Mức | Cách giảm |
|---|---|---|
| **AI thật chưa từng chạy trên bản deploy**, có thể lỗi khóa, ngân sách, thời gian chờ 60 giây, ảnh vượt giới hạn | **Cao** | Làm việc 5 sớm nhất có thể; giao dịch mẫu vẫn chạy trọn khi AI tắt; ghi rõ trong hướng dẫn |
| Migration hoặc `STAFF_KEY` quên làm, làm máy chủ mới không chạy hoặc luồng dừng ở bước vận chuyển | Cao | Checklist mục A; làm việc 2 và 3 ngay sau khi đồng ý |
| Hai người cùng sửa một phần (giao diện và máy chủ) làm xung đột khi merge | Trung bình | Nhánh của Kiệt dựng trên nhánh của Trí, đã gộp thử không xung đột |
| Giám khảo chỉ có một trình duyệt | Thấp | Hai tab cùng trình duyệt vẫn chạy; luồng chính ưu tiên hai thiết bị |
| Hết hạn: tiền hay trạng thái sai vì tua giờ | Thấp | Đã kiểm trong test của Trí; giờ thật mặc định |

## 5. Việc đang chờ riêng Kiệt

1. Cho phép **đẩy nhánh** và mở PR.
2. Cho phép **áp migration** lên Neon và chọn cơ sở dữ liệu.
3. Tự đặt `STAFF_KEY` và `OPENAI_API_KEY` trên Vercel.
4. Quyết định có làm **link dự phòng mock** không.
5. Báo Yến phần việc mục B12 và hạn (gói nộp cần xong chiều 03/12).

## 6. Lịch gợi ý từ giờ tới hạn nộp

| Mốc | Việc |
|---|---|
| Chiều 01/12 | Đẩy mã, merge #24, migration, `STAFF_KEY`, khóa OpenAI, thử thật hai thiết bị |
| Tối 01/12 | Sửa lỗi phát sinh, smoke trên bản deploy, thử điện thoại |
| Sáng 02/12 (trước 12:00) | **Freeze.** Chỉ sửa lỗi, không thêm tính năng. Chốt link dự phòng nếu có |
| Chiều đến tối 02/12 | README, gói nộp, video (quay hai thiết bị), slide, hướng dẫn một trang |
| 03/12 | Rà lần cuối, **nộp trước 20:00** |
