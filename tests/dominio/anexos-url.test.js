const test = require('node:test');
const assert = require('node:assert');
const { anexoBucketECaminho, assinarUrlsAnexos } = require('../../js/anexos-url.js');

const BASE = 'https://x.supabase.co/storage/v1/object';

test('reconhece endereço público e privado dos dois anexos', () => {
  assert.deepStrictEqual(anexoBucketECaminho(BASE + '/public/molde-anexos/18526_TX/171.jpg'),
    { bucket: 'molde-anexos', caminho: '18526_TX/171.jpg' });
  assert.deepStrictEqual(anexoBucketECaminho(BASE + '/rh-anexos/parciais/2026-12-01_Ana_1.jpg'),
    { bucket: 'rh-anexos', caminho: 'parciais/2026-12-01_Ana_1.jpg' });
  assert.strictEqual(anexoBucketECaminho('https://outro.site/foto.jpg'), null);
  assert.strictEqual(anexoBucketECaminho(null), null);
});

test('troca o endereço pelo link temporário e mantém o que não for anexo', async () => {
  global.sbClient = { storage: { from: bucket => ({
    createSignedUrls: async caminhos => ({ data: caminhos.map(c => ({ signedUrl: `assinado/${bucket}/${c}` })), error: null })
  }) } };
  const itens = [{ url: BASE + '/public/molde-anexos/a/1.jpg' }, { url: 'https://outro.site/x.jpg' }, { url: null }];
  await assinarUrlsAnexos(itens);
  assert.strictEqual(itens[0].url, 'assinado/molde-anexos/a/1.jpg');
  assert.strictEqual(itens[1].url, 'https://outro.site/x.jpg');
  assert.strictEqual(itens[2].url, null);
});

test('se a assinatura falhar, mantém o endereço original', async () => {
  global.sbClient = { storage: { from: () => ({ createSignedUrls: async () => ({ data: null, error: { message: 'x' } }) }) } };
  const itens = [{ imagem_url: BASE + '/public/rh-anexos/p/1.jpg' }];
  await assinarUrlsAnexos(itens, 'imagem_url');
  assert.strictEqual(itens[0].imagem_url, BASE + '/public/rh-anexos/p/1.jpg');
});
