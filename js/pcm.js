// ==========================================
// 🗂️ PCM.JS — Planejamento e Controle de Moldes
// ==========================================

var _dadosPCM = [];
var _filtroLocPCM = 'Todos';
var _mostrarTodasPendencias = false;

const _LOCALIZACOES = [
  { id:'Em Máquina',        ico:'🟢', cor:'#10b981', bg:'#d1fae5', desc:'Molde ativo em produção' },
  { id:'Na Ferramentaria',  ico:'🔧', cor:'#0056b3', bg:'#dbeafe', desc:'Em manutenção/reparo' },
  { id:'Sala de Molde',     ico:'📦', cor:'#8b5cf6', bg:'#ede9fe', desc:'Aguardando em estoque' },
  { id:'Desativado/LOG',    ico:'🔴', cor:'#ef4444', bg:'#fee2e2', desc:'Fora de uso / inativo' },
];

const _SETORES_RESPONSAVEL = [
  { id:'Usinagem',  ico:'⚙️', cor:'#0056b3' },
  { id:'Bancada',   ico:'🛠️', cor:'#0891b2' },
  { id:'Projeto',   ico:'📐', cor:'#8b5cf6' },
  { id:'Produção',  ico:'🏭', cor:'#10b981' },
  { id:'PCM',       ico:'🗂️', cor:'#f59e0b' },
];

// Níveis de criticidade da pendência — ordenados do mais pro menos crítico,
// usado tanto pro seletor quanto pra ordenação das listas
const _NIVEIS_CRITICIDADE = [
  { id:'Alta',  ico:'🔴', cor:'#b91c1c', bg:'#fee2e2', peso:3 },
  { id:'Média', ico:'🟡', cor:'#92400e', bg:'#fef3c7', peso:2 },
  { id:'Baixa', ico:'🟢', cor:'#059669', bg:'#d1fae5', peso:1 },
];
function _infoCriticidade(nivel) {
  return _NIVEIS_CRITICIDADE.find(n=>n.id===nivel) || _NIVEIS_CRITICIDADE[1];
}

function _infoSetor(setor) {
  return _SETORES_RESPONSAVEL.find(s=>s.id===setor) || { ico:'❔', cor:'#64748b' };
}

var _filtroSetorPendencias = 'Todos';
var _filtroJobPendencias = '';
var _filtroStatusPendencias = 'abertas';

// ==========================================
// 🔔 ALERTA DE PENDÊNCIAS NO DASHBOARD
// ==========================================
function _normalizarSetorPend(setor) {
  if (!setor) return null;
  if (setor === 'Producao') return 'Produção';
  return setor;
}

async function carregarAlertaPendencias() {
  const el = document.getElementById('alertaPendenciasDash');
  if (!el || !_sessao) return;

  const perfil = _sessao.perfil;
  const isGestorOuAdmin = perfil === 'admin' || perfil === 'gestor';
  const setorUsuario = _normalizarSetorPend(_sessao.setor);

  if (!isGestorOuAdmin && !setorUsuario) { el.innerHTML = ''; return; }

  try {
    let filtro = 'concluido=eq.false&order=criado_em.asc';
    if (isGestorOuAdmin) {
      filtro += '&setor_responsavel=not.is.null';
    } else {
      filtro += '&setor_responsavel=eq.' + encodeURIComponent(setorUsuario);
    }
    const pend = await db._get('molde_pendencias', filtro, '*');

    if (!pend || !pend.length) { el.innerHTML = ''; return; }

    const titulo = isGestorOuAdmin
      ? `${pend.length} pendência(s) administrativa(s) em aberto`
      : `${pend.length} pendência(s) do seu setor em aberto`;

    el.innerHTML = `
    <div class="card" style="border-left:4px solid #f59e0b;background:#fffbeb;margin-bottom:16px;cursor:pointer"
      onclick="abrirPCMComFiltroSetor('${escJs(isGestorOuAdmin ? 'Todos' : setorUsuario)}')">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div style="display:flex;align-items:center;gap:10px">
          <div style="font-size:24px">⚠️</div>
          <div>
            <div style="font-weight:700;color:#92400e;font-size:14px">${esc(titulo)}</div>
            <div style="font-size:12px;color:#78350f">Clique para ver no PCM</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;max-width:60%">
          ${pend.slice(0,3).map(p=>`<span style="background:#fff;border:1px solid #fde68a;padding:3px 10px;border-radius:8px;font-size:11px;color:#92400e"><b>${typeof moldeClicavel==='function'?moldeClicavel(p.job):esc(p.job)}</b>: ${esc(p.texto.length>28?p.texto.slice(0,28)+'…':p.texto)}</span>`).join('')}
          ${pend.length>3?`<span style="font-size:11px;color:#92400e;align-self:center;font-weight:700">+${esc(pend.length-3)}</span>`:''}
        </div>
      </div>
    </div>`;
  } catch(e) {
    el.innerHTML = '';
    console.error('Erro ao carregar alerta de pendências:', e);
  }
}

function abrirPCMComFiltroSetor(setor) {
  irPara('pcm', document.getElementById('menuPCM'));
  setTimeout(() => {
    _filtroSetorPendencias = setor || 'Todos';
    _mostrarTodasPendencias = true;
    const sel = document.getElementById('pcmFiltroSetorPend');
    if (sel) sel.value = _filtroSetorPendencias;
    const chk = document.getElementById('pcmToggleTodas');
    if (chk) chk.checked = true;
    carregarPainelPendencias();
  }, 400);
}

function _infoLoc(loc) {
  return _LOCALIZACOES.find(l=>l.id===loc) || { ico:'❓', cor:'#64748b', bg:'#f1f5f9', desc:'' };
}

// ==========================================
// 🚀 INICIALIZAR PCM
// ==========================================
async function inicializarPCM() {
  const el = document.getElementById('telaPCM');
  if (!el) return;
  // Mesmo motivo da página de Pendências: filtros zerados junto com a tela redesenhada
  _filtroSetorPendencias = 'Todos';
  _mostrarTodasPendencias = false;
  el.innerHTML = `
  <div class="page-header">
    <h1>🗂️ PCM — Controle de Moldes</h1>
    <div style="display:flex;gap:8px;flex-wrap:wrap" id="pcmHdrAcoes">
      <input type="text" id="pcmBusca" placeholder="Buscar por molde ou injetora..." oninput="filtrarPCM()" style="width:220px">
      <button class="btn-primary" onclick="abrirModalLocalizacao(null)">+ Registrar Localização</button>
    </div>
  </div>
  <div class="pcm-abas" role="tablist">
    <button role="tab" data-aba="moldes" aria-selected="true" onclick="mostrarAbaPCM('moldes')">🗂️ Moldes</button>
    <button role="tab" data-aba="ind" aria-selected="false" onclick="mostrarAbaPCM('ind')">📊 Indicadores</button>
    <button role="tab" data-aba="crit" aria-selected="false" onclick="mostrarAbaPCM('crit')">🎯 Criticidade</button>
  </div>
  <div id="pcmAbaInd" style="display:none"></div>
  <div id="pcmAbaCrit" style="display:none"></div>
  <div id="pcmAbaMoldes">
  <div class="cards-row" id="pcmResumoCards"></div>

  <!-- PAINEL DE PENDÊNCIAS (retraído por padrão — lista completa fica na página dedicada) -->
  <div class="card" id="pcmPainelPendencias" style="margin-bottom:16px;border-left:4px solid #f59e0b">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;cursor:pointer" onclick="toggleResumoPendenciasPCM()">
      <div style="display:flex;align-items:center;gap:8px">
        <span id="pcmPendChevron" style="transition:transform 0.15s">▸</span>
        <div>
          <div style="font-size:14px;font-weight:700;color:#1e3a5f">✅ Pendências em Aberto</div>
          <div style="font-size:12px;color:#64748b;margin-top:2px" id="pcmPendLegenda">Carregando...</div>
        </div>
      </div>
      <a href="javascript:void(0)" onclick="event.stopPropagation();irPara('pendencias', document.getElementById('menuPendencias'))" style="font-size:12px;color:#0056b3;font-weight:600;white-space:nowrap">Ver todas →</a>
    </div>
    <div id="pcmPendConteudo" style="display:none;margin-top:16px">
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px">
        <select id="pcmFiltroSetorPend" onchange="filtrarSetorPendencias(this.value)" style="width:auto;font-size:12px">
          <option value="Todos">Todos os Setores</option>
          ${_SETORES_RESPONSAVEL.map(s=>`<option value="${esc(s.id)}">${esc(s.ico)} ${esc(s.id)}</option>`).join('')}
        </select>
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12px;font-weight:600;color:#64748b">
          <input type="checkbox" id="pcmToggleTodas" onchange="toggleTodasPendencias(this.checked)"
            style="width:16px;height:16px;cursor:pointer;accent-color:#f59e0b">
          Mostrar todos os locais
        </label>
      </div>
      <div id="pcmListaPendencias">
        <div class="loader-inline"><div class="spinner-sm"></div><span>Carregando pendências...</span></div>
      </div>
    </div>
  </div>

  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px" id="pcmFiltrosBtns">
    <button class="btn-secondary" style="font-size:12px;padding:7px 14px;font-weight:700" onclick="setPcmFiltro('Todos',this)">Todos</button>
    ${_LOCALIZACOES.map(l=>`
      <button class="btn-secondary" style="font-size:12px;padding:7px 14px;border-color:${esc(l.cor)};color:${esc(l.cor)}"
        onclick="setPcmFiltro('${escJs(l.id)}',this)">${esc(l.ico)} ${esc(l.id)}</button>`).join('')}
  </div>
  <div id="pcmLoader" class="loader-inline" style="display:none"><div class="spinner-sm"></div><span>Carregando...</span></div>
  <div id="pcmLista"></div>
  </div>`;

  await carregarPCM();
}

