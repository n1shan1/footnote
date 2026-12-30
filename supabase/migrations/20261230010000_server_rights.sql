-- Newer Supabase projects no longer give the server's role any rights on new tables, so grant them here.
-- What visitors may read is granted next to each table. A table added later needs its own line for both.
grant select, insert, update, delete on all tables in schema public to service_role;
