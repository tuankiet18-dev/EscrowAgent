// ROUTE ĐO TẠM (plan, Task 0 bước 6). XÓA TRƯỚC KHI NỘP cùng app/api/size.
// Mục đích: đo xem Vercel có cắt route chờ 30 giây không (route AI cần chờ 5–15 giây, tối đa 25 giây mỗi lần gọi).
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const ms = Math.min(Math.max(Number(new URL(request.url).searchParams.get('ms')) || 0, 0), 55_000);
  const started = Date.now();
  await new Promise(resolve => setTimeout(resolve, ms));
  return Response.json({ ok: true, waitedMs: Date.now() - started, region: process.env.VERCEL_REGION ?? null });
}