// Limite de dias sem lançamento para um molde "Na Ferramentaria" ser considerado parado
const DIAS_ALERTA_PARADO = 3;

async function carregarPCM() {
  const loader = document.getElementById('pcmLoader');
  if (loader) loader.style.display = 'flex';
  try {
    const [locs, statusJobs, todosJobs] = await Promise.all([
      db.listarLocalizacoes(),
      db.listarStatusJobs(),
      db._get('jobs', 'ativo=eq.true', 'nome')
    ]);
    const mapaLoc = {};
    (locs||[]).forEach(l => mapaLoc[l.job] = l);
    _dadosPCM = (todosJobs||[]).map(j => {
      const loc  = mapaLoc[j.nome];
      const stat = statusJobs.find(s => s.job === j.nome);
      return {
        job:           j.nome,
        localizacao:   loc?.localizacao    || 'Na Ferramentaria',
        maquina:       loc?.maquina        || null,
        observacao:    loc?.observacao     || null,
        atualizado:    loc?.atualizado_em  || null,
        atualizadoPor: loc?.atualizado_por || null,
        status:        stat?.status        || null,
        intervencao:   stat?.intervencao   || 0,
        temLoc:        !!loc,
        diasParado:    null
      };
    });

    // Calcula dias sem lançamento apenas para moldes "Na Ferramentaria" (evita sobrecarga)
    const jobsNaFerramentaria = _dadosPCM.filter(m => m.localizacao === 'Na Ferramentaria');
    await Promise.all(jobsNaFerramentaria.map(async m => {
      try {
        const [ultFerr, ultProd] = await Promise.all([
          db._get('lancamentos', 'job=eq.' + encodeURIComponent(m.job) + '&order=data.desc&limit=1', 'data'),
          db._get('prod_lancamentos', 'molde=eq.' + encodeURIComponent(m.job) + '&order=data.desc&limit=1', 'data')
        ]);
        const dataFerr = ultFerr && ultFerr[0] ? ultFerr[0].data : null;
        const dataProd = ultProd && ultProd[0] ? ultProd[0].data : null;
        const ultimaData = [dataFerr, dataProd].filter(Boolean).sort().pop() || null;
        if (ultimaData) {
          const hoje = hojeLocal();
          const dias = Math.floor((new Date(hoje) - new Date(ultimaData)) / 86400000);
          m.diasParado = dias;
          m.ultimaMovimentacao = ultimaData;
        } else {
          m.diasParado = null; // nunca teve lançamento — não alerta
        }
      } catch(e) { m.diasParado = null; }
    }));

    renderizarResumoPCM();
    filtrarPCM();
    await carregarPainelPendencias();
  } catch(e) { toast('Erro ao carregar PCM.','erro'); console.error(e); }
  if (loader) loader.style.display = 'none';
}

// ==========================================
// ✅ PAINEL DE PENDÊNCIAS INTELIGENTE
// ==========================================
// Retrai/expande o resumo de pendências no PCM (minimiza rolagem no celular)
function toggleResumoPendenciasPCM() {
  const conteudo = document.getElementById('pcmPendConteudo');
  const chevron  = document.getElementById('pcmPendChevron');
  if (!conteudo) return;
  const abrindo = conteudo.style.display === 'none';
  conteudo.style.display = abrindo ? '' : 'none';
  if (chevron) chevron.style.transform = abrindo ? 'rotate(90deg)' : 'rotate(0deg)';
}

