-- Anexos de moldes e do RH passam a ser privados. O site gera link temporário (1 hora) para quem está logado.
-- APLICAR SOMENTE DEPOIS que o site com js/anexos-url.js estiver publicado; antes disso as imagens deixam de abrir.
update storage.buckets set public = false where id in ('molde-anexos', 'rh-anexos');

-- Leitura do RH só para usuário ativo (molde-anexos já tinha política de leitura)
drop policy if exists rh_anexos_select_auth on storage.objects;
create policy rh_anexos_select_auth on storage.objects for select to authenticated
  using (bucket_id = 'rh-anexos' and (select private.usuario_ativo()));
