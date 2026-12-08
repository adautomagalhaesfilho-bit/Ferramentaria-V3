// ==========================================
// 🗂️ FICHA-SECOES.JS — seções da ficha do molde minimizadas por padrão; clique no título para abrir/fechar
// ==========================================
(function () {
  var abertas = {}; // lembra, durante a sessão, as seções que o usuário abriu (pelo título)
  var TITULO = '.grafico-titulo, [style*="font-weight:700;color:#1e3a5f;font-size:15px"]';

  function css() {
    if (document.getElementById('fichaSecCss')) return;
    var st = document.createElement('style');
    st.id = 'fichaSecCss';
    st.textContent =
      '.ficha-sec-cab{cursor:pointer;user-select:none}' +
      '.ficha-sec-seta::before{content:"▾ ";color:#64748b}' +
      '.ficha-sec.fechada .ficha-sec-seta::before{content:"▸ "}' +
      '.ficha-sec.fechada>:not(.ficha-sec-cab){display:none!important}' +
      '.ficha-sec.fechada .ficha-sec-cab{margin-bottom:0!important}' +
      '.ficha-sec.fechada .ficha-sec-cab .ficha-sec-ctl{display:none!important}' +
      '.ficha-sec.fechada .grafico-titulo{margin-bottom:0!important}' +
      '.ficha-sec-barra{display:flex;gap:14px;justify-content:flex-end;font-size:12px;margin:0 0 8px}' +
      '.ficha-sec-barra a{cursor:pointer;color:#2563eb}';
    document.head.appendChild(st);
  }

  function nome(card) {
    return card.getAttribute('data-sec-nome') || '';
  }

  function aplicar(card, abrir) {
    card.classList.toggle('fechada', !abrir);
    if (abrir) abertas[nome(card)] = true;
    else delete abertas[nome(card)];
  }

  function preparar(card) {
    if (card.getAttribute('data-sec')) return;
    var t = card.querySelector(TITULO);
    if (!t && card.parentNode && card.parentNode.id === 'fichaConfiabBase') {
      t = document.createElement('div');
      t.setAttribute('style', 'font-weight:700;color:#1e3a5f;font-size:15px;margin-bottom:12px');
      t.textContent = '📊 Ocorrências de corretiva e leituras do contador';
      card.insertBefore(t, card.firstChild);
    }
    if (!t) return;
    var cab = t;
    while (cab.parentNode !== card) cab = cab.parentNode;
    card.setAttribute('data-sec', '1');
    card.setAttribute('data-sec-nome', t.textContent.trim());
    card.classList.add('ficha-sec');
    cab.classList.add('ficha-sec-cab');
    if (cab !== t)
      Array.prototype.forEach.call(cab.children, function (c) {
        if (!c.contains(t)) c.classList.add('ficha-sec-ctl');
      });
    var seta = document.createElement('span');
    seta.className = 'ficha-sec-seta';
    t.insertBefore(seta, t.firstChild);
    aplicar(card, !!abertas[nome(card)]);
  }

  function barra(raiz) {
    var primeira = raiz.querySelector('.ficha-sec');
    if (!primeira || raiz.querySelector('.ficha-sec-barra')) return;
    var b = document.createElement('div');
    b.className = 'ficha-sec-barra';
    b.innerHTML = '<a data-acao="abrir">Expandir tudo</a><a data-acao="fechar">Recolher tudo</a>';
    primeira.parentNode.insertBefore(b, primeira);
  }

  window.fichaSecoesAplicar = function () {
    var raiz = document.getElementById('fichaConteudo');
    if (!raiz) return;
    css();
    Array.prototype.forEach.call(raiz.querySelectorAll('.card, .grafico-card'), preparar);
    barra(raiz);
    if (!raiz.getAttribute('data-sec-ev')) {
      raiz.setAttribute('data-sec-ev', '1');
      // partes que chegam depois (confiabilidade, itens do molde) também entram na regra
      var fila = 0;
      new MutationObserver(function () {
        if (fila) return;
        fila = requestAnimationFrame(function () {
          fila = 0;
          window.fichaSecoesAplicar();
        });
      }).observe(raiz, { childList: true, subtree: true });
      raiz.addEventListener('click', function (e) {
        var a = e.target.closest('.ficha-sec-barra a');
        if (a) {
          var abrir = a.getAttribute('data-acao') === 'abrir';
          Array.prototype.forEach.call(raiz.querySelectorAll('.ficha-sec'), function (c) {
            aplicar(c, abrir);
          });
          return window.dispatchEvent(new Event('resize'));
        }
        var cab = e.target.closest('.ficha-sec-cab');
        if (!cab || e.target.closest('button, a, input, select, textarea, label')) return;
        var card = cab.parentNode;
        aplicar(card, card.classList.contains('fechada'));
        window.dispatchEvent(new Event('resize')); // os gráficos se redesenham ao abrir
      });
    }
  };
})();
