const test = require('node:test');
const assert = require('node:assert');
const { lancAvisosHorario, lancDiferencas, lancResumo } = require('../../js/dominio-lancamento.js');

test('turno da noite 22:00 às 06:00 não gera aviso', () => {
  assert.deepStrictEqual(lancAvisosHorario({ horaInicio: '22:00', horaFim: '06:00' }, []), []);
});
test('15:00 às 08:00 avisa que viraria o dia com 17 horas', () => {
  const a = lancAvisosHorario({ horaInicio: '15:00', horaFim: '08:00' }, []);
  assert.strictEqual(a.length, 1);
  assert.match(a[0], /17 horas/);
});
test('sobreposição avisa; encostar (fim = início) não avisa', () => {
  const outros = [{ id: 1, hora_inicio: '08:00', hora_fim: '10:00', job: 'PMX-1' }];
  assert.strictEqual(lancAvisosHorario({ horaInicio: '09:00', horaFim: '11:00' }, outros).length, 1);
  assert.strictEqual(lancAvisosHorario({ horaInicio: '10:00', horaFim: '11:00' }, outros).length, 0);
});
test('ao editar, o próprio lançamento não conta como sobreposição', () => {
  const outros = [{ id: 7, hora_inicio: '08:00', hora_fim: '10:00' }];
  assert.strictEqual(lancAvisosHorario({ horaInicio: '08:30', horaFim: '09:30' }, outros, 7).length, 0);
});
test('diferenças só listam o que mudou', () => {
  const d = lancDiferencas({ data: '2026-12-01', minutos: 60, job: null }, { data: '2026-12-02', minutos: 60, job: '' });
  assert.deepStrictEqual(d, [{ campo: 'data', antigo: '2026-12-01', novo: '2026-12-02' }]);
});
test('resumo traz data, pessoa, molde, horário e minutos', () => {
  assert.strictEqual(
    lancResumo({ data: '2026-12-01', setor: 'Usinagem', funcionario: 'Ana', job: 'PMX-1', hora_inicio: '08:00', hora_fim: '09:00', minutos: 60 }),
    '2026-12-01 | Usinagem | Ana | PMX-1 | 08:00-09:00 | 60 min');
});
