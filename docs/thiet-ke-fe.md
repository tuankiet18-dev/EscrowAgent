# Thiết kế giao diện DealMate

> **Bản v4 (01/12, thay các bản trước): "DealMate làm chứng trong cuộc trò chuyện".** Các bản "giấy kem, chữ có chân, gạch chân đỏ, nhãn viết hoa" bị bỏ vì trùng đúng các dấu hiệu quen của trang do AI dựng. Hướng mới lấy từ đúng chỗ người dùng đang mua bán: ứng dụng chat.
>
> - **Màu:** nền xám lạnh `#E9EDF3`, nền thẻ trắng, mực `#0E1726`, xanh coban `#2F5BEA` chỉ cho hành động của bạn, xanh mint `#1FBF8F` chỉ cho tiền đang được giữ, đỏ `#E5484D` cho vấn đề, hổ phách cho mọi thứ mô phỏng.
> - **Chữ:** Bricolage Grotesque cho tiêu đề, Be Vietnam Pro cho nội dung. Không chữ có chân, không nhãn viết hoa phía trên tiêu đề, không nhấn một cụm từ trong tiêu đề.
> - **Ý tưởng:** DealMate là người thứ ba làm chứng. Hero có khung chat mẫu (hai người chốt giá, DealMate chen vào). Trong trang giao dịch, "Diễn biến giao dịch" là cuộc trò chuyện: việc của bạn bên phải (xanh), việc của bên kia bên trái (trắng), DealMate ở giữa (mực).
> - **Ảnh:** bỏ hai bàn tay, giữ ảnh két cho mục "Mỗi bước đều rõ".
> - Phần dưới đây là các bản cũ, giữ để tham khảo.


Bản này thay bản trước. Chốt sau buổi trao đổi với Kiệt đêm 30/11. Lập bằng bộ `ui-ux-pro-max` (mẫu trang, màu, chữ, chuyển động) và các quyết định ghi ở mục 0.

Đọc kèm: [ban-dung-that.md](ban-dung-that.md) (luồng hai người dùng), [hero-images-prompts.md](hero-images-prompts.md) (ảnh cần tạo cho hero).

## 0. Quyết định đã chốt

| # | Quyết định | Lý do |
|---|---|---|
| 1 | **Màu chủ đạo: xanh navy** (mục 2). Bỏ xanh lục | Kiệt hỏi màu thể hiện sự tin tưởng. Navy là màu tin cậy kinh điển của ngân hàng, ví, thẻ. Xanh lục trước đó là tôi tự suy từ mẫu SafePocket, không phải Kiệt yêu cầu |
| 2 | Không dùng logo, tên, màu MoMo, GHN, GHTK. Hồng san hô chỉ làm điểm nhấn nhỏ (hợp slide hồng của Yến, khác magenta MoMo) | Spec quyết định 8 |
| 3 | **Hero 2.5D bằng ảnh siêu thực tách lớp**, lắc lư nhẹ và nghiêng theo chuột. **Không** cảnh 3D theo cuộn, **không** three.js ở landing | Kiệt chọn. Mô hình 3D miễn phí đẹp rất hiếm, bàn tay thật miễn phí gần như không có; ảnh siêu thực đạt độ thật cao nhất |
| 4 | Có **hai bàn tay** trao đồ (ảnh do Kiệt tạo bằng ChatGPT hoặc Gemini) | Kiệt muốn, theo ý tưởng mẫu SafePocket. Học ý tưởng, không sao chép ảnh của tác giả |
| 5 | Sản phẩm dùng thật cho hai người dùng; tiền và vận chuyển mô phỏng; nhãn "Ví Demo" luôn hiện | ban-dung-that.md |
| 6 | Trang chủ ở `/`, ứng dụng ở `/app` | Đề xuất được Kiệt giao quyền chọn |
| 7 | Tránh "nhìn AI": không gradient xanh-tím, không hào quang, không hạt lấp lánh, không kính mờ làm thẻ chính, không emoji | Phản hồi của Kiệt về bản trước |
| 8 | Mọi chữ trên nút, tiêu đề, nhãn vai trong ứng dụng giữ nguyên (test tìm theo chữ) | AGENTS.md |