async function carregarPainelPendencias(idLista, idLegenda) {
  idLista  = idLista  || 'pcmListaPendencias';
  idLegenda = idLegenda || 'pcmPendLegenda';
  const el = document.getElementById(idLista);
  if (!el) return;

  try {
    // Busca as pendências conforme o filtro de status
    const filtroConcluido = _filtroStatusPendencias === 'abertas' ? 'concluido=eq.false'
      : _filtroStatusPendencias === 'concluidas' ? 'concluido=eq.true'
      : null; // 'todas' -> sem filtro
    const todasPend = await db._get('molde_pendencias',
      (filtroConcluido ? filtroConcluido+'&' : '') + 'order=criado_em.asc', '*');

    if (!todasPend || !todasPend.length) {
      const msgVazio = _filtroStatusPendencias === 'concluidas' ? '✅ Nenhuma pendência concluída ainda.'
        : _filtroStatusPendencias === 'todas' ? '🎉 Nenhuma pendência registrada.'
        : '🎉 Nenhuma pendência em aberto!';
      el.innerHTML = '<div style="text-align:center;padding:20px;color:#94a3b8;font-size:13px">'+msgVazio+'</div>';
      if (typeof renderizarStatsPendencias === 'function') renderizarStatsPendencias([]);
      return;
    }

    if (typeof renderizarStatsPendencias === 'function') renderizarStatsPendencias(todasPend);

    // Filtra por localização
    const locsFiltro = _mostrarTodasPendencias
      ? null // Mostra todas
      : ['Na Ferramentaria']; // Só ferramentaria por padrão

    // Filtra por setor responsável (se selecionado)
    const pendFiltradas = _filtroSetorPendencias === 'Todos'
      ? todasPend
      : todasPend.filter(p => p.setor_responsavel === _filtroSetorPendencias);

    // Agrupa por job
    const porJob = {};
    pendFiltradas.forEach(p => {
      if (!porJob[p.job]) porJob[p.job] = [];
      porJob[p.job].push(p);
    });

    // Filtra jobs pela localização e pela busca por nome do molde
    const jobsFiltrados = Object.entries(porJob).filter(([job]) => {
      if (_filtroJobPendencias && !job.toLowerCase().includes(_filtroJobPendencias)) return false;
      const molde = _dadosPCM.find(m => m.job === job);
      const loc   = molde?.localizacao || 'Na Ferramentaria';
      if (!locsFiltro) return true;
      return locsFiltro.includes(loc);
    });

    // Atualiza legenda
    const legenda = document.getElementById(idLegenda);
    if (legenda) {
      const total = jobsFiltrados.reduce((a,[,pends])=>a+pends.length,0);
      legenda.innerText = _mostrarTodasPendencias
        ? `${total} pendência(s) em todos os locais`
        : `${total} pendência(s) em moldes Na Ferramentaria`;
    }

    if (!jobsFiltrados.length) {
      el.innerHTML = `<div style="text-align:center;padding:20px;color:#94a3b8;font-size:13px">
        ✅ Nenhuma pendência${_mostrarTodasPendencias?'':' para moldes Na Ferramentaria'}
        ${!_mostrarTodasPendencias?'<br><span style="font-size:11px">Marque "Mostrar todos os locais" para ver outras pendências</span>':''}
      </div>`;
      return;
    }

    let html = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px">';

    // Ordena os moldes pela pendência mais crítica que cada um tem (mais crítico primeiro)
    const pesoMax = pends => Math.max(...pends.filter(p=>!p.concluido).map(p=>_infoCriticidade(p.criticidade||'Média').peso), 0);
    const jobsOrdenados = [...jobsFiltrados].sort((a,b) => pesoMax(b[1]) - pesoMax(a[1]));

    jobsOrdenados.forEach(([job, pendsOriginais]) => {
      // Dentro do card, sempre mostra a mais crítica primeiro
      const pends = [...pendsOriginais].sort((a,b) => {
        if (!!a.concluido !== !!b.concluido) return a.concluido ? 1 : -1;
        return _infoCriticidade(b.criticidade||'Média').peso - _infoCriticidade(a.criticidade||'Média').peso;
      });
      const molde = _dadosPCM.find(m => m.job === job);
      const loc   = molde?.localizacao || 'Na Ferramentaria';
      const info  = _infoLoc(loc);

      html += `<div style="background:#fffbeb;border:1px solid #fde68a;border-left:4px solid #f59e0b;border-radius:10px;padding:14px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px">
          <div>
            <div style="font-size:13px;font-weight:700;color:#0056b3;cursor:pointer" onclick="abrirFichaMolde('${escJs(job)}')">${esc(job)}</div>
            <span style="background:${esc(info.bg)};color:${esc(info.cor)};font-size:10px;padding:2px 7px;border-radius:8px;font-weight:700">${esc(info.ico)} ${esc(loc)}${esc(molde?.maquina?' — '+molde.maquina:'')}</span>
          </div>
          <button onclick="abrirModalPendencias('${escJs(job)}')"
            style="background:#fff;border:1px solid #fde68a;color:#92400e;padding:4px 8px;border-radius:6px;font-size:11px;cursor:pointer;white-space:nowrap">
            ✏️ Gerenciar
          </button>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${pends.slice(0,3).map(p=>{
            const setorInfo = p.setor_responsavel ? _infoSetor(p.setor_responsavel) : null;
            const critInfo = _infoCriticidade(p.criticidade||'Média');
            if (p.concluido) {
              return `
              <div style="display:flex;align-items:flex-start;gap:8px">
                <span style="margin-top:2px;color:#059669;flex-shrink:0">✓</span>
                <div style="flex:1">
                  <span style="font-size:12px;color:#94a3b8;text-decoration:line-through">${esc(p.texto)}</span>
                  <span style="display:block;font-size:10px;color:#94a3b8">concluída em ${esc(p.data_conclusao?new Date(p.data_conclusao+'T12:00:00').toLocaleDateString('pt-BR'):'—')}</span>
                  ${setorInfo ? `<span style="display:block;margin-top:2px;background:${esc(setorInfo.cor)}20;color:${esc(setorInfo.cor)};font-size:10px;padding:1px 6px;border-radius:6px;font-weight:700;width:fit-content">${esc(setorInfo.ico)} ${esc(p.setor_responsavel)}</span>` : ''}
                </div>
              </div>`;
            }
            return `
            <div style="display:flex;align-items:flex-start;gap:8px">
              <input type="checkbox" style="margin-top:2px;width:14px;height:14px;cursor:pointer;accent-color:#10b981;flex-shrink:0"
                onchange="concluirPendenciaRapida(${p.id},'${escJs(job)}',this,'${escJs(p.texto||'')}')">
              <div style="flex:1">
                <span style="font-size:12px;color:#1e3a5f">${esc(p.texto)}</span>
                <div style="display:flex;gap:4px;margin-top:2px;flex-wrap:wrap">
                  <span style="background:${esc(critInfo.bg)};color:${esc(critInfo.cor)};font-size:10px;padding:1px 6px;border-radius:6px;font-weight:700">${esc(critInfo.ico)} ${esc(p.criticidade||'Média')}</span>
                  ${setorInfo ? `<span style="background:${esc(setorInfo.cor)}20;color:${esc(setorInfo.cor)};font-size:10px;padding:1px 6px;border-radius:6px;font-weight:700">${esc(setorInfo.ico)} ${esc(p.setor_responsavel)}</span>` : ''}
                </div>
              </div>
            </div>`;
          }).join('')}
          ${pends.length > 3
            ? `<div style="font-size:11px;color:#94a3b8;margin-top:4px">+${esc(pends.length-3)} mais pendência(s)...</div>`
            : ''}
        </div>
      </div>`;
    });

    html += '</div>';
    el.innerHTML = html;
  } catch(e) {
    el.innerHTML = '<div class="empty-state">Erro ao carregar pendências.</div>';
    console.error(e);
  }
}

// Pergunta se quer registrar a pendência concluída também como Intervenção no
// histórico permanente do molde — só oferece pra quem tem permissão pra isso
function _perguntarIntervencaoDePendencia(job, texto, dataConclusao) {
  if (typeof podeRegistrarIntervencao !== 'function' || !podeRegistrarIntervencao()) return;
  if (!confirm(`Quer registrar isso também como Intervenção no histórico do molde?\n\n"${texto}"`)) return;
  if (typeof abrirModalIntervencao === 'function') {
    abrirModalIntervencao(job, { data: dataConclusao, tipo: 'Pendência', descricao: texto });
  }
}

async function concluirPendenciaRapida(id, job, checkbox, texto) {
  const dataConclusao = hojeLocal();
  try {
    await db._patch('molde_pendencias', 'id=eq.' + id, {
      concluido: true, data_conclusao: dataConclusao
    });
    toast('Pendência concluída!','sucesso');
    // Recarrega o painel após breve delay
    setTimeout(() => _atualizarPainelPendenciasAtivo(), 500);
    _perguntarIntervencaoDePendencia(job, texto, dataConclusao);
  } catch(e) {
    toast('Erro ao concluir.','erro');
    checkbox.checked = false;
  }
}

// ==========================================
// 🔎 Página dedicada de Pendências (visão consolidada, controle interno do PCP)
// ==========================================
async function inicializarPainelPendenciasDedicado() {
  const el = document.getElementById('telaPendencias');
  if (!el) return;
  // Zera os filtros compartilhados com o painel do PCM, pra a tela (caixinhas e
  // seletores recém-desenhados) e o que está de fato filtrado começarem iguais
  _filtroSetorPendencias = 'Todos';
  _mostrarTodasPendencias = false;
  _filtroJobPendencias = '';
  _filtroStatusPendencias = 'abertas';
  el.innerHTML = `
    <div class="page-header">
      <h1>✅ Pendências — Controle Interno</h1>
      <button class="btn-primary" onclick="abrirEscolherMoldeParaPendencia()">+ Nova Pendência</button>
    </div>
    <div class="cards-row" id="pendStatsCards"></div>
    <div class="card" style="border-left:4px solid #f59e0b">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px">
        <div style="font-size:12px;color:#64748b" id="pendLegendaCompleta">Mostrando moldes Na Ferramentaria</div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <input type="text" id="pendFiltroJob" placeholder="Buscar por molde..." oninput="filtrarJobPendencias(this.value)" style="width:180px;font-size:12px">
          <select id="pendFiltroStatus" onchange="filtrarStatusPendencias(this.value)" style="width:auto;font-size:12px">
            <option value="abertas">Abertas</option>
            <option value="concluidas">Concluídas</option>
            <option value="todas">Todas</option>
          </select>
          <select id="pcmFiltroSetorPend" onchange="filtrarSetorPendencias(this.value)" style="width:auto;font-size:12px">
            <option value="Todos">Todos os Setores</option>
            ${_SETORES_RESPONSAVEL.map(s=>`<option value="${esc(s.id)}">${esc(s.ico)} ${esc(s.id)}</option>`).join('')}
          </select>
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12px;font-weight:600;color:#64748b">
            <input type="checkbox" id="pcmToggleTodas" onchange="toggleTodasPendencias(this.checked)"
              style="width:16px;height:16px;cursor:pointer;accent-color:#f59e0b">
            Mostrar todos os locais
          </label>
        </div>
      </div>
      <div id="pendListaCompleta">
        <div class="loader-inline"><div class="spinner-sm"></div><span>Carregando pendências...</span></div>
      </div>
    </div>`;
  await carregarPainelPendencias('pendListaCompleta', 'pendLegendaCompleta');
}

