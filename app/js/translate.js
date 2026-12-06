/* Lekir · terjemah langsung: BM, English, Mandarin, Tamil, Arab. Online guna Gemini, offline guna ML Kit (APK). */
(function () {
  'use strict';
  const L = window.L;
  const LANGS = { ms: 'Bahasa Melayu', en: 'English', zh: '中文 Mandarin', ta: 'தமிழ் Tamil', ar: 'العربية Arab' };
  const NAME_EN = { ms: 'Malaysian Malay', en: 'English', zh: 'Mandarin Chinese (simplified)', ta: 'Tamil', ar: 'Arabic' };

  /* thinkingBudget hanya untuk model 2.5 Flash (model lain menolak medan itu) */
  const think = () => /2\.5-flash/.test(L.S.geminiModel || '') ? { thinkingConfig: { thinkingBudget: 0 } } : {};
  const TR = L.translate = {
    LANGS,
    offlineAvailable: () => !!(L.native && L.native.translate),
    async text(text, from, to) {
      if (L.online() && L.S.geminiKey) {
        try {
          const sys = `You are a translator. Translate from ${NAME_EN[from]} to ${NAME_EN[to]}. Reply ONLY with JSON: {"t":"translation","r":"romanization or empty"}. Romanization: pinyin for Mandarin, simple Latin for Tamil and Arabic; empty for Malay and English.`;
          const res = await L.http(`https://generativelanguage.googleapis.com/v1beta/models/${L.S.geminiModel}:generateContent`, {
            method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': L.S.geminiKey }, timeout: 20000,
            body: { systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text }] }], generationConfig: Object.assign({ responseMimeType: 'application/json', temperature: 0.2 }, think()) }
          });
          if (!res.ok) throw new Error('gemini ' + res.status);
          const d = await res.json(); L.usage('gemini');
          const raw = d.candidates[0].content.parts.map(p => p.text || '').join('');
          const j = JSON.parse(raw);
          return { text: j.t, roman: j.r || '', via: 'online' };
        } catch (e) { /* jatuh ke offline */ }
      }
      if (TR.offlineAvailable()) {
        const r = await L.nativeCall('translate', [text, from, to], 60000);
        return { text: typeof r === 'string' ? r : r.text, roman: '', via: 'offline' };
      }
      throw new Error(L.t(L.online() ? (L.S.geminiKey ? 'Gagal terjemah' : 'Tiada kunci Gemini untuk terjemah online') : 'Terjemah offline perlukan APK Lekir'));
    },
    async downloadModels(list = ['ms', 'en', 'zh', 'ta', 'ar']) {
      if (!TR.offlineAvailable()) throw new Error('APK sahaja');
      const out = {};
      for (const l of list) { try { await L.nativeCall('translateModel', [l], 600000); out[l] = true; } catch (e) { out[l] = false; } }
      return out;
    },
    /* dengar satu ayat dalam bahasa `from` */
    listen(from) {
      return new Promise((resolve) => {
        let last = '';
        L.stt.start({
          lang: L.langTag(from), purpose: 'command', preferOffline: !L.online(),
          onPartial: (t) => { last = t; L.emit('trPartial', t); },
          onEnd: (t) => resolve((t || last || '').trim()),
          onCancel: () => resolve(''),   // dihentikan (azan, peringatan, butang lain): jangan tergantung
          onError: () => {}
        });
      });
    },
    async camera(to) {
      const img = await L.camera.snapshot({ owner: 'translate', hint: 'Halakan kamera ke tulisan, kemudian tekan butang bulat' }); if (!img) throw new Error('Gambar tidak diambil');
      if (!L.online() || !L.S.geminiKey) throw new Error('Terjemah dari kamera perlukan internet');
      const res = await L.http(`https://generativelanguage.googleapis.com/v1beta/models/${L.S.geminiModel}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': L.S.geminiKey }, timeout: 30000,
        body: { contents: [{ role: 'user', parts: [{ text: `Read all text in this image and translate it to ${NAME_EN[to]}. Reply with only the translation.` }, { inline_data: { mime_type: 'image/jpeg', data: img } }] }], generationConfig: think() }
      });
      if (!res.ok) throw new Error(L.t('Gagal terjemah') + ` (${res.status})`);
      const d = await res.json(); L.usage('gemini');
      if (!d.candidates || !d.candidates[0] || !d.candidates[0].content) throw new Error(L.t('Gagal terjemah'));
      return d.candidates[0].content.parts.map(p => p.text || '').join('').trim();
    }
  };
})();
