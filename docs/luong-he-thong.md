# DealMate: luồng toàn hệ thống

> Vẽ từ `escrow-spec.md` (bản chốt 29/11, cập nhật lần 3: vận chuyển mô phỏng, cổng nhả tiền, giảm giá cần bên mua đồng ý, kiểm tình trạng hàng trả). Spec lệch với file này thì spec đúng. Mẫu giao diện bấm thử được: `docs/mockups/van-chuyen-mo-phong.html`. GitHub và VS Code đọc được sơ đồ Mermaid trực tiếp.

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
    SIM["Bảng vận chuyển MÔ PHỎNG<br/>vai thứ tư, chỉ có nút"]
  end
  HANG["GHN / GHTK<br/>(bản thật, chưa làm)"]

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

  DB[("Postgres trên Neon<br/>sessions, deals, evidence, answers,<br/>events, ledger, shipments, rate_ip")]
  OAI["OpenAI<br/>gpt-5.4-mini<br/>dự phòng gpt-5.5"]

  UI -->|JSON / multipart| API
  RS --> API
  SIM -->|"POST /api/carrier/webhook<br/>source = simulated"| CAR
  HANG -.->|"webhook trạng thái đơn<br/>(cùng điểm nhận)"| CAR
  CAR["carrier.ts<br/>applyCarrierEvent<br/>chống lặp, đổi mã trạng thái"] --> M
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

