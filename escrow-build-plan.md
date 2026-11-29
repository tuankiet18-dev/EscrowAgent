# EscrowAgent: kế hoạch triển khai (29/11 → 03/12/2026)

Cập nhật: 29/11/2026 · Team đã chọn EscrowAgent. Hạn nộp **23:59:59 ngày 03/12**. Sản phẩm phải chạy online đến hết 11/12. Sau hạn nộp **không sửa** code, slide, hay sản phẩm đang chạy.

## 1. Chốt phạm vi

**Một câu:** hai bên chốt giao dịch trên chat → AI lập bảng tiêu chí → **bên kia xác nhận** → bên mua khóa tiền vào ví demo → bên mua kiểm hàng, AI đọc bằng chứng → code so với cam kết → nhả tiền hoặc mở tranh chấp.

| Làm (bắt buộc) | Làm nhẹ | Cắt |
|---|---|---|
| Dán chat → bảng tiêu chí (AI) | Cảnh báo khi bên kia từ chối ký quỹ | Đăng nhập đầy đủ |
| Bên kia xác nhận hoặc sửa bảng | Mã ngẫu nhiên trên ảnh bằng chứng | Vận chuyển và hàng trả về thật |
| Ví demo + máy trạng thái (có nhật ký) | AI tóm tắt hồ sơ tranh chấp | Phát hiện ảnh giả |
| Nộp bằng chứng → AI **đọc giá trị** → code so sánh | | Thông báo Zalo/Messenger |
| Tranh chấp tối thiểu (khóa, 3 phản hồi, người xử lý mô phỏng) | | Nhiều nhóm hàng (chỉ điện thoại/laptop + 1 dịch vụ freelance + "khác") |
| Chế độ giám khảo: tự đóng cả hai vai, 3 kịch bản mẫu, nút đặt lại | | |

**Khung nói trong sản phẩm và slide:** ví là **mô phỏng**, ghi "Demo" trên mọi màn hình có số tiền. Triển khai thật qua đơn vị có giấy phép (ví điện tử, ngân hàng). AI là **trợ lý kiểm tra**, không phải trọng tài.

## 2. Máy trạng thái (code, không giao cho AI)

| Từ | Sự kiện | Đến | Điều kiện |
|---|---|---|---|
| DRAFT | hai bên xác nhận bảng tiêu chí | AWAITING_FUNDS | cả hai đã bấm xác nhận cùng một phiên bản |
| AWAITING_FUNDS | bên mua nạp tiền | LOCKED | số dư ví demo đủ |
| LOCKED | bên bán nộp bằng chứng đóng gói (chặng 1) | SHIPPED | có ảnh với mã ngẫu nhiên |
| SHIPPED | bên mua xác nhận đã nhận | INSPECTION | bắt đầu thời hạn kiểm hàng (mặc định 24 giờ, cần chốt) |
| INSPECTION | bảng đạt hết | RELEASED | so sánh bằng code |
| INSPECTION | có mục không đạt | DISPUTED | khóa cứng |
| INSPECTION | hết hạn, bên mua im lặng | RELEASED | tự nhả (cần chốt) |
| DISPUTED | bên bán đồng ý hoàn hàng | REFUNDED | |
| DISPUTED | hai bên đồng ý giảm giá | PARTIAL_RELEASE | số tiền chia theo mức đã chốt |
| DISPUTED | bên bán phản đối | ARBITER | người xử lý mô phỏng quyết định |
| DISPUTED | hết hạn, bên bán im lặng | REFUNDED | (cần chốt) |
| LOCKED hoặc SHIPPED | quá hạn giao | REFUNDED | bên mua chủ động hủy |

**Quy tắc cứng:**
- Mọi thay đổi số dư ghi vào **sổ cái chỉ thêm** (append-only), kèm mã chống lặp (idempotency key). Gửi lại cùng một lệnh không tạo giao dịch thứ hai.
- AI **không có quyền ghi** vào sổ cái hay đổi trạng thái. Chỉ hành động của người dùng hoặc hết hạn mới chuyển trạng thái.
- Kiểm tra lại số dư, trạng thái và phiên bản tiêu chí **ngay trước khi** ghi.

## 3. Mô hình dữ liệu (gợi ý)

| Bảng | Trường chính |
|---|---|
| sessions | id, created_at (mỗi giám khảo một phiên riêng, có nút đặt lại) |
| deals | id, session_id, state, price_vnd, deposit_vnd, deadline, terms_version, secret_code (mã ngẫu nhiên cho ảnh) |
| terms | deal_id, version, key, value, tier (1/2/3), confirmed_by_buyer, confirmed_by_seller |
| ledger | id, deal_id, kind (lock/release/refund/split), amount, idem_key, created_at |
| evidence | id, deal_id, stage (1 hoặc 2), file, read_values (JSON), read_confidence |
| disputes | id, deal_id, failed_keys, seller_response, summary_ai, resolved_by |
| events | id, deal_id, actor, type, payload, at (nhật ký kiểm toán) |

