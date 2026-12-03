# Giới hạn nền tảng đã đo (Vercel Hobby + Neon)

Đo ngày 30/11/2026 trên `https://escrowagent-escrow-app.vercel.app` (tên miền cũ; từ 02/12 sản phẩm chạy ở `https://dealmate-escrow.vercel.app`, cùng dự án và cùng vùng `sin1`) bằng hai route tạm `GET /api/slow?ms=N` và `POST /api/size` (đã xóa sau khi đo). Tiêu chí đạt của plan (Task 0, bước 6): route chờ 30 giây trả 200 **và** tệp 3 MB được nhận.

| Phép đo | Kết quả | Kết luận |
|---|---|---|
| Route chờ 30 giây (`maxDuration = 60`) | `200`, chờ đúng 30.001 ms, tổng 30,8 giây | **Đạt.** Route gọi AI (tối đa 25 giây mỗi lần, có thể hai lần khi thử lại) không bị cắt |
| POST 3 MB (3.145.728 byte) | `200`, máy chủ nhận đủ 3.145.728 byte | **Đạt** |
| POST 5 MB | `413 FUNCTION_PAYLOAD_TOO_LARGE` | Vercel giới hạn body mỗi yêu cầu khoảng **4,5 MB** (hiểu biết của mình, kết quả đo khớp: 3 MB qua, 5 MB bị từ chối) |
| Vùng chạy hàm lần đầu | `iad1` (Mỹ, bờ đông) | Chưa tối ưu lúc đầu: database Neon ở Singapore, mỗi lần `act` gọi database vài lượt nên cần hàm cùng vùng. Đã thêm `vercel.json` với `regions: ["sin1"]`; **đã kiểm lại: `sin1`** |

**Kết luận: Vercel đạt tiêu chí, không cần chuyển sang Render.**

## Điều cần làm theo kết quả đo

1. **Giới hạn 4,5 MB là cho cả yêu cầu, không phải từng ảnh.** Route `evidence` nhận tới 5 ảnh một lần (1–4 ảnh kiểm hàng và ảnh mở hộp). Nếu mỗi ảnh gần 3 MB thì yêu cầu vượt 4,5 MB và bị từ chối.
   - Trình duyệt phải **thu nhỏ ảnh về cạnh dài tối đa 1.600 px và nén JPEG** (chất lượng khoảng 0,8) trước khi gửi; ảnh sau nén thường dưới 500 KB.
   - Đặt thêm giới hạn **tổng cả yêu cầu khoảng 4 MB** ở giao diện, báo lỗi dễ hiểu khi vượt.
   - Giữ giới hạn 3 MB mỗi ảnh ở máy chủ như spec.
   - Gửi ảnh dạng `multipart` (nhị phân), **không** gửi base64 (base64 phình thêm khoảng 33%).
2. **Thời gian tải lên phụ thuộc mạng người dùng.** Tải 3 MB mất khoảng 10 giây trên đường truyền của máy đo, nên ảnh nhỏ cũng giúp giám khảo không phải chờ.
3. **Vùng hàm:** sau khi `vercel.json` được deploy, gọi `/api/slow?ms=1` và xem trường `region` phải là `sin1`.

## Kiểm lại vùng sau khi đặt `vercel.json`

Sau khi merge `vercel.json`, `GET /api/slow?ms=1` trả `"region":"sin1"` (30/11, lần thứ 4 gọi lại sau khi deploy). **Gói Hobby chấp nhận `regions` trong `vercel.json`.** Hàm đã cùng vùng với Neon Singapore.
