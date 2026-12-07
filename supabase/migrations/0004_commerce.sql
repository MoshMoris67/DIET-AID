-- Product store, inventory, delivery, orders

create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort_order int not null default 0,
  active boolean not null default true
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text unique,
  slug text not null unique,
  name text not null,
  short_description text,
  description text,
  category_id uuid not null references public.product_categories(id),
  price bigint not null check (price >= 0),
  currency char(3) not null default 'UGX' references public.currencies(code),
  ingredients text,
  nutritional_info text,
  stock_on_hand int not null default 0 check (stock_on_hand >= 0),   -- maintained by inventory_movements trigger only
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  status public.product_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id) where status = 'active';
create trigger trg_products_updated before update on public.products for each row execute function public.set_updated_at();
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  alt text,
  sort_order int not null default 0
);

create table public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  active boolean not null default true
);
create table public.delivery_zone_locations (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.delivery_zones(id) on delete cascade,
  location_name text not null,    -- district / area name matched case-insensitively
  unique (zone_id, location_name)
);
create unique index delivery_zone_locations_name_key on public.delivery_zone_locations (lower(location_name));  -- a location belongs to one zone
create table public.delivery_rates (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.delivery_zones(id) on delete cascade,
  charge bigint not null check (charge >= 0),
  currency char(3) not null default 'UGX' references public.currencies(code),
  effective_from timestamptz not null default now(),
  active boolean not null default true
);

create sequence public.order_no_seq;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique default ('ORD-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('public.order_no_seq')::text, 5, '0')),
  customer_id uuid not null references public.customers(user_id),
  status public.order_status not null default 'pending',
  fulfilment public.fulfilment_type not null,
  delivery_zone_id uuid references public.delivery_zones(id),
  delivery_location text,
  delivery_address text,
  delivery_phone text,
  subtotal bigint not null check (subtotal >= 0),
  delivery_fee bigint not null default 0 check (delivery_fee >= 0),
  delivery_fee_overridden_by uuid references public.user_profiles(id),
  total bigint generated always as (subtotal + delivery_fee) stored,
  currency char(3) not null default 'UGX' references public.currencies(code),
  tracking_note text,
  placed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fulfilment = 'delivery' or delivery_fee = 0),                         -- collection never attracts a fee
  check (fulfilment = 'collection' or (delivery_address is not null and delivery_zone_id is not null))
);
create index orders_customer_idx on public.orders(customer_id, placed_at desc);
create index orders_status_idx on public.orders(status, placed_at desc);
create trigger trg_orders_updated before update on public.orders for each row execute function public.set_updated_at();
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_name text not null,
  unit_price bigint not null check (unit_price >= 0),
  quantity int not null check (quantity > 0),
  line_total bigint generated always as (unit_price * quantity) stored
);
create index order_items_order_idx on public.order_items(order_id);
create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  note text,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
alter table public.payment_allocations add constraint payment_allocations_order_fk foreign key (order_id) references public.orders(id);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  movement_type public.inventory_movement_type not null,
  quantity int not null check (quantity > 0),
  order_item_id uuid references public.order_items(id),
  note text,
  created_by uuid references public.user_profiles(id),
  created_at timestamptz not null default now()
);
create index inventory_product_idx on public.inventory_movements(product_id, created_at desc);
-- A sale movement is unique per order item, so a retried payment callback can never deduct stock twice.
create unique index inventory_one_sale_per_item on public.inventory_movements(order_item_id) where movement_type = 'sale';

create or replace function public.apply_inventory_movement() returns trigger language plpgsql security definer set search_path = public as $$
declare delta int;
begin
  delta := case new.movement_type when 'stock_received' then new.quantity when 'adjustment_in' then new.quantity when 'return' then new.quantity else -new.quantity end;
  update public.products set stock_on_hand = stock_on_hand + delta where id = new.product_id;  -- check constraint blocks negative stock
  return new;
end $$;
create trigger trg_inventory_apply after insert on public.inventory_movements for each row execute function public.apply_inventory_movement();
-- movements are append-only
create or replace function public.block_mutation() returns trigger language plpgsql as $$ begin raise exception '% is append-only', tg_table_name; end $$;
create trigger trg_inventory_immutable before update or delete on public.inventory_movements for each row execute function public.block_mutation();
create trigger trg_audit_immutable before update or delete on public.audit_logs for each row execute function public.block_mutation();

create table public.carts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.customers(user_id) on delete cascade,
  updated_at timestamptz not null default now()
);
create table public.cart_items (
  cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity int not null check (quantity between 1 and 100),
  primary key (cart_id, product_id)
);

create trigger audit_products after insert or update or delete on public.products for each row execute function public.audit_row_change('id');
create trigger audit_orders after insert or update or delete on public.orders for each row execute function public.audit_row_change('id');
create trigger audit_delivery_rates after insert or update or delete on public.delivery_rates for each row execute function public.audit_row_change('id');
create or replace view public.low_stock_products with (security_invoker = true) as
  select id, name, sku, stock_on_hand, low_stock_threshold from public.products where status <> 'inactive' and stock_on_hand <= low_stock_threshold;
