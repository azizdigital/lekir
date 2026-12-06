/* Lekir · bank soal jawab offline (±250). Dijawab terus dalam phone, tanpa internet dan tanpa AI.
   Data dalam js/qa/*.js menggunakan L.qa.add(kategori, [ [emosi, 'corak1|corak2', [jawapan BM], [jawapan EN]], ... ]).
   Templat dalam jawapan: {name} {bot} {time} {date} {day} {greet} {prayer} {count} */
(function () {
  'use strict';
  const L = window.L;
  const entries = [];
  const lastPick = {};

  /* singkatan & slang biasa -> bentuk standard */
  const SLANG = {
    x: 'tak', tk: 'tak', tak: 'tak', tidak: 'tak', nk: 'nak', hendak: 'nak', mau: 'nak', mahu: 'nak', ko: 'kau', kamu: 'kau', awak: 'kau', engkau: 'kau', hang: 'kau', you: 'kau', u: 'kau',
    aku: 'saya', sy: 'saya', i: 'saya', me: 'saya', gua: 'saya', camne: 'macam mana', cemana: 'macam mana', mcm: 'macam', mcmana: 'macam mana', bgaimana: 'bagaimana',
    apakhabar: 'apa khabar', apa2: 'apa apa', knp: 'kenapa', napa: 'kenapa', apsal: 'kenapa', asal: 'kenapa', sbb: 'sebab', dh: 'dah', sudah: 'dah', da: 'dah', blh: 'boleh', bole: 'boleh',
    leh: 'boleh', jgn: 'jangan', tgk: 'tengok', lihat: 'tengok', utk: 'untuk', dgn: 'dengan', yg: 'yang', org: 'orang', ni: 'ini', tu: 'itu', tau: 'tahu', ckp: 'cakap', bgtau: 'beritahu', bagitahu: 'beritahu',
    ur: 'your', r: 'are', ya: 'ya', yer: 'ya', ye: 'ya', thx: 'thanks', tq: 'terima kasih', tqvm: 'terima kasih', ty: 'thanks', pls: 'please', plz: 'please', luv: 'love', wht: 'what', whats: 'what is', "what's": 'what is',
    im: 'i am', "i'm": 'i am', dont: 'do not', "don't": 'do not', cant: 'can not', "can't": 'can not', ok: 'okay', okey: 'okay', oke: 'okay'
  };
  /* perkataan yang tidak membawa makna (diabaikan semasa padanan) */
  const STOP = new Set(['lekir', 'hey', 'hei', 'eh', 'weh', 'oi', 'oii', 'tolong', 'please', 'boleh', 'kah', 'ke', 'la', 'lah', 'pun', 'pon', 'je', 'jer', 'saja', 'sikit', 'the', 'a', 'an', 'is', 'are', 'to', 'do', 'does', 'can', 'kau', 'saya', 'ini', 'itu', 'yang', 'and', 'dan', 'of', 'di', 'tu', 'ni', 'me', 'my', 'your', 'i', 'am', 'what', 'apa', 'ada', 'gila', 'sangat', 'sgt', 'betul', 'sungguh', 'kot', 'kan', 'tau', 'tahu', 'nak', 'dah', 'lagi', 'kat', 'dalam', 'so', 'really', 'very', 'just', 'pls', 'ah', 'oh', 'wei']);
  const EN_HINT = new Set(['what', 'how', 'who', 'why', 'where', 'when', 'which', 'is', 'are', 'was', 'were', 'you', 'your', 'the', 'a', 'an', 'do', 'does', 'did', 'can', 'could', 'would', 'should', 'will', 'tell', 'me', 'i', 'am', 'my', 'we', 'our', 'it', 'this', 'that', 'in', 'on', 'of', 'to', 'for', 'with', 'from', 'many', 'much', 'there', 'good', 'morning', 'night', 'thanks', 'thank', 'hello', 'hi', 'love', 'bored', 'sad', 'happy', 'tired', 'joke', 'favorite', 'favourite', 'name', 'old', 'please', 'set', 'remind', 'about', 'some', 'something', 'so', 'very', 'not', 'and', 'or', 'be', 'get', 'make', 'made', 'know', 'like', 'want']);
  const MS_HINT = new Set(['apa', 'saya', 'aku', 'tak', 'tidak', 'nak', 'boleh', 'macam', 'camne', 'siapa', 'mana', 'bila', 'kenapa', 'berapa', 'awak', 'kau', 'khabar', 'terima', 'kasih', 'cara', 'tolong', 'selamat', 'ni', 'tu', 'la', 'lah', 'dan', 'yang', 'ini', 'itu', 'dengan', 'untuk', 'ada', 'dah', 'sudah', 'nya', 'ke', 'di', 'dalam', 'buat', 'bagi', 'kita', 'jom', 'hari', 'sikit', 'sangat', 'gila', 'je', 'pun', 'pon', 'tu', 'kat', 'dia', 'mereka', 'lagi', 'baru', 'sedih', 'bosan', 'penat', 'lapar']);

  function norm(s) {
    let t = String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[“”"'`’]/g, "'").replace(/[^a-z0-9\u0600-\u06ff\u4e00-\u9fff' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const botName = L.normalize ? L.normalize(L.S.botName || 'lekir') : 'lekir';
    t = t.split(' ').map(w => w === botName ? 'lekir' : (SLANG[w] || w)).join(' ');
    t = t.replace(/(.)\1{2,}/g, '$1$1');                    // "haiiii" -> "haii"
    t = t.replace(/\b(hari ini|hari ni|harini|today|right now)\b/g, ' ');   // tidak mengubah maksud soalan offline
    return t.replace(/\s+/g, ' ').trim();
  }
  const toks = s => s.split(' ').filter(w => w && !STOP.has(w));
  function grams(s) { const g = new Map(), p = ` ${s} `; for (let i = 0; i < p.length - 2; i++) { const k = p.slice(i, i + 3); g.set(k, (g.get(k) || 0) + 1); } return g; }
  function cos(a, b) { let dot = 0, na = 0, nb = 0; for (const [k, v] of a) { na += v * v; if (b.has(k)) dot += v * b.get(k); } for (const v of b.values()) nb += v * v; return na && nb ? dot / Math.sqrt(na * nb) : 0; }
  function stem(w) { return w.replace(/^(ber|mem|men|meng|pen|peng|di|ter|se)(?=\w{3,})/, '').replace(/(kan|nya|lah|kah|ing|ed|es|s)$/, ''); }

  /* kata soalan/pengisi: tidak dikira sebagai 'topik' bila tiada dalam corak */
  const GENERIC = new Set(['macam', 'mana', 'bagaimana', 'kenapa', 'siapa', 'bila', 'berapa', 'mengapa', 'how', 'why', 'who', 'when', 'where', 'which', 'tak', 'not', 'belum', 'sudah', 'dengan', 'untuk', 'pada', 'sekarang', 'now', 'today', 'okay', 'ya', 'yes', 'no', 'hai', 'hi', 'hello', 'tell', 'beritahu', 'bagi', 'give', 'about', 'pasal', 'tentang', 'banyak', 'sikit', 'sangat', 'much', 'many', 'kawan', 'bro', 'boss', 'bos', 'abang', 'kak', 'tuan', 'cik']);
  /* strict (ada internet, AI boleh jawab): tolak padanan yang abaikan kata topik soalan. Tanpa internet: longgar seperti dulu */
  function score(qn, qt, qg, p, strict) {
    if (qn === p.n) return 1;
    const sc = score0(qn, qt, qg, p);
    if (!strict) return sc;
    /* soalan ada kata topik (contoh "cuaca", "pc") yang tiada dalam corak, dan corak tak dipenuhi sepenuhnya:
       ini soalan lain (dulu "cuaca macam mana" dijawab "saya okay, awak macam mana") */
    const ps = new Set(p.t.map(stem)), qs = new Set(qt.map(stem));
    const topic = [...qs].filter(w => !ps.has(w) && !GENERIC.has(w) && w.length >= 3);
    let inter = 0; for (const w of ps) if (qs.has(w)) inter++;
    const content = [...ps].filter(w => !GENERIC.has(w));   // corak seperti "macam mana kau" tiada kata topik langsung
    if (topic.length && (inter < ps.size || !content.length)) return sc * 0.55;
    if (topic.length) return sc * (topic.length >= 2 ? 0.8 : 0.88);
    return sc;
  }
  function score0(qn, qt, qg, p) {
    const pt = p.t;
    if (!pt.length || !qt.length) return cos(qg, p.g) * 0.9;
    const qs = new Set(qt.map(stem)), ps = new Set(pt.map(stem));
    let inter = 0; for (const w of ps) if (qs.has(w)) inter++;
    const dice = 2 * inter / (qs.size + ps.size);
    const cover = ps.size >= 2 ? inter / ps.size : inter / Math.max(ps.size, qs.size);   // semua kata penting corak ada dalam soalan?
    const uncovered = (qs.size - [...qs].filter(w => ps.has(w)).length) / qs.size;   // kata dalam soalan yang tiada dalam corak
    return Math.max(0, (0.45 * dice + 0.25 * cover + 0.3 * cos(qg, p.g)) * (1 - 0.45 * uncovered));
  }

  function isEnglish(raw) {
    let en = 0, ms = 0;
    raw.split(' ').forEach(x => { if (EN_HINT.has(x)) en++; if (MS_HINT.has(x)) ms++; });
    return en > ms;
  }

  function fill(text) {
    const now = new Date(), h = now.getHours(), en = L.S.uiLang === 'en';
    const greet = en ? (h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening') : (h < 12 ? 'pagi' : h < 15 ? 'tengah hari' : h < 19 ? 'petang' : 'malam');
    let prayer = '';
    try { const n = L.prayer && L.prayer.ready && L.prayer.next(); if (n) prayer = `${n.name} ${L.fmtTime12(new Date(n.at))}`; } catch (e) {}
    return text
      .replace(/\{name\}/g, (L.S.userName || '').trim() || (en ? 'friend' : 'kawan'))
      .replace(/\{bot\}/g, L.S.botName || 'Lekir')
      .replace(/\{time\}/g, L.fmtTime12 ? L.fmtTime12(now) : now.toLocaleTimeString())
      .replace(/\{date\}/g, L.fmtDate ? L.fmtDate(now) : now.toLocaleDateString())
      .replace(/\{day\}/g, now.toLocaleDateString(en ? 'en-MY' : 'ms-MY', { weekday: 'long' }))
      .replace(/\{greet\}/g, greet)
      .replace(/\{prayer\}/g, prayer || (en ? 'the next prayer (check the clock screen)' : 'waktu seterusnya (tengok skrin jam)'))
      .replace(/\{count\}/g, String(entries.length))
      .replace(/\{version\}/g, L.version || '');
  }

  const Q = L.qa = {
    add(cat, list) {
      for (const [emotion, pats, ms, en, flags] of list) {
        const p = String(pats).split('|').map(x => x.trim()).filter(Boolean).map(x => { const n = norm(x); return { n, t: toks(n), g: grams(n) }; });
        const EMO = { calm: 'neutral', proud: 'happy', angry: 'annoyed' };
        entries.push({ id: cat + entries.length, cat, emotion: EMO[emotion] || emotion || 'happy', pats: p, ms: ms || [], en: en && en.length ? en : ms || [], offline: !!(flags && flags.offline) });
      }
    },
    count: () => entries.length,
    entries: () => entries.slice(),
    /* -> {text, emotion, score, id} atau null */
    match(question, opts = {}) {
      const qn = norm(question);
      const raw = String(question || '').toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!qn || qn.length > 160) return null;
      const qt = toks(qn), qg = grams(qn);
      if (qt.length > 12) return null;                        // permintaan panjang -> biar AI
      let best = null, bestS = 0;
      for (const e of entries) if (!(opts.online && e.offline)) for (const p of e.pats) {   // offline: jawapan 'bila ada internet, tanya…' hanya bila tiada internet
        const s = score(qn, qt, qg, p, !!opts.online); if (s > bestS) { bestS = s; best = e; } }
      const min = opts.min || 0.62;
      if (!best || bestS < min) return opts.debug ? { score: bestS, id: best && best.id, miss: true } : null;
      const en = L.S.uiLang === 'en' ? !raw.split(' ').some(x => MS_HINT.has(x)) || isEnglish(raw) : isEnglish(raw);
      const pool = en ? best.en : best.ms;
      let i = Math.floor(Math.random() * pool.length);
      if (pool.length > 1 && lastPick[best.id] === i) i = (i + 1) % pool.length;
      lastPick[best.id] = i;
      const pick = pool[i];
      const text = fill(typeof pick === 'function' ? pick() : pick);
      return { text, emotion: best.emotion, score: Math.round(bestS * 100) / 100, id: best.id, lang: en ? 'en' : 'ms', offline: true };
    },
    norm
  };
})();
