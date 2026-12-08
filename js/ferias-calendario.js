// ==========================================
// 🏖️ FERIAS-CALENDARIO.JS — Programação de Férias
// ==========================================

var _anoAtualFerias = new Date().getFullYear();
var _itensPorDiaFerias = {};
var _registrosFerias = [];
var _funcionariosFerias = [];
var _coresPorFuncionario = {};

const _PALETA_FERIAS = [
  { bg:'#dbeafe', cor:'#1d4ed8' },
  { bg:'#ede9fe', cor:'#7c3aed' },
  { bg:'#d1fae5', cor:'#059669' },
  { bg:'#ffe4d6', cor:'#c2410c' },
  { bg:'#fce7f3', cor:'#be185d' },
  { bg:'#dcfce7', cor:'#15803d' },
  { bg:'#fef3c7', cor:'#b45309' },
  { bg:'#f1f5f9', cor:'#475569' },
];

const _NOMES_MES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const _SETORES_FERIAS = ['Todos','Usinagem','Bancada','Projeto','Produção'];
const _CORES_SETOR_FERIAS = { Todos:'#1e3a5f', Usinagem:'#0056b3', Bancada:'#0891b2', Projeto:'#8b5cf6', 'Produção':'#10b981' };
var _setorAtivoFerias = 'Todos';

// Rodízio 2x2: Turma A e Turma B se alternam (2 dias trabalhando, 2 de folga)
var _turmaFiltroFerias = 'Todas';           // Todas | Turma A | Turma B
var _mostrarTurmasFerias = true;            // pinta os dias do calendário com a turma em serviço
const _TURMAS_FERIAS = {
  'Turma A': { bg:'#dbeafe', cor:'#1d4ed8', barra:'#3b82f6' },
  'Turma B': { bg:'#fef3c7', cor:'#b45309', barra:'#f59e0b' }
};
function _turmaDoDiaFerias(dataStr) {
  return (typeof turmaEmDia === 'function') ? turmaEmDia(dataStr) : null;
}

