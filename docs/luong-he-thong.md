# Giữ Hộ: luồng toàn hệ thống

> Vẽ từ `escrow-spec.md` (bản chốt 29/11, cập nhật lần 2: trả hàng và mã định danh). Spec lệch với file này thì spec đúng. GitHub và VS Code đọc được sơ đồ Mermaid trực tiếp.

Mục lục:
1. Kiến trúc tổng thể
2. Hành trình người dùng (5 bước, đổi vai)
3. Máy trạng thái
4. Tạo deal từ chat (AI trích xuất)
5. Gửi hàng và kiểm hàng (AI đọc ảnh, code chấm)
6. Tranh chấp, trả hàng và người xử lý
7. Hết hạn (`settleDue`)
8. Tiền trong Ví Demo (sổ cái)
9. Kịch bản mẫu P1, P2, P3
10. Ai làm phần nào

---

## 1. Kiến trúc tổng thể

```mermaid
flowchart LR
  subgraph B["Trình duyệt (một phiên, cookie sid)"]
    UI["Giao diện Next.js<br/>thanh 5 bước, công tắc vai,<br/>đồng hồ phiên, nút tua +24h"]
    RS["Thu nhỏ ảnh<br/>cạnh dài ≤ 1.600 px"]
  end

  subgraph S["Server Next.js trên Vercel"]
    API["Route API /api/*<br/>kiểm vai, kiểm giới hạn"]
    SET["settleDue<br/>xét hết hạn lười"]
    M["machine.ts<br/>máy trạng thái thuần"]
    T["terms.ts<br/>tierOf + so sánh mức 1"]
    L["ledger.ts<br/>sổ cái chỉ thêm, chống lặp"]
    MASK["maskPii<br/>che SĐT, STK, CCCD, email"]
    AI["lib/ai<br/>extract, readImage, summarize<br/>zod strict"]
    PRE["Kịch bản mẫu P1-P3<br/>kết quả lưu sẵn"]
  end

  DB[("Postgres trên Neon<br/>sessions, deals, evidence,<br/>answers, events, ledger, rate_ip")]
  OAI["OpenAI<br/>gpt-5.4-mini<br/>dự phòng gpt-5.5"]

  UI -->|JSON / multipart| API
  RS --> API
  API --> SET --> M
  API --> M
  M --> L
  API --> T
  API --> MASK --> AI -->|"chat bọc &lt;chat&gt;, ảnh base64"| OAI
  API --> PRE
  M --> DB
  L --> DB
  API --> DB
```

**Nguyên tắc chạy xuyên suốt:** AI chỉ đọc và viết. Code mới là bên so sánh, chuyển trạng thái và chuyển tiền. Không sự kiện nào có `actor` là AI.

---

## 2. Hành trình người dùng

Một người đóng cả hai vai. Đổi vai chỉ thay giao diện, không gọi API.

