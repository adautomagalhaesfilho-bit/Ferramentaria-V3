// ==========================================
// 🗂️ FICHA-SECOES.JS — seções da ficha do molde abertas por padrão; clique no título recolhe/abre
// ==========================================
(function () {
  var fechadas = {}; // lembra, durante a sessão, as seções que o usuário recolheu (pelo título)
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
      '.ficha-sec.fechada .grafico-titulo{margin-bottom:0!important}';
    document.head.appendChild(st);
  }

  function nome(card) {
    return card.getAttribute('data-sec-nome') || '';
  }

  function aplicar(card, abrir) {
    card.classList.toggle('fechada', !abrir);
    if (abrir) delete fechadas[nome(card)];
    else fechadas[nome(card)] = true;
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
    aplicar(card, !fechadas[nome(card)]);
  }

  window.fichaSecoesAplicar = function () {
    var raiz = document.getElementById('fichaConteudo');
    if (!raiz) return;
    css();
    Array.prototype.forEach.call(raiz.querySelectorAll('.card, .grafico-card'), preparar);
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
        var cab = e.target.closest('.ficha-sec-cab');
        if (!cab || e.target.closest('button, a, input, select, textarea, label')) return;
        var card = cab.parentNode;
        aplicar(card, card.classList.contains('fechada'));
        window.dispatchEvent(new Event('resize')); // os gráficos se redesenham ao abrir
      });
    }
  };
})();