// ==========================================
// 🚀 INICIALIZAÇÃO
// ==========================================
async function inicializarProgramacaoFerias() {
  const el = document.getElementById('telaProgramacaoFerias');
  if (!el) return;
  el.innerHTML = `
  <div class="page-header">
    <h1>🏖️ Programação de Férias</h1>
    <div style="display:flex;gap:8px;align-items:center">
      <button class="btn-secondary" style="padding:6px 12px" onclick="mudarAnoFerias(-1)">◀</button>
      <div style="font-size:18px;font-weight:700;color:#1e3a5f;min-width:60px;text-align:center" id="labelAnoFerias">${esc(_anoAtualFerias)}</div>
      <button class="btn-secondary" style="padding:6px 12px" onclick="mudarAnoFerias(1)">▶</button>
      <button class="btn-success" style="margin-left:12px" onclick="exportarFeriasExcel()">📊 Excel</button>
      <button class="btn-primary" onclick="abrirNovaFeriasRapida()">+ Nova Férias</button>
    </div>
  </div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px" id="setorFeriasTabs">
    ${_SETORES_FERIAS.map(s => `<button onclick="mudarSetorFerias('${escJs(s)}')" id="tabFerias_${s}"
      style="padding:7px 16px;border-radius:20px;border:2px solid ${s===_setorAtivoFerias?_CORES_SETOR_FERIAS[s]:'#e2e8f0'};
      background:${s===_setorAtivoFerias?_CORES_SETOR_FERIAS[s]:'#fff'};color:${s===_setorAtivoFerias?'#fff':_CORES_SETOR_FERIAS[s]};
      font-weight:700;font-size:13px;cursor:pointer;transition:all 0.2s">${esc(s)}</button>`).join('')}
  </div>
  <div id="barraTurmasFerias" style="margin-bottom:14px"></div>
  <div class="cards-row" id="resumoFeriasCards"></div>
  <div id="alertaFeriasWrap"></div>
  <div id="loaderFerias" class="loader-inline"><div class="spinner-sm"></div><span>Carregando calendário...</span></div>
  <div class="card">
    <div id="gridCalendarioFerias" style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px"></div>
    <div style="display:flex;gap:6px;align-items:center;margin-top:6px">
      <span style="width:12px;height:12px;border-radius:3px;display:inline-block;border:2px solid #ef4444"></span>
      <span style="font-size:11px;color:#64748b">Conflito — mais de uma pessoa do mesmo setor de férias no dia</span>
    </div>
  </div>
  <div class="card">
    <div style="font-weight:700;color:#1e3a5f;font-size:15px;margin-bottom:16px">📋 Férias do Ano</div>
    <div id="listaFeriasAno"></div>
  </div>`;
  await carregarFeriasAno();
}

// ==========================================
// ⚠️ ALERTAS — férias a programar / prazo do período aquisitivo se esgotando
// ==========================================
async function renderizarAlertasFerias() {
  const el = document.getElementById('alertaFeriasWrap');
  if (!el) return;
  const hoje = hojeLocal();
  const setorMapeado = _setorAtivoFerias === 'Produção' ? ['Producao','Produção'] : [_setorAtivoFerias];
  const funcsAlvo = _setorAtivoFerias === 'Todos'
    ? _funcionariosFerias
    : _funcionariosFerias.filter(f => setorMapeado.includes(f.setor));

  const alertas = [];
  for (const f of funcsAlvo) {
    if (!f.admissao) continue;
    const saldo = await calcularSaldoFerias(f.nome, f.admissao);
    if (saldo.saldo <= 0) continue; // já programou/usou os 30 dias do período
    const diasAtePrazo = Math.round((new Date(saldo.periodoFim+'T12:00:00') - new Date(hoje+'T12:00:00')) / 86400000);
    alertas.push({ nome: f.nome, setor: f.setor, saldo: saldo.saldo, diasAtePrazo });
  }

  if (!alertas.length) { el.innerHTML = ''; return; }
  alertas.sort((a,b) => a.diasAtePrazo - b.diasAtePrazo);

  el.innerHTML = `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;margin-bottom:14px;border-left:3px solid #f59e0b;background:#fffdf5;border-radius:6px">
    <span style="font-size:12px;font-weight:700;color:#92400e;white-space:nowrap">⚠️ A programar</span>
    ${alertas.map(a => {
      const vencido = a.diasAtePrazo < 0;
      const urgente = !vencido && a.diasAtePrazo <= 60;
      const cor = vencido ? '#b91c1c' : urgente ? '#c2410c' : '#a16207';
      const bg  = vencido ? '#fee2e2' : urgente ? '#ffedd5' : '#fef9c3';
      const prazoTxt = vencido ? `${Math.abs(a.diasAtePrazo)}d atrasado` : `${a.diasAtePrazo}d p/ vencer`;
      return `<span title="${esc(a.setor||'')}" style="font-size:11px;color:${esc(cor)};background:${esc(bg)};padding:2px 9px;border-radius:10px;white-space:nowrap">${esc(a.nome.split(' ')[0])} · ${esc(a.saldo)}d · ${esc(prazoTxt)}</span>`;
    }).join('')}
  </div>`;
}

function mudarAnoFerias(delta) {
  _anoAtualFerias += delta;
  const label = document.getElementById('labelAnoFerias');
  if (label) label.innerText = _anoAtualFerias;
  carregarFeriasAno();
}

function mudarSetorFerias(setor) {
  _setorAtivoFerias = setor;
  _SETORES_FERIAS.forEach(s => {
    const btn = document.getElementById('tabFerias_'+s);
    if (!btn) return;
    const ativo = s === setor;
    btn.style.borderColor = ativo ? _CORES_SETOR_FERIAS[s] : '#e2e8f0';
    btn.style.background  = ativo ? _CORES_SETOR_FERIAS[s] : '#fff';
    btn.style.color       = ativo ? '#fff' : _CORES_SETOR_FERIAS[s];
  });
  carregarFeriasAno();
}

// ==========================================
// 📊 CARREGAR DADOS DO ANO
// ==========================================
async function carregarFeriasAno() {
  const loader = document.getElementById('loaderFerias');
  if (loader) loader.style.display = 'flex';
  try {
    const [registros, funcionarios] = await Promise.all([
      db._get('ferias', 'motivo=eq.Férias&order=inicio.asc', '*'),
      db.listarFuncionarios()
    ]);
    _registrosFerias = registros || [];
    _funcionariosFerias = (funcionarios || []).filter(f => f.ativo);

    // Filtra só registros que tocam o ano selecionado
    const anoIni = `${_anoAtualFerias}-01-01`;
    const anoFim = `${_anoAtualFerias}-12-31`;
    const registrosDoAno = _registrosFerias.filter(r => r.inicio <= anoFim && r.fim >= anoIni);

    // Conflito é calculado com TODOS os registros do ano (não só os do setor visível),
    // já que a comparação em si já é restrita ao mesmo setor internamente
    _calcularConflitos(registrosDoAno);

    // Exibição (calendário, cards, lista) mostra só o setor da aba selecionada
    const setorMapeado = _setorAtivoFerias === 'Produção' ? ['Producao','Produção'] : [_setorAtivoFerias];
    const registrosFiltrados = _setorAtivoFerias === 'Todos'
      ? registrosDoAno
      : registrosDoAno.filter(r => setorMapeado.includes(r._setor));

    // Filtro por turma (rodízio 2x2) — só mostra as férias de quem é da turma escolhida
    const registrosVisiveis = _turmaFiltroFerias === 'Todas'
      ? registrosFiltrados
      : registrosFiltrados.filter(r => _turmaDoFuncionarioFerias(r.funcionario) === _turmaFiltroFerias);

    _atribuirCoresFerias(registrosVisiveis);
    _montarItensPorDia(registrosVisiveis);

    renderizarBarraTurmasFerias();
    renderizarResumoFerias(registrosVisiveis);
    renderizarCalendarioFerias();
    await renderizarListaFeriasAno(registrosVisiveis);
    await renderizarAlertasFerias();
  } catch(e) {
    toast('Erro ao carregar programação de férias.','erro');
    console.error(e);
  }
  if (loader) loader.style.display = 'none';
}

function _turmaDoFuncionarioFerias(nome) {
  const t = (_funcionariosFerias.find(f => f.nome === nome) || {}).turno;
  return (t === 'Turma A' || t === 'Turma B') ? t : null;
}

function mudarTurmaFiltroFerias(t) { _turmaFiltroFerias = t; carregarFeriasAno(); }
function alternarMostrarTurmasFerias(v) { _mostrarTurmasFerias = !!v; renderizarBarraTurmasFerias(); renderizarCalendarioFerias(); }

// Filtro de turma + legenda (o que cada turma representa e quem é de cada uma)
function renderizarBarraTurmasFerias() {
  const el = document.getElementById('barraTurmasFerias');
  if (!el) return;
  const setorMapeado = _setorAtivoFerias === 'Produção' ? ['Producao','Produção'] : [_setorAtivoFerias];
  const doSetor = _setorAtivoFerias === 'Todos' ? _funcionariosFerias : _funcionariosFerias.filter(f => setorMapeado.includes(f.setor));
  const membros = t => doSetor.filter(f => f.turno === t).map(f => f.nome.split(' ')[0]);

  const chip = (valor, rotulo, cor) => {
    const ativo = _turmaFiltroFerias === valor;
    return `<button onclick="mudarTurmaFiltroFerias('${valor}')" style="padding:5px 14px;border-radius:16px;border:2px solid ${ativo?cor:'#e2e8f0'};background:${ativo?cor:'#fff'};color:${ativo?'#fff':cor};font-weight:700;font-size:12px;cursor:pointer">${rotulo}</button>`;
  };
  const itemLegenda = t => {
    const c = _TURMAS_FERIAS[t], m = membros(t);
    return `<div style="display:flex;align-items:flex-start;gap:8px;min-width:230px;flex:1">
      <span style="width:14px;height:14px;border-radius:3px;background:${c.bg};border-bottom:3px solid ${c.barra};display:inline-block;margin-top:2px;flex-shrink:0"></span>
      <div style="font-size:12px;color:#475569;line-height:1.4">
        <b style="color:${c.cor}">${t}</b> — dias em que a ${t} está de serviço (07:30 às 19:30)
        <div style="font-size:11px;color:#94a3b8">${m.length ? m.map(esc).join(', ') : 'ninguém neste setor'}</div>
      </div>
    </div>`;
  };

  el.innerHTML = `<div class="card" style="padding:12px 16px;margin-bottom:0">
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <span style="font-size:12px;font-weight:700;color:#1e3a5f">👥 Turmas (rodízio 2x2)</span>
      ${chip('Todas','Todas','#1e3a5f')}
      ${chip('Turma A','Turma A',_TURMAS_FERIAS['Turma A'].barra)}
      ${chip('Turma B','Turma B',_TURMAS_FERIAS['Turma B'].barra)}
      <label style="margin-left:auto;font-size:12px;color:#475569;display:flex;align-items:center;gap:6px;cursor:pointer">
        <input type="checkbox" ${_mostrarTurmasFerias?'checked':''} onchange="alternarMostrarTurmasFerias(this.checked)"> Colorir dias pela turma em serviço
      </label>
    </div>
    <div style="display:flex;gap:16px;flex-wrap:wrap">
      ${itemLegenda('Turma A')}${itemLegenda('Turma B')}
    </div>
    <div style="font-size:11px;color:#94a3b8;margin-top:8px">A turma trabalha 2 dias e folga 2, alternando com a outra. Ao programar, evite deixar a mesma turma sem ninguém nos dias em que ela está de serviço.</div>
  </div>`;
}

function _atribuirCoresFerias(registros) {
  _coresPorFuncionario = {};
  let i = 0;
  registros.forEach(r => {
    if (!_coresPorFuncionario[r.funcionario]) {
      _coresPorFuncionario[r.funcionario] = _PALETA_FERIAS[i % _PALETA_FERIAS.length];
      i++;
    }
  });
}

// Marca em cada registro se ele está em conflito (sobreposição com outro do MESMO setor)
function _calcularConflitos(registros) {
  registros.forEach(r => { r._conflito = false; r._setor = (_funcionariosFerias.find(f=>f.nome===r.funcionario)||{}).setor || null; });
  for (let i=0; i<registros.length; i++) {
    for (let j=i+1; j<registros.length; j++) {
      const a = registros[i], b = registros[j];
      if (!a._setor || a._setor !== b._setor) continue;
      if (a.funcionario === b.funcionario) continue;
      const sobrepoe = a.inicio <= b.fim && b.inicio <= a.fim;
      if (sobrepoe) { a._conflito = true; b._conflito = true; }
    }
  }
}

function _montarItensPorDia(registros) {
  _itensPorDiaFerias = {};
  registros.forEach(r => {
    for (let d = new Date(r.inicio+'T12:00:00'); d <= new Date(r.fim+'T12:00:00'); d.setDate(d.getDate()+1)) {
      const ds = dataLocal(d);
      if (ds < `${_anoAtualFerias}-01-01` || ds > `${_anoAtualFerias}-12-31`) continue;
      if (!_itensPorDiaFerias[ds]) _itensPorDiaFerias[ds] = [];
      _itensPorDiaFerias[ds].push({
        nome: r.funcionario, inicio: r.inicio, fim: r.fim,
        cor: _coresPorFuncionario[r.funcionario], conflito: r._conflito, raw: r
      });
    }
  });
}

// ==========================================
// 📊 RESUMO
// ==========================================
function renderizarResumoFerias(registros) {
  const el = document.getElementById('resumoFeriasCards');
  if (!el) return;
  const pessoas = new Set(registros.map(r=>r.funcionario)).size;
  const totalDias = registros.reduce((a,r) => {
    const ini = r.inicio < `${_anoAtualFerias}-01-01` ? `${_anoAtualFerias}-01-01` : r.inicio;
    const fim = r.fim > `${_anoAtualFerias}-12-31` ? `${_anoAtualFerias}-12-31` : r.fim;
    return a + Math.round((new Date(fim+'T12:00:00')-new Date(ini+'T12:00:00'))/86400000) + 1;
  }, 0);
  el.innerHTML = (typeof metricCard === 'function')
    ? metricCard('👥','Pessoas de Férias', pessoas, 'no período', '#1d4ed8')
    + metricCard('📅','Total de Dias', totalDias, 'somados', '#7c3aed')
    : `
    <div class="resume-card" style="background:#dbeafe;border-left:4px solid #1d4ed8">
      <div style="font-size:11px;color:#0c4a6e;font-weight:600">👥 Pessoas de Férias</div>
      <div style="font-size:28px;color:#1d4ed8;font-weight:700">${esc(pessoas)}</div>
    </div>
    <div class="resume-card" style="background:#ede9fe;border-left:4px solid #7c3aed">
      <div style="font-size:11px;color:#4c1d95;font-weight:600">📅 Total de Dias</div>
      <div style="font-size:28px;color:#7c3aed;font-weight:700">${esc(totalDias)}</div>
    </div>
  `;
}

// ==========================================
// 📅 CALENDÁRIO (4 meses por linha)
// ==========================================
function renderizarCalendarioFerias() {
  const el = document.getElementById('gridCalendarioFerias');
  if (!el) return;
  const linhas = [];
  for (let i=0; i<12; i+=4) {
    const card = document.createElement('div');
    card.innerHTML = [...Array(4)].map((_, offset) => {
      const m = i + offset;
      if (m >= 12) return '';
      return _renderMesCalendarioFerias(m);
    }).join('');
    linhas.push(card.innerHTML);
  }
  el.innerHTML = linhas.join('');
}

function _renderMesCalendarioFerias(mesIndex) {
  const mes = mesIndex + 1;
  const primeiroDia = new Date(_anoAtualFerias, mesIndex, 1).getDay();
  const diasDoMes = new Date(_anoAtualFerias, mesIndex+1, 0).getDate();
  const linhas = [];
  let diaAtual = 1;
  for (let s=0; s<6; s++) {
    const dias = [];
    for (let d=0; d<7; d++) {
      if (s===0 && d<primeiroDia) {
        dias.push('<div></div>');
      } else if (diaAtual<=diasDoMes) {
        const diaStr = String(diaAtual).padStart(2,'0');
        const dataStr = `${_anoAtualFerias}-${String(mes).padStart(2,'0')}-${diaStr}`;
        const itens = _itensPorDiaFerias[dataStr] || [];
        const temConflito = itens.some(x=>x.conflito);
        const visiveis = itens.slice(0,5);
        const pontos = visiveis.map(x=>`<span style="width:5px;height:5px;border-radius:50%;background:${esc(x.cor.cor)};display:inline-block"></span>`).join('');
        const extra = itens.length>5 ? `<span style="font-size:7px;color:#94a3b8;margin-left:1px">+${esc(itens.length-5)}</span>` : '';
        const turmaDia = _mostrarTurmasFerias ? _turmaDoDiaFerias(dataStr) : null;
        const ct = turmaDia ? _TURMAS_FERIAS[turmaDia] : null;
        const tituloDia = (turmaDia ? turmaDia + ' em serviço' : '') +
          (itens.length ? (turmaDia ? ' · ' : '') + 'de férias: ' + itens.map(x => {
            const t = _turmaDoFuncionarioFerias(x.nome); return x.nome + (t ? ' ('+t+')' : '');
          }).join(', ') : '');
        dias.push(`<div title="${esc(tituloDia)}" style="padding:3px 2px;border:1px solid ${temConflito?'#ef4444':'#f1f5f9'};${ct?`background:${ct.bg};border-bottom:3px solid ${ct.barra};`:''}border-radius:4px;min-height:24px;font-size:10px;cursor:pointer">
          <div style="color:${itens.length?'#1e3a5f':'#94a3b8'};font-weight:${itens.length?'600':'400'}">${esc(diaAtual)}</div>
          <div style="display:flex;align-items:center;gap:1px;margin-top:2px">${pontos}${extra}</div>
        </div>`);
        diaAtual++;
      } else {
        dias.push('<div></div>');
      }
    }
    linhas.push(`<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:4px">${dias.join('')}</div>`);
  }
  return `
    <div style="background:#f9fafb;padding:12px;border-radius:8px;border:1px solid #e2e8f0">
      <div style="font-weight:700;color:#1e3a5f;font-size:14px;margin-bottom:8px;text-align:center">${esc(_NOMES_MES[mesIndex])}</div>
      <div style="font-size:9px;color:#64748b;display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:6px;text-align:center;font-weight:600">
        <div>D</div><div>S</div><div>T</div><div>Q</div><div>Q</div><div>S</div><div>S</div>
      </div>
      ${linhas.join('')}
    </div>
  `;
}

