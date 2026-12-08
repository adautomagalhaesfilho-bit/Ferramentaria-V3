// ==========================================
// 🔑 DOMINIO-MOLDE-REF.JS — como achar os registros de um molde: pelo id do cadastro (REGRAS.md, RG-25).
// Se o molde não está no cadastro (atividade, nome antigo), cai para o nome. Código puro, sem tela.
// ==========================================
function moldeFiltroPorId(mapaNomeId, job, coluna) {
  var col = coluna || 'job';
  var id = mapaNomeId ? mapaNomeId[job] : null;
  if (id !== null && id !== undefined) return col + '_id=eq.' + id;
  return col + '=eq.' + encodeURIComponent(job);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { moldeFiltroPorId };
}
