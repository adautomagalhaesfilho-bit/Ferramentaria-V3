-- 0008: consulta de estoque da fábrica (RG-22). Só código, descrição, saldo, unidade, local e fornecedor.
-- Nenhuma coluna de preço/custo existe de propósito. Todo usuário ativo lê; só administrador publica.
begin;
create table public.estoque_itens (
  id bigint generated always as identity primary key,
  codigo text not null,
  descricao text,
  saldo numeric not null default 0,
  unidade text,
  local text not null default '',
  fornecedor text,
  fora_da_lista boolean not null default false,
  fora_da_lista_desde date,
  atualizado_em timestamptz not null default now(),
  unique (codigo, local)
);
create table public.estoque_execucoes (
  id bigint generated always as identity primary key,
  executada_em timestamptz not null default now(),
  origem text not null check (origem in ('rotina', 'importacao')),
  resultado text not null check (resultado in ('confirmada', 'divergente', 'falha')),
  itens integer not null default 0,
  detalhe text,
  usuario text
);
alter table public.estoque_itens enable row level security;
alter table public.estoque_execucoes enable row level security;
create policy leitura_ativos on public.estoque_itens for select to authenticated
  using ((select private.usuario_ativo()));
create policy leitura_ativos on public.estoque_execucoes for select to authenticated
  using ((select private.usuario_ativo()));

-- Publica uma leitura inteira de forma atômica: atualiza/insere os itens, marca como "fora da lista"
-- os que deixaram de vir e registra a execução. Só administrador.
create or replace function public.estoque_publicar(itens jsonb, origem text, usuario text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  if not (select private.usuario_admin()) then
    raise exception 'Somente administrador publica o estoque.' using errcode = '42501';
  end if;
  if origem not in ('rotina', 'importacao') then raise exception 'Origem inválida.'; end if;
  if jsonb_typeof(itens) <> 'array' or jsonb_array_length(itens) = 0 then
    raise exception 'Leitura vazia: nada foi publicado.' using errcode = '22023';
  end if;
  insert into estoque_itens (codigo, descricao, saldo, unidade, local, fornecedor, fora_da_lista, fora_da_lista_desde, atualizado_em)
  select x->>'codigo', x->>'descricao', coalesce((x->>'saldo')::numeric, 0), x->>'unidade',
         coalesce(x->>'local', ''), nullif(x->>'fornecedor', ''), false, null, now()
  from jsonb_array_elements(itens) x
  on conflict (codigo, local) do update set descricao = excluded.descricao, saldo = excluded.saldo,
    unidade = excluded.unidade, fornecedor = excluded.fornecedor, fora_da_lista = false,
    fora_da_lista_desde = null, atualizado_em = now();
  get diagnostics n = row_count;
  update estoque_itens e set fora_da_lista = true, fora_da_lista_desde = current_date
  where not e.fora_da_lista and not exists (
    select 1 from jsonb_array_elements(itens) x
    where x->>'codigo' = e.codigo and coalesce(x->>'local', '') = e.local);
  insert into estoque_execucoes (origem, resultado, itens, usuario) values (origem, 'confirmada', n, usuario);
  return jsonb_build_object('itens', n);
end $$;
revoke all on function public.estoque_publicar(jsonb, text, text) from public, anon;
grant execute on function public.estoque_publicar(jsonb, text, text) to authenticated;
commit;
