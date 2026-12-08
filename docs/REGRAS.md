# REGRAS.md — regras de negócio do produto

Este documento define **como o produto calcula as coisas**. É a fonte da verdade: código e testes seguem este texto, nunca o contrário.

## Como ler
- **ID** (`RG-xx`): usado em pedidos, PRs, testes e mensagens de erro.
- **Padrão**: igual para todas as empresas. Só muda por decisão de produto.
- **Parâmetro**: cada empresa define o valor na tela de configuração. Este documento diz **que parâmetros existem e como a regra os usa**; os **valores** de cada empresa ficam no perfil dela (`docs/perfis/`), nunca aqui.
- **Vigência**: todo parâmetro tem "vale a partir de". Mudar uma regra nunca altera o passado já fechado.
- **Casos de ouro**: exemplos numéricos que viram testes automáticos. Regra sem caso de ouro não está pronta.
- **Perfil da empresa** (`docs/perfis/<empresa>.md`): valores configurados e regras **específicas** daquela empresa, com os casos de aceite dela. A primeira é `perfis/bomix.md`. Este documento não cita nenhuma empresa.

Fluxo para mudar uma regra: editar aqui → aprovar o texto → ajustar casos de ouro → implementar.

---

## 1. Vocabulário
| Termo | Significado |
|---|---|
| Empresa | cliente do produto; tudo pertence a uma empresa |
| Setor | área da empresa (ex.: Usinagem, Bancada, Produção, Projeto) |
| Pessoa | funcionário/técnico que faz apontamentos |
| Turno | modelo de jornada (horário, dias, capacidade) |
| Escala | regra que diz em quais dias um turno trabalha |
| Apontamento (lançamento) | registro de tempo: quem, o quê, onde (máquina/molde), início e fim |
| Capacidade | minutos que a pessoa ou a máquina deveria entregar no dia |
| Meta | soma da capacidade no período, descontadas ausências |
| Ocupação | tempo apontado ÷ meta (ou ÷ capacidade da máquina) |
| Ocorrência | falha de um molde, agrupando corretivas que são a mesma falha |

---

## 2. Escala, turnos e meta

### RG-01 Escala de trabalho — parâmetro por turno
Cada turno tem um **tipo de escala**:
- **Semanal**: lista de dias da semana em que trabalha; feriado da empresa é folga. Ex.: 5x2 = segunda a sexta; 6x1 = segunda a sábado.
- **Rodízio**: ciclo de N dias com X dias de trabalho seguidos de folga, com **data de início do ciclo** e **qual turma começa**. Ex.: 2x2 com duas turmas (A e B): A trabalha os dois primeiros dias do ciclo, B os dois seguintes.

*Parâmetros:* nome do turno, tipo de escala, dias da semana (semanal) ou tamanho do ciclo, data de início e turma inicial (rodízio).
*Caso de ouro (rodízio 2x2, início no dia D, turma inicial A):* D e D+1 → A trabalha, B folga; D+2 e D+3 → B trabalha, A folga; D+4 volta A.
*Caso de ouro (semanal seg–sex):* sábado, domingo e feriado → folga.

### RG-02 Capacidade diária — parâmetro por turno
Minutos esperados de trabalho por dia de escala, já descontados intervalos. Vem do cadastro do turno (entrada, saída, intervalo).
*Caso de ouro:* turno cadastrado com capacidade 500 → a meta de um dia de escala é 500, não importa o nome do turno.

### RG-03 Ajuste de capacidade por setor — parâmetro com vigência
Uma empresa pode reduzir ou aumentar a capacidade diária de um **setor + turnos** a partir de uma data (ex.: tempo de segurança diária que não é produtivo). Afeta só meta e ocupação, nunca o banco de horas. Sem ajuste cadastrado, vale a capacidade do turno.
*Parâmetros:* setor, turnos atingidos, minutos (positivo ou negativo), vale a partir de.
*Caso de ouro:* ajuste de −30 min para o setor S e turno T desde a data X → em X ou depois, capacidade de T em S = capacidade do turno − 30; antes de X, a do turno; em outro setor, a do turno.

### RG-04 Turno da pessoa em uma data
Vale o turno do histórico que cobre a data. Antes da primeira mudança registrada, vale o **turno padrão da empresa**. Sem histórico, o turno atual do cadastro.