```mermaid
flowchart TD
  START(["Mở trang<br/>tạo phiên, Ví Demo bên mua 50.000.000đ"]) --> S1

  subgraph STEP1["Bước 1. Dán chat"]
    S1{"Dán chat<br/>hay bấm kịch bản mẫu?"}
    S1 -->|"Dán chat, bấm Lập hợp đồng ký quỹ"| X["AI trích cam kết<br/>5-15 giây"]
    S1 -->|"P1 / P2 / P3"| XP["Dùng kết quả lưu sẵn<br/>không gọi AI"]
    X -->|"Không thấy mua bán / AI lỗi"| ERR1["Báo lỗi, ở lại bước 1<br/>gợi ý kịch bản mẫu"]
  end

  X --> S2
  XP --> S2

  subgraph STEP2["Bước 2. Hai bên xác nhận"]
    S2["Bảng cam kết<br/>huy hiệu mức 1/2/3, dấu ⚠ can_xem_ky,<br/>banner vàng nếu né ký quỹ"]
    S2 -->|"Sửa bảng"| ED["termsVersion + 1<br/>xóa xác nhận cả hai bên"] --> S2
    S2 -->|"BÊN MUA: Xác nhận và gửi"| SW1["Chuyển vai sang BÊN BÁN"]
    SW1 --> D2{"Bên bán"}
    D2 -->|"Từ chối"| CAN(["CANCELLED<br/>không tiền nào di chuyển"])
  end

  D2 -->|"Xác nhận cùng phiên bản"| S3

  subgraph STEP3["Bước 3. Khóa tiền"]
    S3["BÊN MUA: Khóa giá vào ký quỹ<br/>phí 0đ, bấm hai lần vẫn khóa một lần"]
  end

  S3 --> S4a

  subgraph STEP4["Bước 4. Giao hàng và kiểm hàng"]
    S4a["BÊN BÁN: viết mã 4 số lên giấy, chụp cùng gói hàng<br/>+ chụp mã định danh (IMEI/serial) của máy gửi đi"]
    S4a -->|"AI đọc mã và IMEI: thiếu/sai chỉ cảnh báo<br/>hệ thống ghi shippedIds"| S4b["BÊN MUA: Đã nhận hàng<br/>đếm ngược 24 giờ"]
    S4b --> S4c["Tải 1-4 ảnh Cài đặt: Pin, Giới thiệu<br/>+ ảnh mở hộp có tờ giấy mã"]
    S4c -.->|"IMEI khác lúc gửi"| WARN["Cảnh báo, ghi hồ sơ"]
    S4c --> S4d["Bảng kết quả từng tiêu chí<br/>Đạt / Không đạt / Chưa xác định"]
    S4d -->|"Chưa xác định"| S4e["Chụp lại (tối đa 2 lần)<br/>hoặc tự chọn Đạt / Không đạt"] --> S4d
  end

  S4d -->|"Mọi dòng đã có kết quả, bấm Xác nhận kết quả"| S5

  subgraph STEP5["Bước 5. Kết quả"]
    S5{"Có dòng Không đạt?"}
    S5 -->|"Không"| REL(["RELEASED<br/>nhả tiền cho bên bán"])
    S5 -->|"Có, bấm Vẫn nhận hàng"| REL
    S5 -->|"Có, bấm Mở tranh chấp"| DIS["DISPUTED<br/>xem mục 6: hoàn tiền phải trả hàng trước"]
  end
```

---

## 3. Máy trạng thái

```mermaid
stateDiagram-v2
  [*] --> DRAFT: tạo deal

  DRAFT --> DRAFT: EDIT_TERMS (version+1, xóa xác nhận)<br/>CONFIRM một bên
  DRAFT --> AWAITING_FUNDS: CONFIRM bên thứ hai, cùng version, có giá
  DRAFT --> CANCELLED: DECLINE (bán) / CANCEL (mua)

  AWAITING_FUNDS --> LOCKED: FUND (mua), số dư ≥ giá<br/>LOCK giá
  AWAITING_FUNDS --> CANCELLED: DECLINE / CANCEL

  LOCKED --> SHIPPED: SHIP_EVIDENCE (bán)
  LOCKED --> REFUNDED: CANCEL_LATE (mua), quá shipDeadline<br/>REFUND

  SHIPPED --> INSPECTION: RECEIVE (mua)
  SHIPPED --> INSPECTION: TICK, quá deliveryDeadline

  INSPECTION --> RELEASED: INSPECT_RESULT đạt hết hoặc buyerAccepts<br/>RELEASE
  INSPECTION --> RELEASED: TICK, quá inspectionDeadline<br/>RELEASE
  INSPECTION --> DISPUTED: INSPECT_RESULT có lệch, mở tranh chấp

  DISPUTED --> RETURNING: SELLER_REFUND / TICK quá disputeDeadline
  DISPUTED --> PARTIAL_RELEASE: SELLER_DISCOUNT, 0 < amount < giá<br/>SPLIT
  DISPUTED --> ARBITER: SELLER_CONTEST

  RETURNING --> RETURN_SHIPPED: RETURN_SHIP (mua)
  RETURNING --> RELEASED: TICK, quá returnDeadline<br/>RELEASE
  RETURN_SHIPPED --> REFUNDED: RETURN_RECEIVED khớp mã / TICK<br/>REFUND
  RETURN_SHIPPED --> ARBITER: RETURN_RECEIVED lệch mã

  ARBITER --> RELEASED: decide release
  ARBITER --> RETURNING: decide refund, chưa nhận hàng trả
  ARBITER --> REFUNDED: decide refund, đã nhận hàng trả
  ARBITER --> PARTIAL_RELEASE: decide split

  RELEASED --> [*]
  REFUNDED --> [*]
  PARTIAL_RELEASE --> [*]
  CANCELLED --> [*]
```

