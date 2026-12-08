-- 0010: itens do molde ligados ao estoque (RG-23). Guarda só molde + código + quantidade que o molde usa.
-- Descrição e saldo vêm sempre de estoque_itens. Mesmo padrão de acesso de molde_pendencias (usuário ativo).
begin;
create table public.molde_itens (
  id bigint generated always as identity primary key,
  job text not null,
  codigo text not null,
  quantidade numeric not null default 1 check (quantidade > 0),
  criado_em timestamptz not null default now(),
  unique (job, codigo)
);
create index molde_itens_codigo_idx on public.molde_itens (codigo);
alter table public.molde_itens enable row level security;
create policy auth_full_access on public.molde_itens for all to authenticated
  using ((select private.usuario_ativo())) with check ((select private.usuario_ativo()));

-- O código tem que existir no estoque (RG-23: só itens do estoque).
create or replace function private.validar_item_do_estoque() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from estoque_itens e where e.codigo = new.codigo) then
    raise exception 'O item % não existe no estoque.', new.codigo using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_item_do_estoque before insert or update of codigo on public.molde_itens
  for each row execute function private.validar_item_do_estoque();
commit;
