-- Remove a senha antiga (guardada na tabela de usuários antes do Supabase Auth). O login nunca mais a usou.
-- Aplicada em produção em 07/12/2026 a pedido do Adauto. Na cópia de segurança de 07/10 os valores foram zerados.
alter table public.usuarios drop column if exists senha;
update backup_20261007.usuarios set senha = null where senha is not null;
