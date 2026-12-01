-- Danh tính theo link riêng từng bên (docs/deal-link-contract.md). Chỉ lưu băm SHA-256 của mã, không lưu mã.
-- Chạy lại nhiều lần an toàn (IF NOT EXISTS). Vai người tạo nằm trong sự kiện DEAL_CREATED.
create table if not exists deal_access (
  deal_id text not null references deals(id) on delete cascade,
  role text not null check (role in ('buyer','seller')),
  token_hash text not null unique,
  first_seen_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (deal_id, role)
);
