/* Lekir Hub · sijil TLS sendiri. Dijana sekali, disimpan dalam folder data hub.
   Phone simpan cap jari (SHA-256) sijil ini dari QR, jadi tiada orang lain boleh menyamar jadi hub. */
'use strict';
const fs = require('fs');
const crypto = require('crypto');
const selfsigned = require('selfsigned');
const paths = require('./paths');

const KEY = paths.file('hub-key.pem');
const CRT = paths.file('hub-cert.pem');

function fingerprintOf(certPem) {
  return new crypto.X509Certificate(certPem).fingerprint256.replace(/:/g, '').toLowerCase();
}

async function ensure(name) {
  if (fs.existsSync(KEY) && fs.existsSync(CRT)) {
    const cert = fs.readFileSync(CRT, 'utf8');
    try {
      const x = new crypto.X509Certificate(cert);
      if (new Date(x.validTo) > new Date(Date.now() + 30 * 864e5)) return { key: fs.readFileSync(KEY, 'utf8'), cert, fingerprint: fingerprintOf(cert) };
    } catch (e) { /* jana semula */ }
  }
  return regenerate(name);
}

async function regenerate(name) {
  const notBefore = new Date(Date.now() - 864e5);
  const notAfter = new Date(notBefore); notAfter.setFullYear(notAfter.getFullYear() + 10);
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'Lekir Hub ' + (name || '') }], {
    keyType: 'ec', curve: 'P-256', algorithm: 'sha256', notBeforeDate: notBefore, notAfterDate: notAfter
  });
  paths.ensure(paths.dataDir);
  fs.writeFileSync(KEY, pems.private, { mode: 0o600 });
  fs.writeFileSync(CRT, pems.cert);
  return { key: pems.private, cert: pems.cert, fingerprint: fingerprintOf(pems.cert) };
}

module.exports = { ensure, regenerate, fingerprintOf };
