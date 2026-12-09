-- Page icons from Notion (named icon + color, or emoji char in icon_name)
alter table public.events   add column if not exists icon_name text, add column if not exists icon_color text;
alter table public.sales    add column if not exists icon_name text, add column if not exists icon_color text;
alter table public.ledger   add column if not exists icon_name text, add column if not exists icon_color text;
alter table public.invoices add column if not exists icon_name text, add column if not exists icon_color text;
