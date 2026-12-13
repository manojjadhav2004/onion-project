const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const express = require('express');
const { test } = require('node:test');
const { addFrontendHosting } = require('../middleware/frontendHosting');

test('serves frontend routes while keeping API and missing assets as JSON 404s', async () => {
  const frontendDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'onionwatch-frontend-'));
  fs.mkdirSync(path.join(frontendDirectory, 'assets'));
  fs.writeFileSync(path.join(frontendDirectory, 'index.html'), '<main>OnionWatch</main>');
  fs.writeFileSync(path.join(frontendDirectory, 'assets', 'app.js'), 'window.ready = true;');

  const app = express();
  app.get('/api/health', (req, res) => res.json({ success: true }));
  app.use('/api', (req, res) => {
    res.status(404).json({ success: false, message: 'API route not found' });
  });
  addFrontendHosting(app, frontendDirectory);
  app.use((req, res) => res.status(404).json({ success: false, message: 'Not found' }));

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;

  try {
    const apiResponse = await fetch(`${origin}/api/health`);
    assert.equal(apiResponse.status, 200);
    assert.deepEqual(await apiResponse.json(), { success: true });

    const unknownApiResponse = await fetch(`${origin}/api/missing`, {
      headers: { Accept: 'text/html' },
    });
    assert.equal(unknownApiResponse.status, 404);
    assert.match(unknownApiResponse.headers.get('content-type'), /application\/json/);

    const spaResponse = await fetch(`${origin}/warehouse`, {
      headers: { Accept: 'text/html' },
    });
    assert.equal(spaResponse.status, 200);
    assert.equal(await spaResponse.text(), '<main>OnionWatch</main>');

    const assetResponse = await fetch(`${origin}/assets/app.js`);
    assert.equal(assetResponse.status, 200);
    assert.equal(await assetResponse.text(), 'window.ready = true;');

    const missingAssetResponse = await fetch(`${origin}/assets/missing.js`, {
      headers: { Accept: 'text/html' },
    });
    assert.equal(missingAssetResponse.status, 404);
    assert.match(missingAssetResponse.headers.get('content-type'), /application\/json/);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    fs.rmSync(frontendDirectory, { recursive: true, force: true });
  }
});
