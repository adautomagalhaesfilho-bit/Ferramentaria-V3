const test = require('node:test');
const assert = require('node:assert');
const m = require('../../js/dominio-molde-itens.js');

const vinc = [{ id: 1, job: 'PMX 2041', codigo: 'R00E02147', quantidade: 2 }];
const est = (ag, fe, fora = false) => [
  { codigo: 'R00E02147', descricao: 'Fresa topo', unidade: 'UN', local: 'AG', saldo: ag, fora_da_lista: fora },
  { codigo: 'R00E02147', descricao: 'Fresa topo', unidade: 'UN', local: 'FE', saldo: fe, fora_da_lista: fora },
];

test('caso de ouro RG-23: saldo é a soma das linhas do código', () => {
  const [i] = m.moldeItensMontar(vinc, est(1, 3));
  assert.strictEqual(i.saldo, 4);
  assert.strictEqual(i.quantidade, 2);
  assert.strictEqual(i.unidade, 'UN');
  assert.strictEqual(i.foraDaLista, false);
});

test('na próxima atualização, AG zera: saldo 3', () => {
  assert.strictEqual(m.moldeItensMontar(vinc, est(0, 3))[0].saldo, 3);
});

test('item sumiu da lista do estoque: avisa e mantém o último saldo conhecido', () => {
  const [i] = m.moldeItensMontar(vinc, est(0, 3, true));
  assert.strictEqual(i.foraDaLista, true);
  assert.strictEqual(i.saldo, 3);
});

test('uma linha saiu da lista e outra não: soma só as que estão na lista', () => {
  const e = est(1, 3);
  e[0].fora_da_lista = true;
  const [i] = m.moldeItensMontar(vinc, e);
  assert.strictEqual(i.saldo, 3);
  assert.strictEqual(i.foraDaLista, false);
});

test('código que não existe mais no estoque: saldo desconhecido e fora da lista', () => {
  const [i] = m.moldeItensMontar(vinc, []);
  assert.strictEqual(i.saldo, null);
  assert.strictEqual(i.foraDaLista, true);
});

test('o mesmo código não entra duas vezes no mesmo molde, mas pode em outro', () => {
  assert.ok(m.moldeItemDuplicado(vinc, 'PMX 2041', 'R00E02147'));
  assert.ok(!m.moldeItemDuplicado(vinc, 'STX 10', 'R00E02147'));
});

test('quantidade tem que ser maior que zero', () => {
  assert.ok(m.moldeItemQuantidadeValida('2'));
  assert.ok(m.moldeItemQuantidadeValida('0,5'));
  assert.ok(!m.moldeItemQuantidadeValida('0'));
  assert.ok(!m.moldeItemQuantidadeValida(''));
  assert.ok(!m.moldeItemQuantidadeValida('abc'));
});

test('visão pelo item: lista os moldes que usam o código', () => {
  const v = [
    ...vinc,
    { job: 'BX 5', codigo: 'R00E02147', quantidade: 1 },
    { job: 'ZZ', codigo: 'OUTRO', quantidade: 1 },
  ];
  assert.deepStrictEqual(m.moldeItensMoldesDoCodigo(v, 'R00E02147'), ['BX 5', 'PMX 2041']);
});