### RG-05 Meta da pessoa no período
Soma da capacidade (RG-02/RG-03) dos dias em que:
- a data está entre admissão e demissão;
- a pessoa não está de **férias**;
- o dia é de escala (RG-01).
Subtrai as **ausências parciais** (intervalo com início e fim). Atestado e folga não removem a meta sozinhos: aparecem no diagnóstico (RG-17).
*Caso de ouro:* pessoa 5x2, admitida em 01/10, período 01–07/10 sem feriado: dias úteis × capacidade.

### RG-06 Quem fica fora de metas e hora extra — parâmetro
A empresa lista **cargos e/ou setores isentos** (normalmente chefia). Eles podem lançar, mas não entram em meta, ocupação nem hora extra automática.

---

## 3. Tempo, almoço e ocupação

### RG-07 Tempo sem contar duas vezes — padrão
Apontamentos da mesma pessoa que se sobrepõem no mesmo dia contam **uma vez** (união dos intervalos). Sem sobreposição, o total é a soma. Apontamento que passa da meia-noite soma 24 h ao fim.
*Caso de ouro:* 08:00–10:00 e 09:00–11:00 → 180 min, não 240.

### RG-08 Refeição obrigatória, descontada por dia — parâmetro
Refeição é obrigatória e **não tem horário fixo**. O desconto é calculado por **pessoa e dia**; ninguém marca nada.
- Parâmetros: **direito de refeição por turno** (minutos) e **limite mínimo do dia** (só desconta se o tempo apontado único passar disso).
- O tempo **sem apontamento entre um apontamento e outro** já conta como refeição. Só se desconta o que faltar até completar o direito.
- Descontos já registrados em apontamentos antigos entram na conta para não descontar duas vezes.
- Nada é gravado: é cálculo do dia.
*Parâmetros:* direito de refeição por turno (minutos) e limite mínimo do dia (minutos).
*Casos de ouro (direito de 70 min, limite 300 min):*
1. Apontado 08:00–12:00 e 13:10–17:30, sem outro desconto → lacuna de 70 → desconto 0.
2. Apontado 08:00–17:30 contínuo → desconto 70.
3. Apontado 08:00–12:30 (270 min) → desconto 0 (abaixo do limite).
4. Apontado 08:00–12:00 e 12:30–17:30 (lacuna de 30) → desconto 40.

### RG-09 Tempo em automático e ocupação de máquina — padrão
Uso da máquina no dia = tempo único apontado + **tempo em automático** informado (a máquina seguiu sozinha). A ocupação pode passar de 100% quando o automático ultrapassa o expediente. A capacidade da máquina vem do **histórico de capacidade por vigência**.

### RG-10 Início do tempo produtivo — parâmetro por setor
Cada setor define a partir de que horário começa a contar tempo produtivo (e que atividades não se apontam, como o diálogo de segurança). Alinha com RG-03.

---

## 4. Banco de horas

### RG-11 Saldo — padrão
Saldo = **último acerto de saldo** (valor oficial digitado numa data) + lançamentos **Validados** com data **depois** do acerto. O que é da data do acerto ou anterior fica no extrato e não soma. *Pendente* aparece à parte; *Recusado* não conta.

### RG-12 Hora extra automática — parâmetro (liga/desliga e horário)
Diariamente, em horário configurado, o produto confere os apontamentos dos últimos dias e cria crédito **Pendente**:
- **Dia de escala:** minutos fora do horário do turno (entrada antecipada e saída depois do fim). Dentro do horário é jornada normal.
- **Dia fora da escala:** todo o tempo trabalhado (blocos sobrepostos mesclados).
- Não duplica; ignora isentos (RG-06) e pessoas sem turno.
- Um responsável valida ou recusa (RG-11). Toda decisão é auditada.
*Valor inicial:* ligado, 07:00 no fuso da empresa, janela de 3 dias.
*Regra de implementação:* usa **a mesma função de escala** (RG-01) que o resto do produto; não existe segunda cópia.

### RG-13 Ciclo do relatório mensal — parâmetro
Dia do mês em que o ciclo de fechamento começa; o ciclo termina na véspera do mesmo dia do mês seguinte.
*Caso de ouro (início dia 16):* o ciclo vai do dia 16 ao dia 15 do mês seguinte.

