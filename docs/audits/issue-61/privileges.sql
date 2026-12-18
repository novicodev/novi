-- Read-only inventory; run with psql -X -f against a reviewed LOCAL database.
select version();
select nspname, nspacl from pg_namespace where nspname in ('public','graphql_public');
select c.relname, c.relkind, c.relrowsecurity, c.reloptions, c.relacl
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','graphql_public') and c.relkind in ('r','p','v','m','S') order by 1;
select r.rolname, c.relname, p.privilege,
 case when c.relkind='S' then has_sequence_privilege(r.oid,c.oid,p.privilege)
 else has_table_privilege(r.oid,c.oid,p.privilege) end as allowed
from pg_class c join pg_namespace n on n.oid=c.relnamespace
cross join pg_roles r cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER'),('MAINTAIN'),('USAGE')) p(privilege)
where n.nspname in ('public','graphql_public') and c.relkind in ('r','p','v','m','S')
and r.rolname in ('anon','authenticated','service_role')
and ((c.relkind='S' and p.privilege in ('SELECT','UPDATE','USAGE')) or (c.relkind<>'S' and p.privilege<>'USAGE')) order by 1,2,3;
select table_name,column_name,grantee,privilege_type from information_schema.column_privileges
where table_schema='public' and grantee in ('anon','authenticated','service_role','PUBLIC') order by 1,2,3,4;
select p.oid::regprocedure as signature,p.prosecdef,p.proacl,
 has_function_privilege('anon',p.oid,'EXECUTE') as anon,
 has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated,
 has_function_privilege('service_role',p.oid,'EXECUTE') as service_role
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','graphql_public') order by p.oid::regprocedure::text;
select defaclrole::regrole,defaclnamespace::regnamespace,defaclobjtype,defaclacl from pg_default_acl order by 1,2,3;
select * from pg_policies where schemaname='public' order by tablename,policyname;
