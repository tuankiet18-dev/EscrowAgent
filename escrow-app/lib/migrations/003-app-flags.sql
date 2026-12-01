-- Công tắc toàn hệ thống (ví dụ chế độ bấm tay cho vận chuyển mô phỏng).
create table if not exists app_flags (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
