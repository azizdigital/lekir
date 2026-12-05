/* Lekir Hub · AI percuma untuk kerja hub bila Claude Code tiada (Gemini, kemudian Groq). Kunci disimpan di hub sahaja. */
'use strict';
async function gemini(key, prompt, model = 'gemini-2.5-flash') {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: [{ google_search: {} }], generationConfig: { thinkingConfig: { thinkingBudget: 0 } } })
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Gemini: ' + ((j.error && j.error.message) || r.status));
  return ((j.candidates || [])[0] || {}).content?.parts?.map(p => p.text || '').join('').trim() || '';
}
async function groq(key, prompt, model = 'llama-3.3-70b-versatile') {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.4 })
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Groq: ' + ((j.error && j.error.message) || r.status));
  return (j.choices && j.choices[0] && j.choices[0].message.content || '').trim();
}
/* cuba Claude Code dulu (jika diminta), kemudian Gemini, kemudian Groq */
async function think(prompt, { claude, getSecret, preferClaude = true } = {}) {
  const errs = [];
  if (preferClaude && claude) { try { return { text: (await claude.call(prompt, { tools: 'WebSearch,WebFetch', maxTurns: 8, timeout: 300000 })).text, via: 'claude' }; } catch (e) { errs.push(e.message); } }
  const gk = getSecret && getSecret('geminiKey');
  if (gk) { try { return { text: await gemini(gk, prompt), via: 'gemini' }; } catch (e) { errs.push(e.message); } }
  const qk = getSecret && getSecret('groqKey');
  if (qk) { try { return { text: await groq(qk, prompt), via: 'groq' }; } catch (e) { errs.push(e.message); } }
  throw new Error(errs.join(' · ') || 'Tiada AI tersedia di hub (pasang Claude Code atau isi kunci Gemini/Groq)');
}
module.exports = { gemini, groq, think };
