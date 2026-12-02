# Ba thao tác cho người mua và người bán

Theo dõi triển khai và nghiệm thu ở [issue #37](https://github.com/tuankiet18-dev/EscrowAgent/issues/37) và [PR #36](https://github.com/tuankiet18-dev/EscrowAgent/pull/36).

| Màn | Thay đổi | Bằng chứng cần kiểm tra |
| --- | --- | --- |
| Trang chủ | Mở form ở đầu trang, khôi phục chat và vai qua đăng nhập, hiện cam kết từ lần tạo thành công | Chạm một lần, focus đúng, một lần tạo, link vào đúng giao dịch |
| Kiểm hàng | Lọc tiêu chí lệch, giải thích độ lệch pin, giữ các thao tác quyết định và chụp lại ở phần cần xác nhận | P2 lệch 9 điểm phần trăm, P1 khớp, tiêu chí chưa rõ luôn xử lý được |
| Giao dịch và Ví giữ hộ | Phiếu xem nhanh từ khoản được chọn, liên kết mở giao dịch, đóng về vị trí cũ | Đúng khoản đang giữ, trạng thái, người cần xử lý và sự kiện gần nhất. Giữ focus và bộ lọc |

Dùng API hiện có. Kiểm tra các điểm bấm và chuyển động trên máy tính và điện thoại, chế độ giảm chuyển động, nút đăng nhập qua chuyển trang, P1–P3 và npm run check. Kiệt duyệt và merge.
