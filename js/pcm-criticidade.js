// ==========================================
// 🎯 PCM-CRITICIDADE.JS — aba "Criticidade" do PCM (REGRAS.md, RG-21)
// Só desenha: a classificação vem de dominio-criticidade.js e o MTTR de confCalcular (confiabilidade.js).
// ==========================================
(function () {
  var S = { cls: '', grupo: '', moldes: [], grupos: [] },
    raiz = null;
  var COR = { A: '#c0392b', B: '#d68910', C: '#7f8c8d' };
  var q = function (id) {
    return document.getElementById(id);
  };

  function filtrados() {
    return S.moldes.filter(function (m) {
      return (!S.cls || m.cls === S.cls) && (!S.grupo || m.grupo === S.grupo);
    });
  }
  var hm = function (min) {
    return min == null ? '—' : Math.floor(min / 60) + ':' + String(Math.round(min % 60)).padStart(2, '0') + ' h';
  };

  function barras(id, itens, rotulo, fmt) {
    var top = itens
      .filter(function (m) {
        return m.v > 0;
      })
      .sort(function (a, b) {
        return b.v - a.v;
      })
      .slice(0, 15);
    var cv = q(id);
    if (!cv) return;
    cv.parentNode.style.height = Math.max(120, top.length * 26 + 50) + 'px';
    criarChart(id, {
      type: 'bar',
      data: {
        labels: top.map(function (m) {
          return m.molde + ' (' + m.cls + ')';
        }),
        datasets: [
          {
            label: rotulo,
            data: top.map(function (m) {
              return m.v;
            }),
            backgroundColor: top.map(function (m) {
              return COR[m.cls];
            }),
          },
        ],
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (c) {
                return fmt(c.parsed.x);
              },
            },
          },
          datalabels: { display: false },
        },
      },
    });
  }

  function desenhar() {
    var L = filtrados(),
      cont = { A: 0, B: 0, C: 0 };
    S.moldes.forEach(function (m) {
      cont[m.cls]++;
    });
    q('pcCont').innerHTML = ['A', 'B', 'C']
      .map(function (c) {
        return '<span class="pc-chip">Classe ' + c + ': <b>' + cont[c] + '</b></span>';
      })
      .join('');
    q('pcCls').innerHTML = ['', 'A', 'B', 'C']
      .map(function (c) {
        return '<button data-c="' + c + '" aria-pressed="' + (S.cls === c) + '">' + (c || 'Todas') + '</button>';
      })
      .join('');
    q('pcGrupo').innerHTML =
      '<option value="">Todas as Produções</option>' +
      S.grupos
        .map(function (g) {
          return '<option' + (g === S.grupo ? ' selected' : '') + '>' + esc(g) + '</option>';
        })
        .join('');
    barras(
      'pcGrMttr',
      L.map(function (m) {
        return { molde: m.molde, cls: m.cls, v: m.mttr || 0 };
      }),
      'MTTR (min)',
      hm,
    );
    barras(
      'pcGrBico',
      L.map(function (m) {
        return { molde: m.molde, cls: m.cls, v: m.bico };
      }),
      'Corretivas de bico',
      function (v) {
        return v + ' corretiva(s)';
      },
    );
    barras(
      'pcGrAlin',
      L.map(function (m) {
        return { molde: m.molde, cls: m.cls, v: m.alin };
      }),
      'Alinhamentos',
      function (v) {
        return v + ' alinhamento(s)';
      },
    );
    tabela(L);
  }

  function tabela(L) {
    var linhas = L.slice().sort(function (a, b) {
      return a.grupo.localeCompare(b.grupo, 'pt-BR', { numeric: true }) || (b.mttr || 0) - (a.mttr || 0);
    });
    q('pcTab').innerHTML =
      '<table><thead><tr><th>Molde</th><th>Grupo</th><th>Classe</th><th>Ocorrências</th><th>MTTR</th>' +
      '<th>Dias montado (12 m)</th><th>Bico</th><th>Alinhamento</th></tr></thead><tbody>' +
      (linhas
        .map(function (m) {
          return (
            '<tr><td>' +
            (typeof moldeClicavel === 'function' ? moldeClicavel(m.molde) : esc(m.molde)) +
            '</td><td>' +
            esc(m.grupo) +
            '</td><td><b style="color:' +
            COR[m.cls] +
            '">' +
            m.cls +
            '</b></td><td>' +
            m.nOc +
            '</td><td>' +
            hm(m.mttr) +
            '</td><td>' +
            m.diasMontado +
            '</td><td>' +
            m.bico +
            '</td><td>' +
            m.alin +
            '</td></tr>'
          );
        })
        .join('') || '<tr><td colspan="8">Nenhum molde com esses filtros.</td></tr>') +
      '</tbody></table>';
  }

  function esqueleto() {
    raiz.innerHTML =
      '<div class="card" style="margin-bottom:12px"><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">' +
      '<div id="pcCls" class="pc-seg" role="group" aria-label="Classe"></div><select id="pcGrupo" aria-label="Produção"></select>' +
      '<div id="pcCont"></div></div><p style="font-size:12px;color:#5a6a7b;margin:8px 0 0">Classe A: maiores tempos de conserto (MTTR) de cada Produção, ' +
      'com ao menos ' +
      CONFIG_EMPRESA.criticidade.minOcorrencias +
      ' ocorrências. B: mais de ' +
      CONFIG_EMPRESA.criticidade.diasB +
      ' dias montado nos últimos 12 meses. C: os demais. Os valores ficam em Configurações.</p></div>' +
      [
        'pcGrMttr|MTTR por molde (maior primeiro)',
        'pcGrBico|Corretiva de bico valvulado por molde',
        'pcGrAlin|Alinhamento por molde',
      ]
        .map(function (x) {
          var p = x.split('|');
          return (
            '<div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 8px">' +
            p[1] +
            '</h3><div><canvas id="' +
            p[0] +
            '"></canvas></div></div>'
          );
        })
        .join('') +
      '<div class="card" style="overflow:auto"><div id="pcTab"></div></div>';
    q('pcCls').onclick = function (e) {
      var c = e.target.closest('button');
      if (!c) return;
      S.cls = c.dataset.c;
      desenhar();
    };
    q('pcGrupo').onchange = function (e) {
      S.grupo = e.target.value;
      desenhar();
    };
  }

  window.iniciarPcmCriticidade = async function () {
    raiz = q('pcmAbaCrit');
    if (!raiz) return;
    raiz.innerHTML =
      '<div class="loader-inline"><div class="spinner-sm"></div><span>Calculando criticidade...</span></div>';
    try {
      S.moldes = critMontarMoldes(await critBuscarDados());
      S.grupos = Array.from(
        new Set(
          S.moldes.map(function (m) {
            return m.grupo;
          }),
        ),
      ).sort(function (a, b) {
        return a.localeCompare(b, 'pt-BR', { numeric: true });
      });
      esqueleto();
      desenhar();
    } catch (e) {
      console.error(e);
      raiz.innerHTML = '<div class="card">Não foi possível calcular a criticidade. Tente de novo.</div>';
    }
  };
})();