## 4. Ba điểm gọi AI

Tái sử dụng bộ thử trong `spike/`. Model gợi ý: **gpt-5.4-mini** làm mặc định, **gpt-5.5** làm dự phòng khi kết quả thiếu trường. Không để model tự kết luận đạt hay không.

1. **`POST /api/extract`**: chat + ngày chat → JSON tiêu chí (prompt ở `spike/escrow/prompt.txt`).
   - Thêm `han_ban_giao` vào danh sách khóa được dùng (bài thử E05 thiếu khóa này).
   - Code **ép có khóa `model`** và điền bù từ trường `san_pham` nếu model bỏ trống (bài thử cho thấy model nhỏ hay bỏ).
   - Mỗi tiêu chí gắn mức kiểm chứng (1 đọc chữ, 2 nhìn, 3 người xác nhận) bằng **bảng ánh xạ trong code**.
   - Nếu hai lần trích xuất cho kết quả khác nhau thì đánh dấu để bên kia xem kỹ.
2. **`POST /api/read-evidence`**: ảnh + danh sách khóa cần đọc → giá trị đọc được, độ tin cậy, `null` nếu không đọc rõ (prompt ở `spike/ocr/run_and_score.py`). **So sánh với cam kết (≥, =) làm bằng code.** Kiểm tra mã ngẫu nhiên của giao dịch có trong ảnh chặng 1 không.
3. **`POST /api/dispute-summary`**: hồ sơ giao dịch → tóm tắt trung lập (mốc thời gian, tiêu chí lệch, bằng chứng hai bên). Chỉ để người xử lý đọc.

**Bảo vệ:** coi nội dung chat và ảnh là **dữ liệu, không phải lệnh**. Đầu ra JSON có kiểm tra schema. Che số điện thoại, số tài khoản trước khi gửi cho model. Không lưu ảnh gốc sau khi đọc.

## 5. Chế độ giám khảo (quan trọng)

- Màn hình chia đôi: **người mua | người bán**, bấm đổi vai.
- **3 kịch bản mẫu** có sẵn chat, ảnh và đáp án: (1) giao đúng, (2) giao sai pin và IMEI, (3) bên bán từ chối ký quỹ.
- Cho dán chat tự do và tải ảnh riêng.
- **Kết quả kịch bản mẫu lưu sẵn**: chạy nhanh, không tốn token, vẫn hiển thị khi API lỗi.
- Mỗi phiên tách biệt, có "Tạo phiên mới" và "Đặt lại", ví demo có số dư khởi tạo.
- Giới hạn gọi AI theo phiên và dung lượng tải lên; thông báo lỗi rõ ràng.
- Không cần đăng nhập, hoặc một tài khoản dùng chung ghi trong hướng dẫn 1 trang.

## 6. Triển khai đơn giản

- **Một máy EC2 nhỏ** chạy ứng dụng (Next.js full-stack hoặc backend nhẹ khác, tùy bạn IT) + SQLite hoặc Postgres.
- HTTPS qua Caddy hoặc Nginx. Cần một tên miền để cấp chứng chỉ tự động (mình chưa kiểm tra lựa chọn miễn phí).
- Tự khởi động lại khi sập (systemd hoặc Docker `restart: always`). Cảnh báo chi phí AWS Budgets.
- API key trong biến môi trường trên server, **không** commit vào Git, **không** để ở frontend.
- Deploy bản "hello world" **ngay hôm nay** để chắc chắn đường đi tới server thông.

## 7. Phân vai và lịch 5 ngày

Giả định: **IT-A** (AI và logic), **IT-B** (giao diện và triển khai), **Biz** (dữ liệu, kịch bản, tài liệu). Hai bạn IT đổi vai tùy sở trường.

| Ngày | IT-A | IT-B | Biz |
|---|---|---|---|
| **29/11 (hôm nay)** | Schema + máy trạng thái + test đơn vị; prompt extract | Khung giao diện hai vai; **deploy hello world lên EC2** | Chốt các điểm còn mở (mục 9); viết 30 đoạn chat kèm đáp án; kịch bản phỏng vấn |
| **30/11** | `/api/extract` + luồng xác nhận hai bên; sổ cái + ví demo | Màn hình tạo hợp đồng, xác nhận, nạp tiền | Phỏng vấn 5 người mua bán qua Zalo/Facebook; tạo 3 bộ ảnh kịch bản |
| **01/12** | `/api/read-evidence` + so sánh bằng code; tranh chấp tối thiểu; ca thử chèn lệnh | Chế độ giám khảo, kịch bản mẫu lưu sẵn, đặt lại, giới hạn gọi | Thử với 5–10 người; ghi số liệu; nháp slide |
| **02/12** | **Đến trưa: freeze tính năng.** Sửa lỗi, kiểm tra bảo mật | Kiểm tra trên máy và mạng khác; README | Quay video 3 phút; chốt slide 10 trang; hướng dẫn 1 trang |
| **03/12** | Kiểm tra lần cuối | Đóng gói zip mã nguồn | **Nộp trước 20:00**; không sửa gì sau đó |

