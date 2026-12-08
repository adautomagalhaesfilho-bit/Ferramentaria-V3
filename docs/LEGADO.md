# LEGADO.md — versão em produção hoje e plano de migração

> Valores e regras específicas da Bomix: `docs/perfis/bomix.md`. Hoje parte desses valores ainda está como valor de fábrica dentro do código (ajuste da Usinagem, refeição, isentos, ciclo, limites); a coluna "Onde está hoje" do perfil mostra quais, e saem do código nos próximos passos.

Este documento descreve **o que existe agora** (para quem precisa mexer no código atual) e como chegar ao desenho de `ARQUITETURA.md`. Retrato de 18/11/2026, `main` no commit 1375d60.

## 1. Como a versão atual é feita
- Site estático (HTML + JavaScript puro) no GitHub Pages, ligado direto ao Supabase (Postgres + Auth + 1 função de IA). Bibliotecas hospedadas no próprio site em `js/vendor/` (versões fixas, sem CDN): Chart.js 4.5.1, datalabels 2.0.0, supabase-js 2.45.4, SheetJS 0.18.5, ExcelJS 4.4.0. PWA mínimo (`sw.js`, sem cache).
- 1 `app.html`, 31 arquivos JS (~920 KB), 1 CSS (560 linhas); ~30 `<script>` em ordem manual com `?v=` manual; variáveis globais; HTML montado com `innerHTML` e `onclick`.
- Banco: 38 tabelas, 59 políticas de acesso (todas as tabelas com RLS), 6 funções, 1 gatilho, 12 chaves estrangeiras; esquema em `supabase/schema/`.
- Agendamento `horas-extras-0700` (pg_cron, 07:00 de Brasília).
- Sem testes no repositório, sem CI, sem API pública, sem `empresa_id`.

## 2. Mapa de arquivos
| Assunto | Arquivo(s) |
|---|---|
| Banco, auth, domínio de dados (`db`) | `js/supabase.js` |
| Entrada, login, menu, sessão, permissões | `js/app.js` |
| Apontamento bancada/usinagem | `js/apontamentos.js`, `js/wizard-usinagem.js` |
| Apontamento produção (injetoras) | `js/producao.js` |
| Dashboard (meta, ocupação, refeição, turnos) | `js/dashboard.js` |
| Diagnóstico da meta | `js/diagnostico-meta.js` |
| Confiabilidade do molde | `js/confiabilidade.js` |
| Ficha do molde | `js/ficha.js` + `js/ficha-secoes.js` (seções abertas por padrão, recolhe/abre pelo título) |
| PCM e indicadores | `js/pcm.js`, `js/pcm-indicadores.js` |
| RH | `js/rh.js` |
| Banco de horas | `js/banco-horas.js`, `js/dominio-banco-horas.js` |
| Configurações da empresa (tela do administrador) | `js/configuracoes.js`, `js/configuracoes-salvar.js`, regras em `js/dominio-config-form.js` |
| Exportar moldes (Excel) | `js/exportar-moldes.js` |
| Assistente de IA (Miguelito) — **desativado em 23/11/2026** | `js/miguelito.js` (removido do repositório em 07/12/2026; recuperável pelo histórico do git), `supabase/functions/miguelito/index.ts` (no Supabase responde "desativado") |