// ==========================================
// ➕ NOVA FÉRIAS (com Data Inicial + Quantidade de Dias)
// ==========================================
function abrirNovaFeriasRapida(dataPreenchida) {
  const mapaSetorFerias = {
    'Usinagem': _listas?.funcionarios || [],
    'Bancada':  _listas?.funcBancada || [],
    'Projeto':  _listas?.funcProjeto || [],
    'Produção': _listas?.funcProducao || []
  };
  const funcs = (_setorAtivoFerias !== 'Todos' ? (mapaSetorFerias[_setorAtivoFerias] || []) :
    (_listas?.funcionarios||[]).concat(_listas?.funcBancada||[]).concat(_listas?.funcProjeto||[]).concat(_listas?.funcProducao||[])
  ).filter((v,i,a)=>a.indexOf(v)===i).sort();
  const div = document.createElement('div');
  div.id = 'modalNovaFeriasCalWrap';
  div.innerHTML = `
  <div class="modal-overlay" onclick="fecharNovaFeriasRapida()" style="display:block"></div>
  <div class="modal" style="display:block;max-width:420px">
    <div class="modal-header"><h3>🏖️ Nova Férias</h3><button onclick="fecharNovaFeriasRapida()">✕</button></div>
    <div class="modal-body">
      <div class="form-group"><label>Funcionário *</label>
        <select id="nfcFunc"><option value="">Selecione...</option>${funcs.map(f=>`<option value="${esc(f)}">${esc(f)}</option>`).join('')}</select>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Data Inicial *</label><input type="date" id="nfcIni" value="${esc(dataPreenchida||'')}"></div>
        <div class="form-group"><label>Quantidade de Dias *</label><input type="number" id="nfcDias" value="1" min="1" max="30"></div>
      </div>
      <div id="nfcDataFimPreview" style="font-size:12px;color:#475569;margin-top:4px;padding:8px;background:#f1f5f9;border-radius:4px;display:none">
        <strong>Fim em:</strong> <span id="nfcDataFimSpan"></span>
      </div>
      <div id="nfcSaldoInfo" style="font-size:12px;color:#64748b;margin-top:8px;padding:8px;background:#f0fdf4;border-radius:4px;border-left:3px solid #22c55e"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-primary" onclick="salvarNovaFeriasRapida()">💾 Salvar</button>
      <button class="btn-secondary" onclick="fecharNovaFeriasRapida()">Cancelar</button>
    </div>
  </div>`;
  document.body.appendChild(div);

  const selFunc = document.getElementById('nfcFunc');
  const inputIni = document.getElementById('nfcIni');
  const inputDias = document.getElementById('nfcDias');

  // Atualizar preview quando qualquer campo mudar
  const atualizarPreview = async () => {
    const nome = selFunc.value;
    const inicio = inputIni.value;
    const dias = parseInt(inputDias.value) || 1;
    const infoEl = document.getElementById('nfcSaldoInfo');
    const previewEl = document.getElementById('nfcDataFimPreview');
    const fimSpan = document.getElementById('nfcDataFimSpan');

    if (inicio && dias > 0) {
      // Calcular data de fim
      const dataIni = new Date(inicio + 'T12:00:00');
      const dataFim = new Date(dataIni);
      dataFim.setDate(dataFim.getDate() + dias - 1);
      const fimStr = dataLocal(dataFim);
      fimSpan.innerText = fimStr.split('-').reverse().join('/');
      previewEl.style.display = 'block';
    } else {
      previewEl.style.display = 'none';
    }

    if (!nome || !infoEl) return;
    const f = _funcionariosFerias.find(x=>x.nome===nome);
    if (!f || !f.admissao) { infoEl.innerHTML=''; return; }
    const saldo = await calcularSaldoFerias(nome, f.admissao);
    const faltam = 30 - saldo.usados;
    infoEl.innerHTML = `<strong>Saldo:</strong> ${esc(saldo.saldo)} de 30 dias<br><strong>Período:</strong> ${saldo.periodoInicio.split('-').reverse().join('/')} a ${saldo.periodoFim.split('-').reverse().join('/')}`;
  };

  if (selFunc) selFunc.onchange = atualizarPreview;
  if (inputIni) inputIni.onchange = atualizarPreview;
  if (inputDias) inputDias.onchange = atualizarPreview;
}

