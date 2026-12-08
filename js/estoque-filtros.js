// ==========================================
// 🔽 ESTOQUE-FILTROS.JS — janelinha de filtro de coluna igual à do Excel (RG-22). Só desenha; a conta é do domínio.
// ==========================================
(function () {
  var MAX_VISIVEIS = 1000;

  function fechar() {
    var p = document.getElementById('estFiltroPop');
    if (p) p.remove();
    document.removeEventListener('mousedown', fora, true);
  }
  function fora(e) {
    var p = document.getElementById('estFiltroPop');
    if (p && !p.contains(e.target) && !(e.target.closest && e.target.closest('.est-fb'))) fechar();
  }

  // o = { col, titulo, numerica, ancora, itens, filtros, ordem, aoAplicar(valoresMarcados|null, ordem|undefined) }
  window.estFiltroAbrir = function (o) {
    fechar();
    var todos = filtroValoresDaColuna(o.itens, o.filtros, o.col);
    var marc = {};
    (o.filtros[o.col] || todos).forEach(function (v) {
      marc[v] = true;
    });
    var termo = '';
    var asc = o.numerica ? 'Do menor para o maior' : 'Classificar de A a Z';
    var desc = o.numerica ? 'Do maior para o menor' : 'Classificar de Z a A';

    var pop = document.createElement('div');
    pop.id = 'estFiltroPop';
    pop.className = 'est-pop';
    pop.innerHTML =
      '<div class="est-pop-it" data-o="asc">' +
      asc +
      '</div>' +
      '<div class="est-pop-it" data-o="desc">' +
      desc +
      '</div><hr>' +
      '<div class="est-pop-it' +
      (o.filtros[o.col] ? '' : ' off') +
      '" data-o="limpar">Limpar filtro de "' +
      esc(o.titulo) +
      '"</div><hr>' +
      '<input type="text" class="est-pop-busca" placeholder="Pesquisar">' +
      '<div class="est-pop-lista"></div>' +
      '<div class="est-pop-rod"><button class="btn-primary" data-o="ok">OK</button>' +
      '<button class="btn-secondary" data-o="cancelar">Cancelar</button></div>';
    document.body.appendChild(pop);
    var r = o.ancora.getBoundingClientRect();
    pop.style.top = r.bottom + 4 + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 270)) + 'px';

    function visiveis() {
      var t = termo.toLowerCase();
      return todos.filter(function (v) {
        return !t || v.toLowerCase().indexOf(t) >= 0;
      });
    }
    function lista() {
      var vis = visiveis();
      var todosMarc =
        vis.length > 0 &&
        vis.every(function (v) {
          return marc[v];
        });
      var html =
        '<label><input type="checkbox" data-v="__todos"' +
        (todosMarc ? ' checked' : '') +
        '> ' +
        (termo ? '(Selecionar todos os resultados da pesquisa)' : '(Selecionar tudo)') +
        '</label>';
      vis.slice(0, MAX_VISIVEIS).forEach(function (v, i) {
        html +=
          '<label><input type="checkbox" data-i="' + i + '"' + (marc[v] ? ' checked' : '') + '> ' + esc(v) + '</label>';
      });
      if (vis.length > MAX_VISIVEIS)
        html +=
          '<p class="est-pop-aviso">Mostrando ' + MAX_VISIVEIS + ' de ' + vis.length + ' valores. Use a pesquisa.</p>';
      if (!vis.length) html += '<p class="est-pop-aviso">Nenhum resultado.</p>';
      pop.querySelector('.est-pop-lista').innerHTML = html;
    }
    lista();

    pop.querySelector('.est-pop-busca').oninput = function (e) {
      termo = e.target.value;
      marc = {}; // como no Excel: ao pesquisar, só os resultados ficam marcados
      if (termo)
        visiveis().forEach(function (v) {
          marc[v] = true;
        });
      else
        todos.forEach(function (v) {
          marc[v] = true;
        });
      lista();
    };
    pop.querySelector('.est-pop-lista').onchange = function (e) {
      var c = e.target;
      if (c.getAttribute('data-v') === '__todos')
        visiveis().forEach(function (v) {
          marc[v] = c.checked;
        });
      else marc[visiveis()[Number(c.getAttribute('data-i'))]] = c.checked;
      lista();
    };
    pop.onclick = function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-o');
      if (!a || e.target.classList.contains('off')) return;
      if (a === 'cancelar') return fechar();
      if (a === 'asc' || a === 'desc') {
        fechar();
        return o.aoAplicar(undefined, { col: o.col, dir: a });
      }
      if (a === 'limpar') {
        fechar();
        return o.aoAplicar(null, undefined);
      }
      var sel = todos.filter(function (v) {
        return marc[v];
      });
      fechar();
      o.aoAplicar(sel.length === todos.length ? null : sel, undefined);
    };
    document.addEventListener('mousedown', fora, true);
    pop.querySelector('.est-pop-busca').focus();
  };
})();