---

## 5. Confiabilidade de moldes (MTBF / MTTR)

### RG-14 Ocorrência de corretiva — padrão, limites parametrizáveis
Corretivas do mesmo molde (Produção + Bancada) que são a mesma falha formam **uma ocorrência**:
- se o molde **voltou à máquina** entre duas corretivas, são ocorrências diferentes;
- corretiva de **Produção** junta se estiver a até **1 dia** da anterior;
- corretiva de **Bancada** junta se estiver a até **45 dias** (com histórico de PCM) ou **7 dias** (sem histórico);
- vários técnicos no mesmo serviço contam **uma vez**.
*Evolução prevista:* abrir e fechar a ocorrência por eventos do PCM (saiu da injetora por corretiva → voltou e rodou sem nova corretiva, ou "liberado para produção" marcado por responsável). Perguntas abertas: quando o molde conta como consertado; fechamento automático ou manual.

### RG-15 Parada programada — padrão
Apontamento marcado como **parada programada** nunca vira ocorrência de corretiva, em nenhum indicador (confiabilidade, dashboard, PCM).

### RG-16 MTTR — padrão (em decisão)
MTTR do molde = **tempo corrido** de parada: começa na corretiva e termina quando o molde volta a produzir. **Nunca soma horas de várias pessoas ou setores.** Antes do início do histórico de PCM, usa trabalho efetivo sem sobreposição.
*Estado:* regra decidida; implementação aguardando liberação do responsável.

### RG-17 MTBF — padrão
Tempo montado na injetora (histórico do PCM) e ciclos (contador) entre ocorrências consecutivas. Contador zerado continua somando. Só entram informações que a empresa controla.

### RG-21 Criticidade do molde A/B/C — padrão, valores parametrizáveis
Serve para decidir **quais moldes recebem preventiva primeiro**. Cada molde é de uma classe; o cálculo é refeito toda vez que o PCM é aberto.

**Grupo do molde.** Molde montado numa injetora hoje fica no grupo da **Produção** dessa injetora (Produção 01, 02, 03, 04...). Molde que não está em injetora (Ferramentaria, sala de moldes, etc.) fica no grupo **Fora de máquina**, que conta igual aos outros.

**Classe A (mais críticos).** Dentro de **cada grupo**, ordena os moldes pelo **MTTR** (do maior para o menor) e marca como A os primeiros, até chegar a **20% dos moldes do grupo** (arredondado para cima). Só concorre ao A o molde com pelo menos **3 ocorrências** de corretiva (RG-14); se não houver moldes suficientes com 3 ocorrências, o grupo tem menos A (ou nenhum). A ordem sempre separa, mesmo que a diferença seja de poucos minutos; em empate, vale o molde com mais ocorrências.

**Classe B.** Não é A e ficou montado em injetora **mais de 120 dias nos últimos 12 meses** (usa o histórico do PCM, que só existe desde 26/06/2026; antes disso o molde não ganha B).

**Classe C.** Todos os outros.

**Corretiva de bico valvulado** (gráfico do PCM): apontamentos de Usinagem/Bancada com atividade *Bico Valvulado*, *Fiapo*, *Bico Quente* ou *Câmara Quente*, mais Bancada cujo tipo contenha "bico"; o mesmo trabalho lançado duas vezes (mesma data, hora e minutos) conta uma vez. **Alinhamento:** atividade *Alinhamento*.

**Plano de preventiva do semestre.** A: a cada **2 meses** (3 no semestre); B: a cada **3 meses** (2 no semestre); C: **1 vez** no semestre. Duração média de cada preventiva: **190 minutos**. O plano é uma proposta e não altera nenhum dado.

**Parâmetros (Configurações):** percentual de A = 20%; mínimo de ocorrências para A = 3; dias montado para B = 120; janela do B = 12 meses; atividades de bico valvulado; atividade de alinhamento; frequência A/B/C = 2 / 3 / 6 meses; duração média da preventiva = 190 min.