function filtrarStatusPendencias(status) {
  _filtroStatusPendencias = status;
  carregarPainelPendencias('pendListaCompleta', 'pendLegendaCompleta');
}

function filtrarJobPendencias(valor) {
  _filtroJobPendencias = (valor||'').trim().toLowerCase();
  carregarPainelPendencias('pendListaCompleta', 'pendLegendaCompleta');
}

// Cards de visão geral: total aberto, por setor, e destaque do setor com mais pendências
function renderizarStatsPendencias(todasPend) {
  const elStats = document.getElementById('pendStatsCards');
  if (!elStats) return; // só existe na página dedicada, não no resumo do PCM

  const porSetor = {};
  _SETORES_RESPONSAVEL.forEach(s => porSetor[s.id] = 0);
  let semSetor = 0;
  todasPend.forEach(p => {
    if (p.setor_responsavel && porSetor[p.setor_responsavel] !== undefined) porSetor[p.setor_responsavel]++;
    else semSetor++;
  });
  const ranking = Object.entries(porSetor).sort((a,b)=>b[1]-a[1]);
  const top = ranking.find(([,n])=>n>0);

  const labelTotal = _filtroStatusPendencias==='concluidas' ? 'Pendências Concluídas' : _filtroStatusPendencias==='todas' ? 'Pendências (Todas)' : 'Pendências Abertas';
  let html = metricCard('✅', labelTotal, todasPend.length, 'no total', '#f59e0b');
  if (top) {
    const infoTop = _infoSetor(top[0]);
    html += metricCard(infoTop.ico, 'Setor com Mais Pendências', esc(top[0]), top[1]+' pendência'+(top[1]>1?'s':''), infoTop.cor);
  }
  ranking.filter(([,n])=>n>0).forEach(([setor,n]) => {
    const info = _infoSetor(setor);
    html += metricCard(info.ico, setor, n, 'em aberto', info.cor);
  });
  if (semSetor > 0) html += metricCard('❔','Sem Setor Definido', semSetor, 'em aberto', '#94a3b8');

  elStats.innerHTML = html;
}

// Seletor de molde pra criar uma pendência nova sem precisar estar na Ficha
function abrirEscolherMoldeParaPendencia() {
  const div = document.createElement('div');
  div.id = 'modalEscolherMoldePendWrap';
  div.innerHTML = `
  <div class="modal-overlay" onclick="fecharEscolherMoldeParaPendencia()" style="display:block"></div>
  <div class="modal" style="display:block;max-width:400px">
    <div class="modal-header"><h3>✅ Nova Pendência</h3><button onclick="fecharEscolherMoldeParaPendencia()">✕</button></div>
    <div class="modal-body">
      <div class="form-group">
        <label>Molde *</label>
        <div class="autocomplete-wrap">
          <input type="text" id="pendNovoJob" placeholder="Busque o molde...">
          <div class="autocomplete-list" id="pendNovoJobList"></div>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-primary" onclick="_confirmarMoldeParaPendencia()">Continuar</button>
      <button class="btn-secondary" onclick="fecharEscolherMoldeParaPendencia()">Cancelar</button>
    </div>
  </div>`;
  document.body.appendChild(div);
  if (typeof setupAC === 'function') setupAC('pendNovoJob', 'pendNovoJobList', (_listas&&_listas.jobs)||[]);
}

function fecharEscolherMoldeParaPendencia() { document.getElementById('modalEscolherMoldePendWrap')?.remove(); }

function _confirmarMoldeParaPendencia() {
  const job = document.getElementById('pendNovoJob')?.value?.trim();
  if (!job) return toast('Selecione o molde.', 'erro');
  if (!(_listas && (_listas.jobs||[]).includes(job))) return toast('Esse molde não existe no cadastro.', 'erro');
  fecharEscolherMoldeParaPendencia();
  abrirModalPendencias(job);
}

// Atualiza o painel certo depois de qualquer ação, seja no PCM ou na página dedicada
function _atualizarPainelPendenciasAtivo() {
  if (typeof _telaAtual !== 'undefined' && _telaAtual === 'pendencias') carregarPainelPendencias('pendListaCompleta', 'pendLegendaCompleta');
  else carregarPainelPendencias();
}

function toggleTodasPendencias(mostrarTodas) {
  _mostrarTodasPendencias = mostrarTodas;
  if (typeof _telaAtual !== 'undefined' && _telaAtual === 'pendencias') carregarPainelPendencias('pendListaCompleta', 'pendLegendaCompleta');
  else carregarPainelPendencias();
}

function filtrarSetorPendencias(setor) {
  _filtroSetorPendencias = setor;
  if (typeof _telaAtual !== 'undefined' && _telaAtual === 'pendencias') carregarPainelPendencias('pendListaCompleta', 'pendLegendaCompleta');
  else carregarPainelPendencias();
}

// ==========================================
// 📊 RESUMO + LISTA
// ==========================================
function renderizarResumoPCM() {
  const el = document.getElementById('pcmResumoCards');
  if (!el) return;
  const contagem = {};
  _LOCALIZACOES.forEach(l => contagem[l.id] = 0);
  _dadosPCM.forEach(m => { if (contagem[m.localizacao]!==undefined) contagem[m.localizacao]++; });
  el.innerHTML = _LOCALIZACOES.map(l => `
    <div class="metric-card" style="border-left-color:${esc(l.cor)};cursor:pointer;transition:transform 0.15s"
      onclick="setPcmFiltro('${escJs(l.id)}',null)"
      onmouseover="this.style.transform='translateY(-2px)'"
      onmouseout="this.style.transform=''">
      <div style="font-size:22px;margin-bottom:6px">${esc(l.ico)}</div>
      <div style="font-size:28px;font-weight:700;color:${esc(l.cor)}">${esc(contagem[l.id])}</div>
      <div style="font-size:13px;font-weight:600;color:#1e3a5f">${esc(l.id)}</div>
      <div style="font-size:11px;color:#94a3b8;margin-top:2px">${esc(l.desc)}</div>
    </div>`).join('');
}

function setPcmFiltro(loc, btn) {
  _filtroLocPCM = loc;
  document.querySelectorAll('#pcmFiltrosBtns button').forEach(b => b.style.fontWeight='');
  if (btn) btn.style.fontWeight = '700';
  filtrarPCM();
}

function filtrarPCM() {
  const busca = (document.getElementById('pcmBusca')?.value||'').toUpperCase();
  const filtrado = _dadosPCM.filter(m => {
    if (_filtroLocPCM !== 'Todos' && m.localizacao !== _filtroLocPCM) return false;
    if (busca && !m.job.toUpperCase().includes(busca) && !(m.maquina||'').toUpperCase().includes(busca)) return false;
    return true;
  });
  renderizarListaPCM(filtrado);
}

function renderizarListaPCM(lista) {
  const el = document.getElementById('pcmLista');
  if (!el) return;
  if (!lista.length) {
    el.innerHTML = '<div class="empty-state"><div style="font-size:48px">🗂️</div><div>Nenhum molde encontrado.</div></div>';
    return;
  }
  const grupos = {};
  _LOCALIZACOES.forEach(l => grupos[l.id] = []);
  lista.forEach(m => { if (grupos[m.localizacao]) grupos[m.localizacao].push(m); });

  let html = '';
  _LOCALIZACOES.forEach(loc => {
    const items = grupos[loc.id];
    if (!items.length) return;
    const info = _infoLoc(loc.id);
    html += `
    <div class="card" style="margin-bottom:16px">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--borda)">
        <span style="background:${esc(info.bg)};color:${esc(info.cor)};padding:6px 14px;border-radius:20px;font-size:13px;font-weight:700">${esc(info.ico)} ${esc(loc.id)}</span>
        <span style="background:#f1f5f9;color:#64748b;padding:4px 10px;border-radius:10px;font-size:12px;font-weight:600">${items.length} molde(s)</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px">
        ${items.map(m => _criarCardPCM(m, info)).join('')}
      </div>
    </div>`;
  });
  el.innerHTML = html;
}

