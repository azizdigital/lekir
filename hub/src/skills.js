/* Lekir Hub · senarai skill Claude Code di PC ini.
   Sumber: ~/.claude/skills (peribadi), ~/.claude/skills/synced (skill akaun claude.ai yang disalin oleh Claude Code),
   dan skill dalam plugin Claude Code (~/.claude/plugins). */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

let cache = { at: 0, list: [] };

function frontmatter(file) {
  try {
    const txt = fs.readFileSync(file, 'utf8').slice(0, 6000);
    const m = txt.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
    if (!m) return null;
    const get = k => { const r = m[1].match(new RegExp('^' + k + ':\\s*(.*)$', 'm')); return r ? r[1].trim().replace(/^["']|["']$/g, '') : ''; };
    let desc = get('description');
    if (desc === '>' || desc === '|' || desc === '>-' || desc === '|-') {
      const after = m[1].split(/\r?\n/); const i = after.findIndex(l => /^description:/.test(l));
      desc = after.slice(i + 1).filter(l => /^\s+/.test(l)).map(l => l.trim()).join(' ');
    }
    return { name: get('name') || path.basename(path.dirname(file)), description: desc };
  } catch (e) { return null; }
}

function walk(dir, depth, out, source) {
  if (depth < 0 || !fs.existsSync(dir)) return;
  let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isFile() && e.name === 'SKILL.md') { const f = frontmatter(p); if (f) out.push(Object.assign(f, { source, path: p })); }
    else if (e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules') walk(p, depth - 1, out, source === 'personal' && e.name === 'synced' ? 'claude.ai' : source);
  }
}

function list(force) {
  if (!force && Date.now() - cache.at < 60000) return cache.list;
  const base = path.join(os.homedir(), '.claude');
  const out = [];
  walk(path.join(base, 'skills'), 3, out, 'personal');
  walk(path.join(base, 'plugins'), 6, out, 'plugin');
  const seen = new Set();
  cache = { at: Date.now(), list: out.filter(s => { const k = s.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }) };
  return cache.list;
}

/* versi ringkas untuk phone (tanpa laluan fail) */
function forPhone() { return list().map(s => ({ name: s.name, description: String(s.description || '').slice(0, 160) })); }

module.exports = { list, forPhone, frontmatter };
