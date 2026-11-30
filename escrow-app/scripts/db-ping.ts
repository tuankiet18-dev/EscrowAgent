import postgres from 'postgres';

// Kiểm tra DATABASE_URL: chạy `select 1`. Dùng: npm run db:ping
const url = process.env.DATABASE_URL;
if (!url) throw new Error('Chưa đặt DATABASE_URL (xem .env.example).');
const sql = postgres(url, { prepare: false, max: 1 });
try {
  const [row] = await sql`select 1 as ok`;
  console.log(row.ok);
} finally {
  await sql.end();
}