function fecharNovaFeriasRapida() {
  document.getElementById('modalNovaFeriasCalWrap')?.remove();
}

async function salvarNovaFeriasRapida() {
  const funcionario = document.getElementById('nfcFunc')?.value;
  const inicio = document.getElementById('nfcIni')?.value;
  const dias = parseInt(document.getElementById('nfcDias')?.value) || 1;
  
  if (!funcionario) return toast('Selecione o funcionário.','erro');
  if (!inicio) return toast('Informe a data inicial.','erro');
  if (dias < 1 || dias > 30) return toast('A quantidade de dias deve estar entre 1 e 30.','erro');
  
  try {
    // Calcular data de fim a partir de data inicial + dias
    const dataIni = new Date(inicio + 'T12:00:00');
    const dataFim = new Date(dataIni);
    dataFim.setDate(dataFim.getDate() + dias - 1);
    const fim = dataLocal(dataFim);
    
    await db.salvarFerias({ funcionario, inicio, fim, motivo:'Férias' });
    toast('Férias registrada!','sucesso');
    fecharNovaFeriasRapida();
    await carregarFeriasAno();
  } catch(e) { toast('Erro ao salvar.','erro'); console.error(e); }
}

// ==========================================
// ✏️ EDITAR / EXCLUIR (a partir do calendário)
// ==========================================
function abrirEdicaoFeriasCalendario(f) {
  const funcs = (_listas?.funcionarios||[]).concat(_listas?.funcBancada||[])
    .concat(_listas?.funcProjeto||[]).concat(_listas?.funcProducao||[])
    .filter((v,i,a)=>a.indexOf(v)===i).sort();
  
  // Calcular número de dias baseado em início e fim
  const dataIni = new Date(f.inicio + 'T12:00:00');
  const dataFim = new Date(f.fim + 'T12:00:00');
  const dias = Math.round((dataFim - dataIni) / 86400000) + 1;

  const div = document.createElement('div');
  div.id = 'modalEditFeriasCalWrap';
  div.innerHTML = `
  <div class="modal-overlay" onclick="fecharEdicaoFeriasCalendario()" style="display:block"></div>
  <div class="modal" style="display:block;max-width:420px">
    <div class="modal-header"><h3>✏️ Editar Férias</h3><button onclick="fecharEdicaoFeriasCalendario()">✕</button></div>
    <div class="modal-body">
      <div class="form-group"><label>Funcionário *</label>
        <select id="efcFunc">${funcs.map(fn=>`<option value="${esc(fn)}" ${f.funcionario===fn?'selected':''}>${esc(fn)}</option>`).join('')}</select>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Data Inicial *</label><input type="date" id="efcIni" value="${esc(f.inicio||'')}"></div>
        <div class="form-group"><label>Quantidade de Dias *</label><input type="number" id="efcDias" value="${esc(dias)}" min="1" max="30"></div>
      </div>
      <div id="efcDataFimPreview" style="font-size:12px;color:#475569;margin-top:4px;padding:8px;background:#f1f5f9;border-radius:4px">
        <strong>Fim em:</strong> <span id="efcDataFimSpan">${f.fim.split('-').reverse().join('/')}</span>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-primary" onclick="salvarEdicaoFeriasCalendario(${f.id})">💾 Salvar</button>
      <button class="btn-secondary" onclick="fecharEdicaoFeriasCalendario()">Cancelar</button>
    </div>
  </div>`;
  document.body.appendChild(div);

  // Atualizar preview quando mudar
  const inputIni = document.getElementById('efcIni');
  const inputDias = document.getElementById('efcDias');
  const fimSpan = document.getElementById('efcDataFimSpan');

  const atualizarPreview = () => {
    const inicio = inputIni.value;
    const qtdDias = parseInt(inputDias.value) || 1;
    if (inicio && qtdDias > 0) {
      const dataIni = new Date(inicio + 'T12:00:00');
      const dataFim = new Date(dataIni);
      dataFim.setDate(dataFim.getDate() + qtdDias - 1);
      fimSpan.innerText = dataLocal(dataFim).split('-').reverse().join('/');
    }
  };

  if (inputIni) inputIni.onchange = atualizarPreview;
  if (inputDias) inputDias.onchange = atualizarPreview;
}

