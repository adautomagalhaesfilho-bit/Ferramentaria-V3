// ==========================================
// 🔐 AUTH.JS — Autenticação e Sessão V3
// ==========================================

var _sessao = null;

// Jobs como "SV - Automação", "SV - Bancada" etc. são categorias de serviço
// interno, não moldes físicos — usado pra tirar esses nomes de qualquer lugar
// que trate "job" como se fosse sempre um molde (cadastro de copo, RAM, etc.)
// Guarda um objeto na memória e devolve um número de referência — usado nos botões
// de editar, pra NÃO serializar o objeto inteiro dentro do HTML (frágil com aspas
// e caracteres especiais nos textos)
var _registroObjetos = [];
function _guardarObj(o) { _registroObjetos.push(o); return _registroObjetos.length - 1; }
function _obj(i) { return _registroObjetos[i]; }

function _ehJobServico(nome) { return /^SV\s*-/i.test(nome||''); }
function _listaSoMoldes() { return ((_listas && _listas.jobs) || []).filter(j => !_ehJobServico(j)); }
var _listas = null;
// Molde/job existe no cadastro (jobs)? Usado para impedir nomes digitados fora do padrão
function _jobCadastrado(nome) { return !!(_listas && _listas.jobs && _listas.jobs.includes(nome)); }

function getSessao()    { return _sessao; }
function getListas()    { return _listas; }

// Verifica permissão individual (usa permissoes salvas ou fallback por perfil)
function _temPermissao(key) {
  if (!_sessao) return false;
  // Admin sempre tem tudo
  if (_sessao.perfil === 'admin') return true;
  // Verifica permissões customizadas salvas no usuário
  if (_sessao.permissoes && _sessao.permissoes[key] !== undefined) {
    return !!_sessao.permissoes[key];
  }
  // Fallback: permissões padrão por perfil
  const _PERM_PADRAO = {
    dashboard:  ['supervisor','pcm','gestor','admin'],
    usinagem:   ['operador','tecnico','supervisor','gestor','admin'],
    bancada:    ['operador','tecnico','supervisor','gestor','admin'],
    projeto:    ['operador','tecnico','supervisor','gestor','admin'],
    producao:   ['operador','tecnico','supervisor','gestor','admin'],
    moldes:     ['supervisor','pcm','gestor','admin'],
    ficha:      ['tecnico','supervisor','pcm','gestor','admin'],
    historico:  ['supervisor','pcm','gestor','admin'],
    pcm:        ['pcm','gestor','admin'],
    estoque:    ['operador','tecnico','supervisor','pcm','gestor','admin'],
    rh:         ['gestor','admin'],
    admin:      ['admin'],
    editar:     ['supervisor','gestor','admin'],
    competencias: ['supervisor','gestor','admin'],
    intervencoes: ['supervisor','gestor','pcm','admin'],
  };
  return !!_PERM_PADRAO[key]?.includes(_sessao.perfil);
}

// Funções de conveniência usadas em outros módulos
function podeEditar()     { return _temPermissao('editar'); }
function podeVerDash()    { return _temPermissao('dashboard'); }
function podeVerRH()      { return _temPermissao('rh'); }
function podeVerMoldes()  { return _temPermissao('moldes'); }
function isAdmin()        { return _sessao?.perfil === 'admin'; }
// Usuário de apontamento compartilhado: operador com permissão de Usinagem E Bancada ao mesmo tempo.
// Ele vê os dois setores e, ao criar um lançamento, escolhe qual setor.
function ehApontamentoCompartilhado() {
  return _sessao?.perfil === 'operador' && _sessao?.permissoes?.usinagem === true && _sessao?.permissoes?.bancada === true;
}
function isPCM()          { return _sessao?.perfil === 'pcm' || isAdmin(); }

async function fazerLogout() {
  try { await sbClient.auth.signOut(); } catch(e) { console.error('Erro ao sair:', e); }
  sessionStorage.removeItem('ferramentaria_user'); // resto do login antigo
  window.location.href = 'index.html';
}

