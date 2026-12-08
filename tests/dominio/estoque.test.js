const test = require('node:test');
const assert = require('node:assert');
const e = require('../../js/dominio-estoque.js');

const linha = (id, saldo, extra) =>
  Object.assign({ ID: id, Produto: 'FRESA ' + id, Local: 'AG', Saldo: saldo, Unidade: 'UN' }, extra);

test('caso de ouro RG-22: R00E02147 saldo 1 em duas leituras iguais', () => {
  const a = e.estoqueNormalizarLinhas([linha('R00E02147', 1)]).itens;
  const b = e.estoqueNormalizarLinhas([linha('R00E02147', 1)]).itens;
  assert.ok(e.estoqueLeiturasIguais(a, b));
  const c = e.estoqueNormalizarLinhas([linha('R00E02147', 2)]).itens;
  assert.ok(!e.estoqueLeiturasIguais(a, c));
});
test('preço, custo e colunas de pedido/nota nunca entram nos itens', () => {
  const r = e.estoqueNormalizarLinhas([
    linha('X1', 3, { Preco: 99.9, Custo: 10, Pedido: '272390', Nota: '000784331' }),
  ]);
  assert.deepStrictEqual(Object.keys(r.itens[0]).sort(), [
    'codigo',
    'descricao',
    'empresa',
    'fornecedor',
    'local',
    'saldo',
    'unidade',
  ]);
});
test('item repetido por vários pedidos vira um só; saldos diferentes são conflito', () => {
  const ok = e.estoqueNormalizarLinhas([linha('X1', 2), linha('X1', 2)]);
  assert.strictEqual(ok.itens.length, 1);
  assert.strictEqual(ok.conflitos.length, 0);
  const ruim = e.estoqueNormalizarLinhas([linha('X1', 2), linha('X1', 5)]);
  assert.deepStrictEqual(ruim.conflitos, ['X1']);
});
test('mesmo código em locais diferentes são itens diferentes', () => {
  const r = e.estoqueNormalizarLinhas([linha('X1', 2), Object.assign(linha('X1', 4), { Local: 'FE' })]);
  assert.strictEqual(r.itens.length, 2);
});
test('saldo em formato brasileiro e linhas sem código são tratados', () => {
  assert.strictEqual(e.estoqueNumero('1.234,5'), 1234.5);
  assert.strictEqual(e.estoqueNumero('2'), 2);
  assert.strictEqual(e.estoqueNumero('abc'), null);
  const r = e.estoqueNormalizarLinhas([linha('', 1), linha('X1', 'abc'), linha('X2', '3,5')]);
  assert.strictEqual(r.itens.length, 1);
  assert.strictEqual(r.itens[0].saldo, 3.5);
  assert.strictEqual(r.ignoradas, 2);
});
test('situação: ok até 8 horas, desatualizado depois, sem dados se nunca atualizou', () => {
  assert.strictEqual(e.estoqueSituacao('2026-12-08T07:00:00Z', '2026-12-08T14:00:00Z', 8), 'ok');
  assert.strictEqual(e.estoqueSituacao('2026-12-08T07:00:00Z', '2026-12-08T15:30:00Z', 8), 'desatualizado');
  assert.strictEqual(e.estoqueSituacao(null, '2026-12-08T15:30:00Z', 8), 'sem-dados');
});

test('fornecedor é lido mesmo com o cabeçalho diferente (ex.: NomeFornecedor)', () => {
  const r = e.estoqueNormalizarLinhas([linha('X1', 1, { NomeFornecedor: 'SECO TOOLS' })]);
  assert.strictEqual(r.itens[0].fornecedor, 'SECO TOOLS');
});

test('acha a tabela em qualquer aba e em qualquer linha de cabeçalho', () => {
  const abas = [
    { nome: 'Resumo', matriz: [['Total', 10]] },
    {
      nome: 'Dados',
      matriz: [
        ['Relatório de estoque'],
        [],
        ['Recno', 'ID', 'Produto', 'Local', 'Saldo', 'Unidade'],
        [1, 'R00E02147', 'FRESA', 'AG', 1, 'UN'],
        [2, 'R00E01481', 'FRESA 2', 'AG', '2', 'PC'],
      ],
    },
  ];
  const t = e.estoqueAcharTabela(abas);
  assert.strictEqual(t.aba, 'Dados');
  const r = e.estoqueNormalizarLinhas(t.linhas);
  assert.deepStrictEqual(
    r.itens.map((i) => i.codigo),
    ['R00E02147', 'R00E01481'],
  );
  assert.strictEqual(e.estoqueAcharTabela([{ nome: 'X', matriz: [['a', 'b']] }]), null);
});

test('mesmo item em empresas diferentes são linhas diferentes, cada uma com o seu saldo (sem conflito)', () => {
  const r = e.estoqueNormalizarLinhas([
    linha('E00B00203', 0, { Empresa: '010101' }),
    linha('E00B00203', 24, { Empresa: '020101' }),
  ]);
  assert.strictEqual(r.itens.length, 2);
  assert.strictEqual(r.conflitos.length, 0);
  const a = e.estoqueNormalizarLinhas([linha('X', 1, { Empresa: '010101' })]).itens;
  const b = e.estoqueNormalizarLinhas([linha('X', 1, { Empresa: '020101' })]).itens;
  assert.ok(!e.estoqueLeiturasIguais(a, b));
});
