/* Lekir Hub · hantar emel melalui Gmail (kata laluan app Google, bukan kata laluan biasa).
   Phone sentiasa tunjuk draf dan minta "Ya" dulu sebelum hub hantar. */
'use strict';
const nodemailer = require('nodemailer');

class Email {
  constructor(getCfg, getSecret, log) { this.getCfg = getCfg; this.getSecret = getSecret; this.log = log || (() => {}); this.sentToday = { day: '', n: 0 }; }
  configured() { return !!(this.getCfg().gmailUser && this.getSecret('gmailPass')); }
  async send({ to, subject, body }) {
    const cfg = this.getCfg();
    if ((cfg.permissions || {}).email === 'off') throw new Error('Kebenaran emel dimatikan di Hub');
    if (!this.configured()) throw new Error('Emel belum disediakan. Di panel Hub › Tetapan, isi alamat Gmail dan kata laluan app.');
    const list = String(to || '').split(/[,;\s]+/).filter(Boolean);
    if (!list.length || list.some(a => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a))) throw new Error('Alamat emel tidak sah');
    if (list.length > 5) throw new Error('Terlalu ramai penerima (had 5)');
    const day = new Date().toDateString();
    if (this.sentToday.day !== day) this.sentToday = { day, n: 0 };
    if (this.sentToday.n >= 30) throw new Error('Had 30 emel sehari dicapai');
    const t = nodemailer.createTransport({ service: 'gmail', auth: { user: cfg.gmailUser, pass: this.getSecret('gmailPass').replace(/\s+/g, '') } });
    await t.sendMail({ from: cfg.gmailUser, to: list.join(', '), subject: String(subject || '(tiada subjek)').slice(0, 200), text: String(body || '') + '\n\n— dihantar melalui Lekir' });
    this.sentToday.n++;
    this.log(`Emel dihantar kepada ${list.join(', ')}`);
    return `Emel dihantar kepada ${list.join(', ')}`;
  }
  async test() {
    const cfg = this.getCfg();
    const t = nodemailer.createTransport({ service: 'gmail', auth: { user: cfg.gmailUser, pass: this.getSecret('gmailPass').replace(/\s+/g, '') } });
    await t.verify();
    return 'Gmail OK';
  }
}
module.exports = { Email };
