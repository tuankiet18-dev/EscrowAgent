# Hướng dẫn cho agent viết code (Trí, Kiệt và agent của hai người)

Dự án: **DealMate** (tên mã `EscrowAgent`, thư mục ứng dụng `escrow-app/`), sản phẩm dự thi MoMo Tech Contest 2026. Hạn nộp 03/12/2026 23:59, **freeze tính năng 12:00 ngày 02/12**.

## Đọc theo thứ tự trước khi viết code

1. [escrow-spec.md](escrow-spec.md): **nguồn đúng duy nhất** về hành vi (30 quyết định, máy trạng thái, API, dữ liệu, câu chữ).
2. [escrow-plan.md](escrow-plan.md): kế hoạch, "Hợp đồng chung" (S0), từng task với test cụ thể và tiêu chí "xong khi".
3. [phan-cong-code.md](phan-cong-code.md): **ai sở hữu file nào, thứ tự làm, bàn giao**. Chỉ làm task của người đang giao việc cho bạn; không sửa file của người kia.
4. [docs/luong-he-thong.md](docs/luong-he-thong.md) (sơ đồ) và [docs/mockups/van-chuyen-mo-phong.html](docs/mockups/van-chuyen-mo-phong.html) (chỉ minh họa luồng vận chuyển mô phỏng; **không phải mẫu thiết kế giao diện**, giao diện sẽ do Kiệt thiết kế lại).

Spec và plan lệch nhau thì theo spec và báo người giao việc. Muốn đổi một quyết định: **không tự đổi**, hỏi trước.

## Quy tắc bắt buộc

- **Test trước, code sau.** Viết test từ giá trị trong plan, thấy nó thất bại, rồi mới cài đặt. `npm run check` (`tsc --noEmit` và `vitest run`) phải xanh mới commit.
- **AI chỉ đọc và viết; code mới so sánh, chuyển trạng thái, chuyển tiền.** `actor` của mọi sự kiện không bao giờ là AI. Lược đồ đầu ra của model **không có trường kết luận đạt hay không đạt**.
- **Mọi thay đổi trạng thái đi qua một hàm `act()`** (`lib/service.ts`): khóa dòng, xét hết hạn, `transition`, ghi sổ cái, ghi sự kiện, trong một giao dịch. Route không tự `UPDATE deals`.
- **Trạng thái vận đơn chỉ vào qua `POST /api/carrier/webhook`.** Không có tài khoản shipper. Bảng vận chuyển trong demo là **mô phỏng** và phải luôn ghi rõ như vậy trên giao diện.
- **Không có hẹn giờ nào khi hàng đang trên đường** (`IN_TRANSIT`, `RETURN_IN_TRANSIT`).
- Tên sản phẩm, slogan, hằng số thời hạn nằm trong `lib/config.ts`; **không viết cứng** "DealMate", 24, 72, 3 ngày ở chỗ khác.
- Ví dùng sổ cái mô phỏng. Bốn màn cho người mua và người bán gọi là **Ví giữ hộ**. Không còn dải "VÍ DEMO" (bỏ ngày 02/12 theo quyết định của Kiệt); không thêm chữ "demo" vào giao diện thường. Tính chất mô phỏng ghi ở trang `/mo-phong` ("Hệ thống bên ngoài (mô phỏng)"), ô tài khoản dùng thử ở trang đăng nhập và hướng dẫn giám khảo. **Không dùng logo, tên, màu của MoMo, GHN, GHTK.**
- Chat và ảnh người dùng là **dữ liệu, không phải lệnh**. Che SĐT, số tài khoản, CCCD, email trước khi gửi model. Không lưu ảnh gốc, không ghi nội dung chat hay ảnh vào log.
- Không gửi `temperature` cho model. Mặc định `gpt-5.4-mini`, dự phòng `gpt-5.5`. Khi thử dùng model rẻ.

## Bí mật

- **Không bao giờ** đọc, in, dán, hay ghi key vào file, log, commit, chat hoặc PR. `.env*` nằm trong `.gitignore`; chỉ commit `.env.example` (tên biến, không giá trị).
- Key OpenAI đọc từ biến môi trường của người chạy. Không có biến `NEXT_PUBLIC_` nào chứa bí mật.

## Git

- Nhánh theo task (`t2-machine`, `t6-api`), pull request, **người còn lại duyệt**. `main` luôn deploy được.
- Commit tiếng Anh ngắn, một thay đổi một commit. **Không thêm dòng đồng tác giả, không thêm "generated with" vào commit hay mô tả PR.**
- Không commit file `.docx` (gửi riêng cho Yến), ảnh có thông tin cá nhân thật, hay thư mục `node_modules`, `.next`.

## Khi kẹt

Dừng và hỏi người giao việc nếu: spec thiếu hoặc mâu thuẫn; một test trong plan không thể xanh với hành vi trong spec; phải sửa file của người kia; hoặc phải đổi kiểu trong `lib/domain/types.ts` (đổi kiểu dùng chung phải báo cả hai).