**Nguyên tắc chạy xuyên suốt:** AI chỉ đọc và viết. Code mới là bên so sánh, chuyển trạng thái và chuyển tiền. Không sự kiện nào có `actor` là AI. Trạng thái vận đơn chỉ vào hệ thống qua một cửa (`/api/carrier/webhook`); bản demo bấm nút mô phỏng, bản thật để webhook của hãng gọi vào đúng cửa đó.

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

  subgraph STEP4["Bước 4. Giao và kiểm hàng"]
    S4a["BÊN BÁN: viết mã 4 số lên giấy, chụp cùng gói hàng<br/>+ chụp mã định danh (IMEI/serial) của máy gửi đi<br/>bấm Gửi hàng: tạo vận đơn VD-xxxxx"]
    S4a -->|"AI đọc mã và IMEI: thiếu/sai chỉ cảnh báo<br/>hệ thống ghi shippedIds"| V1["VẬN CHUYỂN (MÔ PHỎNG):<br/>Đã lấy hàng → Đang giao → Giao thành công<br/>hoặc Giao nhanh"]
    V1 -->|"Thất lạc / hư hỏng"| ARB1["Người xử lý, tiền vẫn giữ"]
    V1 -->|"Đang đi quá 3 ngày, bên mua bấm<br/>Chưa nhận được hàng"| ARB1
    V1 -->|"Giao thành công<br/>(hoặc bên mua bấm Tôi đã nhận hàng)"| S4b["BÊN MUA: đếm ngược 24 giờ kiểm hàng"]
    S4b --> S4c["Tải 1-4 ảnh Cài đặt: Pin, Giới thiệu<br/>+ ảnh mở hộp có tờ giấy mã"]
    S4c -.->|"IMEI khác lúc gửi"| WARN["Cảnh báo, ghi hồ sơ"]
    S4c --> S4d["Bảng kết quả từng tiêu chí<br/>Đạt / Không đạt / Chưa xác định"]
    S4d -->|"Chưa xác định"| S4e["Chụp lại (tối đa 2 lần)<br/>hoặc tự chọn Đạt / Không đạt (Không đạt phải ghi lý do)"] --> S4d
    S4d -.->|"Hết 24 giờ mà chưa bấm xác nhận"| GATE{"Cổng nhả tiền:<br/>còn mục chưa đạt / chưa rõ<br/>hoặc mã lệch?"}
  end
  GATE -->|"Không"| REL
  GATE -->|"Có"| ARB1

  S4d -->|"Mọi dòng đã có kết quả, bấm Xác nhận kết quả"| S5

  subgraph STEP5["Bước 5. Kết quả"]
    S5{"Có dòng Không đạt?"}
    S5 -->|"Không"| REL(["RELEASED<br/>nhả tiền cho bên bán"])
    S5 -->|"Có, bấm Vẫn nhận hàng"| REL
    S5 -->|"Có, bấm Mở tranh chấp"| DIS["DISPUTED<br/>xem mục 6: giảm giá cần bên mua đồng ý,<br/>hoàn tiền phải trả hàng trước"]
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

  LOCKED --> SHIPPED: SHIP_EVIDENCE (bán), tạo vận đơn
  LOCKED --> REFUNDED: CANCEL_LATE, quá shipDeadline<br/>REFUND
  SHIPPED --> REFUNDED: CANCEL_LATE (chưa được lấy)<br/>/ CARRIER hoàn về người gửi
  SHIPPED --> IN_TRANSIT: CARRIER picked

  IN_TRANSIT --> INSPECTION: CARRIER delivered<br/>/ RECEIVE (mua)
  IN_TRANSIT --> ARBITER: NOT_RECEIVED (sau 3 ngày)<br/>/ CARRIER lost, damaged
  IN_TRANSIT --> REFUNDED: CARRIER hoàn về người gửi

  INSPECTION --> RELEASED: INSPECT_RESULT đạt hết hoặc buyerAccepts<br/>/ TICK qua cổng
  INSPECTION --> ARBITER: TICK không qua cổng
  INSPECTION --> DISPUTED: INSPECT_RESULT có lệch, mở tranh chấp

  DISPUTED --> RETURNING: SELLER_REFUND / TICK quá disputeDeadline
  DISPUTED --> DISCOUNT_OFFERED: SELLER_DISCOUNT, 0 < amount < giá
  DISPUTED --> ARBITER: SELLER_CONTEST

  DISCOUNT_OFFERED --> PARTIAL_RELEASE: BUYER_DISCOUNT đồng ý / TICK<br/>SPLIT
  DISCOUNT_OFFERED --> ARBITER: BUYER_DISCOUNT từ chối

  RETURNING --> RETURN_SHIPPED: RETURN_SHIP (mua), tạo vận đơn trả
  RETURNING --> RELEASED: TICK quá returnDeadline
  RETURN_SHIPPED --> RELEASED: TICK quá returnDeadline (chưa được lấy)
  RETURN_SHIPPED --> RETURN_IN_TRANSIT: CARRIER return picked
  RETURN_IN_TRANSIT --> RETURN_DELIVERED: CARRIER return delivered
  RETURN_IN_TRANSIT --> ARBITER: CARRIER return lost, damaged
  RETURN_DELIVERED --> REFUNDED: RETURN_RECEIVED đúng mã, đúng tình trạng<br/>/ TICK
  RETURN_DELIVERED --> ARBITER: RETURN_RECEIVED sai mã hoặc hư hỏng

  ARBITER --> RELEASED: decide release + lý do
  ARBITER --> RETURNING: decide refund, hàng ở bên mua
  ARBITER --> REFUNDED: decide refund, hàng không ở bên mua
  ARBITER --> PARTIAL_RELEASE: decide split

  RELEASED --> [*]
  REFUNDED --> [*]
  PARTIAL_RELEASE --> [*]
  CANCELLED --> [*]