Sự kiện ngoài bảng thì báo `IllegalTransition`. Sai vai báo `Forbidden` (403). Phiên bản bảng cũ báo `StaleTerms` (409). Không đủ tiền báo `InsufficientFunds` (422). Chưa tới hạn báo `NotYet`.

**Các thời hạn:**

| Hạn | Bắt đầu khi | Độ dài | Hết hạn thì |
|---|---|---|---|
| `shipDeadline` | khóa tiền | lấy từ chat, không có thì 3 ngày | bên mua **được bấm** hủy và hoàn tiền (không tự chạy) |
| `deliveryDeadline` | bên bán gửi hàng | 3 ngày | tự chuyển sang kiểm hàng |
| `inspectionDeadline` | bên mua bấm đã nhận, hoặc từ mốc `deliveryDeadline` | 24 giờ | tự nhả tiền cho bên bán |
| `disputeDeadline` | mở tranh chấp | 24 giờ | tự chuyển sang trả hàng (`RETURNING`) |
| `returnDeadline` | vào `RETURNING` | 3 ngày | bên mua không gửi trả: tự nhả tiền cho bên bán |
| `returnReceiveDeadline` | bên mua bấm đã gửi trả | 3 ngày | bên bán không xác nhận: tự hoàn tiền cho bên mua |

---

## 4. Tạo deal từ chat

```mermaid
sequenceDiagram
  autonumber
  actor U as Bên mua
  participant UI as Giao diện
  participant API as POST /api/deals
  participant P as maskPii
  participant AI as lib/ai extract
  participant O as OpenAI
  participant DB as Postgres

  U->>UI: dán chat (≤ 6.000 ký tự), bấm "Lập hợp đồng ký quỹ"
  UI->>API: {chat, chatDate}
  API->>API: kiểm rỗng/độ dài, giới hạn 40 lượt/phiên, 120/giờ/IP
  alt preset p1/p2/p3
    API->>DB: tạo deal từ ExtractResult lưu sẵn, mã cố định 4821
  else chat tự dán
    API->>P: che SĐT, STK, CCCD, email
    P-->>API: chat đã che
    par lần 1
      API->>AI: extract(<chat>…</chat>)
      AI->>O: gpt-5.4-mini, json_object
    and lần 2
      API->>AI: extract(<chat>…</chat>)
      AI->>O: gpt-5.4-mini, json_object
    end
    O-->>AI: JSON
    AI->>AI: zod strict, lỗi thì thử lại bằng gpt-5.5
    AI-->>API: 2 ExtractResult
    API->>API: so từng khóa, khác nhau → can_xem_ky<br/>khóa lạ → khac, tier = tierOf(key)<br/>thiếu model → model = san_pham
    API->>DB: tạo deal DRAFT, mã xác thực ngẫu nhiên, lưu chat đã che
  end
  API-->>UI: 201 DealView
  UI-->>U: bảng cam kết (bước 2)
```

AI trả các trường `san_pham`, `gia_vnd`, `coc_vnd`, `han_ban_giao`, `tieu_chi[]`, `thong_tin_con_thieu[]`, `tu_choi_ky_quy`. Lược đồ **không có trường đạt hay không đạt**, nên dù chat có câu chèn lệnh thì AI cũng không có chỗ để ghi kết luận.

---

## 5. Gửi hàng và kiểm hàng

