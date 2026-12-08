// ==========================================
// 📦 ESTOQUE.JS — consulta de estoque da fábrica (REGRAS.md, RG-22). Só desenha; as regras ficam em dominio-estoque.js
// ==========================================
(function () {
  var S = { itens: [], ultima: null, execs: [], busca: '', fora: false };
  var LIMITE_LINHAS = 500;
  var q = function (id) {
    return document.getElementById(id);
  };
  var quando = function (iso) {
    return iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  };

  async function carregar() {
    S.itens =
      (await db._get('estoque_itens', '', 'empresa,codigo,descricao,saldo,unidade,local,fornecedor,fora_da_lista')) ||
      [];
    S.execs = (await db._get('estoque_execucoes', 'order=executada_em.desc&limit=20', '*')) || [];
    var ok = S.execs.filter(function (e) {
      return e.resultado === 'confirmada';
    })[0];
    S.ultima = ok ? ok.executada_em : null;
  }

  function aviso() {
    var sit = estoqueSituacao(S.ultima, new Date().toISOString(), CONFIG_EMPRESA.estoque.horasDesatualizado);
    var ult = S.execs[0],
      partes = [];
    if (sit === 'sem-dados') partes.push('⚠️ Ainda não há estoque carregado.');
    else partes.push('Última atualização confirmada: <b>' + quando(S.ultima) + '</b>');
    if (sit === 'desatualizado')
      partes.push('⚠️ Saldo desatualizado (mais de ' + CONFIG_EMPRESA.estoque.horasDesatualizado + ' horas).');
    if (ult && ult.resultado === 'divergente')
      partes.push('⚠️ A última atualização teve divergência; o saldo mostrado é o último confirmado.');
    if (ult && ult.resultado === 'falha') partes.push('⚠️ A última tentativa de atualização falhou.');
    return partes.join(' &nbsp;·&nbsp; ');
  }

  function desenhar() {
    var t = S.busca.trim().toLowerCase();
    var lista = S.itens.filter(function (i) {
      if (i.fora_da_lista && !S.fora) return false;
      return !t || (i.codigo + ' ' + (i.descricao || '') + ' ' + (i.fornecedor || '')).toLowerCase().indexOf(t) >= 0;
    });
    q('estAviso').innerHTML = aviso();
    var corpo = lista
      .slice(0, LIMITE_LINHAS)
      .map(function (i) {
        return (
          '<tr' +
          (i.fora_da_lista ? ' style="opacity:.55"' : '') +
          '><td>' +
          esc(i.codigo) +
          '</td><td>' +
          esc(i.descricao) +
          '</td><td style="text-align:right"><b>' +
          esc(i.saldo) +
          '</b></td><td>' +
          esc(i.unidade) +
          '</td><td>' +
          esc(i.local) +
          '</td><td>' +
          esc(i.empresa) +
          '</td><td>' +
          esc(i.fornecedor) +
          '</td><td>' +
          (i.fora_da_lista ? 'fora da lista' : '') +
          '</td></tr>'
        );
      })
      .join('');
    q('estTab').innerHTML =
      '<table class="est-tab"><thead><tr><th>Código</th><th>Descrição</th><th>Saldo</th><th>Un.</th>' +
      '<th>Local</th><th>Empresa</th><th>Fornecedor</th><th></th></tr></thead><tbody>' +
      (corpo || '<tr><td colspan="8">Nenhum item encontrado.</td></tr>') +
      '</tbody></table>' +
      (lista.length > LIMITE_LINHAS
        ? '<p style="font-size:12px;color:#5a6a7b">Mostrando ' +
          LIMITE_LINHAS +
          ' de ' +
          lista.length +
          ' itens. Use a busca para achar o item.</p>'
        : '');
  }

  // Lê todas as abas e acha a tabela de estoque (cabeçalho com ID e Saldo), esteja na linha e na aba que estiver
  async function lerPlanilha(arquivo) {
    var wb = XLSX.read(await arquivo.arrayBuffer(), { type: 'array' });
    var abas = wb.SheetNames.map(function (nome) {
      return { nome: nome, matriz: XLSX.utils.sheet_to_json(wb.Sheets[nome], { header: 1, defval: '' }) };
    });
    return estoqueAcharTabela(abas);
  }

  window.estoqueImportar = async function (input) {
    var arq = input.files && input.files[0];
    input.value = '';
    if (!arq) return;
    try {
      var tabela = await lerPlanilha(arq);
      if (!tabela)
        return toast('Não achei a tabela de estoque. Em nenhuma aba existe cabeçalho com ID e Saldo.', 'erro');
      var r = estoqueNormalizarLinhas(tabela.linhas);
      if (!r.itens.length)
        return toast(
          'Não encontrei itens. A planilha precisa ter as colunas ID, Produto, Saldo, Unidade e Local.',
          'erro',
        );
      if (r.conflitos.length)
        return toast(
          'O mesmo item aparece com saldos diferentes (ex.: ' +
            r.conflitos.slice(0, 3).join(', ') +
            '). Atualize a planilha e tente de novo.',
          'erro',
        );
      var texto =
        r.itens.length +
        ' itens lidos da planilha. Publicar como estoque atual?\nItens que não estão nela ficam marcados como "fora da lista".';
      confirmarAcao(texto, 'Publicar', async function () {
        await db._fetch('rpc/estoque_publicar', {
          method: 'POST',
          body: JSON.stringify({ itens: r.itens, origem: 'importacao', usuario: _sessao?.nome || null }),
        });
        await registrarLog('estoque_itens', 'importacao', 'importar', null, null, r.itens.length + ' itens');
        toast('Estoque atualizado: ' + r.itens.length + ' itens.', 'sucesso');
        inicializarEstoque();
      });
    } catch (e) {
      console.error(e);
      toast('Não foi possível importar. Confira se a planilha é a de estoque.', 'erro');
    }
  };

  window.inicializarEstoque = async function () {
    var el = q('telaEstoque');
    if (!el) return;
    el.innerHTML = '<div class="loader-inline"><div class="spinner-sm"></div><span>Carregando estoque...</span></div>';
    try {
      await carregar();
    } catch (e) {
      console.error(e);
      el.innerHTML = '<div class="card">Não foi possível carregar o estoque.</div>';
      return;
    }
    el.innerHTML =
      '<div class="page-header"><h1>📦 Estoque da fábrica</h1>' +
      (isAdmin()
        ? '<label class="btn-primary" style="cursor:pointer">Importar planilha<input type="file" accept=".xlsx,.xls" hidden onchange="estoqueImportar(this)"></label>'
        : '') +
      '</div><div class="card"><div id="estAviso" style="margin-bottom:10px"></div><div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:10px">' +
      '<input type="text" id="estBusca" placeholder="Buscar por código, descrição ou fornecedor..." style="width:340px">' +
      '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="estFora"> mostrar itens fora da lista</label></div>' +
      '<div id="estTab" style="overflow:auto"></div></div>' +
      '<style>.est-tab{width:100%;border-collapse:collapse;font-size:13px}.est-tab th,.est-tab td{padding:6px 8px;border-bottom:1px solid #e5e9ee;text-align:left}</style>';
    q('estBusca').oninput = function (e) {
      S.busca = e.target.value;
      desenhar();
    };
    q('estFora').onchange = function (e) {
      S.fora = e.target.checked;
      desenhar();
    };
    desenhar();
  };
})();