**Caso de ouro.** Grupo com 10 moldes. Moldes com 3+ ocorrências e MTTR (min): M1 480, M2 300, M3 300 (4 oc.), M4 120, M5 60; os outros 5 têm menos de 3 ocorrências. 20% de 10 = **2 moldes A**: M1 (maior MTTR) e, no empate M2/M3 em 300, **M3** (mais ocorrências). M2 e M4 não são A; vão para B se ficaram montados mais de 120 dias nos últimos 12 meses, senão C. Grupo com 5 moldes e nenhum com 3 ocorrências: **nenhum A**.

*Observação:* o MTTR usado é o mostrado hoje na ficha do molde. Quando a RG-16 (tempo corrido) for liberada, a classificação passa a usá-lo sem outra mudança.

### RG-22 Consulta de estoque da fábrica — padrão, valores parametrizáveis
Tela só de **consulta** do saldo dos itens (fresas e demais itens do almoxarifado) para toda a Ferramentaria. O sistema não altera estoque.

**O que é guardado por item:** empresa, código, descrição, saldo, unidade, local e, se a origem trouxer, fornecedor. O saldo é de cada combinação empresa + código + local: o mesmo item pode aparecer em mais de uma empresa, cada linha com o seu saldo, e **todas aparecem na tela** (sem filtro por empresa; a coluna Empresa só identifica a linha). **Filtros como no Excel:** cada coluna tem a setinha ▼ com classificar (A→Z, Z→A; menor→maior no saldo), pesquisar, lista de valores com caixas de marcar, "(Em branco)" e limpar filtro; filtros de colunas diferentes se somam, e a lista de valores de uma coluna só mostra o que sobrou dos filtros das outras. A tela diz "X de Y registros encontrados". **Preço, custo e qualquer valor em dinheiro nunca são importados nem guardados.** Pedidos de compra e notas não fazem parte desta regra.

**Origem.** A base do ERP da empresa, lida por uma rotina que roda dentro da rede da empresa (a base não é acessível pela internet). Enquanto a rotina não existe, a tela aceita importar a planilha de estoque por um botão.

**Atualização automática.** Nos horários definidos (padrão: 07:00, 12:00 e 16:00, fuso da empresa).

**Conferência (duas leituras).** A rotina lê a base duas vezes seguidas e só publica o saldo se as duas leituras forem **idênticas** (mesmos itens e mesmos saldos). Se forem diferentes, repete a conferência até 3 vezes, com 2 minutos entre elas. Se continuar diferente, **mantém o último saldo confirmado** e a tela mostra o aviso "última atualização com divergência".

**Hora e atraso.** A tela mostra a hora da última atualização confirmada. Se passar de **8 horas** sem atualização confirmada, mostra o aviso "saldo desatualizado".

**Item que deixa de aparecer na leitura** não é apagado: fica marcado como "fora da lista" com o último saldo e a data.

**Registro de execuções.** Cada execução grava hora, resultado (confirmada, divergente ou falha) e número de itens; assim se sabe quando a rotina parou.

**Parâmetros (Configurações):** horários da atualização; tentativas de conferência = 3; intervalo entre tentativas = 2 min; horas para "desatualizado" = 8.

**Caso de ouro.** Item R00E02147 (fresa topo), local AG, saldo 1 UN. Leitura 1 traz saldo 1 e leitura 2 traz saldo 1: **publica** saldo 1. Se a leitura 2 trouxesse saldo 2: **não publica**, tenta de novo; se continuar 1 x 2 nas 3 tentativas, a tela segue com o saldo anterior e o aviso de divergência.

### RG-23 Itens do molde (ligação com o estoque) — padrão
Na ficha de cada molde, uma lista dos itens de estoque que ele usa, para ver o saldo sem sair da ficha. É só **consulta**: não baixa, não reserva e não avisa nada.

**O que se cadastra por linha:** o **código** do item e a **quantidade que o molde usa** (informativa). Nada mais: sem categoria por enquanto (a empresa decide com o uso se precisa categorizar).

**Só itens do estoque.** O código escolhido tem que existir no Estoque da fábrica (RG-22): a escolha é por busca de código ou descrição, sem digitar item solto. Itens fora do estoque (peça sob medida, compra externa) ficam para uma etapa futura, separados como "itens fora do sistema".

