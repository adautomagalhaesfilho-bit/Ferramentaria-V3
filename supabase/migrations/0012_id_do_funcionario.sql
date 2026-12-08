-- 0012: funcionário também por id em todos os registros (RG-25, etapa 3). Só acrescenta e preenche.
-- Cópia anterior em backup_20261208. banco_horas, ferias, rh_parciais e lancamentos já tinham funcionario_id.

alter table public.avaliacoes_competencia add column if not exists funcionario_id bigint references public.funcionarios(id) on delete restrict;
create index if not exists avaliacoes_competencia_funcionario_id_idx on public.avaliacoes_competencia (funcionario_id);
alter table public.prod_lancamentos add column if not exists tecnicos_ids bigint[];

-- nome -> id (exato; se não achar, sem diferença de maiúsculas/espaços, só quando há um único)
create or replace function private.id_funcionario_por_nome(p_nome text) returns bigint
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r bigint; n int;
begin
  if coalesce(trim(p_nome), '') = '' then return null; end if;
  select f.id into r from funcionarios f where f.nome = p_nome limit 1;
  if r is not null then return r; end if;
  select count(*), min(f.id) into n, r from funcionarios f where lower(trim(f.nome)) = lower(trim(p_nome));
  return case when n = 1 then r else null end;
end $$;

create or replace function private.preencher_id_funcionario() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare n jsonb := to_jsonb(new); o jsonb; col text := tg_argv[0]; idc text := tg_argv[1];
  v_nome text := n ->> col; v_id bigint := (n ->> idc)::bigint; o_nome text; o_id bigint; novo jsonb := '{}';
begin
  if tg_op = 'UPDATE' then o := to_jsonb(old); o_nome := o ->> col; o_id := (o ->> idc)::bigint; end if;
  if v_id is not null and (tg_op = 'INSERT' or v_id is distinct from o_id) then
    select f.nome into v_nome from funcionarios f where f.id = v_id;
    if not found then raise exception 'Funcionário com id % não existe no cadastro.', v_id using errcode = '23503'; end if;
    novo := jsonb_build_object(col, v_nome);
  elsif tg_op = 'INSERT' or v_nome is distinct from o_nome then
    novo := jsonb_build_object(idc, private.id_funcionario_por_nome(v_nome));
  end if;
  new := jsonb_populate_record(new, novo);
  return new;
end $$;

-- prod_lancamentos.tecnicos é uma lista "A, B, C": guarda os ids na mesma ordem (só quando todos os nomes são achados).
create or replace function private.preencher_ids_tecnicos() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare nomes text[]; ids bigint[] := '{}'; x text; i bigint;
begin
  if tg_op = 'UPDATE' and new.tecnicos is not distinct from old.tecnicos then return new; end if;
  if coalesce(trim(new.tecnicos), '') = '' then new.tecnicos_ids := null; return new; end if;
  nomes := string_to_array(new.tecnicos, ',');
  foreach x in array nomes loop
    i := private.id_funcionario_por_nome(x);
    if i is null then new.tecnicos_ids := null; return new; end if;
    ids := ids || i;
  end loop;
  new.tecnicos_ids := ids;
  return new;
end $$;

update public.avaliacoes_competencia a set funcionario_id = f.id from public.funcionarios f
  where a.funcionario_id is null and f.nome = a.funcionario;
update public.avaliacoes_competencia a set funcionario_id = private.id_funcionario_por_nome(a.funcionario)
  where a.funcionario_id is null;
update public.ferias x set funcionario_id = private.id_funcionario_por_nome(x.funcionario) where x.funcionario_id is null;
update public.lancamentos x set funcionario_id = private.id_funcionario_por_nome(x.funcionario)
  where x.funcionario_id is null and coalesce(trim(x.funcionario), '') <> '';
update public.prod_lancamentos p set tecnicos_ids = (
  select array_agg(private.id_funcionario_por_nome(t.nome) order by t.ord)
  from unnest(string_to_array(p.tecnicos, ',')) with ordinality t(nome, ord))
  where coalesce(trim(p.tecnicos), '') <> '';
update public.prod_lancamentos set tecnicos_ids = null where tecnicos_ids is not null and array_position(tecnicos_ids, null) is not null;

do $$
declare v record;
begin
  for v in select * from (values ('banco_horas'),('ferias'),('rh_parciais'),('lancamentos'),('avaliacoes_competencia')) x(t) loop
    execute format('drop trigger if exists trg_id_funcionario on public.%I', v.t);
    execute format('create trigger trg_id_funcionario before insert or update on public.%I for each row execute function private.preencher_id_funcionario(%L, %L)', v.t, 'funcionario', 'funcionario_id');
  end loop;
end $$;
drop trigger if exists trg_ids_tecnicos on public.prod_lancamentos;
create trigger trg_ids_tecnicos before insert or update on public.prod_lancamentos
  for each row execute function private.preencher_ids_tecnicos();

-- Renomear o funcionário no cadastro renomeia o nome gravado em todos os registros ligados ao id.
create or replace function private.propagar_renomeacao_funcionario() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare t text;
begin
  if new.nome is distinct from old.nome then
    foreach t in array array['banco_horas','ferias','rh_parciais','lancamentos','avaliacoes_competencia'] loop
      execute format('update public.%I set funcionario = $1 where funcionario_id = $2', t) using new.nome, new.id;
    end loop;
    update public.prod_lancamentos p set tecnicos = (
      select string_agg(f.nome, ', ' order by u.ord) from unnest(p.tecnicos_ids) with ordinality u(id, ord)
      join public.funcionarios f on f.id = u.id)
    where p.tecnicos_ids @> array[new.id];
  end if;
  return new;
end $$;
drop trigger if exists trg_propagar_renomeacao on public.funcionarios;
create trigger trg_propagar_renomeacao after update of nome on public.funcionarios
  for each row execute function private.propagar_renomeacao_funcionario();
