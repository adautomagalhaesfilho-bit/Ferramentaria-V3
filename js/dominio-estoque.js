// ==========================================
// DOMÍNIO — estoque da fábrica (REGRAS.md, RG-22). Código puro: sem tela e sem banco.
// Só código, descrição, saldo, unidade, local e fornecedor. Preço e custo nunca entram.
// ==========================================
function _estTexto(v) {
  return v === null || v === undefined ? '' : String(v).trim();
}

// Coluna cujo cabeçalho contém o trecho (ex.: "NomeFornecedor", "Fornecedor Principal")
function _estPorParte(c, parte) {
  var k = Object.keys(c).filter(function (x) {
    return x.indexOf(parte) >= 0;
  })[0];
  return k ? c[k] : '';
}

// Aceita 1, "1", "1,5" e "1.234,5" (formato brasileiro)
function estoqueNumero(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  var t = _estTexto(v);
  if (!t) return null;
  if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
  var n = Number(t);
  return isFinite(n) ? n : null;
}

// Linhas da planilha (objetos com o cabeçalho como chave) -> itens. A planilha repete o item quando ele tem
// vários pedidos/notas; itens iguais (código + local) viram um só. Saldos diferentes para o mesmo item = conflito.
function estoqueNormalizarLinhas(linhas) {
  var porChave = {},
    itens = [],
    conflitos = [],
    semCodigo = 0;
  (linhas || []).forEach(function (l) {
    var c = {};
    Object.keys(l).forEach(function (k) {
      c[_estTexto(k).toLowerCase()] = l[k];
    });
    var codigo = _estTexto(c['id'] || c['codigo'] || c['código']);
    var saldo = estoqueNumero(c['saldo']);
    if (!codigo || saldo === null) {
      semCodigo++;
      return;
    }
    var item = {
      empresa: _estTexto(c['empresa']),
      codigo: codigo,
      descricao: _estTexto(c['produto'] || c['descricao'] || c['descrição']),
      saldo: saldo,
      unidade: _estTexto(c['unidade']),
      local: _estTexto(c['local']),
      fornecedor: _estTexto(c['fornecedor'] || _estPorParte(c, 'fornec')),
    };
    var chave = item.empresa + '|' + item.codigo + '|' + item.local;
    if (!porChave[chave]) {
      porChave[chave] = item;
      itens.push(item);
      return;
    }
    if (porChave[chave].saldo !== item.saldo) conflitos.push(item.codigo);
    if (!porChave[chave].fornecedor && item.fornecedor) porChave[chave].fornecedor = item.fornecedor;
  });
  return { itens: itens, conflitos: conflitos, ignoradas: semCodigo };
}

// abas: [{ nome, matriz }] (matriz = linhas de células). Procura, em todas as abas, a linha de cabeçalho que tem
// "ID" e "Saldo" (nas primeiras 30 linhas) e devolve as linhas seguintes como objetos {cabeçalho: valor}.
function estoqueAcharTabela(abas) {
  for (var a = 0; a < (abas || []).length; a++) {
    var m = abas[a].matriz || [];
    for (var i = 0; i < Math.min(m.length, 30); i++) {
      var cab = (m[i] || []).map(function (x) {
        return _estTexto(x).toLowerCase();
      });
      if (cab.indexOf('id') < 0 && cab.indexOf('codigo') < 0 && cab.indexOf('código') < 0) continue;
      if (cab.indexOf('saldo') < 0) continue;
      var linhas = m.slice(i + 1).map(function (r) {
        var o = {};
        (m[i] || []).forEach(function (h, j) {
          if (_estTexto(h)) o[_estTexto(h)] = (r || [])[j];
        });
        return o;
      });
      return { aba: abas[a].nome, linhas: linhas };
    }
  }
  return null;
}

// Duas leituras são iguais quando têm os mesmos itens (código + local) com os mesmos saldos
function estoqueLeiturasIguais(a, b) {
  if (a.length !== b.length) return false;
  var mapa = {};
  a.forEach(function (i) {
    mapa[(i.empresa || '') + '|' + i.codigo + '|' + (i.local || '')] = i.saldo;
  });
  return b.every(function (i) {
    var k = (i.empresa || '') + '|' + i.codigo + '|' + (i.local || '');
    return k in mapa && mapa[k] === i.saldo;
  });
}

// 'sem-dados' | 'ok' | 'desatualizado' (mais de horasLimite sem atualização confirmada)
function estoqueSituacao(ultimaConfirmadaEm, agora, horasLimite) {
  if (!ultimaConfirmadaEm) return 'sem-dados';
  var horas = (new Date(agora).getTime() - new Date(ultimaConfirmadaEm).getTime()) / 3600000;
  return horas > horasLimite ? 'desatualizado' : 'ok';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    estoqueAcharTabela,
    estoqueNormalizarLinhas,
    estoqueLeiturasIguais,
    estoqueSituacao,
    estoqueNumero,
  };
}