**O que aparece (vem do estoque, nunca é copiado):** código, descrição, unidade, **saldo** e quantidade que o molde usa. O saldo é a **soma** das linhas daquele código que ainda estão na lista do estoque (todos os locais e empresas); se nenhuma está mais na lista, soma as últimas conhecidas e avisa. O mesmo código não entra duas vezes no mesmo molde.

**Atualização.** Como descrição e saldo vêm do estoque, mudam sozinhos a cada atualização do estoque; a ficha mostra a hora da última atualização do estoque.

**Item que saiu do estoque.** Se o código ficar "fora da lista" (RG-22) ou deixar de existir, a linha continua no molde e mostra o aviso "fora da lista do estoque", com o último saldo conhecido.

**Quem edita.** Quem tem permissão de editar a ficha do molde (RG-19); os demais só veem. Toda inclusão, troca de quantidade e remoção grava auditoria (RG-20). Remover uma linha apaga só a ligação, nunca o item do estoque.

**Visão pelo item (consulta).** No estoque, ao abrir um item, lista os moldes que o usam.

**Caso de ouro.** Molde PMX 2041 usa o item R00E02147, quantidade 2. O estoque tem R00E02147 local AG saldo 1 UN e local FE saldo 3 UN. A ficha mostra: R00E02147, usa 2, **saldo 4 UN**. Na próxima atualização, se AG passar a 0, mostra saldo 3. Se o item sumir da lista do estoque, mostra "fora da lista do estoque" com o saldo 3. Tentar incluir R00E02147 de novo no mesmo molde: não permite.

### RG-25 Referência por identificador (id) — padrão
Todo registro que se refere a um **molde** ou a um **funcionário** guarda o **id** do cadastro, não só o nome. O nome continua gravado ao lado, como cópia legível, mas quem manda é o id. Assim, mudar o nome de um molde ou de um funcionário nunca faz um lançamento ou ficha "perder" o vínculo.
- **Renomear.** Ao mudar o nome no cadastro, o nome gravado em todos os registros ligados àquele id muda junto, na mesma operação. Nenhum histórico fica com o nome antigo.
- **Registro novo.** O sistema grava o id sozinho a partir do cadastro; a pessoa continua escolhendo pelo nome. Molde ou funcionário que não está no cadastro não é aceito (molde: RG já em vigor; funcionário: o mesmo).
- **Excluir.** Molde ou funcionário que já tem registros ligados **não pode ser excluído**; o caminho é marcá-lo como inativo. Nada de apagar histórico.
- **Itens que não são molde** (BANCADA, PRODUÇÃO, MANUTENÇÃO, TREINAMENTO e semelhantes) ficam como estão, sem id de molde.
- **Nomes antigos de projeto** que não estão no cadastro ficam sem id e **não são alterados**; só ganham id se o molde correspondente for cadastrado depois.
- **Registros sem funcionário** ("Sem Operador" ou em branco) ficam como estão.
- **Segurança da migração.** Antes de qualquer alteração no banco, uma cópia completa das tabelas é guardada à parte. A migração só acrescenta o id e preenche; nenhum nome ou dado existente é alterado ou apagado. Depois de rodar, uma conferência compara quantos registros têm id, quantos não têm e por quê.
- **Etapas.** (1) Banco: acrescentar o id, preencher o histórico, manter o id sozinho nos registros novos e propagar renomeação. (2) Telas: passar a buscar e filtrar por id, mantendo o nome só para exibir. (3) Demais tabelas de funcionário que ainda guardam só o nome.
- **Caso de ouro.** O molde "BX R16 T cav 2" (id 57) tem 120 lançamentos, 3 pendências e 1 localização. O cadastro passa a chamar "TII R16 cav 2". Resultado: os 120 lançamentos, as 3 pendências e a localização continuam ligados ao id 57 e todos mostram "TII R16 cav 2"; a ficha encontra tudo. Tentar excluir o molde 57 é recusado ("tem registros; marque como inativo").

---

## 6. Diagnóstico e acompanhamento

### RG-18 Diagnóstico da meta — padrão
Mostra por que a meta ficou abaixo, por pessoa e máquina: dia sem apontamento, horário sem apontamento, atestado/folga, máquina parada. Usa as mesmas regras deste documento, dia a dia, e **não altera dados**.
- Feriado aparece sinalizado; pessoas em rodízio mostram a turma e os dias de folga.
- **"O que cobrar":** apenas dias **passados** (nunca o dia atual) e apenas quando **não há nenhum apontamento** no dia.

