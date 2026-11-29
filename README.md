# DealMate (EscrowAgent)

Sản phẩm dự thi MoMo Tech Contest 2026. Mua bán trên chat, tiền được giữ hộ đến khi nhận đúng hàng: dán đoạn chat, AI lập bảng cam kết, hai bên xác nhận, tiền khóa trong ví demo, bằng chứng nhận hàng được AI đọc và code so với cam kết.

Ví là **mô phỏng**, không phải tiền thật, không liên kết với ví điện tử thật nào.

## Tài liệu

| File | Nội dung |
|---|---|
| [escrow-spec.md](escrow-spec.md) | Spec chốt, nguồn đúng duy nhất cho hành vi sản phẩm |
| [escrow-plan.md](escrow-plan.md) | Kế hoạch theo task (T0–T15), người phụ trách, test |
| [phan-cong-team.md](phan-cong-team.md) | Phân công 3 người theo yêu cầu nộp của BTC, lịch theo ngày |
| [escrow-build-plan.md](escrow-build-plan.md) | Tổng quan phạm vi và rủi ro |
| [phan-tich-escrowagent-vs-mandatevault.md](phan-tich-escrowagent-vs-mandatevault.md) | Pháp lý, đối thủ, luồng tranh chấp |
| [docs/mockups/first-screen.html](docs/mockups/first-screen.html) | Mockup màn hình đầu (chọn phương án A) |
| [spike/](spike/README.md) | Bài thử AI: trích cam kết từ chat, đọc ảnh |

Ứng dụng sẽ nằm ở `escrow-app/` (Next.js + Postgres, deploy trên Vercel), xem Task 0 trong plan.

## Hạn

Nộp trước 23:59:59 ngày 03/12/2026; freeze tính năng 12:00 ngày 02/12; sản phẩm chạy online đến hết 11/12/2026.