## 1. Vì sao bản trước nhìn như đồ chơi, và bản này sửa thế nào

| Nguyên nhân | Cách sửa |
|---|---|
| Vật thể dựng từ hộp, trụ trơn, không chi tiết | Dùng **ảnh siêu thực** của vật thể thật (tay, điện thoại, tiền, két) |
| Màu phẳng, không phản chiếu, không bóng thật | Ảnh đã có ánh sáng, bóng, chất liệu thật; trên trang chỉ thêm bóng đổ mềm dưới mỗi lớp |
| Cả cảnh ám một màu (xanh lục) | Nền navy trung tính, vật thể giữ màu thật |
| Chuyển động nhanh, nảy | Lắc lư chậm 6 đến 9 giây một chu kỳ, biên độ nhỏ, không nảy |

## 2. Hệ thiết kế

### 2.1 Màu

| Token | Hex | Dùng cho |
|---|---|---|
| `navy-950` | #071426 | Nền hero, chân trang |
| `navy-900` | #0B1F3A | Thanh trên của ứng dụng, khối tối |
| `navy-800` | #132C52 | Mặt nổi trên nền tối |
| `blue-600` | #1E56C8 | **Nút chính**, liên kết, bước đang chạy |
| `blue-700` | #1847A8 | Nút chính khi di chuột |
| `blue-50` | #EEF3FC | Nền thông báo, huy hiệu |
| `mist-50` | #F6F7FA | Nền trang trong ứng dụng |
| `line` | #E3E7EE | Viền mảnh |
| `ink` | #0F172A | Chữ chính trên nền sáng |
| `ink-soft` | #475569 | Chữ phụ |
| `held-500` | #16A36A | **Chỉ** trạng thái tiền đã được giữ, dấu tích hoàn thành |
| `coral-500` | #F2506A | Điểm nhấn hiếm: nút "Lập hợp đồng ký quỹ" ở hero, con dấu kết quả |
| `amber-600` | #D98E04 | Mọi thứ mô phỏng (Ví Demo, vận chuyển) |
| `danger-600` | #DC2626 | Lỗi, tiêu chí không đạt |

Quy tắc: mỗi màn hình tối đa một vùng coral; xanh lá chỉ cho "tiền đang được giữ an toàn"; amber chỉ cho nhãn mô phỏng. Tương phản chữ tối thiểu 4,5:1 (chữ trắng trên navy và blue-600 đạt; không đặt chữ xanh lá hay amber nhạt trên nền trắng).

### 2.2 Chữ

Be Vietnam Pro (đủ dấu tiếng Việt) cho tiêu đề 700 và 800, thân 400 và 500, tối thiểu 16px, dòng 1,5. JetBrains Mono cho số tiền, mã 4821, mã vận đơn. Tiêu đề hero clamp 40px đến 68px.

### 2.3 Hình khối

Bo góc 12px thẻ, 10px nút và ô nhập. Bóng gần như không dùng, thay bằng viền `line`. Biểu tượng lucide nét 1,5, chỉ khi mang nghĩa. Nút cao tối thiểu 44px.

## 3. Trang chủ `/`

Thanh điều hướng dính trên: logo DealMate | Quy trình | Tính năng | Hỏi đáp | Giao dịch của tôi | nút viền "Bắt đầu". Ngay dưới: dải amber mảnh "Ví Demo: tiền mô phỏng, không phải tiền thật".

### 3.1 Hero (nền `navy-950`)

- **Trái (khoảng 50%):** nhãn nhỏ "Ký quỹ cho mua bán trên chat"; tiêu đề "Mua bán qua chat? Giữ tiền có điều kiện, kiểm tra hàng theo cam kết."; phụ đề; **thanh tạo giao dịch**: `Tôi là [Bên mua | Bên bán]` + ô dán chat + nút coral "Lập hợp đồng ký quỹ" + hàng "Thử nhanh" ba kịch bản.
- **Phải (khoảng 50%): sân khấu 2.5D** (mục 4): hai bàn tay trao điện thoại và xấp tiền, két mờ phía sau, cộng hai **thẻ giao diện thật bằng HTML** nổi cạnh (thẻ "Bảng cam kết" có ba dấu tích, thẻ "Đang giữ hộ 15.000.000đ" có nhãn Ví Demo). Ảnh cho cảm xúc, thẻ HTML cho thấy sản phẩm thật.
- Một vệt sáng tròn rất nhẹ phía sau sân khấu (không phải hào quang màu): chỉ để tách vật thể khỏi nền.

