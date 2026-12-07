const test = require('node:test');
const assert = require('node:assert');
const c = require('../../js/dominio-criticidade.js');
const P = { percentualA: 20, minOcorrencias: 3, diasB: 120 };
const mk = (molde, nOc, mttr, diasMontado, grupo) => ({
  molde,
  grupo: grupo || 'Produção 01',
  nOc,
  mttr,
  diasMontado: diasMontado || 0,
});

test('caso de ouro RG-21: 10 moldes, 20% = 2 A; empate no MTTR vence quem tem mais ocorrências', () => {
  const r = c.critClassificar(
    [
      mk('M1', 3, 480, 0),
      mk('M2', 3, 300, 200),
      mk('M3', 4, 300, 0),
      mk('M4', 3, 120, 0),
      mk('M5', 3, 60, 0),
      mk('M6', 1, 900),
      mk('M7', 2, 900),
      mk('M8', 0, null),
      mk('M9', 1, 10),
      mk('M10', 2, 10),
    ],
    P,
  );
  const cls = Object.fromEntries(r.map((m) => [m.molde, m.cls]));
  assert.strictEqual(cls.M1, 'A');
  assert.strictEqual(cls.M3, 'A');
  assert.strictEqual(cls.M2, 'B'); // montado 200 dias > 120
  assert.strictEqual(cls.M4, 'C');
  assert.strictEqual(cls.M6, 'C'); // MTTR alto mas só 1 ocorrência: não concorre ao A
});
test('grupo de 5 moldes sem nenhum com 3 ocorrências: nenhum A', () => {
  const r = c.critClassificar(
    [1, 2, 3, 4, 5].map((i) => mk('X' + i, 2, 100 * i, 0, 'Produção 04')),
    P,
  );
  assert.ok(r.every((m) => m.cls === 'C'));
});
test('cada grupo é classificado separadamente', () => {
  const r = c.critClassificar(
    [
      mk('A1', 3, 100, 0, 'Produção 01'),
      mk('A2', 3, 50, 0, 'Produção 01'),
      mk('A3', 3, 40, 0, 'Produção 01'),
      mk('A4', 3, 30, 0, 'Produção 01'),
      mk('A5', 3, 20, 0, 'Produção 01'),
      mk('B1', 3, 10, 0, 'Produção 02'),
      mk('B2', 3, 5, 0, 'Produção 02'),
    ],
    P,
  );
  assert.deepStrictEqual(
    r.filter((m) => m.cls === 'A').map((m) => m.molde),
    ['A1', 'B1'],
  );
});
test('quantidade de A arredonda para cima e nunca passa do grupo', () => {
  assert.strictEqual(c.critQuantosA(10, 20), 2);
  assert.strictEqual(c.critQuantosA(11, 20), 3);
  assert.strictEqual(c.critQuantosA(1, 20), 1);
  assert.strictEqual(c.critQuantosA(0, 20), 0);
});
test('grupo: em máquina vai para a Produção da injetora; resto é Fora de máquina', () => {
  const prod = { '380-05': 'Produção 02' };
  assert.strictEqual(c.critGrupo('Em Máquina', '380-05', prod), 'Produção 02');
  assert.strictEqual(c.critGrupo('Ferramentaria', null, prod), 'Fora de máquina');
  assert.strictEqual(c.critGrupo('Em Máquina', '999', prod), 'Fora de máquina');
});
test('dias montados na janela de 12 meses', () => {
  assert.strictEqual(
    c.critDiasMontado(
      [
        [100, 150],
        [300, 400],
      ],
      400,
      365,
    ),
    50 + 100,
  );
  assert.strictEqual(c.critDiasMontado([[0, 20]], 400, 365), 0);
});
test('bico valvulado: pelas atividades da lista ou bancada com "bico" no tipo', () => {
  const at = ['Bico Valvulado', 'Fiapo', 'Bico Quente', 'Camara Quente'];
  assert.ok(c.critEhBico({ atividade: 'fiapo' }, at));
  assert.ok(c.critEhBico({ origem: 'Bancada', tipoBancada: 'Revisão de bico' }, at));
  assert.ok(!c.critEhBico({ atividade: 'Alinhamento' }, at));
});

test('configuração da empresa traz os padrões da RG-21 e aceita mudar o percentual', () => {
  const cfg = require('../../js/dominio-config.js');
  assert.strictEqual(cfg.CONFIG_EMPRESA.criticidade.percentualA, 20);
  assert.strictEqual(cfg.CONFIG_EMPRESA.criticidade.minOcorrencias, 3);
  cfg.configurarEmpresa({ config: [{ chave: 'crit_percentual_a', valor: '30' }] });
  assert.strictEqual(cfg.CONFIG_EMPRESA.criticidade.percentualA, 30);
  cfg.configurarEmpresa({ config: [{ chave: 'crit_percentual_a', valor: '20' }] });
});