```mermaid
sequenceDiagram
  autonumber
  actor S as Bên bán
  actor B as Bên mua
  participant API as API
  participant AI as lib/ai readImage
  participant T as terms.ts (code)
  participant M as machine.ts
  participant DB as Postgres

  Note over S,API: Chặng 1: gửi hàng
  S->>API: POST /ship (ảnh gói hàng có mã 4 số + ảnh mã định danh)
  API->>AI: đọc 2 ảnh
  AI-->>API: ma_xac_thuc, imei_4_cuoi, serial_cuoi
  API->>API: so mã với secret_code, thiếu/sai thì chỉ cảnh báo
  API->>DB: lưu shippedIds (không đọc được thì cảnh báo)
  API->>M: SHIP_EVIDENCE
  M->>DB: SHIPPED, deliveryDeadline = now + 3 ngày

  Note over B,API: Chặng 2: nhận và kiểm
  B->>API: POST /receive
  API->>M: RECEIVE
  M->>DB: INSPECTION, inspectionDeadline = now + 24h
  B->>API: POST /evidence (1-4 ảnh + ảnh mở hộp)
  API->>AI: đọc từng ảnh
  AI-->>API: ReadValue: model, dung_luong_gb, pin_pct,<br/>imei_4_cuoi[], serial_cuoi, chu_ky_sac, mo_ta, do_tin_cay
  API->>API: gộp nhiều ảnh: mỗi trường lấy giá trị tin cậy nhất, IMEI lấy hợp
  API->>T: sameItem(shippedIds, ảnh bên mua): lệch thì cảnh báo
  API->>T: so từng tiêu chí mức 1
  T-->>API: Đạt / Không đạt / Chưa xác định<br/>(null hoặc do_tin_cay < 0,8 → Chưa xác định)
  API->>DB: lưu băm ảnh + ReadValue, không lưu ảnh gốc
  API-->>B: bảng kết quả

  loop đến khi mọi dòng có kết quả
    alt mức 1 chưa xác định
      B->>API: POST /evidence/retake (tối đa 2 lần) hoặc POST /answer
    else mức 2, 3
      B->>API: POST /answer {pass|fail}
    end
    Note right of API: mức 1 code đã chấm thì /answer trả 409
  end

  B->>API: POST /inspect {buyerAccepts}
  API->>M: INSPECT_RESULT{failedKeys, buyerAccepts}
  alt đạt hết, hoặc buyerAccepts
    M->>DB: RELEASED + ledger RELEASE
  else có lệch
    M->>DB: DISPUTED, disputeDeadline = now + 24h
  end
```

**Cách code so từng tiêu chí mức 1:**

| Khóa | Code so như sau |
|---|---|
| `model` | chuẩn hóa hai chuỗi, chuỗi này nằm trong chuỗi kia |
| `dung_luong` | số GB đầu tiên trong cam kết = `dung_luong_gb` (1TB = 1024) |
| `pin_toi_thieu_pct` | `pin_pct ≥ ngưỡng` |
| `imei_4_so_cuoi` | đuôi cam kết có trong `imei_4_cuoi` |
| `serial_cuoi` | bằng nhau, không phân biệt hoa thường |
| `chu_ky_sac_toi_da` | `chu_ky_sac ≤ ngưỡng` |

Mức 2 (màu, khung, màn hình, phụ kiện) và mức 3 (bảo hành, khác…) do bên mua tự bấm Đạt hoặc Không đạt.

---

## 6. Tranh chấp, trả hàng và người xử lý

Hoàn tiền sau khi đã giao hàng **luôn đi qua bước trả hàng**. Tiền vẫn nằm ở "Đang giữ hộ" cho đến khi bên bán xác nhận đã nhận lại đúng món đã gửi.