---

## 7. Setores e cadastros — parâmetro
A empresa define seus **setores** e, para cada um: se lança apontamento, se entra em meta, tipos de serviço, motivos de parada, categorias, máquinas. O produto não assume nomes de setor.

---

## 7a. Navegação (padrão do produto)

### RG-24 Nome clicável: molde e funcionário — padrão
Em **toda tela** em que o nome de um **molde** aparece como dado (tabelas, listas, cartões, avisos), clicar no nome abre a **ficha do molde**. Em toda tela em que o nome de um **funcionário/técnico** aparece como dado, clicar abre a **ficha do funcionário**. Serve para economizar cliques entre telas.
- **Permissão:** só vira link se a pessoa pode abrir a ficha de destino (ficha do molde: permissão "ficha"; ficha do funcionário: RH ou administrador). Sem permissão, o nome aparece como texto simples.
- **Aparência:** nome em azul com sublinhado pontilhado e dica "Abrir a ficha...". Clicar no nome não dispara a ação da linha onde ele está.
- **Exceções:** o nome no título da própria ficha, em títulos de janelas (modais), em campos de digitação, listas de escolha e gráficos (o gráfico já abre a ficha ao clicar na barra).
- **Regra de código:** nome de molde usa sempre `moldeClicavel(nome)` e nome de funcionário usa sempre `nomeTecnicoClicavel(nome)`; tela nova que mostre esses nomes usa os dois, nunca escreve o nome solto.
- **Caso de ouro.** Na lista de lançamentos, a linha "BX R16 T cav 2 — Kleberson" mostra os dois nomes em azul. Quem tem acesso à ficha clica no molde e cai na ficha dele; clicar em Kleberson abre a ficha do funcionário (se tiver RH). Quem não tem acesso vê os mesmos nomes em texto simples e a linha continua abrindo a edição normalmente.

---

## 8. Acesso, perfis e auditoria

### RG-19 Perfis e permissões — padrão com permissões parametrizáveis
Perfis de fábrica: administrador da empresa, gestor, supervisor, PCM, operador. Cada perfil tem permissões por setor e por tela; a empresa pode ajustar. Administrador e gestor veem todos os setores; os demais, o próprio. Usuário inativo não acessa nada. Só administrador gerencia usuários.

### RG-20 Auditoria — padrão
Toda alteração relevante grava: o que, registro, campo, valor antigo, valor novo, quem e quando. Correção feita direto no banco também é registrada. O registro de auditoria não pode ser editado.

**Lançamentos de apontamento (Usinagem/Bancada/Projeto):** criar grava um resumo (data, setor, pessoa, molde, horário, minutos); editar grava uma linha por campo que mudou; excluir grava o lançamento inteiro (em JSON) no valor antigo, para poder ser refeito. Se o registro do histórico falhar, o lançamento segue normalmente.

**Avisos de horário ao salvar (nunca bloqueiam, a pessoa confirma):** (a) hora final menor que a inicial só é aceita sem aviso quando dura até 12 h (turno da noite); acima disso avisa; (b) horário que se sobrepõe a outro lançamento da mesma pessoa no mesmo dia avisa; encostar (fim de um = início do outro) não é sobreposição. Lançamentos repetidos não são limpos nem bloqueados.

**Molde só do cadastro:** lançamento novo (apontamento e produção) só aceita molde que existe no cadastro de moldes; molde vazio é permitido. A trava existe na tela e também no banco (migração 0007). Lançamento antigo com nome fora do cadastro pode ser editado sem trocar o molde.

---

## 9. Decisões em aberto (não implementar sem confirmar)
- Faixas de 15 min com percentual na moda do tempo.
- Cadastro de injetora e de sistema de injeção ainda faltantes em alguns moldes.
- Ocultar números de projeto de determinados clientes.
- Aviso de apontamentos sobrepostos na mesma máquina ou sem máquina.
- Abertura/fechamento explícito de ocorrência (RG-14) e liberação do MTTR (RG-16).