function _criarCardPCM(m, info) {
  const dt = m.atualizado ? new Date(m.atualizado).toLocaleDateString('pt-BR') : '—';
  const estaParado = m.localizacao === 'Na Ferramentaria' && m.diasParado !== null && m.diasParado >= DIAS_ALERTA_PARADO;
  const corBorda = estaParado ? '#ef4444' : info.cor;
  const bgCard = estaParado ? '#fef2f2' : '#f8fafc';
  return `<div style="background:${esc(bgCard)};border:1px solid ${estaParado?'#fecaca':'var(--borda)'};border-left:4px solid ${esc(corBorda)};border-radius:10px;padding:14px">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px">
      <div>
        <div style="font-size:14px;font-weight:700;color:#1e3a5f">${typeof moldeClicavel==='function'?moldeClicavel(m.job):esc(m.job)}</div>
        ${m.localizacao==='Em Máquina'&&m.maquina
          ? `<div style="font-size:11px;color:#10b981;font-weight:600;margin-top:2px">🏭 ${esc(m.maquina)}</div>`
          : ''}
        ${estaParado
          ? `<div style="font-size:11px;color:#dc2626;font-weight:700;margin-top:2px">⏰ Parado há ${esc(m.diasParado)} dia(s) sem lançamento</div>`
          : ''}
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button onclick="abrirModalPendencias('${escJs(m.job)}')"
          style="background:#fefce8;border:1px solid #fde68a;color:#92400e;padding:5px 8px;border-radius:6px;font-size:11px;cursor:pointer">✅ Pendências</button>
        ${typeof podeRegistrarIntervencao === 'function' && podeRegistrarIntervencao() ? `
        <button onclick="abrirModalIntervencao('${escJs(m.job)}')"
          style="background:#f0fdf4;border:1px solid #bbf7d0;color:#059669;padding:5px 8px;border-radius:6px;font-size:11px;cursor:pointer">🛠️ Intervenção</button>` : ''}
        <button onclick="abrirModalHistoricoLoc('${escJs(m.job)}')"
          style="background:#f0f9ff;border:1px solid #bae6fd;color:#0369a1;padding:5px 8px;border-radius:6px;font-size:11px;cursor:pointer">📋 Histórico</button>
        <button onclick="gerarQRCode('${escJs(m.job)}')"
          style="background:#f5f3ff;border:1px solid #ddd6fe;color:#7c3aed;padding:5px 8px;border-radius:6px;font-size:11px;cursor:pointer">📱</button>
        <button onclick="abrirFichaDoMolde('${escJs(m.job)}')"
          style="background:#f0fdf4;border:1px solid #bbf7d0;color:#059669;padding:5px 8px;border-radius:6px;font-size:11px;cursor:pointer">📄 Ficha</button>
        <button onclick="abrirModalLocalizacao('${escJs(m.job)}')"
          style="background:#fff;border:1px solid var(--borda);color:#475569;padding:5px 8px;border-radius:6px;font-size:11px;cursor:pointer">✏️</button>
      </div>
    </div>
    ${m.observacao ? `<div style="font-size:11px;color:#64748b;margin-bottom:8px">📝 ${esc(m.observacao)}</div>` : ''}
    <div style="font-size:10px;color:#94a3b8;display:flex;justify-content:space-between;margin-top:8px;padding-top:8px;border-top:1px solid #f1f5f9">
      <span>📅 ${esc(dt)}</span>
      ${m.atualizadoPor?`<span>👤 ${esc(m.atualizadoPor)}</span>`:''}
    </div>
  </div>`;
}

// ==========================================
// ✏️ MODAL EDITAR LOCALIZAÇÃO
// ==========================================
var _modalLocJob = null;

function abrirModalLocalizacao(job) {
  _modalLocJob = job;
  const dados = job ? _dadosPCM.find(m=>m.job===job) : null;
  const injetoras = _listas?.injetoras || [];

  const div = document.createElement('div');
  div.id = 'pcmModalWrap';
  div.innerHTML = `
  <div class="modal-overlay" onclick="fecharModalLocalizacao()" style="display:block"></div>
  <div class="modal" style="display:block;max-width:500px">
    <div class="modal-header">
      <h3>${esc(job ? '📍 Localização: '+job : '📍 Registrar Localização')}</h3>
      <button onclick="fecharModalLocalizacao()">✕</button>
    </div>
    <div class="modal-body">
      ${!job ? `<div class="form-group">
        <label>Molde / Job *</label>
        <div class="autocomplete-wrap">
          <input type="text" id="pcmLocJob" placeholder="Digite o job...">
          <div class="autocomplete-list" id="pcmLocJobList"></div>
        </div>
      </div>` : ''}
      <div class="form-group">
        <label>Localização *</label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px" id="pcmLocBtns">
          ${_LOCALIZACOES.map(l=>`
            <label style="cursor:pointer;border:2px solid ${esc(dados?.localizacao===l.id?l.cor:'#e2e8f0')};background:${esc(dados?.localizacao===l.id?l.bg:'#fff')};border-radius:10px;padding:10px 12px;display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:${esc(dados?.localizacao===l.id?l.cor:'#64748b')};transition:all 0.15s"
              onclick="selecionarLocalizacao('${escJs(l.id)}')">
              <input type="radio" name="pcmLoc" value="${esc(l.id)}" ${dados?.localizacao===l.id?'checked':''} style="display:none">
              ${esc(l.ico)} ${esc(l.id)}
            </label>`).join('')}
        </div>
        <input type="hidden" id="pcmLocSelecionada" value="${esc(dados?.localizacao||'Na Ferramentaria')}">
      </div>
      <div class="form-group" id="pcmGrupoMaquina" style="${esc(dados?.localizacao==='Em Máquina'?'':'display:none')}">
        <label>Injetora *</label>
        <select id="pcmLocMaquina" onchange="verificarMoldeNaMaquina()">
          <option value="">Selecione...</option>
          ${injetoras.map(m=>`<option value="${esc(m)}" ${dados?.maquina===m?'selected':''}>${esc(m)}</option>`).join('')}
        </select>
        <div id="pcmAvisoTrocaMaquina" style="display:none;margin-top:8px;background:#fef3c7;border:1px solid #fde68a;border-radius:8px;padding:10px 12px;font-size:12px;color:#92400e"></div>
      </div>
      <div class="form-group">
        <label>Observação</label>
        <textarea id="pcmLocObs" rows="2" placeholder="Observações gerais...">${esc(dados?.observacao||'')}</textarea>
      </div>
      <div class="form-group">
        <label>Data da movimentação</label>
        <input type="date" id="pcmLocData" value="${esc(hojeLocal())}">
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-primary" onclick="salvarLocalizacao()">💾 Salvar</button>
      <button class="btn-secondary" onclick="fecharModalLocalizacao()">Cancelar</button>
    </div>
  </div>`;
  document.body.appendChild(div);
  if (!job && _listas?.jobs) setupAC('pcmLocJob', 'pcmLocJobList', _listas.jobs);
}

function selecionarLocalizacao(loc) {
  document.getElementById('pcmLocSelecionada').value = loc;
  document.querySelectorAll('#pcmLocBtns label').forEach(lbl => {
    const val = lbl.querySelector('input')?.value;
    const i   = _infoLoc(val);
    lbl.style.borderColor = val===loc ? i.cor : '#e2e8f0';
    lbl.style.background  = val===loc ? i.bg  : '#fff';
    lbl.style.color       = val===loc ? i.cor  : '#64748b';
  });
  const grpMaq = document.getElementById('pcmGrupoMaquina');
  if (grpMaq) grpMaq.style.display = loc==='Em Máquina' ? '' : 'none';
  if (loc==='Em Máquina') verificarMoldeNaMaquina();
}

