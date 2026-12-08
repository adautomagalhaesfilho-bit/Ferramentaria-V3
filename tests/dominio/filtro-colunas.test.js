const test = require('node:test');
const assert = require('node:assert');
const f = require('../../js/dominio-filtro-colunas.js');

const itens = [
  { codigo: 'A1', saldo: 10, local: 'AG', unidade: 'UN' },
  { codigo: 'A2', saldo: 2, local: 'AG', unidade: '' },
  { codigo: 'B1', saldo: 100, local: 'FE', unidade: 'UN' },
];

test('sem filtro devolve tudo', () => {
  assert.strictEqual(f.filtroAplicar(itens, {}).length, 3);
});

test('filtra pelos valores marcados e vazio vira (Em branco)', () => {
  assert.deepStrictEqual(
    f.filtroAplicar(itens, { local: ['AG'] }).map((i) => i.codigo),
    ['A1', 'A2'],
  );
  assert.deepStrictEqual(
    f.filtroAplicar(itens, { unidade: [f.FILTRO_VAZIO] }).map((i) => i.codigo),
    ['A2'],
  );
});

test('filtros de colunas diferentes se somam (E)', () => {
  const r = f.filtroAplicar(itens, { local: ['AG'], unidade: ['UN'] });
  assert.deepStrictEqual(
    r.map((i) => i.codigo),
    ['A1'],
  );
});

test('lista de valores de uma coluna só mostra o que sobrou dos filtros das outras colunas', () => {
  assert.deepStrictEqual(f.filtroValoresDaColuna(itens, { local: ['AG'] }, 'codigo'), ['A1', 'A2']);
  // o filtro da própria coluna não esconde os valores dela
  assert.deepStrictEqual(f.filtroValoresDaColuna(itens, { local: ['AG'] }, 'local'), ['AG', 'FE']);
});

test('ordena números como número e deixa (Em branco) por último', () => {
  assert.deepStrictEqual(f.filtroValoresDaColuna(itens, {}, 'saldo'), ['2', '10', '100']);
  assert.deepStrictEqual(
    f.filtroOrdenar(itens, 'saldo', 'desc').map((i) => i.saldo),
    [100, 10, 2],
  );
  assert.deepStrictEqual(f.filtroValoresDaColuna(itens, {}, 'unidade'), ['UN', f.FILTRO_VAZIO]);
});
