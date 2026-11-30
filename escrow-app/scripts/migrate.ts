import { readFileSync } from 'node:fs';
import postgres from 'postgres';

// Tạo bảng từ lib/schema.sql. Chạy một lần cho mỗi cơ sở dữ liệu: npm run db:migrate
// Không xóa dữ liệu: chỉ chạy khi bảng chưa tồn tại.
const url = process.env.DATABASE_URL;
if (!url) throw new Error('Chưa đặt DATABASE_URL (xem .env.example).');
const sql = postgres(url, { prepare: false, max: 1 });
try {
  const existing = await sql`select to_regclass('public.deals') as t`;
  if (existing[0].t) {
    console.log('Bảng đã có, bỏ qua.');
  } else {
    await sql.unsafe(readFileSync(new URL('../lib/schema.sql', import.meta.url), 'utf8'));
    console.log('Đã tạo bảng.');
  }
} finally {
  await sql.end();
}
