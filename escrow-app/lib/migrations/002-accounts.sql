-- Tài khoản đăng nhập (user: người mua/bán, staff: nhân viên DealMate, carrier: đơn vị vận chuyển mô phỏng).
-- Mật khẩu chỉ lưu băm scrypt kèm muối. Phiên đăng nhập chỉ lưu băm SHA-256 của mã trong cookie.
create table if not exists accounts (
  id text primary key,
  email text not null unique,
  name text not null,
  role text not null check (role in ('user','staff','carrier')),
  pw_salt text not null,
  pw_hash text not null,
  created_at timestamptz not null default now()
);
create table if not exists account_sessions (
  token_hash text primary key,
  account_id text not null references accounts(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
-- Gắn vai trong giao dịch với tài khoản đã đăng nhập (null nếu chỉ dùng link).
alter table deal_access add column if not exists account_id text references accounts(id) on delete set null;