```mermaid
flowchart TD
  D["DISPUTED<br/>bên bán có 24 giờ"] --> C{"Bên bán chọn"}
  C -->|"Nhận lại hàng và hoàn tiền"| RT
  C -->|"Giảm giá: nhập số tiền trả lại<br/>0 < amount < giá"| P(["PARTIAL_RELEASE<br/>bên mua giữ hàng<br/>bán nhận giá − amount, mua nhận amount"])
  C -->|"Không đồng ý, nhờ người xử lý"| A["ARBITER"]
  D -->|"Hết 24 giờ, bên bán im lặng"| RT

  RT["RETURNING<br/>bên mua có 3 ngày gửi trả"] -->|"Bên mua: Đã gửi trả hàng"| RS["RETURN_SHIPPED<br/>bên bán có 3 ngày xác nhận"]
  RT -->|"Hết 3 ngày, bên mua không trả"| REL(["RELEASED<br/>tiền về bên bán"])

  RS --> IMG["Bên bán chụp mã định danh<br/>của hàng nhận lại"]
  IMG --> CMP{"Code so với shippedIds"}
  CMP -->|"Khớp"| R(["REFUNDED<br/>tiền về bên mua"])
  CMP -->|"Lệch: hàng bị tráo"| A
  CMP -->|"Không đọc được / hàng không có mã"| ASK{"Bên bán tự chọn"}
  ASK -->|"Đúng hàng tôi đã gửi"| R
  ASK -->|"Không đúng (bắt buộc ghi chú)"| A
  RS -->|"Hết 3 ngày, bên bán im lặng"| R

  A --> SUM["AI tóm tắt hồ sơ ≤ 120 từ<br/>trung lập, không đề xuất ai thắng"]
  SUM --> J{"Người xử lý chọn"}
  J -->|"Hoàn tiền, hàng chưa trả"| RT
  J -->|"Hoàn tiền, hàng đã trả"| R
  J -->|"Nhả tiền"| REL
  J -->|"Chia"| P
```

Hồ sơ cho người xử lý gồm: bảng tiêu chí, các dòng lệch, giá trị đọc được, mã định danh ở từng chặng (gửi, kiểm, trả), các cảnh báo, ghi chú hai bên, dòng thời gian. Hồ sơ không có ảnh và đã che thông tin cá nhân.

---

## 7. Hết hạn (`settleDue`)

Serverless không có tiến trình chạy nền, nên hết hạn được xét **mỗi khi có request chạm tới deal** và ngay sau khi bấm tua đồng hồ.

```mermaid
flowchart TD
  IN["Mọi route chạm tới deal (kể cả GET)<br/>hoặc POST /api/session/advance"] --> N["now = Date.now() + clock_offset_ms"]
  N --> Q{"Trạng thái hiện tại có hạn<br/>và now ≥ hạn?"}
  Q -->|"Không"| OUT["Xử lý request như bình thường"]
  Q -->|"SHIPPED, quá deliveryDeadline"| T1["TICK → INSPECTION<br/>inspectionDeadline = deliveryDeadline + 24h"]
  Q -->|"INSPECTION, quá inspectionDeadline"| T2["TICK → RELEASED<br/>RELEASE, khóa tick:id:INSPECTION"]
  Q -->|"DISPUTED, quá disputeDeadline"| T3["TICK → RETURNING<br/>returnDeadline = disputeDeadline + 3 ngày"]
  Q -->|"RETURNING, quá returnDeadline"| T4["TICK → RELEASED<br/>RELEASE, khóa tick:id:RETURNING"]
  Q -->|"RETURN_SHIPPED, quá returnReceiveDeadline"| T5["TICK → REFUNDED<br/>REFUND, khóa tick:id:RETURN_SHIPPED"]
  T1 --> Q
  T2 --> Q
  T3 --> Q
  T4 --> Q
  T5 --> Q
```

Hạn mới tính từ **mốc hạn cũ**, không tính từ `now`. Vì vậy tua 96 giờ khi đang ở `SHIPPED` sẽ chạy thẳng `SHIPPED → INSPECTION → RELEASED` trong một lần; tua 96 giờ khi đang ở `DISPUTED` chạy `DISPUTED → RETURNING → RELEASED`. `LOCKED` quá `shipDeadline` không tự chạy, vì bên mua có thể muốn chờ thêm.

---

## 8. Tiền trong Ví Demo

