// Anexos (fotos e vídeos) ficam em pastas PRIVADAS do Storage.
// O banco guarda o endereço "público" antigo; ao exibir, trocamos por um link temporário (1 hora).
// Só quem está logado consegue gerar o link. O endereço salvo no banco não é alterado.
const _ANEXOS_PADRAO_URL = /\/storage\/v1\/object\/(?:public\/)?(molde-anexos|rh-anexos)\/(.+?)(?:\?.*)?$/;
const _ANEXOS_VALIDADE_SEG = 3600;

function anexoBucketECaminho(url) {
  const m = _ANEXOS_PADRAO_URL.exec(url || '');
  return m ? { bucket: m[1], caminho: decodeURIComponent(m[2]) } : null;
}

// Troca, dentro de cada item, o campo de endereço pelo link temporário. Se falhar, mantém o original.
async function assinarUrlsAnexos(itens, campo) {
  const chave = campo || 'url';
  const lista = itens || [];
  const porBucket = {};
  lista.forEach(it => {
    const p = anexoBucketECaminho(it && it[chave]);
    if (p) (porBucket[p.bucket] = porBucket[p.bucket] || []).push({ it, caminho: p.caminho });
  });
  await Promise.all(Object.keys(porBucket).map(async bucket => {
    try {
      const alvos = porBucket[bucket];
      const { data, error } = await sbClient.storage.from(bucket)
        .createSignedUrls(alvos.map(a => a.caminho), _ANEXOS_VALIDADE_SEG);
      if (error || !data) return;
      data.forEach((r, i) => { if (r && r.signedUrl) alvos[i].it[chave] = r.signedUrl; });
    } catch (e) { console.error('Link temporário do anexo falhou', e); }
  }));
  return lista;
}

if (typeof module !== 'undefined') module.exports = { anexoBucketECaminho, assinarUrlsAnexos };