### 3.2 Các mục dưới hero (không 3D, không cuộn ghim)

| Mục | Nội dung |
|---|---|
| **Quy trình** (nền `mist-50`) | Năm thẻ ngang khớp thanh 5 bước của ứng dụng: Dán chat, Hai bên xác nhận, Khóa tiền, Giao và kiểm hàng, Kết quả. Mỗi thẻ: số, tên bước, một câu. Hiện dần nhẹ khi cuộn tới (chỉ mờ và trượt 12px) |
| **Tính năng** (nền `navy-900`) | Ba thẻ: AI chỉ đọc và viết · Code so sánh, chuyển tiền · Ví Demo, tiền mô phỏng |
| **Hỏi đáp** (nền `mist-50`) | Năm câu trả lời thẳng về giới hạn (tiền thật? vận chuyển? AI sai? ảnh có lưu? ảnh giả?) |
| **Kêu gọi cuối** (nền `navy-900`) | Lặp thanh tạo giao dịch |
| **Chân trang** | Slogan, ghi chú mô phỏng |

## 4. Sân khấu 2.5D ở hero

### 4.1 Các lớp (từ sau ra trước)

| Lớp | Ảnh | Độ sâu (tỉ lệ thị sai) | Lắc lư | Ghi chú |
|---|---|---|---|---|
| 1 | `vault.webp` két, hơi mờ (blur 2px) | 0,2 | lên xuống 6px, chu kỳ 9s | Tạo chiều sâu, nói "tiền được giữ" |
| 2 | `hand-left.webp` tay trái cầm điện thoại | 0,6 | lên xuống 10px, nghiêng ±1,2°, chu kỳ 7s | Từ mép trái sân khấu vào |
| 3 | `hand-right.webp` tay phải ngửa, cầm xấp tiền | 0,7 | lên xuống 12px, nghiêng ∓1,5°, chu kỳ 7,6s, lệch pha | Từ mép phải vào; hai tay gần chạm nhau ở giữa |
| 4 | Thẻ HTML "Bảng cam kết" | 0,9 | lên xuống 8px, chu kỳ 6s | Chữ thật, sắc nét |
| 5 | Thẻ HTML "Đang giữ hộ 15.000.000đ" | 1,0 | lên xuống 9px, chu kỳ 6,8s | Viền xanh lá khi "đang giữ" |

### 4.2 Chuyển động

- **Lắc lư:** CSS `@keyframes` chỉ dùng `transform` (translate, rotate), `ease-in-out`, lặp vô hạn, mỗi lớp chu kỳ và pha khác nhau để không đồng bộ máy móc.
- **Nghiêng theo chuột (máy tính):** mỗi lớp dịch tối đa `độ sâu × 14px` theo con trỏ, làm mượt bằng nội suy; tắt trên màn cảm ứng.
- **Vào trang:** các lớp hiện dần lần lượt (mờ và trượt 16px, 600ms, lệch 80ms).
- **Giảm chuyển động:** tắt lắc lư và thị sai, hiện tĩnh.
- Tạm dừng khi tab ẩn (CSS animation tự dừng; JS thị sai gỡ khi rời trang).

### 4.3 Kỹ thuật

- Ảnh PNG nền trong suốt do Kiệt tạo, tôi chuyển sang **WebP** (mỗi lớp dưới 180 KB, cạnh dài 1400px), dùng `next/image` với `priority` cho lớp tay (LCP), kích thước cố định để không nhảy bố cục.
- Bóng đổ mềm dưới mỗi lớp bằng `filter: drop-shadow`.
- Nếu ảnh không có nền trong suốt: tạo trên nền **đỏ tím thuần #FF00FF**, tôi tách nền bằng script (khóa màu) trong scratchpad, kiểm tra viền trước khi dùng.
- Chưa có ảnh: sân khấu hiện hai thẻ HTML và khối két vẽ bằng CSS, nên trang vẫn đủ, không chờ ảnh.
- **Gỡ** three.js khỏi trang chủ (gói `three` giữ lại hay gỡ: gỡ nếu không còn dùng ở đâu, giảm cài đặt).

