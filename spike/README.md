# Bài thử AI cho DealMate (EscrowAgent)

Mục đích: kiểm tra giả định rủi ro nhất (AI trích đúng cam kết từ chat, đọc đúng giá trị trên ảnh) trước khi code. Toàn bộ dữ liệu là **mô phỏng**, không có dữ liệu cá nhân thật.

## Cấu trúc

```
spike/
  run_openai.py   chạy bài trích xuất bằng OpenAI API (chỉ thư viện chuẩn)
  escrow/         chats.json (10 đoạn chat) · prompt.txt · expected.json · score_escrow.py · outputs_<model>.json
  ocr/            make_images.py (vẽ 12 ảnh giả) · images/ · expected.json · run_and_score.py · outputs_<model>.json
```

## Cách chạy

Key lấy từ biến môi trường `OPENAI_API_KEY`; script không in key ra.

```powershell
python -I run_openai.py escrow --model gpt-5.4-mini
python -I escrow/score_escrow.py escrow/outputs_gpt-5.4-mini.json
python -I ocr/run_and_score.py --model gpt-5.4-mini
```

## Ngưỡng đi tiếp

| Bài | Đạt nếu | Bẫy cần để ý |
|---|---|---|
| Trích xuất | Giá và hạn đúng ≥ 9/10; tiêu chí mức 1 ≥ 85%; **khóa bịa = 0** | Chọn nhầm giá cuối (E03, E04), bịa giá trị ở chat mơ hồ (E05), tính sai ngày, chat không dấu (E02) |
| Đọc ảnh | Đúng ≥ 11/12; **nhả nhầm = 0**; ảnh mờ I11 trả `null` | Pin đúng ngưỡng (I07) |

## Kết quả (28/11/2026)

| | gpt-5-nano | gpt-5.4-mini | gpt-5.5 |
|---|---|---|---|
| Trích xuất: tiêu chí (chấm chặt) | 32/38 | 31/38 | 37/38 |
| Chat không dấu E02 | Trượt (bỏ 3 tiêu chí) | Đạt | Đạt |
| Ảnh mô phỏng: đọc đúng / nhả nhầm / bỏ lỡ | 12/12 · 0 · 1 | 12/12 · 0 · 1 | 12/12 · 0 · 0 |
| Token completion mỗi lần gọi (chat) | ~4.000 | ~200 | ~600 |

Ghi chú: E05 (cờ "thiếu hạn") là lỗi thiết kế bài thử; đáp án giá E10 có thể sai vì người bán không đồng ý giao dịch. `outputs_claude.json` là lần chạy thử khói do chính người viết dữ liệu làm, không có tính mù.

Rút ra thiết kế: model **chỉ đọc giá trị**, so sánh với cam kết (≥, =) làm bằng **code**.

## Chưa kiểm tra

- Ảnh chụp thật từ điện thoại (ảnh vẽ bằng máy sạch hơn nhiều).
- Đọc tên máy và dung lượng trên màn hình Giới thiệu (`model`, `dung_luong_gb`, spec mục 6.2).
- Chat thật, lộn xộn hơn: thêm 5–10 đoạn từ bạn bè đồng ý cho dùng (đã che thông tin).