function fecharEdicaoFeriasCalendario() {
  document.getElementById('modalEditFeriasCalWrap')?.remove();
}

async function salvarEdicaoFeriasCalendario(id) {
  const funcionario = document.getElementById('efcFunc')?.value;
  const inicio = document.getElementById('efcIni')?.value;
  const dias = parseInt(document.getElementById('efcDias')?.value) || 1;
  
  if (!funcionario || !inicio) return toast('Preencha todos os campos.','erro');
  if (dias < 1 || dias > 30) return toast('A quantidade de dias deve estar entre 1 e 30.','erro');
  
  try {
    // Calcular data de fim a partir de data inicial + dias
    const dataIni = new Date(inicio + 'T12:00:00');
    const dataFim = new Date(dataIni);
    dataFim.setDate(dataFim.getDate() + dias - 1);
    const fim = dataLocal(dataFim);
    
    await db.salvarFerias({ id, funcionario, inicio, fim, motivo:'Férias' });
    toast('Férias atualizada!','sucesso');
    fecharEdicaoFeriasCalendario();
    await carregarFeriasAno();
  } catch(e) { toast('Erro ao salvar.','erro'); console.error(e); }
}

function excluirFeriasCalendarioConfirm(id) {
  confirmarExclusao('Excluir este registro de férias?', async () => {
    try {
      await db.excluirFerias(id);
      toast('Removido!','sucesso');
      await carregarFeriasAno();
    } catch(e) { toast('Erro ao excluir.','erro'); }
  });
}