## 3. Onde cada regra mora hoje
| Regra | Implementação atual | Observação |
|---|---|---|
| RG-01 escala | `js/dominio-escala.js` (`funcTrabalhaEmDia`, `turmaEmDia`), configurado por `turnos.dias_semana` e `config_sistema` (`rodizio_start`, `rodizio_turma_start`) | a função SQL `sincronizar_horas_extras` também lê `turnos` e `config_sistema` (migração `0001`) |
| RG-02 capacidade | `capMinutosPorTurno` em `js/dominio-escala.js`, lendo `turnos.capacidade_min` | `calcularCapBancada` (`dashboard.js`) não aplica o RG-03 (sem efeito: ajuste é só da Usinagem) |
| RG-03 ajuste por setor | `capMinutosNaData` em `js/dominio-escala.js`, lendo `config_sistema.ajustes_capacidade` | migrado em 18/11/2026; falta a tela e a vigência com histórico |
| RG-04 turno na data | `turnoNaData` em `js/dominio-escala.js` | |
| RG-05 meta | `calcularMeta` (`dashboard.js`); `diagnostico-meta.js` repete dia a dia | |
| RG-06 isentos | `isSupervisor` em `js/dominio-escala.js`, lendo `config_sistema.isentos_meta` | **ainda resta a cópia em SQL** (`sincronizar_horas_extras`) |
| RG-07 união de tempo | `js/dominio-tempo.js` (`tempoHM`, `tempoIntervalo`, `tempoMesclar`, `tempoUnico`), usado por `dashboard.js`, `diagnostico-meta.js` e `banco-horas.js` | a união de blocos na função SQL continua escrita em SQL (cópia da regra; só o resultado é conferido) |
| RG-08 refeição | `almocoAjusteDia`, `refeicaoDireitoMin` em `js/dominio-refeicao.js`, lendo `config_sistema.refeicao_*`; aplicado também em `diagnostico-meta.js` | `apontamentos.js` (`_calcularMinutos`) ainda desconta 70 min fixos em dados antigos |
| RG-09 automático/ocupação | `_minutosMaquina`, `_minutosAutoLanc`, `_ocupacaoPorGrupo` | |
| RG-10 início produtivo | junto de RG-03 | |
| RG-11 saldo | `banco-horas.js` | |
| RG-12 hora extra | função SQL `sincronizar_horas_extras` (migração `0001`) | só o agendamento a chama; lê a configuração |
| RG-13 ciclo do relatório | `bancoHorasCiclo` (`js/dominio-banco-horas.js`), dia de início em `config_sistema.bh_ciclo_dia_inicio` | |
| RG-14 ocorrência | `confCalcular`, `confLimitesOcorrencia` (`confiabilidade.js`), limites em `config_sistema` (`ocorrencia_gap_*`) | |
| RG-15 parada programada | filtros `!parada_programada` em `confiabilidade.js` e `dashboard.js` | **`pcm-indicadores.js` ainda conta como corretiva** |
| RG-16 MTTR | soma de trabalho na `main`; tempo corrido no **PR #64 (não mergeado)** | |
| RG-17 MTBF | `confCalcular` | |
| RG-18 diagnóstico | `diagnostico-meta.js` | |
| RG-19 perfis | `app.js` (tela) + `usuario_ativo()`/`usuario_admin()` (banco) | perfis em uso: admin, gestor, supervisor, pcm, operador |
| RG-21 criticidade A/B/C | `js/dominio-criticidade.js` (cálculo) + `js/pcm-criticidade-dados.js` e `js/pcm-criticidade.js` (aba Criticidade do PCM); parâmetros em Configurações (`crit_*` em `config_sistema`) | MTTR = `mttrTotal` de `confCalcular` (tempo somado, como na ficha) até a RG-16 ser liberada |
| RG-22 estoque | `js/dominio-estoque.js` (regras) + `js/estoque.js` (tela e importação da planilha); `js/dominio-filtro-colunas.js` + `js/estoque-filtros.js` (filtro por coluna estilo Excel); tabelas `estoque_itens` e `estoque_execucoes` e função `estoque_publicar` (migração 0008); parâmetros `estoque_*` em Configurações | Rotina automática (leitura do ERP 2x e envio) ainda não existe: depende de computador e usuário de consulta no TI |
| RG-23 itens do molde | `js/dominio-molde-itens.js` (regras) + `js/ficha-itens.js` (card na ficha) + coluna "Moldes" em `js/estoque.js`; tabela `molde_itens` e trava `trg_item_do_estoque` (migração 0010) | Sem categorias e sem itens fora do estoque, por decisão; acesso de escrita como `molde_pendencias` (usuário ativo), limite por perfil no banco fica com o item S2 |
| RG-24 nome clicável | `js/atalhos.js` (`moldeClicavel`) + `nomeTecnicoClicavel` em `js/rh.js`; aplicado em apontamentos, histórico, produção, PCM, copos, fichas, banco de horas, férias, RAM, criticidade e estoque | Telas que ainda mostram nome solto devem ser corrigidas ao serem tocadas; sem teste automático (é tela) |
| RG-25 referência por id (molde) | migração 0011: colunas `job_id`/`molde_*_id` em 16 campos de 15 tabelas, trigger `trg_id_molde` (`private.preencher_id_molde`) e `trg_propagar_renomeacao` em `jobs`; cópia anterior em `backup_20261208` | Etapa 1 (banco) feita; telas ainda buscam por nome (etapa 2); funcionário nas demais tabelas (etapa 3) |
| RG-25 referência por id (funcionário) | migração 0012: `avaliacoes_competencia.funcionario_id`, `prod_lancamentos.tecnicos_ids` (lista de ids na ordem de `tecnicos`), triggers `trg_id_funcionario`, `trg_ids_tecnicos` e `trg_propagar_renomeacao` em `funcionarios`; cópia anterior em `backup_20261208` | Etapa 3 (banco) feita; sem id ficam nomes fora do cadastro (Raul, Adailton Barbosa, Vanildo Lima Azevedo) e "Sem Operador" |
| RG-25 etapa 2 (telas por id): ficha do molde | `js/dominio-molde-ref.js` (`moldeFiltroPorId`) + `js/molde-ref.js` (`moldeFiltro`, mapa nome→id em cache); usado em ficha, confiabilidade, anexos, ciclos, calços, RAM, status, localização e itens do molde | Fora do cadastro cai para o nome. Parte 2: PCM (último lançamento, movimentação, pendências), copos, apontamentos, descrição do último lançamento e gravação da localização. Etapa 2 concluída: dashboard, produção e histórico não filtram por nome no servidor; só agrupam em memória por nome, que o banco mantém igual ao cadastro ao renomear (trigger). |
| RG-20 auditoria | `registrarLog` (`auditoria.js`) → `log_alteracoes`; lançamentos: `db._logLancamento` (`supabase.js`); avisos de horário: `js/dominio-lancamento.js` + `_avisosHorarioForm` (`apontamentos.js`) | |

