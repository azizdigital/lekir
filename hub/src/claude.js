/* Lekir Hub · jambatan ke Claude Code (pelan Claude Pro awak, guna peribadi).
   - ask():  soalan susah dari Lekir -> `claude -p` (tanpa akses fail, boleh cari web)
   - dev():  ubah repo app GitHub awak dalam salinan kerja hub; TIDAK push
   - push(): commit + push, hanya selepas awak setuju di phone */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const util = require('./util');
const paths = require('./paths');

class Claude {
  constructor(getCfg, log) {
    this.getCfg = getCfg; this.log = log || (() => {});
    this.devs = new Map(); this.busy = 0; this.version = null; this.lastCheck = 0;
  }
  async bin() { return util.which('claude'); }

  async status(force) {
    if (!force && Date.now() - this.lastCheck < 60000 && this.version !== null) return { installed: !!this.version, version: this.version };
    this.lastCheck = Date.now();
    const b = await this.bin();
    if (!b) { this.version = ''; return { installed: false }; }
    const r = await util.run(b, ['--version'], { timeout: 15000 });
    this.version = r.code === 0 ? r.stdout.trim() : '';
    return { installed: !!this.version, version: this.version, path: b };
  }

  async call(prompt, { cwd, tools, extraArgs = [], timeout = 180000, maxTurns = 6, env = {} } = {}) {
    const cfg = this.getCfg();
    if (cfg.claude && cfg.claude.enabled === false) throw new Error('Claude Code dimatikan di Hub');
    const b = await this.bin();
    if (!b) throw new Error('Claude Code belum dipasang di PC. Pasang dulu, kemudian log masuk dengan akaun Claude Pro.');
    const args = ['-p', '--output-format', 'json', '--max-turns', String(maxTurns)];
    if (tools) args.push('--allowedTools', tools);
    if (cfg.claude && cfg.claude.model) args.push('--model', cfg.claude.model);
    args.push(...extraArgs);
    this.busy++;
    try {
      const opts = { cwd, input: prompt, timeout, env: Object.assign({ LEKIR_HUB_CHILD: '1' }, env) };   // hook Lekir tak berbunyi untuk kerja hub sendiri
      let r = await util.run(b, args, opts);
      if (r.code !== 0 && /unknown option.*max-turns/i.test(r.stderr)) { args.splice(args.indexOf('--max-turns'), 2); r = await util.run(b, args, opts); }
      let j = null;
      try { j = JSON.parse(r.stdout.trim().split('\n').filter(Boolean).pop()); } catch (e) { /* bukan JSON */ }
      if (j && j.type === 'result') {
        if (j.is_error || (j.subtype && j.subtype !== 'success' && !j.result)) throw new Error(friendly(j.result || j.subtype || 'ralat'));
        return { text: String(j.result || '').trim(), cost: j.total_cost_usd, session: j.session_id };
      }
      throw new Error(friendly(r.stderr || r.stdout || 'Claude Code tidak menjawab'));
    } finally { this.busy--; }
  }

  /* soalan dari phone; image = base64 jpeg (pilihan) */
  async ask({ system, prompt, image }) {
    const work = paths.ensure(paths.file('claude-chat'));
    const cc = this.getCfg().claude || {};
    let imgNote = '', tools = cc.chatTools || 'WebSearch,WebFetch';
    const useSkills = cc.skills !== false;
    /* skill boleh dibaca, tetapi Read dihadkan kepada folder skill dan folder kerja hub (bukan fail peribadi lain di PC) */
    if (useSkills) tools += ',Skill,Read(~/.claude/skills/**),Read(~/.claude/plugins/**),Read(./**)';
    const extra = [];
    if (image) {
      const f = path.join(work, 'gambar-' + Date.now() + '.jpg');
      fs.writeFileSync(f, Buffer.from(image, 'base64'));
      imgNote = `\n\nThe owner attached a camera photo: ${f}\nUse the Read tool to look at it before answering.`;
      if (!useSkills) tools += ',Read(./**)';
      setTimeout(() => fs.unlink(f, () => {}), 10 * 60000);
    }
    const skillNote = useSkills ? '\n\nIf one of your available skills clearly fits this request (for example a report format the owner uses), use that skill and follow it. Otherwise answer directly.' : '';
    const full = `${system || ''}${skillNote}\n\n--- Conversation ---\n${prompt}${imgNote}\n\nReply now as Lekir (only the reply text, following the format rules above).`;
    const r = await this.call(full, { cwd: work, tools, extraArgs: extra, maxTurns: useSkills ? 12 : (image ? 4 : 6), timeout: useSkills ? 300000 : 180000, env: useSkills ? { CLAUDE_CODE_SYNC_SKILLS: '1' } : {} });
    return r.text;
  }

