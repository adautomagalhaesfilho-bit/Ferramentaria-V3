// ==========================================
// 🔩 FICHA-ITENS.JS — itens do molde ligados ao estoque (REGRAS.md, RG-23). Só desenha; a conta é do domínio.
// ==========================================
(function () {
  var S = { job: '', vinculos: [], itens: [], atualizado: null };
  var q = function (id) {
    return document.getElementById(id);
  };
  var num = function (n) {
    return n === null || n === undefined ? '—' : Number(n).toLocaleString('pt-BR');
  };
  var filtroJob = function (job) {
    return 'job=eq.' + encodeURIComponent(job);
  };

  async function carregar() {
    S.vinculos = (await db._get('molde_itens', filtroJob(S.job) + '&order=codigo.asc', '*')) || [];
    var codigos = S.vinculos.map(function (v) {
      return '"' + v.codigo.replace(/"/g, '') + '"';
    });
    S.itens = codigos.length
      ? (await db._get(
          'estoque_itens',
          'codigo=in.(' + encodeURIComponent(codigos.join(',')) + ')',
          'codigo,descricao,saldo,unidade,local,fora_da_lista',
        )) || []
      : [];
    var ex = await db._get(
      'estoque_execucoes',
      'resultado=eq.confirmada&order=executada_em.desc&limit=1',
      'executada_em',
    );
    S.atualizado = ex && ex[0] ? ex[0].executada_em : null;
  }

  function linha(i, edita) {
    var st = i.foraDaLista
      ? '<span style="color:#b45309">⚠️ fora da lista do estoque</span>'
      : '<span style="color:#15803d">na lista</span>';
    var qtd = edita
      ? '<input type="number" min="0.001" step="any" value="' +
        esc(i.quantidade) +
        '" style="width:70px" ' +
        'onchange="fichaItensQuantidade(' +
        i.id +
        ',this)">'
      : esc(num(i.quantidade));
    return (
      '<tr><td>' +
      esc(i.codigo) +
      '</td><td>' +
      esc(i.descricao) +
      '</td><td style="text-align:right">' +
      qtd +
      '</td><td style="text-align:right"><b>' +
      esc(num(i.saldo)) +
      '</b></td><td>' +
      esc(i.unidade) +
      '</td><td>' +
      st +
      '</td><td>' +
      (edita ? '<button class="btn-danger" onclick="fichaItensRemover(' + i.id + ')">Remover</button>' : '') +
      '</td></tr>'
    );
  }

  function desenhar() {
    var el = q('fichaItens');
    if (!el) return;
    var edita = typeof podeEditar === 'function' && podeEditar();
    var itens = moldeItensMontar(S.vinculos, S.itens);
    var corpo = itens
      .map(function (i) {
        return linha(i, edita);
      })
      .join('');
    el.innerHTML =
      '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px">' +
      '<div style="font-weight:700;color:#1e3a5f;font-size:15px">🔩 Itens do molde (estoque)</div>' +
      (edita ? '<button class="btn-primary" onclick="fichaItensAbrirBusca()">+ Adicionar item</button>' : '') +
      '</div><div id="fichaItensBusca"></div>' +
      (itens.length
        ? '<div class="table-wrap"><table><thead><tr><th>Código</th><th>Descrição</th><th style="text-align:right">Usa no molde</th>' +
          '<th style="text-align:right">Saldo</th><th>Un.</th><th>Situação</th><th></th></tr></thead><tbody>' +
          corpo +
          '</tbody></table></div>'
        : '<div class="empty-state">Nenhum item cadastrado neste molde.</div>') +
      '<div style="font-size:12px;color:#5a6a7b;margin-top:8px">Saldo = soma de todos os locais e empresas. Estoque atualizado em: ' +
      (S.atualizado
        ? new Date(S.atualizado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
        : '—') +
      '</div></div>';
  }

  window.fichaItensIniciar = async function (job) {
    S.job = job;
    var el = q('fichaItens');
    if (!el) return;
    try {
      await carregar();
      desenhar();
    } catch (e) {
      console.error(e);
      el.innerHTML = '<div class="card">Não foi possível carregar os itens do molde.</div>';
    }
  };

  window.fichaItensAbrirBusca = function () {
    q('fichaItensBusca').innerHTML =
      '<div style="margin-bottom:12px"><input type="text" id="fichaItensTermo" placeholder="Buscar item do estoque por código ou descrição..." ' +
      'style="width:340px"> <input type="number" id="fichaItensQtd" min="0.001" step="any" value="1" style="width:80px" title="Quantidade que o molde usa"> ' +
      "<button onclick=\"document.getElementById('fichaItensBusca').innerHTML=''\">Cancelar</button>" +
      '<div id="fichaItensRes" style="margin-top:6px"></div></div>';
    var t;
    q('fichaItensTermo').oninput = function (e) {
      clearTimeout(t);
      t = setTimeout(function () {
        buscar(e.target.value);
      }, 300);
    };
    q('fichaItensTermo').focus();
  };

  async function buscar(texto) {
    var termo = texto.replace(/[,()*"%\\]/g, ' ').trim();
    var el = q('fichaItensRes');
    if (termo.length < 2) return (el.innerHTML = '');
    var enc = encodeURIComponent(termo);
    var r =
      (await db._get(
        'estoque_itens',
        'or=(codigo.ilike.*' +
          enc +
          '*,descricao.ilike.*' +
          enc +
          '*)&fora_da_lista=eq.false&order=codigo.asc&limit=60',
        'codigo,descricao,unidade',
      )) || [];
    var vistos = {};
    r = r
      .filter(function (i) {
        return !vistos[i.codigo] && (vistos[i.codigo] = true);
      })
      .slice(0, 25);
    el.innerHTML = r.length
      ? r
          .map(function (i) {
            return (
              '<div class="est-pop-it" style="cursor:pointer;padding:5px 8px;border-bottom:1px solid #e5e9ee" data-c="' +
              esc(i.codigo) +
              '"><b>' +
              esc(i.codigo) +
              '</b> — ' +
              esc(i.descricao) +
              ' <span style="color:#5a6a7b">(' +
              esc(i.unidade) +
              ')</span></div>'
            );
          })
          .join('')
      : '<div style="color:#5a6a7b">Nenhum item do estoque encontrado.</div>';
    el.onclick = function (e) {
      var d = e.target.closest && e.target.closest('[data-c]');
      if (d) incluir(d.getAttribute('data-c'));
    };
  }

  async function incluir(codigo) {
    var qtd = q('fichaItensQtd').value;
    if (!moldeItemQuantidadeValida(qtd)) return toast('Informe a quantidade que o molde usa (maior que zero).', 'erro');
    if (moldeItemDuplicado(S.vinculos, S.job, codigo)) return toast('Esse item já está na lista deste molde.', 'erro');
    try {
      await db._post('molde_itens', { job: S.job, codigo: codigo, quantidade: Number(String(qtd).replace(',', '.')) });
      await registrarLog('molde_itens', S.job, 'incluir', 'codigo', null, codigo + ' x ' + qtd);
      toast('Item incluído.', 'sucesso');
      fichaItensIniciar(S.job);
    } catch (e) {
      console.error(e);
      toast('Não foi possível incluir o item.', 'erro');
    }
  }

  window.fichaItensQuantidade = async function (id, input) {
    var v = S.vinculos.filter(function (x) {
      return x.id === id;
    })[0];
    if (!v) return;
    if (!moldeItemQuantidadeValida(input.value)) {
      input.value = v.quantidade;
      return toast('Informe a quantidade que o molde usa (maior que zero).', 'erro');
    }
    try {
      var nova = Number(String(input.value).replace(',', '.'));
      await db._patch('molde_itens', 'id=eq.' + id, { quantidade: nova });
      await registrarLog('molde_itens', S.job, 'editar', v.codigo, String(v.quantidade), String(nova));
      v.quantidade = nova;
      toast('Quantidade atualizada.', 'sucesso');
    } catch (e) {
      console.error(e);
      input.value = v.quantidade;
      toast('Não foi possível atualizar a quantidade.', 'erro');
    }
  };

  window.fichaItensRemover = function (id) {
    var v = S.vinculos.filter(function (x) {
      return x.id === id;
    })[0];
    if (!v) return;
    confirmarExclusao(
      'Remover o item ' + v.codigo + ' deste molde? O item do estoque não é afetado.',
      async function () {
        try {
          await db._delete('molde_itens', 'id=eq.' + id);
          await registrarLog('molde_itens', S.job, 'remover', 'codigo', v.codigo + ' x ' + v.quantidade, null);
          toast('Item removido do molde.', 'sucesso');
          fichaItensIniciar(S.job);
        } catch (e) {
          console.error(e);
          toast('Não foi possível remover o item.', 'erro');
        }
      },
    );
  };
})();
