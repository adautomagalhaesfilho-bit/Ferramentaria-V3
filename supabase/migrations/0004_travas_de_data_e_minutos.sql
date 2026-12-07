-- Trava de segurança para lançamentos: data entre 01/01/2026 e amanhã; minutos entre 0 e 1440.
-- Motivo: o campo de data já gravou ano 0002 (corrigido em 04/12/2026). Agora o banco recusa valores absurdos.
create or replace function private.validar_lancamento()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.data is not null and (new.data < date '2026-01-01' or new.data > (now() at time zone 'America/Sao_Paulo')::date + 1) then
    raise exception 'Data do lançamento fora do período permitido (01/01/2026 até amanhã): %', new.data using errcode = '22008';
  end if;
  if new.minutos is not null and (new.minutos < 0 or new.minutos > 1440) then
    raise exception 'Minutos do lançamento inválidos (0 a 1440): %', new.minutos using errcode = '22003';
  end if;
  return new;
end $$;

drop trigger if exists trg_validar_lancamento on public.lancamentos;
create trigger trg_validar_lancamento before insert or update of data, minutos on public.lancamentos
  for each row execute function private.validar_lancamento();

drop trigger if exists trg_validar_lancamento on public.prod_lancamentos;
create trigger trg_validar_lancamento before insert or update of data, minutos on public.prod_lancamentos
  for each row execute function private.validar_lancamento();
