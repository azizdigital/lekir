#!/usr/bin/env node
/* Lekir Hub · pelayan MCP untuk Claude Code.
   Membolehkan Claude Code (di PC awak) bercakap melalui Lekir, beri amaran, tukar emosi,
   set peringatan di phone dan semak status. Didaftarkan oleh: npm run setup-claude */
'use strict';
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');
const api = require('../src/localapi');

const server = new McpServer({ name: 'lekir', version: '1.0.0' });
const ok = t => ({ content: [{ type: 'text', text: t }] });
const err = e => ({ content: [{ type: 'text', text: 'Gagal: ' + (e.message || e) }], isError: true });
const EMOTIONS = ['neutral', 'happy', 'laugh', 'excited', 'love', 'surprised', 'sad', 'angry', 'shy', 'confused', 'sleepy', 'wink', 'dizzy', 'annoyed', 'focus', 'thinking', 'listening'];

server.registerTool('lekir_say', {
  title: 'Cakap melalui Lekir',
  description: "Make the owner's Lekir companion robot (on their phone) speak a short message aloud. Use the owner's language (often Malay mixed with English). Keep it under 2 sentences.",
  inputSchema: { text: z.string().min(1).max(600).describe('What Lekir should say'), emotion: z.enum(EMOTIONS).optional().describe('Face emotion while speaking') }
}, async ({ text, emotion }) => { try { const r = await api.post('say', { text, emotion }); return ok(r.delivered ? 'Lekir menyebutnya.' : 'Tiada phone Lekir bersambung sekarang.'); } catch (e) { return err(e); } });

server.registerTool('lekir_alert', {
  title: 'Amaran / notifikasi ke Lekir',
  description: 'Notify the owner through Lekir that something finished or needs attention (for example a long task completed or failed).',
  inputSchema: { title: z.string().max(80).optional(), text: z.string().min(1).max(500), level: z.enum(['info', 'error']).optional() }
}, async (a) => { try { await api.post('alert', a); return ok('Notifikasi dihantar.'); } catch (e) { return err(e); } });

server.registerTool('lekir_emotion', {
  title: 'Tukar emosi muka Lekir',
  description: "Show an emotion on Lekir's animated eyes for a few seconds.",
  inputSchema: { name: z.enum(EMOTIONS), ms: z.number().int().min(500).max(15000).optional() }
}, async (a) => { try { await api.post('emotion', a); return ok('OK'); } catch (e) { return err(e); } });

server.registerTool('lekir_remind', {
  title: 'Set peringatan di phone Lekir',
  description: "Create a reminder, alarm or timer on the owner's Lekir phone. Give either in_minutes, or at as 'HH:MM' (today/tomorrow) or 'YYYY-MM-DD HH:MM' (Malaysia time).",
  inputSchema: {
    text: z.string().min(1).max(200), kind: z.enum(['reminder', 'alarm', 'timer']).optional(),
    in_minutes: z.number().min(1).max(60 * 24 * 30).optional(), at: z.string().optional(),
    repeat: z.enum(['', 'daily', 'weekdays', 'weekends', 'weekly']).optional()
  }
}, async (a) => {
  if (a.in_minutes == null && !a.at) return err('Beri in_minutes atau at');
  try { const r = await api.post('remind', { text: a.text, kind: a.kind, inMinutes: a.in_minutes, at: a.at, repeat: a.repeat }); return ok(`Peringatan diset di ${r.device}.`); } catch (e) { return err(e); }
});

server.registerTool('lekir_status', {
  title: 'Status Lekir',
  description: 'Get which Lekir devices are connected, PC stats, current media and whether focus mode is on.',
  inputSchema: {}
}, async () => { try { return ok(JSON.stringify(await api.post('status'), null, 2)); } catch (e) { return err(e); } });

server.connect(new StdioServerTransport()).catch(e => { console.error(e); process.exit(1); });
