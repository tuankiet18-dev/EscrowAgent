# Prompt và bối cảnh để thiết kế DealMate trên Google Stitch

Cách dùng: dán **mục 1** (prompt tổng) vào Stitch trước, để nó chốt phong cách. Khi ưng, dán từng prompt màn hình ở **mục 3**, mỗi lần một màn. Phần còn lại là thông tin để bạn trả lời khi Stitch hỏi lại. Prompt viết bằng tiếng Anh vì Stitch hiểu tốt hơn; chữ hiển thị trên giao diện giữ **tiếng Việt nguyên văn**.

---

## 1. Prompt tổng (dán đầu tiên)

```
Design a responsive web app (desktop first, must also work at 360px wide) called "DealMate".
Vietnamese UI. It is an escrow service for buying and selling second-hand goods over chat
(Zalo, Facebook Messenger). The buyer's money is held safely until the goods arrive and match
what was promised. Tagline: "Giao dịch an tâm, kết nối xứng tầm."

AUDIENCE: ordinary Vietnamese people aged 20-45 who buy phones, laptops, sneakers on social media
and fear being scammed. Also judges of a fintech contest who will look at it for 3 minutes.
It must feel like a trustworthy, calm, real fintech product, not a tech demo.

VISUAL DIRECTION - IMPORTANT, read carefully:
- It must NOT look AI-generated or "startup template". Avoid completely: purple/blue-to-pink
  gradients, glowing neon edges, glassmorphism/frosted cards, floating 3D objects or coins,
  blurred color blobs, dark navy hero with glowing accents, generic shield/lock icons as decoration,
  emoji, stock-illustration people, rainbow badges.
- Instead: warm, human, editorial, confident. Think of a well-designed paper receipt / ledger /
  bank statement and a good Vietnamese consumer app. Flat solid colors, real hierarchy through
  typography and whitespace, thin 1px borders, restrained shadows (almost none).
- Background: warm off-white (#FAF7F2) with white cards. One deep ink color for text and key
  surfaces (#1B1F2A). One strong accent: coral red-pink (#E8445A) used sparingly for the primary
  action and the final result stamp. A calm green (#1F8A5B) ONLY for "money is safely held /
  success". Amber (#D98E04) ONLY for anything simulated. Do NOT use MoMo's magenta (#A50064) or
  any MoMo, GHN, GHTK logo/color/name.
- Typography: a distinctive but very legible sans with full Vietnamese diacritics support
  (e.g. Be Vietnam Pro, or Bricolage Grotesque / Manrope for headings). Big confident headings,
  numbers in tabular monospace-style figures. Body 16px minimum.
- Shape: moderately rounded (10-14px), consistent. Generous spacing. Icons: simple 1.5px line icons,
  used only where they carry meaning.
- Motion hints (describe as static states): the money moves buyer -> escrow -> seller as a
  clear linear "rail" with three labeled stops, not a decorative animation.
- Signature element: a "receipt" style summary card with a dashed tear line and a rubber-stamp
  result ("ĐÃ NHẢ TIỀN", "ĐÃ HOÀN TIỀN", "ĐÃ HỦY") tilted -6 degrees, in a single flat color.

MANDATORY LABELS (legal/honesty, must be visible, never hidden):
- Every screen that shows money carries a clear amber label: "VÍ DEMO – tiền mô phỏng, không phải tiền thật".
- Shipping status screens are labeled "mô phỏng" in an amber pill.

IT IS A REAL PRODUCT, NOT A DEMO: two real people use it on two devices. The buyer creates a deal and
sends an invite link to the seller; each person only sees their own side (no role switch for normal users).
Keep ONE persistent amber strip "Ví Demo: tiền mô phỏng, không phải tiền thật" on screens that show money,
but otherwise design it like a finished consumer fintech app. Scenario presets ("Giao đúng hàng" etc.) are
only a small "Thử nhanh" section, not the hero. A hidden judge mode (?judge=1) adds the role switch,
simulated clock and "Tua nhanh +24 giờ"; do NOT design these into the normal UI.

LAYOUT: top bar with logo wordmark "DealMate", a small badge showing which side you are
("Bạn là bên mua" / "Bạn là bên bán"), a notification bell, and a "Giao dịch" list link. Below it a 5-step progress bar:
1 Dán chat, 2 Hai bên xác nhận, 3 Khóa tiền, 4 Giao và kiểm hàng, 5 Kết quả.
Main column on the left, a sticky side column on the right (Ví Demo money rail, shipment tracking,
timeline). On mobile the side column goes below.

Start by designing the HOME / START screen and a design-system sheet (colors, type scale, buttons,
badges, cards, inputs, the stamp). I will ask for the other screens one at a time.
```