// ==========================================
// 📋 LISTA DO ANO (com saldo e período faltante)
// ==========================================
async function renderizarListaFeriasAno(registros) {
  const el = document.getElementById('listaFeriasAno');
  if (!el) return;
  if (!registros.length) {
    el.innerHTML = '<div class="empty-msg">Nenhuma férias registrada para este ano.</div>';
    return;
  }
  const ordenados = [...registros].sort((a,b)=>a.inicio.localeCompare(b.inicio));
  const linhas = await Promise.all(ordenados.map(async r => {
    const f = _funcionariosFerias.find(x=>x.nome===r.funcionario);
    let saldoTxt = '';
    let diasFaltando = '';
    if (f?.admissao) {
      const saldo = await calcularSaldoFerias(r.funcionario, f.admissao);
      saldoTxt = `saldo ${saldo.saldo}/30`;
      
      // Calcular período faltante (dias até atingir 30 dias)
      if (saldo.saldo > 0) {
        const faltam = 30 - saldo.usados;
        diasFaltando = `<span style="font-size:11px;background:#fef08a;color:#92400e;padding:2px 8px;border-radius:8px;margin-left:4px">Faltam ${esc(faltam)} dias para completar o período</span>`;
      }
    }
    
    const cor = _coresPorFuncionario[r.funcionario] || _PALETA_FERIAS[0];
    const dias = Math.round((new Date(r.fim+'T12:00:00')-new Date(r.inicio+'T12:00:00'))/86400000) + 1;
    
    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px dashed #f1f5f9">
      <div style="display:flex;align-items:center;gap:10px;flex:1">
        <span style="width:10px;height:10px;border-radius:50%;background:${esc(cor.cor)};display:inline-block"></span>
        <div>
          <div style="font-size:13px;font-weight:600;color:#1e3a5f">${typeof nomeTecnicoClicavel==='function'?nomeTecnicoClicavel(r.funcionario):esc(r.funcionario)}</div>
          <div style="font-size:11px;color:#94a3b8">${esc(f?.setor||'—')}${(f?.turno==='Turma A'||f?.turno==='Turma B')?` · <b style="color:${_TURMAS_FERIAS[f.turno].cor}">${f.turno}</b>`:''} · ${r.inicio.split('-').reverse().join('/')} a ${r.fim.split('-').reverse().join('/')} · ${esc(dias)} dias ${esc(saldoTxt?'· '+saldoTxt:'')}</div>
          ${diasFaltando}
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        ${r._conflito?'<span style="font-size:11px;background:#fee2e2;color:#b91c1c;padding:2px 8px;border-radius:8px;font-weight:700">conflito</span>':''}
        <button onclick="abrirEdicaoFeriasCalendario(_obj(${_guardarObj(r)}))" style="background:none;border:none;color:#0056b3;cursor:pointer">✏️</button>
        <button onclick="excluirFeriasCalendarioConfirm(${r.id})" style="background:none;border:none;color:#ef4444;cursor:pointer">🗑️</button>
      </div>
    </div>`;
  }));
  el.innerHTML = linhas.join('');
}

// ==========================================
// 💰 CÁLCULO DE SALDO — 30 dias/ano, reset no aniversário de admissão
// ==========================================
function _periodoAquisitivoAtual(admissaoStr, refDateStr) {
  let inicio = new Date(admissaoStr+'T12:00:00');
  const ref = new Date(refDateStr+'T12:00:00');
  if (ref < inicio) return { inicio: admissaoStr, fim: admissaoStr };
  let guard = 0;
  while (guard < 100) {
    const fimTentativa = new Date(inicio);
    fimTentativa.setFullYear(fimTentativa.getFullYear()+1);
    fimTentativa.setDate(fimTentativa.getDate()-1);
    if (ref <= fimTentativa) {
      return { inicio: dataLocal(inicio), fim: dataLocal(fimTentativa) };
    }
    inicio.setFullYear(inicio.getFullYear()+1);
    guard++;
  }
  return { inicio: admissaoStr, fim: admissaoStr };
}

async function exportarFeriasExcel() {
  if (typeof XLSX === 'undefined') return toast('Biblioteca do Excel não carregou. Atualize a página (Ctrl+Shift+R).','erro');
  const br = d => d ? String(d).split('-').reverse().join('/') : '';
  const setorMapeado = _setorAtivoFerias === 'Produção' ? ['Producao','Produção'] : [_setorAtivoFerias];
  const funcs = (_setorAtivoFerias === 'Todos' ? _funcionariosFerias : _funcionariosFerias.filter(f => setorMapeado.includes(f.setor)));
  const nomes = new Set(funcs.map(f => f.nome));
  const regs = (_registrosFerias||[]).filter(r => nomes.has(r.funcionario)).sort((a,b) => a.inicio.localeCompare(b.inicio));
  if (!regs.length && !funcs.length) return toast('Nada para exportar.','erro');
  const porNome = {}; _funcionariosFerias.forEach(f => { porNome[f.nome] = f; });
  const dias = r => Math.round((new Date(r.fim+'T12:00:00')-new Date(r.inicio+'T12:00:00'))/86400000) + 1;
  const linhas = regs.map(r => [r.funcionario, porNome[r.funcionario]?.setor||'', porNome[r.funcionario]?.turno||'', r.motivo||'', br(r.inicio), br(r.fim), dias(r)]);
  const hoje = hojeLocal();
  const saldos = [];
  for (const f of funcs) {
    if (!f.admissao) continue;
    const s = await calcularSaldoFerias(f.nome, f.admissao);
    const ate = Math.round((new Date(s.periodoFim+'T12:00:00') - new Date(hoje+'T12:00:00')) / 86400000);
    saldos.push([f.nome, f.setor||'', br(f.admissao), br(s.periodoInicio), br(s.periodoFim), s.usados, s.saldo, s.saldo > 0 ? (ate < 0 ? Math.abs(ate) + ' dias atrasado' : ate + ' dias') : '—']);
  }
  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet([['Funcionário','Setor','Turno','Motivo','Início','Fim','Dias'], ...linhas]);
  ws1['!cols'] = [{wch:40},{wch:12},{wch:10},{wch:16},{wch:12},{wch:12},{wch:7}];
  ws1['!autofilter'] = { ref: XLSX.utils.encode_range({ s:{r:0,c:0}, e:{r:Math.max(linhas.length,1),c:6} }) };
  const ws2 = XLSX.utils.aoa_to_sheet([['Funcionário','Setor','Admissão','Período aquisitivo (início)','Período aquisitivo (fim)','Dias usados','Saldo (dias)','Prazo para programar'], ...saldos]);
  ws2['!cols'] = [{wch:40},{wch:12},{wch:12},{wch:24},{wch:24},{wch:12},{wch:12},{wch:20}];
  XLSX.utils.book_append_sheet(wb, ws1, 'Programação ' + _anoAtualFerias);
  XLSX.utils.book_append_sheet(wb, ws2, 'Saldo e prazo');
  XLSX.writeFile(wb, `Ferias_${_anoAtualFerias}_${_setorAtivoFerias}.xlsx`);
  toast('Excel exportado!','sucesso');
}

async function calcularSaldoFerias(funcionario, admissao, dataReferencia) {
  const ref = dataReferencia || hojeLocal();
  const periodo = _periodoAquisitivoAtual(admissao, ref);
  let registros = _registrosFerias.filter(r => r.funcionario === funcionario);
  if (!registros.length) {
    try { registros = await db._get('ferias', 'funcionario=eq.'+encodeURIComponent(funcionario)+'&motivo=eq.Férias', '*') || []; }
    catch(e) { registros = []; }
  } else {
    registros = registros.filter(r => r.motivo === 'Férias');
  }
  let usados = 0;
  registros.forEach(r => {
    const ini = r.inicio < periodo.inicio ? periodo.inicio : r.inicio;
    const fim = r.fim > periodo.fim ? periodo.fim : r.fim;
    if (ini <= fim) {
      usados += Math.round((new Date(fim+'T12:00:00')-new Date(ini+'T12:00:00'))/86400000) + 1;
    }
  });
  return { usados, saldo: Math.max(0, 30-usados), periodoInicio: periodo.inicio, periodoFim: periodo.fim };
}
