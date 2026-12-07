// ==========================================
// DOMÍNIO — conferências e histórico de lançamentos (código puro, sem tela nem banco)
// Regras: docs/REGRAS.md (histórico de lançamentos e avisos de horário)
// ==========================================
var LANC_LIMITE_VIRADA_MIN = 720; // fim < início só é aceito sem aviso se durar até 12h (turno da noite)

var LANC_CAMPOS_HISTORICO = [
  'data', 'setor', 'funcionario', 'job', 'tipo', 'area', 'descricao', 'status',
  'hora_inicio', 'hora_fim', 'minutos', 'maquina', 'motivo', 'desconto_almoco',
  'troca_copo', 'tipo_copo', 'observacao', 'ram_numero', 'numero_os', 'parada_programada'
];

function lancHoraParaMin(h) {
  if (!h) return null;
  var p = String(h).split(':');
  var n = parseInt(p[0], 10) * 60 + parseInt(p[1] || '0', 10);
  return isNaN(n) ? null : n;
}

// Intervalo do lançamento em minutos desde 00:00; se vira o dia, o fim passa de 1440
function lancIntervalo(ini, fim) {
  var i = lancHoraParaMin(ini), f = lancHoraParaMin(fim);
  if (i === null || f === null) return null;
  if (f < i) f += 1440;
  return { ini: i, fim: f };
}

// Lista de avisos (textos em português) para o lançamento novo/editado.
// outros = lançamentos da mesma pessoa no mesmo dia: [{id, hora_inicio, hora_fim, job}]
function lancAvisosHorario(dados, outros, idAtual) {
  var avisos = [];
  var iv = lancIntervalo(dados.horaInicio, dados.horaFim);
  if (!iv) return avisos;
  if (lancHoraParaMin(dados.horaFim) < lancHoraParaMin(dados.horaInicio) &&
      iv.fim - iv.ini > LANC_LIMITE_VIRADA_MIN) {
    avisos.push('O horário final (' + dados.horaFim + ') é menor que o inicial (' + dados.horaInicio +
      '): o lançamento viraria o dia e somaria ' + Math.round((iv.fim - iv.ini) / 60) + ' horas.');
  }
  (outros || []).forEach(function (o) {
    if (idAtual && String(o.id) === String(idAtual)) return;
    var ov = lancIntervalo(o.hora_inicio, o.hora_fim);
    if (!ov) return;
    if (iv.ini < ov.fim && ov.ini < iv.fim) {
      avisos.push('Esse horário se sobrepõe a outro lançamento da mesma pessoa (' +
        o.hora_inicio + ' às ' + o.hora_fim + (o.job ? ', ' + o.job : '') + ').');
    }
  });
  return avisos;
}

// Diferenças campo a campo entre dois registros do banco (para o histórico)
function lancDiferencas(antes, depois) {
  var difs = [];
  LANC_CAMPOS_HISTORICO.forEach(function (c) {
    var a = antes[c] === undefined || antes[c] === null ? '' : String(antes[c]);
    var d = depois[c] === undefined || depois[c] === null ? '' : String(depois[c]);
    if (a !== d) difs.push({ campo: c, antigo: a, novo: d });
  });
  return difs;
}

// Resumo curto para o histórico de criação/exclusão
function lancResumo(r) {
  return [r.data, r.setor, r.funcionario || '—', r.job || '—',
    (r.hora_inicio || '?') + '-' + (r.hora_fim || '?'), (r.minutos || 0) + ' min'].join(' | ');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { lancAvisosHorario, lancDiferencas, lancResumo, lancIntervalo, LANC_CAMPOS_HISTORICO };
}
