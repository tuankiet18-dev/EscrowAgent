// ROUTE ĐO TẠM (plan, Task 0 bước 6). XÓA TRƯỚC KHI NỘP cùng app/api/slow.
// Mục đích: đo xem Vercel nhận body bao nhiêu MB (ảnh kiểm hàng tối đa 3 MB).
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const bytes = (await request.arrayBuffer()).byteLength;
  return Response.json({ ok: true, bytes });
}
