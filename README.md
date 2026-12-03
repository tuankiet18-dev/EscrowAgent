# DealMate (EscrowAgent)

Sản phẩm dự thi MoMo Tech Contest 2026 của nhóm 3 bé bé 3. **Mua bán trên chat, tiền được giữ hộ đến khi nhận đúng hàng.**

Người mua dán đoạn chat (hoặc ảnh chụp chat), AI lập bảng cam kết, mỗi điều khoản kèm câu chat gốc và cảnh báo nếu chat có dấu hiệu lừa đảo. Hai bên đồng ý, tiền khóa trong ví giữ hộ. Người bán gửi hàng kèm ảnh có mã đối chiếu, người mua chụp ảnh kiểm hàng, code so từng mục với cam kết rồi mới chuyển tiền. Sai thì trả hàng, giảm giá hoặc nhờ nhân viên DealMate phân xử. AI chỉ đọc và viết; so sánh, chuyển trạng thái và chuyển tiền do code làm.

Ví, đơn vị vận chuyển và nhân viên là **mô phỏng**; không phải tiền thật, không liên kết ví điện tử hay đơn vị vận chuyển thật nào.

## Dùng thử

- **Link:** https://dealmate-escrow.vercel.app/
- **Hướng dẫn sử dụng một trang (tài khoản dùng thử, luồng từng bước, chat và ảnh mẫu):** [docs/huong-dan-giam-khao.pdf](docs/huong-dan-giam-khao.pdf)

## Mã nguồn

Ứng dụng nằm ở [`escrow-app/`](escrow-app/). Cách chạy, công nghệ, biến môi trường, tài sản có sẵn, thư viện mã nguồn mở và công cụ AI đã dùng: xem [escrow-app/README.md](escrow-app/README.md).

Tóm tắt: Next.js 16, React 19, TypeScript, Tailwind CSS 4, Postgres (Neon), zod, OpenAI API, Vitest (371 test). Triển khai trên Vercel.

```bash
cd escrow-app
npm ci
cp .env.example .env.local   # đặt NEXT_PUBLIC_API_MODE=mock để chạy không cần cơ sở dữ liệu và AI
npm run dev                  # http://localhost:3000
```

## Tài liệu trong repo

| File | Nội dung |
|---|---|
| [escrow-spec.md](escrow-spec.md) | Spec: các quyết định, máy trạng thái, API, dữ liệu, câu chữ |
| [escrow-plan.md](escrow-plan.md) | Kế hoạch theo task, test và tiêu chí xong |
| [docs/luong-he-thong.md](docs/luong-he-thong.md) | Sơ đồ luồng hệ thống |
| [docs/kich-ban-demo.md](docs/kich-ban-demo.md), [docs/kich-ban-video.md](docs/kich-ban-video.md) | Kịch bản demo và video |
| [docs/ma-tran-kiem-thu.md](docs/ma-tran-kiem-thu.md) | Ma trận kiểm thử thủ công |
| [spike/](spike/README.md) | Bài thử AI ban đầu: trích cam kết từ chat, đọc ảnh |
