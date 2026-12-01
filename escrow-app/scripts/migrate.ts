import { readFileSync, readdirSync } from 'node:fs';
import postgres from 'postgres';

// Tạo hoặc nâng cấp bảng. Chạy một lần cho mỗi cơ sở dữ liệu và chạy lại mỗi khi có migration mới: npm run db:migrate
// (tự đọc .env.local). Không xóa dữ liệu. Cơ sở dữ liệu mới: chạy lib/schema.sql. Đã có bảng: chạy các tệp trong
// lib/migrations theo thứ tự, mỗi tệp viết dạng IF NOT EXISTS nên chạy lại an toàn. Dùng kết nối trực tiếp (UNPOOLED) nếu có.
async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error('Chưa đặt DATABASE_URL (xem .env.example).');
  const sql = postgres(url, { prepare: false, max: 1 });
  try {
    const existing = await sql`select to_regclass('public.deals') as t`;
    if (!existing[0].t) {
      await sql.unsafe(readFileSync(new URL('../lib/schema.sql', import.meta.url), 'utf8'));
      console.log('Đã tạo bảng.');
      return;
    }
    const dir = new URL('../lib/migrations/', import.meta.url);
    const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
    for (const f of files) {
      await sql.unsafe(readFileSync(new URL(f, dir), 'utf8'));
      console.log('Đã áp dụng', f);
    }
  } finally {
    await sql.end();
  }
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
