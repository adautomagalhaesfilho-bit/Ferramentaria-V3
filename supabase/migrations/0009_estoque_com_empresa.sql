-- 0009: o saldo do estoque é por empresa + código + local (o ERP guarda o mesmo item em mais de uma empresa).
-- Nenhum filtro por empresa na tela: aparece tudo, com a coluna Empresa para as linhas fazerem sentido.
alter table public.estoque_itens add column empresa text not null default '';
alter table public.estoque_itens drop constraint estoque_itens_codigo_local_key;
alter table public.estoque_itens add constraint estoque_itens_empresa_codigo_local_key unique (empresa, codigo, local);
-- A função estoque_publicar passou a usar a empresa na chave (atualizada em produção junto com esta migração).