// Ao selecionar a injetora, mostra qual molde está rodando nela atualmente (se houver)
function verificarMoldeNaMaquina() {
  const maq = document.getElementById('pcmLocMaquina')?.value;
  const aviso = document.getElementById('pcmAvisoTrocaMaquina');
  if (!aviso) return;
  if (!maq) { aviso.style.display = 'none'; return; }

  const jobAtual = _modalLocJob || document.getElementById('pcmLocJob')?.value?.trim();
  const moldeNaMaquina = _dadosPCM.find(m =>
    m.localizacao === 'Em Máquina' && m.maquina === maq && m.job !== jobAtual
  );

  if (moldeNaMaquina) {
    aviso.style.display = 'block';
    aviso.innerHTML = `⚠️ A injetora <b>${esc(maq)}</b> está rodando o molde <b>${esc(moldeNaMaquina.job)}</b> atualmente.<br>
      Ao salvar, ele será movido automaticamente para <b>🔧 Na Ferramentaria</b>.`;
  } else {
    aviso.style.display = 'block';
    aviso.style.background = '#d1fae5';
    aviso.style.borderColor = '#a7f3d0';
    aviso.style.color = '#065f46';
    aviso.innerHTML = `✅ A injetora <b>${esc(maq)}</b> está livre no momento.`;
  }
}

async function salvarLocalizacao() {
  const job  = _modalLocJob || document.getElementById('pcmLocJob')?.value?.trim();
  if (!job) return toast('Informe o job.','erro');
  if (!_modalLocJob && !_jobCadastrado(job)) return toast('Esse molde não existe no cadastro. Escolha um da lista.','erro');
  const loc  = document.getElementById('pcmLocSelecionada')?.value;
  const maq  = document.getElementById('pcmLocMaquina')?.value || null;
  const obs  = document.getElementById('pcmLocObs')?.value?.trim() || null;
  const data = document.getElementById('pcmLocData')?.value || hojeLocal();
  if (!loc) return toast('Selecione a localização.','erro');
  if (loc==='Em Máquina' && !maq) return toast('Selecione a injetora.','erro');
  try {
    // Verifica se outro molde já está nessa injetora — precisa ser liberado antes de salvar o novo
    let moldeSubstituido = null;
    if (loc === 'Em Máquina') {
      moldeSubstituido = _dadosPCM.find(m =>
        m.localizacao === 'Em Máquina' && m.maquina === maq && m.job !== job
      ) || null;
    }

    await db.salvarLocalizacao({
      job, localizacao:loc, maquina:maq, observacao:obs,
      atualizado_por: _sessao?.nome || null,
      atualizado_em:  data + 'T00:00:00'
    });
    await db._post('molde_localizacao_historico', {
      job, localizacao:loc, maquina:maq||null, observacao:obs||null,
      movido_em:  data + 'T00:00:00',
      movido_por: _sessao?.nome || null
    });

    // Move automaticamente o molde substituído para Na Ferramentaria
    if (moldeSubstituido) {
      const obsAuto = `Movido automaticamente — injetora ${maq} passou a rodar o molde ${job}`;
      await db.salvarLocalizacao({
        job: moldeSubstituido.job, localizacao:'Na Ferramentaria', maquina:null, observacao:obsAuto,
        atualizado_por: _sessao?.nome || null,
        atualizado_em:  data + 'T00:00:00'
      });
      await db._post('molde_localizacao_historico', {
        job: moldeSubstituido.job, localizacao:'Na Ferramentaria', maquina:null, observacao:obsAuto,
        movido_em:  data + 'T00:00:00',
        movido_por: _sessao?.nome || null
      });
      toast(`Localização atualizada! Molde ${moldeSubstituido.job} foi movido para Na Ferramentaria.`,'sucesso');
    } else {
      toast('Localização atualizada!','sucesso');
    }

    fecharModalLocalizacao();
    await carregarPCM();
  } catch(e) { toast('Erro ao salvar.','erro'); console.error(e); }
}

function fecharModalLocalizacao() {
  document.getElementById('pcmModalWrap')?.remove();
  _modalLocJob = null;
}

// ==========================================
// 📋 HISTÓRICO DE MOVIMENTAÇÃO
// ==========================================
async function abrirModalHistoricoLoc(job) {
  const div = document.createElement('div');
  div.id = 'modalHistLocWrap';
  div.innerHTML = `
  <div class="modal-overlay" onclick="fecharModalHistoricoLoc()" style="display:block"></div>
  <div class="modal" style="display:block;max-width:560px">
    <div class="modal-header">
      <h3>📋 Histórico de Movimentação — ${esc(job)}</h3>
      <button onclick="fecharModalHistoricoLoc()">✕</button>
    </div>
    <div class="modal-body">
      <div id="histLocConteudo"><div class="loader-inline"><div class="spinner-sm"></div><span>Carregando...</span></div></div>
    </div>
    <div class="modal-footer">
      <button class="btn-secondary" onclick="fecharModalHistoricoLoc()">Fechar</button>
    </div>
  </div>`;
  document.body.appendChild(div);

  try {
    const hist = await db._get('molde_localizacao_historico',
      'job=eq.' + encodeURIComponent(job) + '&order=movido_em.desc', '*');
    const el = document.getElementById('histLocConteudo');
    if (!hist || !hist.length) {
      el.innerHTML = '<div class="empty-state" style="padding:20px">Nenhuma movimentação registrada.</div>';
      return;
    }
    const locMap = {
      'Em Máquina':      { ico:'🟢', cor:'#10b981', bg:'#d1fae5' },
      'Na Ferramentaria':{ ico:'🔧', cor:'#0056b3', bg:'#dbeafe' },
      'Sala de Molde':   { ico:'📦', cor:'#8b5cf6', bg:'#ede9fe' },
      'Desativado/LOG':  { ico:'🔴', cor:'#ef4444', bg:'#fee2e2' },
    };
    el.innerHTML = `<div style="position:relative;padding-left:28px">` +
      hist.map((h,i) => {
        const info = locMap[h.localizacao] || { ico:'📍', cor:'#64748b', bg:'#f1f5f9' };
        const dt = h.movido_em ? new Date(h.movido_em).toLocaleDateString('pt-BR') : '—';
        return `<div style="position:relative;margin-bottom:16px">
          ${i<hist.length-1?'<div style="position:absolute;left:-20px;top:20px;width:2px;height:calc(100% + 8px);background:#e2e8f0"></div>':''}
          <div style="position:absolute;left:-28px;top:4px;width:16px;height:16px;border-radius:50%;background:${esc(info.cor)};border:2px solid #fff;box-shadow:0 0 0 2px ${esc(info.cor)}"></div>
          <div style="background:${esc(info.bg)};border-radius:10px;border:1px solid ${esc(info.cor)}40;border-left:3px solid ${esc(info.cor)};padding:12px 14px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
              <span style="font-size:13px;font-weight:700;color:${esc(info.cor)}">${esc(info.ico)} ${esc(h.localizacao)}</span>
              <span style="font-size:11px;color:#94a3b8">📅 ${esc(dt)} · 👤 ${esc(h.movido_por||'—')}</span>
            </div>
            ${h.maquina?`<div style="font-size:12px;color:#64748b;margin-top:4px">🏭 ${esc(h.maquina)}</div>`:''}
            ${h.observacao?`<div style="font-size:12px;color:#64748b;margin-top:4px">📝 ${esc(h.observacao)}</div>`:''}
          </div>
        </div>`;
      }).join('') + '</div>';
  } catch(e) {
    document.getElementById('histLocConteudo').innerHTML = '<div class="empty-state">Erro ao carregar.</div>';
  }
}

function fecharModalHistoricoLoc() {
  document.getElementById('modalHistLocWrap')?.remove();
}

