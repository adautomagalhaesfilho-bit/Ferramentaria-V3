-- 0011: todo registro ligado a molde passa a guardar também o id do cadastro (RG-25, etapa 1).
-- Só ACRESCENTA colunas e preenche; nenhum nome ou dado existente é alterado. Cópia anterior em backup_20261208.
begin;

create temp table _vinculos (tabela text, col_nome text, col_id text) on commit drop;
insert into _vinculos values
  ('copos','job','job_id'),('lancamentos','job','job_id'),('molde_anexos','job','job_id'),
  ('molde_contador_ciclos','job','job_id'),('molde_intervencoes','job','job_id'),('molde_itens','job','job_id'),
  ('molde_localizacao','job','job_id'),('molde_localizacao_historico','job','job_id'),
  ('molde_mapeamento_calcos','job','job_id'),('molde_pendencias','job','job_id'),
  ('molde_peso_verificacoes','job','job_id'),('ram','job','job_id'),('status_jobs','job','job_id'),
  ('prod_lancamentos','molde','molde_id'),('prod_lancamentos','molde_atual','molde_atual_id'),
  ('prod_lancamentos','molde_novo','molde_novo_id'),('prod_lancamentos','molde_outra_injetora','molde_outra_injetora_id');

-- Mantém o id e o nome combinando: id novo manda; nome novo (com o id igual) manda; registro novo sem id usa o nome.
create or replace function private.preencher_id_molde() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare i int := 0; n jsonb := to_jsonb(new); o jsonb; col text; idc text; v_nome text; v_id bigint; o_nome text; o_id bigint; novo jsonb := '{}';
begin
  if tg_op = 'UPDATE' then o := to_jsonb(old); end if;
  while i < tg_nargs loop
    col := tg_argv[i]; idc := tg_argv[i + 1]; i := i + 2;
    v_nome := n ->> col; v_id := (n ->> idc)::bigint;
    if tg_op = 'UPDATE' then o_nome := o ->> col; o_id := (o ->> idc)::bigint; end if;
    if v_id is not null and (tg_op = 'INSERT' or v_id is distinct from o_id) then
      select j.nome into v_nome from jobs j where j.id = v_id;
      if not found then raise exception 'Molde com id % não existe no cadastro.', v_id using errcode = '23503'; end if;
      novo := novo || jsonb_build_object(col, v_nome);
    elsif tg_op = 'INSERT' or v_nome is distinct from o_nome then
      v_id := null;
      if coalesce(v_nome, '') <> '' then select j.id into v_id from jobs j where j.nome = v_nome; end if;
      novo := novo || jsonb_build_object(idc, v_id);
    end if;
  end loop;
  new := jsonb_populate_record(new, novo);
  return new;
end $$;

do $$
declare t text; tabelas text[]; args text; v record;
begin
  for v in select * from _vinculos loop
    execute format('alter table public.%I add column if not exists %I bigint references public.jobs(id) on delete restrict', v.tabela, v.col_id);
    execute format('create index if not exists %I on public.%I (%I)', v.tabela || '_' || v.col_id || '_idx', v.tabela, v.col_id);
    execute format('update public.%I x set %I = j.id from public.jobs j where j.nome = x.%I and x.%I is null', v.tabela, v.col_id, v.col_nome, v.col_id);
  end loop;
  for t in select distinct tabela from _vinculos loop
    select string_agg(quote_literal(col_nome) || ',' || quote_literal(col_id), ',') into args from _vinculos where tabela = t;
    execute format('drop trigger if exists trg_id_molde on public.%I', t);
    execute format('create trigger trg_id_molde before insert or update on public.%I for each row execute function private.preencher_id_molde(%s)', t, args);
  end loop;
end $$;

-- Renomear o molde no cadastro renomeia o nome gravado em todos os registros ligados ao id.
create or replace function private.propagar_renomeacao_molde() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v record;
begin
  if new.nome is distinct from old.nome then
    for v in select * from (values
      ('copos','job','job_id'),('lancamentos','job','job_id'),('molde_anexos','job','job_id'),
      ('molde_contador_ciclos','job','job_id'),('molde_intervencoes','job','job_id'),('molde_itens','job','job_id'),
      ('molde_localizacao','job','job_id'),('molde_localizacao_historico','job','job_id'),
      ('molde_mapeamento_calcos','job','job_id'),('molde_pendencias','job','job_id'),
      ('molde_peso_verificacoes','job','job_id'),('ram','job','job_id'),('status_jobs','job','job_id'),
      ('prod_lancamentos','molde','molde_id'),('prod_lancamentos','molde_atual','molde_atual_id'),
      ('prod_lancamentos','molde_novo','molde_novo_id'),('prod_lancamentos','molde_outra_injetora','molde_outra_injetora_id')
    ) x(tabela, col_nome, col_id) loop
      execute format('update public.%I set %I = $1 where %I = $2', v.tabela, v.col_nome, v.col_id) using new.nome, new.id;
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists trg_propagar_renomeacao on public.jobs;
create trigger trg_propagar_renomeacao after update of nome on public.jobs
  for each row execute function private.propagar_renomeacao_molde();
commit;