---

## 2. Thông tin sản phẩm để trả lời khi Stitch hỏi

**Sản phẩm là gì.** Dán đoạn chat mua bán, AI lập bảng cam kết (tên máy, giá, pin tối thiểu, IMEI…), hai bên xác nhận, tiền bị khóa trong **Ví Demo** (mô phỏng). Hàng giao xong, bên mua chụp ảnh kiểm hàng, AI chỉ **đọc** giá trị trong ảnh, **code mới so sánh** với cam kết rồi nhả hoặc giữ tiền. Không đạt thì mở tranh chấp, trả hàng, hoàn tiền.

**Nguyên tắc phải thể hiện trên giao diện (đây là điểm bán):**
- "AI chỉ đọc và viết. Việc so sánh và chuyển tiền do hệ thống làm."
- Không chắc thì tiền được giữ, không tự nhả.
- Tiền chỉ nằm ở một trong ba chỗ: ví bên mua, két giữ hộ, ví bên bán. Luôn nhìn thấy số dư cả ba.
- Hàng đang trên đường thì **không có đồng hồ nào chạy**.

**Ba vai (công tắc ở đầu trang, một người bấm đóng cả hai bên):** Bên mua, Bên bán, Vận chuyển (mô phỏng). Vai vận chuyển là bảng có vài nút giả lập tín hiệu của đơn vị vận chuyển, viền nét đứt màu hổ phách.

**Ba kịch bản mẫu ở màn hình đầu:**
1. Giao đúng hàng: máy đúng cam kết, tiền được nhả cho bên bán.
2. Giao sai pin / IMEI: máy lệch cam kết, tranh chấp, trả hàng, hoàn tiền.
3. Bên bán từ chối ký quỹ: bên bán đòi chuyển khoản trước, giao dịch bị hủy.

**Dữ liệu mẫu dùng cho mọi màn hình (kịch bản 1 và 2):**
- Sản phẩm: iPhone 15 Pro 256GB, titan tự nhiên. Giá **15.000.000đ**, phí 0đ (bản demo). Hạn giao 2 ngày.
- Số dư ban đầu: bên mua **50.000.000đ**, giữ hộ 0đ, bên bán 0đ. Sau khi khóa: 35.000.000đ / 15.000.000đ / 0đ.
- Mã xác thực của giao dịch: **4821** (bên bán viết lên giấy đặt cạnh gói hàng rồi chụp).
- Bảng cam kết: Tên máy iPhone 15 Pro; Dung lượng 256GB; Pin tối thiểu 90%; IMEI đuôi 8842; Màu Titan tự nhiên; Tình trạng khung "Khung không trầy".
- Kịch bản 2: máy giao có pin 81%, IMEI đuôi 8824 (không đạt hai mục).
- Vận đơn: VD-48213 (chiều đi), VD-50927 (chiều trả). Mốc: Chờ lấy, Đã lấy, Đang giao, Đã giao.
- Kịch bản 3: iPhone 13 128GB, 6.000.000đ, bên bán nhắn "chuyển khoản thẳng luôn cho nhanh".