Mỗi deal có ba tài khoản. Số dư tính từ sổ cái chỉ thêm. Mỗi hiệu ứng tiền có khóa chống lặp `idem_key UNIQUE`, nên chạy lại cũng không trừ tiền hai lần. Trong lúc chờ trả hàng không có bút toán nào.

```mermaid
flowchart LR
  BUY["buyer<br/>50.000.000đ"] -->|"LOCK giá<br/>fund:id"| ESC["escrow<br/>đang giữ hộ"]
  ESC -->|"RELEASE giá<br/>release:id"| SEL["seller"]
  ESC -->|"REFUND giá<br/>refund:id"| BUY
  ESC -->|"SPLIT giá − amount<br/>split:id"| SEL
  ESC -->|"SPLIT amount"| BUY
```

**Ví dụ deal 15 triệu:**

| Thời điểm | Bên mua | Đang giữ hộ | Bên bán |
|---|---|---|---|
| Mới tạo | 50.000.000 | 0 | 0 |
| Sau khóa tiền | 35.000.000 | 15.000.000 | 0 |
| Nhả tiền (P1) | 35.000.000 | 0 | 15.000.000 |
| Chờ trả hàng (P2) | 35.000.000 | 15.000.000 | 0 |
| Hoàn tiền sau khi bên bán nhận lại hàng (P2) | 50.000.000 | 0 | 0 |
| Giảm giá 2 triệu | 37.000.000 | 0 | 13.000.000 |

Hai bất biến luôn đúng, có test tính chất kiểm: tổng ba ô luôn bằng 50.000.000đ, và không ô nào âm.

---

## 9. Kịch bản mẫu P1, P2, P3

Kịch bản mẫu luôn dùng kết quả lưu sẵn, không gọi AI, kể cả khi AI đang chạy được. Mã xác thực cố định là 4821.

```mermaid
flowchart LR
  subgraph P1["P1 Giao đúng hàng"]
    a1["iPhone 15 Pro 256GB, 15tr<br/>pin ≥ 90, IMEI 8842"] --> a2["Ảnh: pin 92%, IMEI 8842"] --> a3["Mức 1 đạt hết"] --> a4(["RELEASED"])
  end
  subgraph P2["P2 Giao sai pin / IMEI"]
    b1["Như P1<br/>bên bán gửi nhầm máy IMEI 8824"] --> b2["Ảnh: pin 81%, IMEI 8824"] --> b3["Lệch pin + IMEI<br/>Mở tranh chấp"] --> b4["Bên bán đồng ý hoàn<br/>hoặc tua 25 giờ"] --> b6["RETURNING<br/>bên mua gửi trả"] --> b7["Bên bán nhận lại<br/>IMEI 8824 khớp lúc gửi"] --> b5(["REFUNDED"])
  end
  subgraph P3["P3 Bên bán từ chối ký quỹ"]
    c1["Chat E10: giục chuyển khoản trước"] --> c2["Banner vàng"] --> c3["Bên bán bấm Từ chối"] --> c4(["CANCELLED<br/>số dư không đổi"])
  end
```

---

## 10. Ai làm phần nào

```mermaid
flowchart LR
  subgraph K["Kiệt: hạ tầng, API, giao diện"]
    k1["Next.js, Neon, Vercel"]
    k2["Route /api/*, phiên, đồng hồ, giới hạn"]
    k3["Giao diện 5 bước, công tắc vai"]
    k4["Kịch bản mẫu, triển khai, nộp bài"]
  end
  subgraph TR["Trí: AI và logic tiền"]
    t1["machine.ts, terms.ts, ledger.ts, maskPii"]
    t2["lib/ai: extract, readImage, summarize"]
    t3["settleDue, trả hàng, sameItem, bộ thử AI"]
  end
  subgraph Y["Yến: dữ liệu, tài liệu"]
    y1["30 chat mẫu, ảnh chụp thật"]
    y2["Phỏng vấn, bài thử 60 giây"]
    y3["Slide, video, hướng dẫn 1 trang"]
  end
  y1 -->|"dữ liệu thử"| t3
  t1 -->|"hàm thuần"| k2
  t2 -->|"hàm AI"| k2
  k4 -->|"link online"| y3
```