```

Sự kiện ngoài bảng thì báo `IllegalTransition`. Sai vai báo `Forbidden` (403). Phiên bản bảng cũ báo `StaleTerms` (409). Không đủ tiền báo `InsufficientFunds` (422). Chưa tới hạn báo `NotYet`. Thiếu ghi chú hoặc lý do bắt buộc báo `MissingNote`.

**Các thời hạn:**

| Hạn | Bắt đầu khi | Độ dài | Hết hạn thì |
|---|---|---|---|
| `shipDeadline` | khóa tiền | lấy từ chat, không có thì 3 ngày | hàng chưa được lấy: bên mua **được bấm** hủy và hoàn tiền (không tự chạy) |
| `deliveryDeadline` | vận chuyển lấy hàng | 3 ngày | bên mua **được bấm** "Chưa nhận được hàng" (không tự chạy) |
| `inspectionDeadline` | giao thành công, hoặc bên mua bấm đã nhận | 24 giờ | qua cổng: nhả tiền; không qua cổng: người xử lý |
| `disputeDeadline` | mở tranh chấp | 24 giờ | tự chuyển sang trả hàng (`RETURNING`) |
| `offerDeadline` | bên bán đề nghị giảm giá | 24 giờ | coi như bên mua đồng ý, chia tiền |
| `returnDeadline` | vào `RETURNING` | 3 ngày | hàng trả chưa được lấy: tự nhả tiền cho bên bán |
| `returnReceiveDeadline` | hàng trả giao thành công | 3 ngày | bên bán không xác nhận: tự hoàn tiền cho bên mua |

**Không có hẹn giờ** ở `LOCKED`, `SHIPPED`, `IN_TRANSIT`, `RETURN_IN_TRANSIT`, `ARBITER`. Thời gian không thay cho bằng chứng giao hàng.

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
  actor C as Vận chuyển (mô phỏng)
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
  API->>DB: lưu shippedIds (không đọc được thì cảnh báo), tạo vận đơn VD-xxxxx
  API->>M: SHIP_EVIDENCE
  M->>DB: SHIPPED (chờ lấy hàng)

  Note over C,API: Chặng vận chuyển: bản thật là webhook GHN/GHTK
  C->>API: POST /api/carrier/webhook {waybill, picked}
  API->>M: CARRIER out picked
  M->>DB: IN_TRANSIT, deliveryDeadline = now + 3 ngày (chỉ để mở nút Chưa nhận được hàng)
  C->>API: POST /api/carrier/webhook {waybill, delivering}
  Note right of API: chỉ ghi mốc, nguồn: mô phỏng
  C->>API: POST /api/carrier/webhook {waybill, delivered}
  API->>M: CARRIER out delivered
  M->>DB: INSPECTION, inspectionDeadline = now + 24h

  Note over B,API: Chặng 2: kiểm hàng
  B->>API: POST /evidence (1-4 ảnh + ảnh mở hộp)
  API->>AI: đọc từng ảnh
  AI-->>API: ReadValue: model, dung_luong_gb, pin_pct,<br/>imei_4_cuoi[], serial_cuoi, chu_ky_sac, mo_ta, do_tin_cay
  API->>API: gộp nhiều ảnh: mỗi trường lấy giá trị tin cậy nhất, IMEI lấy hợp
  API->>T: sameItem(shippedIds, ảnh bên mua): lệch thì cảnh báo
  API->>T: so từng tiêu chí mức 1
  T-->>API: Đạt / Không đạt / Chưa xác định<br/>(null hoặc do_tin_cay < 0,8 → Chưa xác định)
  API->>DB: lưu băm ảnh + ReadValue, không lưu ảnh gốc<br/>cập nhật inspect_flags (hasOpenIssue, idMismatch)
  API-->>B: bảng kết quả + cổng nhả tiền (4 dòng ✓/✗)

  loop đến khi mọi dòng có kết quả
    alt mức 1 chưa xác định
      B->>API: POST /evidence/retake (tối đa 2 lần) hoặc POST /answer
    else mức 2, 3
      B->>API: POST /answer {pass|fail, note} (fail bắt buộc note)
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

Hoàn tiền sau khi đã giao hàng **luôn đi qua bước trả hàng**, và trả hàng cũng đi qua vận chuyển. Tiền vẫn nằm ở "Đang giữ hộ" cho đến khi bên bán xác nhận đã nhận lại đúng món, đúng tình trạng. Giảm giá chỉ có hiệu lực khi bên mua đồng ý.

```mermaid
flowchart TD
  D["DISPUTED<br/>bên bán có 24 giờ"] --> C{"Bên bán chọn"}
  C -->|"Nhận lại hàng và hoàn tiền"| RT
  C -->|"Đề nghị giảm giá<br/>0 < amount < giá"| OF["DISCOUNT_OFFERED<br/>bên mua có 24 giờ"]
  C -->|"Không đồng ý, nhờ người xử lý"| A["ARBITER"]
  D -->|"Hết 24 giờ, bên bán im lặng"| RT

  OF -->|"Bên mua: Đồng ý, giữ hàng<br/>hoặc im lặng 24 giờ"| P(["PARTIAL_RELEASE<br/>bán nhận giá − amount, mua nhận amount"])
  OF -->|"Bên mua: Từ chối"| A

  RT["RETURNING<br/>bên mua có 3 ngày để hàng trả được lấy"] -->|"Bên mua: Tạo vận đơn trả"| RS["RETURN_SHIPPED<br/>chờ lấy hàng trả"]
  RT -->|"Hết 3 ngày"| REL(["RELEASED<br/>tiền về bên bán"])
  RS -->|"Hết 3 ngày, chưa được lấy"| REL
  RS -->|"VẬN CHUYỂN: Đã lấy hàng trả"| RIT["RETURN_IN_TRANSIT<br/>không có hẹn giờ"]
  RIT -->|"Thất lạc / hư hỏng"| A
  RIT -->|"VẬN CHUYỂN: Giao trả thành công"| RD["RETURN_DELIVERED<br/>bên bán có 3 ngày"]

  RD --> IMG["Bên bán chụp mã định danh<br/>của hàng nhận lại"]
  IMG --> CMP{"1. Code so với shippedIds<br/>(không đọc được: bên bán tự chọn)"}
  CMP --> CND{"2. Tình trạng hàng<br/>đúng như lúc gửi?"}
  CND -->|"Đúng mã và đúng tình trạng"| R(["REFUNDED<br/>tiền về bên mua"])
  CND -->|"Sai mã hoặc có hư hỏng<br/>(bắt buộc ghi chú)"| A
  RD -->|"Hết 3 ngày, bên bán im lặng"| R

  A --> SUM["AI tóm tắt hồ sơ ≤ 120 từ<br/>trung lập, không đề xuất ai thắng"]
  SUM --> J{"Người xử lý chọn<br/>(bắt buộc ghi lý do)"}
  J -->|"Hoàn tiền, hàng đang ở bên mua"| RT
  J -->|"Hoàn tiền, hàng ở bên bán<br/>hoặc ở vận chuyển"| R
  J -->|"Chuyển tiền cho người bán"| REL
  J -->|"Chia"| P
