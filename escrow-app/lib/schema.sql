create table sessions (
  id text primary key, created_at timestamptz default now(),
  clock_offset_ms bigint not null default 0, ai_calls int not null default 0);
create table rate_ip (ip_hash text, hour_bucket bigint, calls int, primary key (ip_hash, hour_bucket));
create table deals (
  id text primary key, session_id text not null references sessions(id) on delete cascade,
  preset text, state text not null, terms_version int not null default 1,
  extract jsonb not null, terms jsonb not null, price bigint, deposit bigint,
  agreed_deadline bigint, ship_deadline bigint, delivery_deadline bigint,
  inspection_deadline bigint, dispute_deadline bigint, offer_deadline bigint,
  return_deadline bigint, return_receive_deadline bigint,
  shipped_ids jsonb, goods_with text, discount_offer bigint,
  inspect_flags jsonb not null default '{"hasOpenIssue":false,"idMismatch":false}',
  confirmed_buyer boolean default false, confirmed_seller boolean default false,
  secret_code text not null, created_at timestamptz default now());
create table shipments (
  waybill text primary key, deal_id text not null references deals(id) on delete cascade,
  leg text not null check (leg in ('out','return')), carrier text not null default 'simulated',
  status text not null default 'created', created_at bigint not null);
create table shipment_events (
  id bigserial primary key, waybill text not null references shipments(waybill) on delete cascade,
  status text not null, at bigint not null, source text not null, raw jsonb,
  idem_key text unique);  -- carrier:{waybill}:{status}; null cho failed, delivering (được lặp)
create table evidence (
  id text primary key, deal_id text references deals(id) on delete cascade,
  stage int not null, kind text not null, image_sha256 text not null, read_value jsonb not null, at bigint not null);
-- stage: 1 gửi hàng, 2 kiểm hàng, 3 nhận hàng trả. kind: package | id | inspect | unbox | return
create table answers (deal_id text, key text, verdict text, source text, note text, primary key (deal_id, key));
create table events (id bigserial primary key, deal_id text references deals(id) on delete cascade,
  at bigint not null, actor text not null, type text not null, payload jsonb);
create table ledger (id bigserial primary key, deal_id text references deals(id) on delete cascade,
  kind text not null, from_acct text, to_acct text, amount bigint not null check (amount > 0),
  idem_key text unique not null, at bigint not null);

-- Danh tính theo link riêng từng bên (docs/deal-link-contract.md). Chỉ lưu băm SHA-256 của mã, không lưu mã.
-- Chạy lại nhiều lần an toàn (IF NOT EXISTS). Vai người tạo nằm trong sự kiện DEAL_CREATED.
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
create table if not exists deal_access (
  deal_id text not null references deals(id) on delete cascade,
  role text not null check (role in ('buyer','seller')),
  token_hash text not null unique,
  first_seen_at timestamptz,
  account_id text references accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (deal_id, role)
);
-- Công tắc toàn hệ thống (ví dụ chế độ bấm tay cho vận chuyển mô phỏng).
create table if not exists app_flags (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
