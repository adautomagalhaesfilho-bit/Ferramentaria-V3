const test = require('node:test');
const assert = require('node:assert');
const { moldeFiltroPorId } = require('../../js/dominio-molde-ref.js');

const mapa = { 'ST2623 - BX R 16 T II - CAV 2': 135, 'BX 5': 7 };

test('molde do cadastro é buscado pelo id', () => {
  assert.strictEqual(moldeFiltroPorId(mapa, 'ST2623 - BX R 16 T II - CAV 2'), 'job_id=eq.135');
});

test('na produção a coluna é molde_id', () => {
  assert.strictEqual(moldeFiltroPorId(mapa, 'BX 5', 'molde'), 'molde_id=eq.7');
});

test('fora do cadastro (atividade, nome antigo) cai para o nome', () => {
  assert.strictEqual(moldeFiltroPorId(mapa, 'BANCADA'), 'job=eq.BANCADA');
  assert.strictEqual(moldeFiltroPorId(mapa, 'DNP/PD 8,5', 'molde'), 'molde=eq.DNP%2FPD%208%2C5');
});

test('sem mapa carregado também cai para o nome', () => {
  assert.strictEqual(moldeFiltroPorId(null, 'BX 5'), 'job=eq.BX%205');
});
