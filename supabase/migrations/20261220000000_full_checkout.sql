-- Archive the retired product without deleting past orders or changing their terms.
ALTER TABLE public.products ALTER COLUMN advance_pct SET DEFAULT 100;
ALTER TABLE public.orders ALTER COLUMN advance_pct SET DEFAULT 100;
UPDATE public.products SET advance_pct = 100 WHERE advance_pct IS DISTINCT FROM 100;
UPDATE public.products SET active = false WHERE id = 'prod_base' OR slug = 'display-base';
