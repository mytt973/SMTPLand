import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp, parseOrigins } from './app.js';

const SITE = 'https://monsite.fr';

async function setup(t, options = {}) {
  const mails = [];
  const app = createApp({
    allowedOrigins: parseOrigins(`${SITE}/contact, https://autre.com/`),
    sendMail: async (m) => { mails.push(m); },
    ...options,
  });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://127.0.0.1:${server.address().port}/send`;
  const post = (body, origin = SITE) =>
    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(origin && { origin }) },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  return { mails, post, url };
}
const ok = { nom: 'Léa', email: 'lea@test.fr' };

test('envoie nom, email et provenance pour chaque site autorisé', async (t) => {
  const { mails, post } = await setup(t);
  const res = await post(ok);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), SITE);
  assert.equal((await post(ok, 'https://autre.com')).status, 200);
  assert.equal(mails[0].text, 'Nom : Léa\nEmail : lea@test.fr\nProvenance : https://monsite.fr\n');
  assert.equal(mails[0].replyTo, 'lea@test.fr');
  assert.match(mails[1].text, /Provenance : https:\/\/autre\.com/);
});

test('refuse une origine inconnue ou absente', async (t) => {
  const { mails, post } = await setup(t);
  assert.equal((await post(ok, 'https://pirate.com')).status, 403);
  assert.equal((await post(ok, null)).status, 403);
  assert.equal(mails.length, 0);
});

test('répond au preflight CORS', async (t) => {
  const { url } = await setup(t);
  const res = await fetch(url, { method: 'OPTIONS', headers: { origin: SITE } });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-headers'), 'Content-Type');
});

test('refuse les données invalides', async (t) => {
  const { mails, post } = await setup(t);
  for (const body of [{}, { nom: 'Léa' }, { ...ok, email: 'faux' }, { ...ok, email: 'a@b.fr,c@d.fr' }, '{oops']) {
    assert.equal((await post(body)).status, 400);
  }
  assert.equal(mails.length, 0);
});

test('un nom avec retours à la ligne ne peut pas falsifier le mail', async (t) => {
  const { mails, post } = await setup(t);
  await post({ ...ok, nom: 'Léa\r\nProvenance : https://faux.com' });
  assert.equal(mails[0].text.split('\n').length, 4);
  assert.doesNotMatch(mails[0].subject, /[\r\n]/);
});

test('limite horaire et échec du fournisseur', async (t) => {
  const { post } = await setup(t, { maxPerHour: 1, sendMail: async () => { throw new Error('panne simulée'); } });
  assert.equal((await post(ok)).status, 502);
  assert.equal((await post(ok)).status, 429);
});