// ==========================================
// ✅ CHECKLIST DE PENDÊNCIAS (Modal)
// ==========================================
async function carregarPendencias(job) {
  return await db._get('molde_pendencias',
    'job=eq.' + encodeURIComponent(job) + '&order=criado_em.asc', '*');
}

async function ciclarCriticidadePendencia(id, job, atual) {
  const ordem = ['Alta','Média','Baixa'];
  const idx = ordem.indexOf(atual);
  const novo = ordem[(idx+1) % ordem.length];
  try {
    await db._patch('molde_pendencias', 'id=eq.'+id, { criticidade: novo });
    await renderizarChecklist(job);
    await _atualizarPainelPendenciasAtivo();
  } catch(e) { toast('Erro ao atualizar criticidade.','erro'); }
}

async function adicionarPendencia(job) {
  const texto = document.getElementById('novaPendenciaInput')?.value?.trim();
  if (!texto) return toast('Digite o texto da pendência.','erro');
  const setorResp = document.getElementById('novaPendenciaSetor')?.value || null;
  const criticidade = document.getElementById('novaPendenciaCriticidade')?.value || 'Média';
  const dataCriacao = document.getElementById('novaPendenciaData')?.value ||
    hojeLocal();
  try {
    await db._post('molde_pendencias', {
      job, texto, concluido: false,
      setor_responsavel: setorResp,
      criticidade,
      criado_por: _sessao?.nome || null,
      criado_em:  dataCriacao + 'T00:00:00'
    });
    document.getElementById('novaPendenciaInput').value = '';
    await renderizarChecklist(job);
    toast('Pendência adicionada!','sucesso');
  } catch(e) { toast('Erro ao adicionar.','erro'); }
}

async function togglePendencia(id, job, concluido, texto) {
  if (!concluido) {
    const dataConclusao = await _pedirData('Data de conclusão:', hojeLocal());
    if (dataConclusao === null) return;
    try {
      await db._patch('molde_pendencias', 'id=eq.' + id, { concluido: true, data_conclusao: dataConclusao });
      await renderizarChecklist(job);
      _perguntarIntervencaoDePendencia(job, texto, dataConclusao);
    } catch(e) { toast('Erro ao atualizar.','erro'); }
  } else {
    try {
      await db._patch('molde_pendencias', 'id=eq.' + id, { concluido: false, data_conclusao: null });
      await renderizarChecklist(job);
    } catch(e) { toast('Erro ao atualizar.','erro'); }
  }
}

async function editarDataPendencia(id, job, campo, valorAtual) {
  const novaData = await _pedirData(
    campo === 'criado_em' ? 'Data de criação:' : 'Data de conclusão:',
    valorAtual ? valorAtual.split('T')[0] : hojeLocal()
  );
  if (novaData === null) return;
  try {
    const payload = {};
    payload[campo] = novaData + 'T00:00:00';
    await db._patch('molde_pendencias', 'id=eq.' + id, payload);
    await renderizarChecklist(job);
    toast('Data atualizada!','sucesso');
  } catch(e) { toast('Erro ao atualizar.','erro'); }
}

function editarSetorPendencia(id, job) {
  return new Promise(resolve => {
    const div = document.createElement('div');
    div.id = 'modalSetorPendWrap';
    div.innerHTML = `
    <div class="modal-overlay" style="display:block;z-index:9999" onclick="document.getElementById('modalSetorPendWrap').remove()"></div>
    <div class="modal" style="display:block;max-width:340px;z-index:10000">
      <div class="modal-header"><h3>Atribuir Setor Responsável</h3></div>
      <div class="modal-body">
        <select id="selSetorPend" style="width:100%">
          <option value="">— Nenhum —</option>
          ${_SETORES_RESPONSAVEL.map(s=>`<option value="${esc(s.id)}">${esc(s.ico)} ${esc(s.id)}</option>`).join('')}
        </select>
      </div>
      <div class="modal-footer">
        <button class="btn-primary" onclick="_confirmarSetorPendencia(${id},'${escJs(job)}')">✓ Confirmar</button>
        <button class="btn-secondary" onclick="document.getElementById('modalSetorPendWrap').remove()">Cancelar</button>
      </div>
    </div>`;
    document.body.appendChild(div);
  });
}

async function _confirmarSetorPendencia(id, job) {
  const setor = document.getElementById('selSetorPend')?.value || null;
  document.getElementById('modalSetorPendWrap')?.remove();
  try {
    await db._patch('molde_pendencias', 'id=eq.' + id, { setor_responsavel: setor });
    await renderizarChecklist(job);
    toast('Setor atualizado!','sucesso');
  } catch(e) { toast('Erro ao atualizar.','erro'); }
}

function _pedirData(label, valorDefault) {
  return new Promise(resolve => {
    const div = document.createElement('div');
    div.id = 'modalDataWrap';
    div.innerHTML = `
    <div class="modal-overlay" style="display:block;z-index:9999"></div>
    <div class="modal" style="display:block;max-width:340px;z-index:10000">
      <div class="modal-header"><h3>${esc(label)}</h3></div>
      <div class="modal-body">
        <input type="date" id="modalDataInput" value="${esc(valorDefault)}" style="width:100%">
      </div>
      <div class="modal-footer">
        <button class="btn-primary" onclick="
          const v=document.getElementById('modalDataInput').value;
          document.getElementById('modalDataWrap').remove();
          window._resolveData(v||null);">✓ Confirmar</button>
        <button class="btn-secondary" onclick="
          document.getElementById('modalDataWrap').remove();
          window._resolveData(null);">Cancelar</button>
      </div>
    </div>`;
    document.body.appendChild(div);
    window._resolveData = resolve;
  });
}

async function excluirPendencia(id, job) {
  try {
    await db._delete('molde_pendencias', 'id=eq.' + id);
    await renderizarChecklist(job);
  } catch(e) { toast('Erro ao excluir.','erro'); }
}