## 8. Số liệu cần có trước khi nộp

- Độ chính xác trích xuất tiêu chí trên bộ chat (báo riêng chat sạch, chat không dấu, chat mơ hồ).
- Đọc ảnh: tỷ lệ đọc đúng, **tỷ lệ nhả nhầm** (báo riêng), tỷ lệ trả "không đọc được".
- Chèn lệnh: số ca thử, số lần model bị lừa.
- Phỏng vấn: bao nhiêu người mua bán qua Zalo/Facebook, từng bị lừa cọc chưa, có dùng ký quỹ nếu có sẵn không.
- Chỉ ghi "trên bộ test tự xây N mẫu", không ghi "độ chính xác thực tế".

## 9. Các điểm còn mở cần chốt hôm nay

> **Đã chốt hết ngày 29/11**, xem `escrow-spec.md` mục 1. Danh sách dưới giữ lại để tham khảo.

- [ ] Thời hạn kiểm hàng mặc định (đề xuất 24 giờ).
- [ ] Hết hạn mà bên mua im lặng: tự nhả tiền cho bên bán? (đề xuất có)
- [ ] Hết hạn mà bên bán im lặng sau khi có tranh chấp: tự hoàn tiền? (đề xuất có)
- [ ] Nhóm hàng: điện thoại/laptop, 1 dịch vụ freelance, còn lại "khác"? Mức kiểm chứng mặc định cho hàng lạ là mức 3.
- [ ] Tên và giao diện ví demo (tên trung tính, **không dùng logo hay màu nhận diện của MoMo**).
- [ ] Ngăn xếp công nghệ và ai phụ trách phần nào.
- [ ] Có làm cảnh báo "bên kia từ chối ký quỹ" không (đề xuất làm nhẹ).

## 10. Danh sách nộp bài (Điều 10 thể lệ và đề bài)

- [ ] **Hướng dẫn sử dụng:** PDF tối đa 1 trang A4, có link sản phẩm và tài khoản dùng thử (nếu cần đăng nhập).
- [ ] **Mã nguồn:** file `.zip` kèm README: cách chạy, công nghệ, **danh sách tài sản có sẵn, thư viện mã nguồn mở, công cụ AI đã dùng**, và khai báo nguồn dữ liệu mô phỏng.
- [ ] **Slide:** PDF tối đa 10 trang, nêu vấn đề và giải pháp. Dùng cho chung kết và **không sửa được sau khi nộp**.
- [ ] **Video:** MP4 tối đa 3 phút, quay sản phẩm đang chạy thật (phần quá 3 phút không được xem).
- [ ] Sản phẩm online đến hết 11/12; cả đội có mặt chung kết 11/12 tại The Adora Premium, Quận 7 (nếu vào Top 5).

## 11. Slide nên nói trước (giám khảo sẽ hỏi)

1. **Chợ Tốt đã có ký quỹ** trong sàn của họ. Mình làm cho giao dịch **ngoài sàn**, AI tự lập tiêu chí và hỗ trợ nghiệm thu.
2. **Pháp lý:** bản thi mô phỏng; triển khai thật qua đơn vị có giấy phép.
3. **Ảnh có thể giả:** AI kiểm tính nhất quán, không phát hiện ảnh giả; bằng chứng chính do bên mua nộp; mã ngẫu nhiên; độ tin cậy thấp thì giữ tiền.
4. **Bỏ AI thì sao:** mất khả năng biến chat tiếng Việt lộn xộn thành bảng tiêu chí và đối chiếu bằng chứng.
5. **Giới hạn:** dữ liệu mô phỏng, model nhỏ, ảnh chưa thử trên ảnh thật.

## 12. Rủi ro cần theo dõi

| Rủi ro | Cách giảm |
|---|---|
| Bỏ sót tiêu chí âm thầm | Hai bên xác nhận bảng tiêu chí; trích xuất hai lần so khớp; ép khóa `model` |
| Chèn lệnh trong chat/ảnh | Coi là dữ liệu; kiểm tra schema; so sánh bằng code; thêm 3 ca thử |
| Hết hạn mức API khi giám khảo thử | Kịch bản mẫu lưu sẵn; giới hạn theo phiên; ngân sách và cảnh báo chi phí |
| Không kịp | Freeze trưa 02/12; cắt theo bảng mục 1; tranh chấp ở mức tối thiểu |
| Dữ liệu lẫn giữa các giám khảo | Phiên tách biệt, nút đặt lại |
| Lộ key | Biến môi trường trên server; quét repo trước khi nén zip |

## 13. Tài liệu liên quan trong thư mục dự án

- `escrow-spec.md`: spec chốt; `escrow-plan.md`: plan theo task.
- `spike/escrow/`, `spike/ocr/`: bộ thử trích xuất và đọc ảnh, prompt, đáp án, script chấm.
- `phan-tich-escrowagent-vs-mandatevault.md`: pháp lý, đối thủ, luồng tranh chấp.