**Huy hiệu mức tiêu chí:** "Đọc được bằng chữ" (code chấm), "Cần nhìn" (bên mua tự xác nhận), mức 3 (chỉ ghi nhận).

---

## 3. Prompt từng màn hình (dán lần lượt, sau khi chốt phong cách)

**Màn 0: Mời bên bán (mới, bản dùng thật)**
```
Design the screen shown to the buyer right after creating a deal: "Gửi link cho bên bán" with a read-only link field and a "Sao chép link" button, optional QR code, a status line "Chờ bên bán mở link" that turns into "Bên bán đã vào" with a small dot, and a preview of the commitment table underneath. Also design the seller's first screen when they open the link: who invited them, the deal summary (product, price) and the commitment table with "Xác nhận" / "Từ chối".
```

**Màn 1: Start / Home**
```
Design the START screen of DealMate. Left/top: a confident headline "Mua bán qua chat? Giữ tiền có điều kiện, kiểm tra hàng theo cam kết." and subtitle "Mua bán trên chat, tiền được giữ hộ đến khi nhận đúng hàng." Three short proof points as plain text with small markers: "AI đọc chat và ảnh", "Tiền giữ hộ đến khi đủ điều kiện", "Hệ thống so sánh, không phải AI". A clean "how it works" strip of 3 steps (Dán chat → Hai bên xác nhận, tiền được giữ → Nhận hàng đúng thì tiền mới chuyển). The large textarea is the main action. Put the three scenarios ("Giao đúng hàng", "Giao sai pin / IMEI", "Bên bán từ chối ký quỹ") in a small secondary "Thử nhanh" row at the bottom, not as the hero. Textarea: "Đoạn chat mua bán (tối đa 6.000 ký tự)" with placeholder "Dán đoạn chat Zalo hoặc Facebook vào đây" and a coral primary button "Lập hợp đồng ký quỹ". Footer note about simulation. No hero illustration of coins or 3D; use a real-looking mock chat bubble snippet and a small receipt preview instead.
```

**Màn 2: Bảng cam kết (hai bên xác nhận)**
```
Design step 2 "Hai bên xác nhận": a commitment table "Bảng cam kết" showing product, price, and 6 terms (Tên máy, Dung lượng, Pin tối thiểu (%), IMEI đuôi, Màu, Tình trạng khung). Each row has a small tier badge: "Đọc được bằng chữ" (green outline), "Cần nhìn" (amber outline). A warning notice for missing info ("Chưa nói tình trạng màn hình"). Buttons: "Sửa bảng" (secondary), "Xác nhận và gửi cho bên bán" (primary), and for the seller view "Xác nhận" and "Từ chối". Show both parties' confirmation state as two avatars/ticks ("Bên mua đã xác nhận", "Chờ bên bán"). Document-like layout, like a contract.
```

**Màn 3: Khóa tiền**
```
Design step 3 "Khóa tiền": a card explaining that 15.000.000đ will be moved from the buyer's Ví Demo into escrow, with a clear before/after of the three balances, and a primary button "Khóa 15.000.000đ vào ký quỹ". Include the amber label "VÍ DEMO – tiền mô phỏng, không phải tiền thật".
```

**Màn 4: Giao và kiểm hàng (nhiều trạng thái, thiết kế cả chuỗi)**
```
Design these states of step 4 as separate frames:
(a) Seller "Gửi hàng": shows the secret code 4821 large in a monospace font on a paper tag, two photo slots ("Ảnh gói hàng có mã xác thực", "Ảnh mã định danh (không bắt buộc)"), button "Gửi hàng và tạo vận đơn", small link "Dùng ảnh mẫu".
(b) Buyer waiting: "Chờ lấy hàng" / "Hàng đang trên đường" with the shipment tracker (4 stops) and note "Tiền vẫn được giữ hộ", buttons "Tôi đã nhận hàng" and "Chưa nhận được hàng".
(c) Carrier simulator panel, dashed amber border, banner "Bảng mô phỏng – thay cho tín hiệu của đơn vị vận chuyển", buttons "Đã lấy hàng", "Đang giao", "Giao thành công", "Giao nhanh", and an incidents menu (Giao thất bại, Thất lạc, Hư hỏng).
(d) Inspection "Kiểm hàng": countdown "Còn lại để kiểm 23 giờ", photo upload for buyer (up to 4 photos + unboxing photo with the code), list of terms each with "Đọc được: 81" vs "cam kết 90" and a result chip Đạt / Không đạt, plus a "Cổng nhả tiền khi hết 24 giờ" checklist with 4 items. Failing items are shown in coral.
```

