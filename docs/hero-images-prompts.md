# Ảnh cho hero DealMate: cần tạo gì và prompt

Hero là **sân khấu 2.5D**: vài vật thể siêu thực đặt thành lớp, mỗi lớp lắc lư nhẹ và nghiêng theo chuột (xem [thiet-ke-fe.md](thiet-ke-fe.md) mục 4). Vì vậy mỗi vật thể là **một ảnh riêng, nền trong suốt**, cùng góc máy và cùng ánh sáng để ghép lại trông như một cảnh.

Lấy ý tưởng hai bàn tay trao đồ từ mẫu SafePocket, **nhưng ảnh do mình tự tạo**, không dùng lại ảnh của tác giả.

## Cách tạo

- **Ưu tiên ChatGPT** (tạo ảnh) vì xuất được **PNG nền trong suốt**: thêm câu "transparent background, PNG" (đã có trong prompt).
- Dùng **Gemini** thì không có nền trong suốt: thay câu cuối bằng "on a perfectly flat solid magenta background (#FF00FF), no shadow on the background", tôi sẽ tách nền.
- Tạo **tất cả trong cùng một cuộc hội thoại**: dán "Bộ quy tắc chung" trước, rồi lần lượt từng ảnh, để ánh sáng và góc máy đồng bộ.
- Mỗi ảnh tạo 2 đến 4 lần, **chọn ảnh có đúng năm ngón mỗi tay, móng và khớp tự nhiên**, không méo.
- Đặt tệp vào `D:\Documents\code\momo-tech-day\escrow-app\public\images\` đúng tên dưới đây rồi báo tôi.

## Bộ quy tắc chung (dán đầu tiên)

```
I will ask you for several separate photorealistic images that will be layered together on a website
hero, so they MUST share exactly the same style:
- Photorealistic product/commercial photography, shot on a full-frame camera, 85mm lens, f/8,
  sharp focus, natural detail (skin pores, fabric, paper fibres, brushed metal), no CGI or cartoon look.
- Camera: eye level, very slightly from above, three-quarter front view.
- Lighting: soft large key light from the upper LEFT, gentle fill from the right, soft natural shadows
  on the object itself only. Neutral-cool colour temperature (around 5600K), subtle, premium mood that
  suits a dark navy blue (#071426) website background.
- Each image shows ONE subject only, fully inside the frame with a small margin, nothing cropped.
- No text, no letters, no numbers, no logos, no brand marks, no watermark, no faces.
- Transparent background, PNG.
Reply "ok" and wait for my first request.
```

## Ảnh 1 (bắt buộc): `hand-left.png`, tay trái cầm điện thoại

```
Image 1: a realistic adult human LEFT hand and part of the forearm, entering from the left side of the
frame and reaching to the right, holding a modern generic smartphone (thin aluminium frame, rounded
corners, black glass back facing away, screen facing the viewer and turned OFF / dark glossy glass, no
logo, no camera brand). Relaxed natural grip, exactly five fingers, neat short nails, neutral light
skin tone, plain dark navy sleeve cuff at the wrist. Photorealistic, same style rules, transparent
background, PNG, landscape 3:2.
```

## Ảnh 2 (bắt buộc): `hand-right.png`, tay phải ngửa cầm xấp tiền

```
Image 2: a realistic adult human RIGHT hand and part of the forearm, entering from the right side of
the frame and reaching to the left, palm facing up, offering a neat stack of generic banknotes held
with a paper band. The banknotes are plain, softly coloured (pale blue-grey and cream), with NO
national emblems, NO portraits, NO numbers, NO text, NO currency symbols. Exactly five fingers,
natural pose, same skin tone as the previous hand, plain dark navy sleeve cuff. Photorealistic,
same style rules, transparent background, PNG, landscape 3:2.
```

Mẹo: nếu hai tay khác ánh sáng hoặc khác màu da, yêu cầu: "Create one image with BOTH hands from Image 1 and Image 2 almost touching in the middle, same style, transparent background, landscape 2:1" (đặt tên `hands-both.png`). Tôi có thể dùng ảnh đôi này thay hai ảnh lẻ.

## Ảnh 3 (bắt buộc): `vault.png`, két sắt

```
Image 3: a compact modern steel safe (home or office safe, about 40 cm tall), three-quarter front view,
door closed, dark graphite brushed-steel body with subtle edge highlights, a round silver combination
dial and a short chrome handle on the door, visible solid hinges, small rubber feet. Clean, premium,
realistic materials. No logo, no text, no numbers on the dial labels. Photorealistic, same style rules,
transparent background, PNG, square 1:1.
```

## Ảnh 4 (tùy chọn): `og.png`, ảnh khi dán link vào Zalo hoặc Facebook

```
A 1200x630 landscape image on a solid dark navy background (#071426): the two hands from Image 1 and
Image 2 almost touching in the right half, the safe from Image 3 softly out of focus behind them,
the whole left half left empty for a headline. Photorealistic, same lighting, no text, no logos.
```

## Kiểm tra trước khi gửi

- [ ] Nền trong suốt thật (hoặc nền đỏ tím thuần nếu dùng Gemini).
- [ ] Mỗi tay đúng năm ngón, không có ngón thừa, khớp tự nhiên.
- [ ] Không chữ, số, logo trên điện thoại, tiền, két.
- [ ] Ánh sáng từ trên bên trái ở cả ba ảnh.
- [ ] Tiền không giống tiền thật của nước nào.
