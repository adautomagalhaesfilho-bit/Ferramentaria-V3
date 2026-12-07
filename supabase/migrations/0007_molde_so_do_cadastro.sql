-- Lançamento NOVO só aceita molde que existe no cadastro (jobs). Molde vazio continua permitido.
-- Vale só para inserção: lançamentos antigos não são tocados e a edição de um antigo segue liberada.
-- (Aplicada em produção em 2 passos; este arquivo é o resultado final.)
create or replace function private.validar_molde_cadastrado() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.job is not null and btrim(new.job) <> '' and not exists (select 1 from public.jobs where nome = new.job) then
    raise exception 'Molde "%" não existe no cadastro. Escolha um da lista.', new.job using errcode = '23514';
  end if;
  return new;
end $$;

create or replace function private.validar_molde_cadastrado_prod() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.molde is not null and btrim(new.molde) <> '' and not exists (select 1 from public.jobs where nome = new.molde) then
    raise exception 'Molde "%" não existe no cadastro. Escolha um da lista.', new.molde using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists trg_molde_cadastrado on public.lancamentos;
create trigger trg_molde_cadastrado before insert on public.lancamentos
  for each row execute function private.validar_molde_cadastrado();

drop trigger if exists trg_molde_cadastrado on public.prod_lancamentos;
create trigger trg_molde_cadastrado before insert on public.prod_lancamentos
  for each row execute function private.validar_molde_cadastrado_prod();