## 4. Custos e riscos conhecidos
- Arquivos grandes (dashboard 86 KB, rh 81, apontamentos 65, pcm 60, app 54, pcm-indicadores 53, banco-horas 51, diagnostico-meta 40, supabase 39, ficha 31) e linhas de até ~1.200 caracteres: cada alteração exige muita leitura.
- 133 chamadas diretas ao banco fora de `supabase.js`; ~258 nomes de setor e ~78 de turno/turma escritos direto no código.
- Pessoas e moldes ligados por nome em texto em várias tabelas.
- Segurança pendente: proteção de senha vazada desativada (decisão: não ligar agora); `ia_config`/`ia_uso` com RLS sem política (sem uso, IA desativada); revogar a chave da IA no painel da Anthropic; backups (plano gratuito do Supabase não tem backup automático: ver `supabase/schema/README.md`). Resolvido em 23/11/2026: `usuario_admin()`/`usuario_ativo()` agora ficam no schema `private` (migração 0003).

## 5. Plano de migração (do legado ao desenho de `ARQUITETURA.md`)
**Etapa A — Especificação e rede de proteção (em andamento)**
- [x] `CLAUDE.md`, `REGRAS.md`, `MULTIEMPRESA.md`, `ARQUITETURA.md`, `LEGADO.md`
- [x] Esquema do banco versionado (`supabase/schema/`)
- [ ] Casos de ouro de `REGRAS.md` como testes em `tests/dominio/`
- [ ] Execução automática dos testes no GitHub
**Etapa B — Núcleo de domínio extraído (1 pull request por assunto, resultado idêntico na tela)**
tempo → escala → refeição → meta/ocupação → banco de horas (unificando a cópia SQL) → confiabilidade.
**Etapa C — Parametrização (concluída em 18/11/2026):** o legado lê `turnos` e `config_sistema` em vez de constantes, e a tela **Configurações** (só administrador) altera tudo, com registro no Log de Alterações. Primeira versão: a mudança vale daqui para frente; "vale a partir de" por parâmetro e pré-visualização do efeito ficam para depois (o ajuste por setor já tem data de início).
**Etapa D — Dados:** fechar as 133 chamadas diretas em repositórios; ids no lugar de nomes; `empresa_id` e política por empresa; migrações numeradas.
**Etapa E — Decisão de plataforma (ADR-001)** com o domínio já testado: manter e evoluir (Supabase) ou reimplantar em outra base (por exemplo, o pedido da Bomix de Laravel/MySQL). O domínio testado serve nos dois caminhos.
**Etapa F — API, integrações, marca branca, operação** conforme `ARQUITETURA.md` §5 e §8, e piloto com duas empresas.

## 6. Como mexer no legado enquanto isso
1. Regra nova ou alterada: atualizar `REGRAS.md` primeiro e aprovar o texto.
2. Implementar no ponto da tabela da seção 3, **sem criar nova cópia** da mesma conta; se precisar de uma já existente, reutilizar a função.
3. Subir o `?v=` do arquivo alterado em `app.html`.
4. Conferir com números reais (consulta ao banco) e registrar correções de dados em `log_alteracoes`.

## Anexos privados (07/12/2026)
Pastas `molde-anexos` e `rh-anexos` do Storage passam a ser privadas (`supabase/migrations/0005_anexos_privados.sql`).
O banco continua guardando o endereço antigo; `js/anexos-url.js` troca por link temporário de 1 hora ao exibir
(`buscarAnexosMolde`, ficha do molde em `supabase.js` e lista de parciais do RH em `rh.js`).
Travas de data (01/01/2026 até amanhã) e minutos (0 a 1440) nos lançamentos: `0004_travas_de_data_e_minutos.sql`.