```

Hồ sơ cho người xử lý gồm: bảng tiêu chí, các dòng lệch, giá trị đọc được, mã định danh ở từng chặng (gửi, kiểm, trả), các cảnh báo, ghi chú hai bên, dòng thời gian (gồm mốc vận đơn và nguồn). Hồ sơ không có ảnh và đã che thông tin cá nhân.

---

## 7. Hết hạn (`settleDue`)

Serverless không có tiến trình chạy nền, nên hết hạn được xét **mỗi khi có request chạm tới deal** và ngay sau khi bấm tua đồng hồ.

```mermaid
flowchart TD
  IN["Mọi route chạm tới deal (kể cả GET)<br/>hoặc POST /api/session/advance"] --> N["now = Date.now() + clock_offset_ms"]
  N --> Q{"Trạng thái hiện tại có hạn<br/>và now ≥ hạn?"}
  Q -->|"Không, hoặc trạng thái không có hẹn giờ<br/>(SHIPPED, IN_TRANSIT, RETURN_IN_TRANSIT, ARBITER)"| OUT["Xử lý request như bình thường"]
  Q -->|"INSPECTION, quá inspectionDeadline"| G{"Cổng nhả tiền"}
  G -->|"Qua"| T2["TICK → RELEASED<br/>RELEASE, khóa tick:id:INSPECTION"]
  G -->|"Không qua"| T2b["TICK → ARBITER"]
  Q -->|"DISPUTED, quá disputeDeadline"| T3["TICK → RETURNING<br/>returnDeadline = disputeDeadline + 3 ngày"]
  Q -->|"DISCOUNT_OFFERED, quá offerDeadline"| T6["TICK → PARTIAL_RELEASE<br/>SPLIT"]
  Q -->|"RETURNING hoặc RETURN_SHIPPED,<br/>quá returnDeadline"| T4["TICK → RELEASED<br/>RELEASE"]
  Q -->|"RETURN_DELIVERED, quá returnReceiveDeadline"| T5["TICK → REFUNDED<br/>REFUND"]
  T2 --> Q
  T2b --> Q
  T3 --> Q
  T4 --> Q
  T5 --> Q
  T6 --> Q
