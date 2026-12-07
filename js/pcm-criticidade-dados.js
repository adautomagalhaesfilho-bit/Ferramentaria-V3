// ==========================================
// 🎯 PCM-CRITICIDADE-DADOS.JS — busca e monta a lista de moldes da aba Criticidade (REGRAS.md, RG-21)
// A classificação vem de dominio-criticidade.js e o MTTR de confCalcular (confiabilidade.js).
// ==========================================
function _critPorMolde(lista, campo) {
  var m = {};
  (lista || []).forEach(function (x) {
    (m[x[campo]] = m[x[campo]] || []).push(x);
  });
  return m;
}

async function critBuscarDados() {
  var r = await Promise.all([
    db._get('molde_localizacao', '', 'job,localizacao,maquina'),
    db._get(
      'prod_lancamentos',
      'tipo=ilike.*orretiv*',
      'id,molde,data,hora_inicio,minutos,tipo,atividade,descricao,injetora,tecnicos,parada_programada',
    ),
    db._get(
      'lancamentos',
      'setor=eq.Bancada&tipo=ilike.*orretiv*',
      'id,job,data,hora_inicio,minutos,tipo,setor,funcionario,descricao,parada_programada',
    ),
    db._get('molde_localizacao_historico', 'order=movido_em.asc,id.asc', '*'),
    db._get('prod_injetoras', '', 'nome,producao'),
  ]);
  return { loc: r[0] || [], prod: r[1] || [], banc: r[2] || [], hist: r[3] || [], inj: r[4] || [] };
}

// Corretivas de bico (ou alinhamento) de um molde; a Bancada repetida (vários técnicos) conta uma vez
function contarServico(prod, banc, ehProd, ehBanc) {
  var n = prod.filter(function (l) {
      return !l.parada_programada && ehProd(l);
    }).length,
    vistos = {};
  banc.forEach(function (l) {
    if (l.parada_programada || !ehBanc(l)) return;
    vistos[l.data + '|' + (l.hora_inicio || '') + '|' + (l.minutos || 0)] = 1;
  });
  return n + Object.keys(vistos).length;
}

function critMontarMoldes(b) {
  var C = CONFIG_EMPRESA.criticidade,
    hoje = hojeLocal(),
    prodInj = {};
  var bico = C.atividadesBico.map(function (a) {
    return a.toLowerCase();
  });
  var alin = String(C.atividadeAlinhamento).toLowerCase();
  b.inj.forEach(function (i) {
    if (i.producao) prodInj[i.nome] = i.producao;
  });
  var P = _critPorMolde(b.prod, 'molde'),
    B = _critPorMolde(b.banc, 'job'),
    H = _critPorMolde(b.hist, 'job');
  var lista = b.loc.map(function (l) {
    var prod = P[l.job] || [],
      banc = B[l.job] || [];
    var r = confCalcular({ prod: prod, banc: banc, hist: H[l.job] || [], leituras: [], hoje: hoje });
    return {
      molde: l.job,
      grupo: critGrupo(l.localizacao, l.maquina, prodInj),
      maquina: l.maquina || '',
      nOc: r.ocorrencias.length,
      mttr: r.mttrTotal,
      diasMontado: critDiasMontado(r.montado, r.hojeDia, 365),
      bico: contarServico(
        prod,
        banc,
        function (x) {
          return bico.indexOf(String(x.atividade || '').toLowerCase()) >= 0;
        },
        function (x) {
          return /bico/i.test(x.tipo || '');
        },
      ),
      alin: contarServico(
        prod,
        [],
        function (x) {
          return String(x.atividade || '').toLowerCase() === alin;
        },
        function () {
          return false;
        },
      ),
    };
  });
  return critClassificar(lista, { percentualA: C.percentualA, minOcorrencias: C.minOcorrencias, diasB: C.diasB });
}
