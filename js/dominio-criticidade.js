// ==========================================
// DOMÍNIO — criticidade do molde A/B/C (REGRAS.md, RG-21). Código puro: sem tela e sem banco.
// ==========================================
var CRIT_GRUPO_FORA = 'Fora de máquina';

// Grupo do molde: Produção da injetora onde está montado hoje; sem injetora = "Fora de máquina"
function critGrupo(localizacao, maquina, producaoPorInjetora) {
  if (localizacao !== 'Em Máquina' || !maquina) return CRIT_GRUPO_FORA;
  return (producaoPorInjetora && producaoPorInjetora[maquina]) || CRIT_GRUPO_FORA;
}

// Quantos moldes são A num grupo de n moldes: percentual do grupo, arredondado para cima
function critQuantosA(n, percentual) {
  return Math.max(0, Math.min(n, Math.ceil((n * Number(percentual || 0)) / 100 - 1e-9))) || 0;
}

// moldes: [{ molde, grupo, nOc, mttr, diasMontado }]  ->  mesmos itens com .cls ('A' | 'B' | 'C')
// p = { percentualA, minOcorrencias, diasB }
function critClassificar(moldes, p) {
  var porGrupo = {};
  moldes.forEach(function (m) {
    (porGrupo[m.grupo] = porGrupo[m.grupo] || []).push(m);
  });
  Object.keys(porGrupo).forEach(function (g) {
    var lista = porGrupo[g];
    var candidatos = lista
      .filter(function (m) {
        return m.nOc >= p.minOcorrencias && m.mttr != null;
      })
      .sort(function (a, b) {
        return b.mttr - a.mttr || b.nOc - a.nOc || String(a.molde).localeCompare(String(b.molde));
      });
    var nA = critQuantosA(lista.length, p.percentualA);
    lista.forEach(function (m) {
      m.cls = null;
    });
    candidatos.slice(0, nA).forEach(function (m) {
      m.cls = 'A';
    });
    lista.forEach(function (m) {
      if (!m.cls) m.cls = m.diasMontado > p.diasB ? 'B' : 'C';
    });
  });
  return moldes;
}

// Dias em que o molde esteve montado dentro da janela [hoje - janelaDias, hoje]; montado = [[ini, fim]] em dias
function critDiasMontado(montado, hojeDia, janelaDias) {
  var ini = hojeDia - janelaDias;
  return (montado || []).reduce(function (s, par) {
    return s + Math.max(0, Math.min(par[1], hojeDia) - Math.max(par[0], ini));
  }, 0);
}

// Serviço de bico valvulado: atividade da lista (produção) ou tipo de bancada que contenha "bico"
function critEhBico(item, atividades) {
  var at = String(item.atividade || '').toLowerCase();
  if (
    atividades.some(function (a) {
      return a.toLowerCase() === at;
    })
  )
    return true;
  return item.origem === 'Bancada' && /bico/i.test(item.tipoBancada || '');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { critGrupo, critQuantosA, critClassificar, critDiasMontado, critEhBico, CRIT_GRUPO_FORA };
}
