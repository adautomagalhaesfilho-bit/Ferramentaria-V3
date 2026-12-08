// ==========================================
// 🔽 DOMINIO-FILTRO-COLUNAS.JS — filtro por coluna igual ao do Excel (REGRAS.md, RG-22). Código puro, sem tela.
// ==========================================
var FILTRO_VAZIO = '(Em branco)';

function filtroValor(item, col) {
  var v = item[col];
  v = v === null || v === undefined ? '' : String(v).trim();
  return v === '' ? FILTRO_VAZIO : v;
}

// filtros = { coluna: [valores marcados] }. Coluna sem entrada = sem filtro. `ignorar` = coluna a não considerar.
function filtroAplicar(itens, filtros, ignorar) {
  var cols = Object.keys(filtros || {}).filter(function (c) {
    return c !== ignorar && filtros[c];
  });
  if (!cols.length) return itens;
  var sets = {};
  cols.forEach(function (c) {
    sets[c] = {};
    filtros[c].forEach(function (v) {
      sets[c][v] = true;
    });
  });
  return itens.filter(function (it) {
    return cols.every(function (c) {
      return sets[c][filtroValor(it, c)] === true;
    });
  });
}

function filtroComparar(a, b) {
  if (a === FILTRO_VAZIO) return b === FILTRO_VAZIO ? 0 : 1;
  if (b === FILTRO_VAZIO) return -1;
  var na = Number(String(a).replace(',', '.')),
    nb = Number(String(b).replace(',', '.'));
  if (a !== '' && b !== '' && !isNaN(na) && !isNaN(nb)) return na - nb;
  return String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
}

// Como no Excel: a lista de valores de uma coluna só mostra o que sobrou dos filtros das OUTRAS colunas.
function filtroValoresDaColuna(itens, filtros, col) {
  var vistos = {},
    lista = [];
  filtroAplicar(itens, filtros, col).forEach(function (it) {
    var v = filtroValor(it, col);
    if (!vistos[v]) {
      vistos[v] = true;
      lista.push(v);
    }
  });
  return lista.sort(filtroComparar);
}

function filtroOrdenar(itens, col, dir) {
  if (!col) return itens;
  var f = dir === 'desc' ? -1 : 1;
  return itens.slice().sort(function (x, y) {
    var a = filtroValor(x, col),
      b = filtroValor(y, col);
    if (a === FILTRO_VAZIO || b === FILTRO_VAZIO) return filtroComparar(a, b);
    return f * filtroComparar(a, b);
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FILTRO_VAZIO, filtroValor, filtroAplicar, filtroValoresDaColuna, filtroOrdenar };
}
