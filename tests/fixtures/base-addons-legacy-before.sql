-- Fictional local fixtures matching the seven audited evidence categories.
insert into auth.users(id,email,raw_app_meta_data) values ('23500000-0000-4000-8000-000000000001','historical-admin@novi.test','{"role":"admin"}');
do $$ declare label text; cid uuid; oid uuid; pid uuid; pkg uuid; tmpl uuid; begin
 select id into pkg from public.packages where slug='basico';
 select id into tmpl from public.templates where slug='basic-event';
 foreach label in array array['catalina','sara','mary','kelly','martha','test-one','test-two'] loop
  insert into public.customers(name) values('Historical fixture '||label) returning id into cid;
  insert into public.orders(customer_id,package_id,total,currency,status) values(cid,pkg,null,'COP','draft') returning id into oid;
  insert into public.projects(customer_id,order_id,package_id,template_id,slug,status) values(cid,oid,pkg,tmpl,'fixture-'||label,'draft') returning id into pid;
  insert into public.events(project_id,slug,name,type,template,form_answers,invitation_config) values(pid,'fixture-'||label,label,'xv','basic-event-v1','{"legacyFact":"preserve"}','{}');
  insert into public.project_onboarding_access(project_id,token_hash,issued_by) values(pid,encode(extensions.digest(label,'sha256'),'hex'),'23500000-0000-4000-8000-000000000001');
  if label in ('catalina','mary') then insert into public.guests(slug,token,name) values('fixture-'||label,replace(gen_random_uuid()::text,'-',''),'Fictional guest'); end if;
  if label in ('sara','kelly') then
   cid:=gen_random_uuid(); insert into auth.users(id,email) values(cid,label||'@novi.test');
   insert into public.organizer_accounts(user_id,slug,project_id) values(cid,'fixture-'||label,pid);
  end if;
 end loop;
 cid:=gen_random_uuid(); insert into auth.users(id,email) values(cid,'maria-jose-fixture@novi.test');
 insert into public.organizer_accounts(user_id,slug) values(cid,'fixture-maria-jose');
 insert into public.events(slug,name,type,template,invitation_config) values('fixture-maria-jose','Standalone fixture','xv','basic-event-v1','{}');
 insert into public.guests(slug,token,name) values('fixture-maria-jose',replace(gen_random_uuid()::text,'-',''),'Standalone guest');
end; $$;
