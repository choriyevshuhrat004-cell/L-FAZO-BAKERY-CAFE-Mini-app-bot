create table if not exists users (
  id bigint primary key,
  first_name text not null default '',
  last_name text not null default '',
  username text,
  lang text not null default 'uz' check (lang in ('uz','ru')),
  phone text not null default '',
  address text not null default '',
  points integer not null default 0 check (points >= 0),
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create table if not exists categories (
  id serial primary key,
  slug text not null unique,
  name_uz text not null,
  name_ru text not null,
  sort integer not null default 0,
  active boolean not null default true
);
create table if not exists products (
  id serial primary key,
  category_id integer not null references categories(id),
  name_uz text not null,
  name_ru text not null,
  desc_uz text not null default '',
  desc_ru text not null default '',
  image text not null default '',
  variants jsonb not null, -- [{uz, ru, price}]
  sale integer not null default 0 check (sale between 0 and 90),
  hit boolean not null default false,
  available boolean not null default true,
  deleted boolean not null default false,
  sort integer not null default 0
);
create table if not exists promos (
  id serial primary key,
  title_uz text not null, title_ru text not null,
  text_uz text not null default '', text_ru text not null default '',
  image text not null default '',
  cat text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  number serial,
  client_key uuid not null unique, -- ikki marta bosilganda ikkinchi buyurtma yaratilmaydi
  user_id bigint not null references users(id),
  kind text not null check (kind in ('delivery','pickup')),
  items jsonb not null,
  subtotal integer not null,
  discount integer not null default 0,
  delivery_fee integer, -- null: narxini operator aytadi
  points_used integer not null default 0,
  points_earned integer not null default 0,
  total integer not null,
  name text not null, phone text not null,
  address text not null default '',
  lat double precision, lng double precision,
  wanted_at text not null default '', -- "2027-05-15 14:30" yoki bo‘sh (tezroq)
  comment text not null default '',
  pay text not null check (pay in ('cash','card')),
  paid text not null default 'no' check (paid in ('no','review','yes','rejected')),
  receipt text not null default '',
  status text not null default 'new' check (status in ('new','accepted','ready','done','cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists orders_user_idx on orders(user_id, created_at desc);
create index if not exists orders_status_idx on orders(status, created_at desc);
-- Tortga maxsus buyurtma va stol band qilish
create table if not exists requests (
  id uuid primary key default gen_random_uuid(),
  number serial,
  client_key uuid not null unique,
  user_id bigint not null references users(id),
  kind text not null check (kind in ('cake','table')),
  name text not null, phone text not null,
  data jsonb not null,
  price integer,
  reply text not null default '',
  status text not null default 'new' check (status in ('new','accepted','done','cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists requests_user_idx on requests(user_id, created_at desc);
create table if not exists settings (key text primary key, value jsonb not null);
create table if not exists rate_hits (key text not null, at timestamptz not null default now());
create index if not exists rate_hits_idx on rate_hits(key, at);
-- Mijozlarga xabar: news — mijoz roziligi, blocked — botni to‘xtatgan
alter table users add column if not exists news boolean not null default true;
alter table users add column if not exists blocked boolean not null default false;
create table if not exists broadcasts (
  id uuid primary key default gen_random_uuid(),
  client_key uuid not null unique,
  text_uz text not null, text_ru text not null default '',
  image text not null default '',
  cat text not null default '',
  status text not null default 'sending' check (status in ('sending','done','stopped')),
  lease_until timestamptz, -- shu vaqtgacha bitta jarayon yuboryapti
  created_at timestamptz not null default now()
);
create table if not exists broadcast_to (
  broadcast_id uuid not null references broadcasts(id) on delete cascade,
  user_id bigint not null references users(id) on delete cascade,
  state text not null default 'wait' check (state in ('wait','sent','failed')),
  primary key (broadcast_id, user_id)
);
create index if not exists broadcast_wait_idx on broadcast_to(broadcast_id) where state='wait';
-- Ovozli salom har mijozga bir marta yuboriladi
alter table users add column if not exists greeted boolean not null default false;
