// ==========================================
// 📦 ESTOQUE.JS — consulta de estoque da fábrica (REGRAS.md, RG-22). Só desenha; as regras ficam em dominio-estoque.js
// ==========================================
(function () {
  var S = { itens: [], ultima: null, execs: [], busca: '', fora: false, filtros: {}, ordem: null, vinc: [] };
  var LIMITE_LINHAS = 1000;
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
    S.vinc =
      (await db._get('molde_itens', '', 'job,codigo').catch(function () {
        return [];
      })) || [];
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

  var COLUNAS = [
    ['codigo', 'Código'],
    ['descricao', 'Descrição'],
    ['saldo', 'Saldo', true],
    ['unidade', 'Un.'],
    ['local', 'Local'],
    ['empresa', 'Empresa'],
    ['fornecedor', 'Fornecedor'],
  ];
  // Visão pelo item (RG-23): quais moldes usam este código
  function botaoMoldes(codigo) {
    var n = moldeItensMoldesDoCodigo(S.vinc, codigo).length;
    return n ? '<button class="est-fb est-mb" data-c="' + esc(codigo) + '">🔩 ' + n + '</button>' : '';
  }
  function abrirMoldes(codigo, btn) {
    var velho = document.getElementById('estFiltroPop');
    if (velho) velho.remove();
    var pop = document.createElement('div');
    pop.id = 'estFiltroPop';
    pop.className = 'est-pop';
    pop.innerHTML =
      '<div style="font-weight:500;margin-bottom:4px">Moldes que usam ' +
      esc(codigo) +
      '</div>' +
      moldeItensMoldesDoCodigo(S.vinc, codigo)
        .map(function (j) {
          return (
            '<div class="est-pop-it">' + (typeof moldeClicavel === 'function' ? moldeClicavel(j) : esc(j)) + '</div>'
          );
        })
        .join('') +
      '<div class="est-pop-rod"><button class="btn-secondary" onclick="this.closest(\'#estFiltroPop\').remove()">Fechar</button></div>';
    document.body.appendChild(pop);
    var r = btn.getBoundingClientRect();
    pop.style.top = r.bottom + 4 + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 270)) + 'px';
  }
  function baseItens() {
    return S.itens.filter(function (i) {
      return S.fora || !i.fora_da_lista;
    });
  }
  function cabecalho() {
    return COLUNAS.map(function (c, n) {
      var ativo = S.filtros[c[0]] ? ' ativo' : '';
      var seta = S.ordem && S.ordem.col === c[0] ? (S.ordem.dir === 'asc' ? ' ↑' : ' ↓') : '';
      return (
        '<th>' + c[1] + seta + ' <button class="est-fb' + ativo + '" data-n="' + n + '" title="Filtrar">▼</button></th>'
      );
    }).join('');
  }
  function abrirFiltro(n, btn) {
    var c = COLUNAS[n];
    estFiltroAbrir({
      col: c[0],
      titulo: c[1],
      numerica: !!c[2],
      ancora: btn,
      itens: baseItens(),
      filtros: S.filtros,
      aoAplicar: function (marcados, ordem) {
        if (ordem) S.ordem = ordem;
        else if (marcados === null) delete S.filtros[c[0]];
        else S.filtros[c[0]] = marcados;
        desenhar();
      },
    });
  }

  function desenhar() {
    var t = S.busca.trim().toLowerCase();
    var lista = filtroAplicar(baseItens(), S.filtros).filter(function (i) {
      return !t || (i.codigo + ' ' + (i.descricao || '') + ' ' + (i.fornecedor || '')).toLowerCase().indexOf(t) >= 0;
    });
    if (S.ordem) lista = filtroOrdenar(lista, S.ordem.col, S.ordem.dir);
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
          botaoMoldes(i.codigo) +
          '</td><td>' +
          (i.fora_da_lista ? 'fora da lista' : '') +
          '</td></tr>'
        );
      })
      .join('');
    var filtrando = Object.keys(S.filtros).length > 0 || t;
    q('estContagem').innerHTML =
      (filtrando
        ? '<b>' + lista.length + '</b> de ' + baseItens().length + ' registros encontrados'
        : baseItens().length + ' registros') +
      (filtrando ? ' · <a href="#" id="estLimparTudo">Limpar todos os filtros</a>' : '');
    var lt = q('estLimparTudo');
    if (lt)
      lt.onclick = function (e) {
        e.preventDefault();
        S.filtros = {};
        S.ordem = null;
        S.busca = '';
        q('estBusca').value = '';
        desenhar();
      };
    q('estTab').innerHTML =
      '<table class="est-tab"><thead><tr>' +
      cabecalho() +
      '<th>Moldes</th><th></th></tr></thead><tbody>' +
      (corpo || '<tr><td colspan="9">Nenhum item encontrado.</td></tr>') +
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
      '<div id="estContagem" style="font-size:12px;color:#5a6a7b;margin-bottom:6px"></div>' +
      '<div id="estTab" style="overflow:auto"></div></div>' +
      '<style>.est-tab{width:100%;border-collapse:collapse;font-size:13px}.est-tab th,.est-tab td{padding:6px 8px;border-bottom:1px solid #e5e9ee;text-align:left}' +
      '.est-tab th{white-space:nowrap;position:sticky;top:0;background:#f4f6f8}' +
      '.est-fb{border:1px solid #c5ccd4;background:#fff;border-radius:3px;font-size:9px;padding:1px 4px;cursor:pointer;color:#555}' +
      '.est-fb.ativo{background:#cfe3ff;border-color:#2f6fd0;color:#1a4fa0}' +
      '.est-pop{position:fixed;z-index:9999;width:260px;background:#fff;border:1px solid #b9c2cc;box-shadow:0 4px 14px rgba(0,0,0,.25);font-size:13px;padding:6px}' +
      '.est-pop hr{border:0;border-top:1px solid #e1e5ea;margin:4px 0}' +
      '.est-pop-it{padding:5px 8px;cursor:pointer}.est-pop-it:hover{background:#e8f0fb}.est-pop-it.off{color:#aaa;cursor:default}' +
      '.est-pop-busca{width:100%;box-sizing:border-box;margin:4px 0}' +
      '.est-pop-lista{max-height:220px;overflow:auto;border:1px solid #d7dce2;padding:4px}' +
      '.est-pop-lista label{display:flex;gap:6px;align-items:center;padding:2px 0;cursor:pointer}' +
      '.est-pop-aviso{font-size:11px;color:#5a6a7b;margin:4px 0}' +
      '.est-pop-rod{display:flex;gap:8px;justify-content:flex-end;margin-top:6px}</style>';
    q('estTab').onclick = function (e) {
      var m = e.target.closest && e.target.closest('.est-mb');
      if (m) return abrirMoldes(m.getAttribute('data-c'), m);
      var b = e.target.closest && e.target.closest('.est-fb');
      if (b) abrirFiltro(Number(b.getAttribute('data-n')), b);
    };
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
