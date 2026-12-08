// ==========================================
// 🔑 MOLDE-REF.JS — mapa nome→id dos moldes do cadastro (RG-25). A regra mora em dominio-molde-ref.js.
// ==========================================
var _moldeMapa = null;

function moldeRefLimpar() {
  _moldeMapa = null;
}

async function moldeMapa() {
  if (!_moldeMapa) {
    _moldeMapa = db._get('jobs', '', 'id,nome').then(
      function (rows) {
        var m = {};
        (rows || []).forEach(function (r) {
          m[r.nome] = r.id;
        });
        return m;
      },
      function () {
        _moldeMapa = null; // se falhar, tenta de novo na próxima; por ora usa o nome
        return {};
      },
    );
  }
  return _moldeMapa;
}

// Filtro para buscar os registros de um molde: por id quando ele está no cadastro, senão pelo nome.
async function moldeFiltro(job, coluna) {
  return moldeFiltroPorId(await moldeMapa(), job, coluna);
}
