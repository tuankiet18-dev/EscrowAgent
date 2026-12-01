# Hợp đồng link mua và link mời bán

**Bản Trí gửi Kiệt duyệt, 01/12/2026.** Trên `main` tại `4932a7c`, một phiên `sid` đóng cả hai vai theo [spec hiện hành](../escrow-spec.md). Dưới đây là đề xuất cho [luồng hai người dùng](ban-dung-that.md#2-việc-của-trí-máy-chủ). Trí và Kiệt cần chốt các mục cuối trước khi đổi spec, schema và client.

## Hợp đồng đề xuất cho giao dịch mới

| Khi nào | Client gửi | Máy chủ trả |
|---|---|---|
| Người mua lập giao dịch | `POST /api/deals` với `{chat, chatDate?}` như hôm nay | `201`, các trường của giao dịch ở cấp ngoài cùng, `viewerRole: "buyer"` và `accessLinks: {buyer, sellerInvite}`. Hai link cùng origin, cùng `/d/<dealId>`, mang hai token khác nhau sau dấu `#`. |
| Một bên mở link hoặc tải lại | Trang `/d/<dealId>` đọc fragment, gọi `GET /api/deals/<dealId>` với `Authorization: Bearer <token>` | `200` với `viewerRole` do máy chủ xác định. Chỉ bên bán nhận `secretCode` để chụp ảnh gói hàng, theo spec §10. Phản hồi đọc và cập nhật đều bỏ `accessLinks`. |
| Một bên hành động | Header như khi đọc, bỏ `role` khỏi JSON và multipart. Ví dụ `POST …/confirm` với `{termsVersion: 1}`, `POST …/fund` với `{}` | Phản hồi thành công theo vai như khi đọc. Máy chủ suy cả `actor` lẫn bên xác nhận từ token. Bên bán được xác nhận phần mình. Chỉ bên mua được khóa tiền. |
| Yêu cầu bị từ chối | Thiếu token, token sai hoặc token của deal khác, kể cả khi còn cookie tạo deal | `404 NotFound` cùng dạng `{error, message}`. Token đúng nhưng hành động thuộc bên kia trả `403 Forbidden`. Client mới còn gửi trường `role` trả `400 InvalidInput`. |

Máy chủ sinh token ngẫu nhiên riêng cho từng vai và chỉ lưu bản băm gắn với deal. Client giữ link mời từ lần tạo để người mua sao chép cho bên bán. Người cầm link có quyền của vai đó trong giao dịch, kể cả khi mở trên máy khác. Client chỉ chuyển token sang header cho API cùng origin. Phản hồi riêng tư dùng `Cache-Control: private, no-store`. Token, link đầy đủ và header xác thực phải được loại khỏi log. Cookie phiên vẫn có thể phục vụ hạn mức AI.

## Những chỗ phải ghép

Các đường dẫn dưới đây tính từ [thư mục API](../escrow-app/app/api). Nhóm hành động dùng tiền vẫn qua `act()` và sổ cái hiện có.

| Đường dẫn | Quyền dự kiến và chỗ cần sửa |
|---|---|
| `POST deals`, `GET deals/[id]` | Tạo hai link, đọc theo token. Hiện GET dùng `ownedSession` và query để chọn hồ sơ người xử lý. Cả hai token người dùng chỉ được đọc bản dành cho bên mình. Hồ sơ tranh chấp và phép quyết định cần quyền người xử lý do máy chủ cấp. |
| `deals/[id]/{terms,confirm}` | Cả hai bên. Giữ kiểm tra phiên bản bảng cam kết và quy tắc xóa cả hai xác nhận khi sửa. |
| `deals/[id]/{fund,cancel,receive,not-received,answer,inspect,discount-answer,return-ship,evidence,evidence/retake}` | Bên mua. Kiểm cả nhánh JSON và nhánh tải tệp ở các route nhận ảnh. |
| `deals/[id]/{decline,respond,ship,return-receive}` | Bên bán. `return-receive` có nhánh ảnh và nhánh xác nhận cuối. Cả hai phải dùng cùng danh tính. |
| `deals/[id]/decide`, `carrier/webhook` | Hành động lần lượt của người xử lý và vận chuyển mô phỏng. Máy chủ kiểm quyền riêng trước khi ghi sự kiện. Webhook tiếp tục là cửa duy nhất cập nhật vận đơn. |
| `session`, `session/advance`, `health` | Mở phiên/hạn mức AI và health vẫn dùng được trước khi có token. Reset và tua giờ chỉ tác động dữ liệu demo trong phạm vi giám khảo được cấp. Giao dịch người dùng dùng giờ thật. |

Hiện [client](../escrow-app/lib/client/api.ts) parse phản hồi bằng [DealResponseSchema](../escrow-app/lib/api-types.ts), yêu cầu `secretCode` và tự thêm `role` vào form ảnh. **Kiệt** ghép schema tạo deal với `accessLinks`, schema đọc/cập nhật theo vai, lưu link, gửi header và lấy vai từ phản hồi. **Trí** ghép xác thực vào route, thao tác khóa giao dịch, ảnh và ví. Kiệt sở hữu `lib/schema.sql` và migration; hai người cùng chốt cấu trúc trước khi Trí nối backend.

## Ba ca nghiệm thu của Trí

| Ca | Quan sát phải đạt |
|---|---|
| Token thiếu, sai hoặc thuộc deal khác | GET trả `404 NotFound` với cùng hình dạng lỗi. Kể cả cookie của người tạo cũng không cấp quyền đọc giao dịch mới. Số sự kiện và bút toán của deal giữ nguyên. |
| Xác nhận đúng người, khóa tiền đúng vai | Bên bán chỉ xác nhận phần mình. API từ chối trường `role` trong body. Khi bên mua xác nhận cùng phiên bản, deal sang `AWAITING_FUNDS`. Bên bán gọi `fund` hoặc bên mua gọi `return-receive` (JSON và multipart) đều nhận `403` trước khi xét trạng thái, không phát sinh bút toán. Bên mua gọi `fund` thành công chuyển đúng 15 triệu đồng mô phỏng vào ký quỹ, một sự kiện và một bút toán khóa. |
| Mở lại link mời trên máy khác | Hai lượt mở độc lập bằng cùng link thấy cùng deal, vai bán và mã chụp ảnh. Xác nhận của lần đầu hiện ở lần mở sau. Số dư không tăng, không có bút toán mới. Người mua thấy xác nhận bên bán. Phản hồi đọc và xác nhận của người mua đều ẩn mã chụp ảnh. |

[Ba test chạy được](../escrow-app/tests/api/deal-links.contract.ts) gọi route thật với PGlite và đầu ra trích xuất cố định, không cần key hay mạng. Chạy từ `escrow-app/`:

```sh
node --input-type=module -e "import { startVitest } from 'vitest/node'; await startVitest('test', [], {run:true,include:['tests/api/deal-links.contract.ts']})"
```

Trên `4932a7c` cả ba ca đều đỏ. Ca đầu dừng vì GET vẫn nhận cookie tạo deal. Hai ca sau dừng ở bước tạo vì thiếu hai link. Các bước tiếp theo trong hai ca đó chưa được thực thi. Bộ mặc định `npm run check` vẫn kiểm hợp đồng hiện hành. Khi chốt hợp đồng, Trí đổi tên tệp thành `deal-links.test.ts` để ba ca chạy trong CI, rồi triển khai đến khi xanh.

## Những quyết định cần Kiệt chốt với Trí

1. **Hình dạng API và link mời.** Bản kế hoạch cho phép chọn cookie hoặc header. Trí đề xuất Bearer cho quyền theo deal, `sid` cho hạn mức, cùng hai trường `accessLinks`, `viewerRole` và các mã lỗi ở trên. Người mua nhận cả link mời bán để chuyển tiếp. Vì vậy quyền đi theo người cầm link, ai mở cũng có thể dùng vai bán. Cần Kiệt xác nhận cách này phù hợp hay cần xác minh độc lập người nhận. Nếu cần màn hình “đã mở lời mời”, đề xuất một POST xác nhận mở link có thể gọi lại nhiều lần, tách khỏi GET thăm dò. Tín hiệu đó chỉ chứng tỏ link đã được dùng. Cần chốt riêng việc cấp lại link khi mất tab tạo vì DB chỉ lưu bản băm.
2. **Phạm vi giám khảo và deal cũ.** Đề xuất giữ cookie một người cho dữ liệu demo cũ và các preset trên môi trường giám khảo riêng. Deal mới từ chat dùng token. Cần Kiệt chốt môi trường, cách nhận diện loại deal phía máy chủ và thông tin xác thực cho người xử lý, vận chuyển, tua giờ và reset. `?judge=1` chỉ điều khiển giao diện. Sau khi chốt, Trí bổ sung ca kiểm quyền riêng cho các route này và chạy lại P1–P3 ở chế độ đã chọn.
3. **Ví theo bên.** Chốt ví theo bên trong một deal hay dùng chung qua nhiều deal, số dư mở ví từng bên và cách nhận diện người dùng qua các deal nếu dùng chung. Sổ cái hiện tính số dư theo `deal_id`. Cả hai phương án đều phải bảo đảm mở lại link bán không cấp tiền lần hai.