## 5. Bên trong ứng dụng `/app`

Nền `mist-50`, thanh trên `navy-900`. Không 3D, không ảnh lớn.

- **Thanh trên:** logo (về `/`), huy hiệu vai, "Giao dịch của tôi". Chế độ giám khảo `?judge=1` thêm công tắc vai, giờ mô phỏng, "Tua nhanh +24 giờ", "Đặt lại", tab vận chuyển. (Cho tới khi Trí xong token theo giao dịch, vẫn hiện như hiện nay để demo chạy được.)
- **Thanh 5 bước:** bước đang chạy `blue-600`, bước xong `held-500` có dấu tích; di động hiện "Bước 3/5: Khóa tiền".
- **Thẻ nội dung:** nền trắng, viền `line`, tiêu đề lớn, đường kẻ nét đứt giữa các phần, một hành động chính (nút `blue-600` đặc) và tối đa một hành động phụ (viền).
- **Ví Demo (đường ray tiền):** nền `navy-900`, ba trạm Bên mua · Đang giữ hộ · Bên bán; trạm giữa viền xanh lá khi có tiền; chấm vàng chạy đúng chiều khi số dư đổi; nhãn amber "VÍ DEMO · mô phỏng". Không hào quang.
- **Kết quả:** dạng biên lai, đường xé nét đứt, bảng ba số dư, con dấu nghiêng (ĐÃ NHẢ TIỀN, ĐÃ HOÀN TIỀN, ĐÃ HỦY).
- **Màn mời bên bán** (khi có token của Trí): ô link chỉ đọc, "Sao chép link", trạng thái "Chờ bên bán mở link".

## 6. Khả năng tiếp cận và hiệu năng

- Tương phản 4,5:1, vòng focus rõ, bàn phím dùng được, nhãn cho nút biểu tượng, vùng chạm 44px, 360px không tràn ngang.
- Ảnh có `alt` ngắn ("Hai bàn tay trao điện thoại và tiền, minh họa giao dịch được giữ hộ"); lớp trang trí `alt=""`.
- LCP là chữ và thanh tạo ở hero (HTML), ảnh tải song song; tổng ảnh hero dưới 600 KB.
- Mục tiêu Lighthouse mobile trang chủ từ 90.

## 7. Phần đã làm dở trên nhánh `kiet-landing` (chưa commit)

| Giữ | Bỏ |
|---|---|
| Router `/` và `/app`; `HeroForm` (Tôi là + chat + thử nhanh); `Nav`, `Features`, `Faq`, `FinalCta`, `Footer`; `content.ts`; `useDeal` nhận vai chọn ở trang chủ | `Scene.tsx`, `timeline.ts`, phần ghim cuộn trong `Landing.tsx`; token xanh lục (đổi sang navy) |

## 8. Kế hoạch

| Mốc | Việc | Ai |
|---|---|---|
| Ngay | Tạo ảnh theo [hero-images-prompts.md](hero-images-prompts.md), bỏ vào `escrow-app/public/images/` | Kiệt |
| Song song | Đổi token sang navy, dọn landing (bỏ 3D cuộn), mục Quy trình tĩnh, sân khấu hero với thẻ HTML và két CSS tạm | Claude |
| Khi có ảnh | Tách nền nếu cần, WebP, ghép lớp, lắc lư, thị sai | Claude |
| Sau đó | Bên trong ứng dụng theo mục 5, kiểm 360px, giảm chuyển động, Lighthouse, test, PR | Claude |
| 02/12 12:00 | Freeze | |

Rủi ro: ảnh tay do AI tạo có thể sai ngón hoặc lệch ánh sáng giữa hai tay. Cách giảm: tạo hai tay **trong cùng một ảnh** rồi tôi cắt đôi, hoặc tạo nhiều lần và chọn. Nếu đến tối 01/12 chưa có ảnh đạt, hero dùng thẻ HTML và két CSS (vẫn đẹp, không chờ).