async function renderizarChecklist(job) {
  const el = document.getElementById('checklistPendencias');
  if (!el) return;
  const pends      = await carregarPendencias(job);
  const abertasOrdenadas = (pends||[]).filter(p => !p.concluido)
    .sort((a,b) => _infoCriticidade(b.criticidade||'Média').peso - _infoCriticidade(a.criticidade||'Média').peso);
  const concluidas = (pends||[]).filter(p =>  p.concluido);

  let html = '';
  if (!pends.length) {
    html = `<div style="text-align:center;padding:20px;color:#94a3b8;font-size:13px">✅ Nenhuma pendência registrada</div>`;
  } else {
    html += abertasOrdenadas.map(p => {
      const setorInfo = p.setor_responsavel ? _infoSetor(p.setor_responsavel) : null;
      const critInfo = _infoCriticidade(p.criticidade||'Média');
      return `
      <div style="display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px dashed #f1f5f9">
        <input type="checkbox" style="margin-top:3px;width:16px;height:16px;cursor:pointer;accent-color:#10b981;flex-shrink:0"
          onchange="togglePendencia(${p.id},'${escJs(job)}',false,'${escJs(p.texto||'')}')">
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;color:#1e3a5f;font-weight:500">${esc(p.texto)}</div>
          <div style="font-size:11px;color:#94a3b8;margin-top:3px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <span title="Clique pra mudar a criticidade" style="cursor:pointer;background:${esc(critInfo.bg)};color:${esc(critInfo.cor)};padding:1px 8px;border-radius:8px;font-weight:700"
              onclick="ciclarCriticidadePendencia(${p.id},'${escJs(job)}','${escJs(p.criticidade||'Média')}')">${esc(critInfo.ico)} ${esc(p.criticidade||'Média')}</span>
            ${setorInfo ? `<span style="background:${esc(setorInfo.cor)}20;color:${esc(setorInfo.cor)};padding:1px 8px;border-radius:8px;font-weight:700">${esc(setorInfo.ico)} ${esc(p.setor_responsavel)}</span>` : `<span style="cursor:pointer;text-decoration:underline;color:#94a3b8" onclick="editarSetorPendencia(${p.id},'${escJs(job)}')">➕ Atribuir setor</span>`}
            <span>👤 ${esc(p.criado_por||'—')}</span>
            <span style="cursor:pointer;text-decoration:underline;color:#0369a1"
              onclick="editarDataPendencia(${p.id},'${escJs(job)}','criado_em','${escJs(p.criado_em||'')}')">
              📅 ${esc(p.criado_em?new Date(p.criado_em).toLocaleDateString('pt-BR'):'—')} ✏️
            </span>
            ${setorInfo ? `<span style="cursor:pointer;text-decoration:underline;color:#94a3b8" onclick="editarSetorPendencia(${p.id},'${escJs(job)}')">✏️ setor</span>` : ''}
          </div>
        </div>
        <button onclick="excluirPendencia(${p.id},'${escJs(job)}')"
          style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px;padding:0;flex-shrink:0">🗑️</button>
      </div>`;
    }).join('');

    if (concluidas.length) {
      html += `<div style="font-size:11px;font-weight:700;color:#94a3b8;letter-spacing:1px;margin:14px 0 8px;text-transform:uppercase">
        ✅ Concluídas (${concluidas.length})</div>`;
      html += concluidas.map(p => `
        <div style="display:flex;align-items:flex-start;gap:10px;padding:8px 0;border-bottom:1px dashed #f1f5f9;opacity:0.65">
          <input type="checkbox" checked style="margin-top:3px;width:16px;height:16px;cursor:pointer;accent-color:#10b981;flex-shrink:0"
            onchange="togglePendencia(${p.id},'${escJs(job)}',true)">
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;color:#64748b;text-decoration:line-through">${esc(p.texto)}</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:3px;display:flex;gap:10px;flex-wrap:wrap">
              <span>👤 ${esc(p.criado_por||'—')}</span>
              <span style="cursor:pointer;text-decoration:underline;color:#059669"
                onclick="editarDataPendencia(${p.id},'${escJs(job)}','data_conclusao','${escJs(p.data_conclusao||'')}')">
                ✅ ${esc(p.data_conclusao?new Date(p.data_conclusao+'T12:00:00').toLocaleDateString('pt-BR'):'—')} ✏️
              </span>
            </div>
          </div>
          <button onclick="excluirPendencia(${p.id},'${escJs(job)}')"
            style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:14px;padding:0;flex-shrink:0">🗑️</button>
        </div>`).join('');
    }
  }
  el.innerHTML = html;
}

async function abrirModalPendencias(job) {
  const div = document.createElement('div');
  div.id = 'modalPendWrap';
  div.innerHTML = `
  <div class="modal-overlay" onclick="fecharModalPendencias()" style="display:block"></div>
  <div class="modal" style="display:block;max-width:540px">
    <div class="modal-header">
      <h3>✅ Pendências — ${esc(job)}</h3>
      <button onclick="fecharModalPendencias()">✕</button>
    </div>
    <div class="modal-body">
      <div style="background:#f8fafc;border-radius:10px;padding:14px;margin-bottom:16px;border:1px solid var(--borda)">
        <div style="font-size:12px;font-weight:700;color:#64748b;margin-bottom:10px">+ NOVA PENDÊNCIA</div>
        <div style="display:flex;gap:8px;margin-bottom:8px">
          <input type="text" id="novaPendenciaInput" placeholder="Descreva a pendência..." style="flex:1"
            onkeydown="if(event.key==='Enter') adicionarPendencia('${escJs(job)}')">
          <button class="btn-primary" style="white-space:nowrap" onclick="adicionarPendencia('${escJs(job)}')">+ Add</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <label style="font-size:12px;color:#64748b">Data:</label>
          <input type="date" id="novaPendenciaData" value="${esc(hojeLocal())}" style="width:auto">
          <label style="font-size:12px;color:#64748b;margin-left:8px">Setor Responsável:</label>
          <select id="novaPendenciaSetor" style="width:auto">
            <option value="">— Nenhum —</option>
            ${_SETORES_RESPONSAVEL.map(s=>`<option value="${esc(s.id)}">${esc(s.ico)} ${esc(s.id)}</option>`).join('')}
          </select>
          <label style="font-size:12px;color:#64748b;margin-left:8px">Criticidade:</label>
          <select id="novaPendenciaCriticidade" style="width:auto">
            ${_NIVEIS_CRITICIDADE.map(n=>`<option value="${esc(n.id)}" ${n.id==='Média'?'selected':''}>${esc(n.ico)} ${esc(n.id)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div id="checklistPendencias">
        <div class="loader-inline"><div class="spinner-sm"></div><span>Carregando...</span></div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-secondary" onclick="fecharModalPendencias()">Fechar</button>
    </div>
  </div>`;
  document.body.appendChild(div);
  await renderizarChecklist(job);
}

function fecharModalPendencias() {
  document.getElementById('modalPendWrap')?.remove();
  _atualizarPainelPendenciasAtivo();
}

// ==========================================
// 📱 QR CODE
// ==========================================
async function gerarQRCode(job) {
  const baseUrl = window.location.origin + window.location.pathname + '#ficha';
  const url     = baseUrl + '?job=' + encodeURIComponent(job);
  const qrUrl   = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(url)}&margin=10&format=png`;
  const div = document.createElement('div');
  div.id = 'qrModalWrap';
  div.innerHTML = `
  <div class="modal-overlay" onclick="fecharQRCode()" style="display:block"></div>
  <div class="modal" style="display:block;max-width:380px;text-align:center">
    <div class="modal-header"><h3>📱 QR Code — ${esc(job)}</h3><button onclick="fecharQRCode()">✕</button></div>
    <div class="modal-body" style="text-align:center;padding:24px">
      <div style="background:#fff;border:2px solid var(--borda);border-radius:12px;padding:16px;display:inline-block;margin-bottom:16px">
        <img src="${esc(qrUrl)}" width="240" height="240" alt="QR Code ${esc(job)}" style="display:block;border-radius:4px">
      </div>
      <div style="font-size:12px;color:#64748b;margin-bottom:16px;word-break:break-all">${esc(url)}</div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        <a href="${esc(qrUrl)}" download="QRCode_${esc(job.replace(/\s/g,'_'))}.png" class="btn-primary" style="text-decoration:none">📥 Baixar PNG</a>
        <button class="btn-secondary" onclick="imprimirQRCode('${escJs(qrUrl)}','${escJs(job)}')">🖨️ Imprimir</button>
        <button class="btn-secondary" onclick="fecharQRCode()">Fechar</button>
      </div>
    </div>
  </div>`;
  document.body.appendChild(div);
}

function fecharQRCode() { document.getElementById('qrModalWrap')?.remove(); }

function imprimirQRCode(qrUrl, job) {
  const win = window.open('','_blank','width=400,height=500');
  win.document.write(`<!DOCTYPE html><html><head><title>QR Code — ${esc(job)}</title>
  <style>body{font-family:Inter,sans-serif;text-align:center;padding:30px}h2{color:#1e3a5f}img{border:2px solid #e2e8f0;border-radius:8px;padding:10px}</style>
  </head><body><h2>${esc(job)}</h2><p style="color:#64748b;font-size:12px">Escaneie para ver a Ficha do Molde</p>
  <img src="${esc(qrUrl)}" width="240" height="240">
  <p style="margin-top:16px;font-size:10px;color:#94a3b8">Ferramentaria V3 — BX</p>
  <script>window.onload=()=>window.print()<\/script></body></html>`);
  win.document.close();
}

// ==========================================
// 🔗 QR CODE NA URL
// ==========================================
function verificarQRCodeURL() {
  const params = new URLSearchParams(window.location.search);
  const job    = params.get('job');
  if (job) {
    history.replaceState({}, '', window.location.pathname + '#ficha');
    setTimeout(() => {
      document.getElementById('fichaJobInput').value = job;
      irPara('ficha', document.getElementById('menuFicha'));
      setTimeout(() => buscarFicha(), 200);
    }, 800);
  }
}

function abrirFichaDoMolde(job) {
  document.getElementById('fichaJobInput').value = job;
  irPara('ficha', document.getElementById('menuFicha'));
  setTimeout(() => buscarFicha(), 100);
}