**Màn 5: Tranh chấp, giảm giá, trả hàng**
```
Design: (a) Seller response to a dispute with three options: "Nhận lại hàng và hoàn tiền", "Không đồng ý, nhờ người xử lý", and "Đề nghị giảm giá" with an amount input. (b) Buyer's discount offer card: "Bên bán đề nghị trả lại 2.000.000đ và bạn giữ hàng", buttons "Đồng ý, giữ hàng" / "Từ chối", with a note that silence for 24h counts as accept. (c) Return flow: "Tạo vận đơn trả", return shipment tracker, then seller "Nhận lại hàng trả" with two steps "1. Mã định danh – Đúng mã định danh" and "2. Tình trạng hàng" (Đúng như lúc gửi / Có hư hỏng thêm) and "Xác nhận". (d) Arbiter card with reason textarea and buttons "Hoàn tiền", "Nhả tiền cho bên bán", "Chia tiền".
```

**Màn 6: Kết quả (màn quan trọng nhất cho video)**
```
Design step 5 "Kết quả" as a receipt: a white paper card with dashed tear edges, title "Đã chuyển tiền cho bên bán", the three final balances (35.000.000đ / 0đ / 15.000.000đ) as a ledger table, the timeline of events beneath, and a tilted flat stamp "ĐÃ NHẢ TIỀN" (also create variants "ĐÃ HOÀN TIỀN" and "ĐÃ HỦY"). Button "Giao dịch mới". Keep it flat, calm, trustworthy. No confetti.
```

**Cột bên phải (dùng chung):**
```
Design the sticky right column: (1) "Ví Demo" money rail: three labeled stops Bên mua / Đang giữ hộ / Bên bán connected by a plain line, with amounts under each, the middle stop highlighted green when money is held; amber label "VÍ DEMO – tiền mô phỏng, không phải tiền thật". (2) "Theo dõi vận đơn" card with waybill code, 4-stop tracker, history list with amber "mô phỏng" pills. (3) "Dòng thời gian" vertical timeline with timestamps and actor ("Bên mua", "Bên bán", "Hệ thống").
```

---

## 4. Lấy kết quả từ Stitch về repo

- Trong Stitch chọn **Export → Copy as code (HTML/Tailwind)** hoặc xuất **Figma**, và xuất ảnh chụp từng màn.
- Gửi cho tôi **ảnh chụp từng màn + đoạn mã** (hoặc dán link). Tôi chuyển sang các thành phần React hiện có (`ui.tsx`, `globals.css`, `Steps*.tsx`, `Aside.tsx`), **giữ nguyên toàn bộ chữ, vai và logic**, nên test không vỡ.
- Hiệu ứng chuyển động (hạt tiền chạy, con dấu) tôi thêm sau bằng CSS, nhẹ và tiết chế; hero 3D tôi **gỡ** nếu bạn không muốn.

## 5. Điều giữ cố định dù thiết kế thế nào

- Mọi chữ trên nút, tiêu đề, nhãn tab giữ nguyên (test tìm theo chữ).
- Nhãn "VÍ DEMO" và "mô phỏng" luôn hiện.
- Không logo, tên, màu của MoMo, GHN, GHTK.
- 360px không tràn ngang; chữ tối thiểu 16px; độ tương phản tối thiểu 4.5:1.
