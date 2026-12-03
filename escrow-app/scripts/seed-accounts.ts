import { randomBytes, randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { hashPassword, type AccountRole } from '../lib/auth';

// Tạo hoặc đặt lại bốn tài khoản dùng thử: người mua, người bán, nhân viên DealMate, đơn vị vận chuyển (mô phỏng).
//   npm run seed:accounts            in câu SQL (chỉ chứa băm mật khẩu) để dán vào SQL Editor của Neon
//   npm run seed:accounts -- --apply chạy thẳng vào DATABASE_URL (đọc .env.local), mật khẩu không lưu ở đâu ngoài băm
// Mật khẩu người mua/người bán là công khai (hiện trên trang đăng nhập). Mật khẩu nhân viên và vận chuyển lấy từ
// SEED_STAFF_PASSWORD, SEED_CARRIER_PASSWORD; nếu không đặt thì sinh ngẫu nhiên và in ra một lần trên màn hình.
const DEMO_PASSWORD = 'dealmate2026';
const random = () => randomBytes(9).toString('base64url');

async function main() {
  const staffPassword = process.env.SEED_STAFF_PASSWORD || random();
  const carrierPassword = process.env.SEED_CARRIER_PASSWORD || random();
  const accounts: { email: string; name: string; role: AccountRole; password: string }[] = [
    { email: 'mua@dealmate.demo', name: 'Nguyễn Văn Mua', role: 'user', password: DEMO_PASSWORD },
    { email: 'ban@dealmate.demo', name: 'Nguyễn Văn Bán', role: 'user', password: DEMO_PASSWORD },
    { email: 'nhanvien@dealmate.demo', name: 'Nhân viên DealMate', role: 'staff', password: staffPassword },
    { email: 'vanchuyen@dealmate.demo', name: 'Đơn vị vận chuyển (mô phỏng)', role: 'carrier', password: carrierPassword },
  ];
  const rows = await Promise.all(accounts.map(async a => ({ ...a, ...(await hashPassword(a.password)), id: randomUUID() })));
  const statement = (r: (typeof rows)[number]) =>
    `insert into accounts(id,email,name,role,pw_salt,pw_hash) values ('${r.id}','${r.email}','${r.name.replace(/'/g, "''")}','${r.role}','${r.salt}','${r.hash}')\n` +
    `  on conflict (email) do update set name=excluded.name, role=excluded.role, pw_salt=excluded.pw_salt, pw_hash=excluded.pw_hash;`;

  if (process.argv.includes('--apply')) {
    const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
    if (!url) throw new Error('Chưa đặt DATABASE_URL (xem .env.example).');
    const sql = postgres(url, { prepare: false, max: 1 });
    try { for (const r of rows) await sql.unsafe(statement(r)); } finally { await sql.end(); }
    console.log('Đã tạo hoặc đặt lại 4 tài khoản.');
  } else {
    console.log(rows.map(statement).join('\n'));
    console.log('\n-- Dán các câu trên vào SQL Editor của Neon rồi chạy. Cần chạy migration 002 trước (bảng accounts).');
  }
  console.error('\nTài khoản:');
  for (const a of accounts) console.error(`  ${a.role.padEnd(8)} ${a.email.padEnd(26)} ${a.password}`);
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