  reposDir() {
    const c = this.getCfg().claude || {};
    return paths.ensure(c.reposDir || paths.file('repos'));
  }

  async git(cwd, args, timeout = 120000) {
    const g = await util.which('git');
    if (!g) throw new Error('Git belum dipasang di PC (https://git-scm.com).');
    const r = await util.run(g, args, { cwd, timeout, env: { GIT_TERMINAL_PROMPT: '0' } });
    if (r.code !== 0) throw new Error((r.stderr || r.stdout || 'git gagal').trim().split('\n').slice(-3).join(' '));
    return r.stdout.trim();
  }

  async prepare(repo) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) throw new Error('Nama repo tidak sah');
    const dir = path.join(this.reposDir(), repo.replace('/', '__'));
    if (!fs.existsSync(path.join(dir, '.git'))) {
      this.log(`git clone ${repo}`);
      await this.git(this.reposDir(), ['clone', `https://github.com/${repo}.git`, dir], 300000);
    } else {
      await this.git(dir, ['fetch', 'origin']);
      let head = 'origin/main';
      try { head = (await this.git(dir, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])) || head; } catch (e) { /* guna main */ }
      await this.git(dir, ['checkout', '-B', head.replace(/^origin\//, ''), head]);
      await this.git(dir, ['reset', '--hard', head]);
      await this.git(dir, ['clean', '-fd']);
    }
    return dir;
  }

  async dev({ repo, task }) {
    if ((this.getCfg().permissions || {}).dev === 'off') throw new Error('Kebenaran ubah app dimatikan di Hub');
    /* repo disediakan semula (perubahan lama dibuang): perubahan lama untuk repo ini tidak boleh di-push lagi */
    for (const [id, d] of this.devs) if (d.repo === repo) this.devs.delete(id);
    const dir = await this.prepare(repo);
    const prompt = `You are working in a local clone of the owner's GitHub repository ${repo} (a web app served by GitHub Pages).
Task from the owner (may be in Malay):
${task}

Rules:
- Make the change carefully and keep the existing code style.
- Do NOT commit, push or create branches. The owner will review first.
- Do not touch secrets, workflows or unrelated files.
- When finished, reply with a short summary in Malay (max 6 lines) of what you changed and which files.`;
    const r = await this.call(prompt, {
      cwd: dir, timeout: 15 * 60000, maxTurns: 40,
      tools: 'Read,Edit,Write,MultiEdit,Glob,Grep,LS,Bash(git diff:*),Bash(git status:*)',
      extraArgs: ['--permission-mode', 'acceptEdits']
    });
    const status = await this.git(dir, ['status', '--porcelain']);
    if (!status) return { text: (r.text ? r.text + '\n\n' : '') + 'Tiada fail yang berubah.', devId: null };
    const stat = await this.git(dir, ['diff', '--stat', 'HEAD']).catch(() => '');
    const devId = crypto.randomBytes(6).toString('hex');
    this.devs.set(devId, { repo, dir, task, summary: r.text, at: Date.now() });
    return { text: `${r.text}\n\n${stat || status}`.trim(), devId };
  }

  async push({ repo, devId }) {
    const d = this.devs.get(devId);
    if (!d || d.repo !== repo) throw new Error('Perubahan ini tiada lagi di hub (mungkin hub dimulakan semula)');
    if (Date.now() - d.at > 6 * 3600e3) throw new Error('Perubahan ini sudah lama; minta semula');
    await this.git(d.dir, ['add', '-A']);
    const msg = 'Lekir: ' + d.task.replace(/\s+/g, ' ').slice(0, 68);
    try { await this.git(d.dir, ['commit', '-m', msg]); }
    catch (e) {
      if (/user\.(name|email)|identity/i.test(e.message)) throw new Error('Git belum tahu nama awak. Di PC jalankan: git config --global user.name "Nama" dan git config --global user.email "emel"');
      throw e;
    }
    try { await this.git(d.dir, ['push'], 180000); }
    catch (e) { throw new Error('Push gagal: ' + e.message + '. Pastikan Git di PC sudah log masuk GitHub (Git Credential Manager).'); }
    this.devs.delete(devId);
    return `Dah push ke GitHub (${repo}). GitHub Pages akan kemas kini dalam 1-2 minit.`;
  }
}

function friendly(s) {
  s = String(s || '').trim();
  if (/not logged in|login|authenticate|\/login/i.test(s)) return 'Claude Code belum log masuk. Di PC buka terminal, taip "claude" dan log masuk dengan akaun Claude Pro.';
  if (/usage limit|rate limit|limit reached/i.test(s)) return 'Had penggunaan Claude Pro dah sampai. Cuba lagi nanti.';
  if (/tamat masa/.test(s)) return 'Claude Code ambil masa terlalu lama.';
  return s.split('\n').slice(-3).join(' ').slice(0, 300);
}

module.exports = { Claude };