```

Hạn mới tính từ **mốc hạn cũ**, không tính từ `now`. Tua 96 giờ khi đang ở `DISPUTED` chạy `DISPUTED → RETURNING → RELEASED`. Tua bao lâu khi hàng đang trên đường (`IN_TRANSIT`, `RETURN_IN_TRANSIT`) cũng không đổi gì: lối ra là tín hiệu của vận chuyển, hoặc nút của bên mua.

---

## 8. Tiền trong Ví Demo

Mỗi deal có ba tài khoản. Số dư tính từ sổ cái chỉ thêm. Mỗi hiệu ứng tiền có khóa chống lặp `idem_key UNIQUE`, nên chạy lại cũng không trừ tiền hai lần. Sự kiện vận chuyển, tranh chấp, đề nghị giảm giá và các bước trả hàng không có bút toán nào.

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
| Chuyển tiền cho người bán (P1) | 35.000.000 | 0 | 15.000.000 |
| Chờ trả hàng (P2) | 35.000.000 | 15.000.000 | 0 |
| Hoàn tiền sau khi bên bán nhận lại hàng (P2) | 50.000.000 | 0 | 0 |
| Bên bán đề nghị giảm 2 triệu, bên mua chưa trả lời | 35.000.000 | 15.000.000 | 0 |
| Bên mua đồng ý giảm 2 triệu | 37.000.000 | 0 | 13.000.000 |

Hai bất biến luôn đúng, có test tính chất kiểm: tổng ba ô luôn bằng 50.000.000đ, và không ô nào âm.

---

## 9. Kịch bản mẫu P1, P2, P3

Kịch bản mẫu luôn dùng kết quả lưu sẵn, không gọi AI, kể cả khi AI đang chạy được. Mã xác thực cố định là 4821.

```mermaid
flowchart LR
  subgraph P1["P1 Giao đúng hàng"]
    a1["iPhone 15 Pro 256GB, 15tr<br/>pin ≥ 90, IMEI 8842"] --> a0["Vận chuyển mô phỏng<br/>Giao nhanh"] --> a2["Ảnh: pin 92%, IMEI 8842"] --> a3["Mức 1 đạt hết"] --> a4(["RELEASED"])
  end
  subgraph P2["P2 Giao sai pin / IMEI"]
    b1["Như P1<br/>bên bán gửi nhầm máy IMEI 8824"] --> b2["Ảnh: pin 81%, IMEI 8824"] --> b3["Lệch pin + IMEI<br/>Mở tranh chấp"] --> b4["Bên bán đồng ý hoàn<br/>hoặc tua 25 giờ"] --> b6["RETURNING<br/>bên mua tạo vận đơn trả"] --> b8["Vận chuyển mô phỏng<br/>Giao nhanh chiều trả"] --> b7["Bên bán nhận lại<br/>IMEI 8824 khớp lúc gửi,<br/>tình trạng đúng"] --> b5(["REFUNDED"])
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
