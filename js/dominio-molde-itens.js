// ==========================================
// 🔩 DOMINIO-MOLDE-ITENS.JS — itens do molde ligados ao estoque (REGRAS.md, RG-23). Código puro, sem tela.
// ==========================================
function _mitNum(v) {
  var n = Number(String(v === null || v === undefined ? '' : v).replace(',', '.'));
  return isNaN(n) ? 0 : n;
}

// Quantidade que o molde usa: número maior que zero.
function moldeItemQuantidadeValida(q) {
  var s = String(q === null || q === undefined ? '' : q).trim();
  return s !== '' && _mitNum(s) > 0;
}

// O mesmo código não entra duas vezes no mesmo molde.
function moldeItemDuplicado(vinculos, job, codigo) {
  return (vinculos || []).some(function (v) {
    return v.job === job && v.codigo === codigo;
  });
}

// Junta o que o molde usa com o que o estoque diz. O saldo é a soma das linhas do código que ainda estão na lista;
// se todas saíram da lista, soma as últimas conhecidas e marca foraDaLista.
function moldeItensMontar(vinculos, estoque) {
  var porCodigo = {};
  (estoque || []).forEach(function (e) {
    (porCodigo[e.codigo] = porCodigo[e.codigo] || []).push(e);
  });
  return (vinculos || []).map(function (v) {
    var linhas = porCodigo[v.codigo] || [];
    var naLista = linhas.filter(function (l) {
      return !l.fora_da_lista;
    });
    var usadas = naLista.length ? naLista : linhas;
    var soma = usadas.reduce(function (t, l) {
      return t + _mitNum(l.saldo);
    }, 0);
    var ref = usadas[0] || {};
    return {
      id: v.id,
      job: v.job,
      codigo: v.codigo,
      quantidade: _mitNum(v.quantidade),
      descricao: ref.descricao || '',
      unidade: ref.unidade || '',
      saldo: linhas.length ? Math.round(soma * 1000) / 1000 : null,
      foraDaLista: naLista.length === 0,
    };
  });
}

// Visão pelo item: moldes que usam o código, em ordem alfabética.
function moldeItensMoldesDoCodigo(vinculos, codigo) {
  return (vinculos || [])
    .filter(function (v) {
      return v.codigo === codigo;
    })
    .map(function (v) {
      return v.job;
    })
    .sort(function (a, b) {
      return String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
    });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { moldeItemQuantidadeValida, moldeItemDuplicado, moldeItensMontar, moldeItensMoldesDoCodigo };
}
