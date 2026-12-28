-- Example only. Copy to private-seed.sql, replace the sample values with your own,
-- and run it in Supabase, SQL Editor, after schema.sql. private-seed.sql is ignored by git.

insert into public.knowledge (kind, title, body)
select * from (values
 ('Price guide', 'Sample price guide', E'Package A: R0 (0 hrs).\nPackage B: R0 (0 hrs).'),
 ('Email template', 'Sample reply', E'Hi {first},\n\nThank you for your enquiry about {service}.'),
 ('Checklist', 'Sample checklist', E'First thing to check\nSecond thing to check')
) as v(kind, title, body)
where not exists (select 1 from public.knowledge);

insert into public.recurring_costs (name, amount, category, start_date)
select * from (values
 ('Sample monthly cost', 0.00, 'Software and subscriptions', date '2026-01-01')
) as v(name, amount, category, start_date)
where not exists (select 1 from public.recurring_costs);

-- Yearly revenue goal in rand, shown to owners on the Growth tab.
insert into public.settings (key, value) values ('revenue_goal', 0)
on conflict (key) do nothing;