// Confere a sessão do Supabase Auth e recarrega o perfil do banco a cada abertura,
// assim mudanças de perfil/permissões/ativo valem já no próximo acesso
async function carregarSessao() {
  try {
    _sessao = await db.perfilLogado();
  } catch(e) {
    console.error('Erro ao carregar sessão:', e);
    _sessao = null;
  }
  if (!_sessao) {
    try { await sbClient.auth.signOut(); } catch(e) { /* saindo de qualquer forma */ }
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

function aplicarPermissoes() {
  if (!_sessao) return;
  const p = _sessao.perfil;
  const s = _sessao.setor || '';

  // Avatar: iniciais do nome num círculo colorido por perfil
  const coresPerfil = {
    operador:'#475569', tecnico:'#0e7490', supervisor:'#1d4ed8',
    pcm:'#b45309', gestor:'#0f766e', admin:'#6d28d9'
  };
  const partesNome = String(_sessao.nome || '').split(/[\s._-]+/).filter(Boolean);
  const iniciais = (partesNome.length > 1
    ? partesNome[0][0] + partesNome[partesNome.length - 1][0]
    : (partesNome[0] || '?').slice(0, 2)).toUpperCase();
  const elAvatar = document.getElementById('userAvatar');
  elAvatar.textContent = iniciais;
  elAvatar.style.background = coresPerfil[p] || '#475569';
  document.getElementById('userNome').innerText   = _sessao.nome;
  document.getElementById('userPerfil').innerText =
    (p.charAt(0).toUpperCase() + p.slice(1)) + (s ? ' · ' + s : '');

  // Menus: visibilidade baseada em permissões customizadas
  const menus = {
    menuDashboard:    _temPermissao('dashboard'),
    menuUsinagem:     _temPermissao('usinagem') && (p!=='operador' || s==='Usinagem' || ehApontamentoCompartilhado()),
    menuBancada:      _temPermissao('bancada')  && (p!=='operador' || s==='Bancada'  || ehApontamentoCompartilhado()),
    menuProjeto:      _temPermissao('projeto')  && (p!=='operador' || s==='Projeto'),
    menuProducao:     _temPermissao('producao') && (p!=='operador' || s==='Producao'),
    // menuMoldes removido — tela de moldes descontinuada
    menuFicha:        _temPermissao('ficha'),
    menuHistorico:    _temPermissao('historico'),
    menuPCM:          _temPermissao('pcm'),
    menuEstoque:      _temPermissao('estoque'),
    menuRAM:          _temPermissao('pcm'),
    menuPendencias:   _temPermissao('pcm'),
    menuCopos:        _temPermissao('pcm'),
    menuFuncionarios: _temPermissao('rh') || _temPermissao('admin'),
    menuFichaFuncionario: _temPermissao('rh') || _temPermissao('admin'),
    menuCompetencias: _temPermissao('competencias'),
    menuJobsAdmin:    _temPermissao('admin'),
    menuMaquinasAdmin:_temPermissao('admin'),
    menuInjetoras:    _temPermissao('admin'),
    menuCategorias:   _temPermissao('admin') || (p==='supervisor' && !!s),
    menuFeriados:     _temPermissao('rh') || _temPermissao('admin'),
    menuProgramacaoFerias: _temPermissao('rh') || _temPermissao('admin'),
    menuUsuarios:     isAdmin(),
    menuConfiguracoes: isAdmin(),
    menuAuditoria:    isAdmin(),
    adminSection:     _temPermissao('admin') || _temPermissao('rh') || _temPermissao('competencias') || (p==='supervisor' && !!s),
  };

  Object.entries(menus).forEach(([id, visivel]) => {
    const el = document.getElementById(id);
    if (el) el.style.display = visivel ? '' : 'none';
  });

  // Redireciona após login
  if (_temPermissao('dashboard')) {
    irPara('dashboard', document.getElementById('menuDashboard'));
  } else if (_temPermissao('pcm')) {
    irPara('pcm', document.getElementById('menuPCM'));
  } else {
    // Vai direto para o setor do operador/técnico
    const setorMap = {
      Usinagem:'usinagem', Bancada:'bancada',
      Projeto:'projeto', Producao:'producao', PCM:'pcm'
    };
    const dest = setorMap[s] || 'usinagem';
    irPara(dest, document.getElementById('menu' + (s||'Usinagem')));
  }
}
