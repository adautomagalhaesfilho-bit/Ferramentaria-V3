// ==========================================
// 🔗 ATALHOS.JS — nome de molde clicável em qualquer tela (REGRAS.md, RG-24).
// O nome do técnico/funcionário já tem o seu atalho em rh.js (nomeTecnicoClicavel).
// ==========================================
function _podeVerFichaMolde() {
  return typeof _temPermissao === 'function' && _temPermissao('ficha');
}

// Nome do molde como link para a ficha do molde; texto simples se a pessoa não tem acesso à ficha.
function moldeClicavel(job) {
  if (!job) return '—';
  if (!_podeVerFichaMolde()) return esc(job);
  return (
    '<span class="link-molde" style="cursor:pointer;color:#0056b3;text-decoration:underline dotted" title="Abrir a ficha do molde"' +
    ' onclick="event.stopPropagation();abrirFichaMolde(\'' +
    escJs(job) +
    '\')">' +
    esc(job) +
    '</span>'
  );
}
