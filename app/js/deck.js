/* Lekir · stream deck: butang dari Hub PC (atau set asas bila tiada PC), boleh ditekan atau dipanggil dengan suara. */
(function () {
  'use strict';
  const L = window.L;
  const ICONS = {
    mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
    micoff: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16',
    camera: 'M3 7h4l2-3h6l2 3h4v12H3zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    voldown: 'M4 9h4l5-4v14l-5-4H4zM17 12h4', volup: 'M4 9h4l5-4v14l-5-4H4zM17 12h4M19 10v4', mute: 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6',
    play: 'M6 5v14l8-7zM16 5v14M20 5v14', next: 'M5 5v14l9-7zM17 5v14', prev: 'M19 5v14l-9-7zM7 5v14',
    scene: 'M3 5h18v14H3zM3 9h18', record: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z', stream: 'M5 12a7 7 0 0 1 14 0M8 12a4 4 0 0 1 8 0M12 12h.01',
    screenshot: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 12h6', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
    code: 'M8 8l-4 4 4 4M16 8l4 4-4 4M13 6l-2 12', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    focus: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3', timer: 'M12 8v5l3 2M9 2h6M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
    translate: 'M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c0 4-3 7-6 8M13 20l4-9 4 9M14.5 17h5', transcript: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
    folder: 'M3 6h6l2 2h10v11H3z', power: 'M12 3v8M6.5 6.5a8 8 0 1 0 11 0', app: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    text: 'M4 6h16M4 12h10M4 18h7', more: 'M5 12h.01M12 12h.01M19 12h.01'
  };
  const LOCAL_DECK = { pages: [{ id: 'lekir', name: 'Lekir', buttons: [
    { id: 'lekir:pomodoro', label: 'Pomodoro 25', icon: 'timer' },
    { id: 'lekir:timer5', label: 'Timer 5 minit', icon: 'timer' },
    { id: 'lekir:translate', label: 'Terjemah', icon: 'translate' },
    { id: 'lekir:meeting', label: 'Rakam mesyuarat', icon: 'transcript' },
    { id: 'lekir:apps', label: 'App saya', icon: 'app' },
    { id: 'lekir:look', label: 'Ini apa?', icon: 'camera' },
    { id: 'lekir:clock', label: 'Jam & solat', icon: 'timer' },
    { id: 'lekir:style', label: 'Tukar gaya', icon: 'scene' }
  ] }] };

  const D = L.deck = {
    icons: ICONS,
    data() {
      const hub = L.link.connected && L.link.deck && L.link.deck.pages ? L.link.deck : null;
      if (!hub) return LOCAL_DECK;
      return { pages: hub.pages.concat(LOCAL_DECK.pages) };
    },
    all() { return D.data().pages.flatMap(p => p.buttons); },
    names() { return D.all().map(b => b.label); },
    match(text) {
      const q = L.normalize(text).replace(/^(tolong|please|lekir)\s+/, '');
      if (q.split(' ').length > 6) return null;
      return D.all().find(b => L.normalize(b.label) === q || (b.say || []).some(s => L.normalize(s) === q)) || null;
    },
    async press(b) {
      if (!b) return { ok: false };
      L.sound.chirp('tap');
      if (b.id.startsWith('lekir:')) return local(b.id.slice(6));
      if (!L.link.connected) { L.ui.toast('Hub PC tidak bersambung'); return { ok: false, error: 'hub' }; }
      try { const r = await L.link.request('deck', { id: b.id }, 20000); if (r.text) L.ui.toast(r.text); return { ok: true, result: r.text || 'done' }; }
      catch (e) { L.ui.toast(e.friendly || 'Gagal'); return { ok: false, error: e.friendly || e.message }; }
    },
    pressByName(name) {
      const q = L.normalize(name);
      const b = D.all().find(x => L.normalize(x.label) === q) || D.all().find(x => L.normalize(x.label).includes(q) || q.includes(L.normalize(x.label)));
      return b ? D.press(b) : { ok: false, error: 'Butang tidak dijumpai. Ada: ' + D.names().join(', ') };
    }
  };
  function local(id) {
    switch (id) {
      case 'pomodoro': L.tasks.pomodoroStart(25, 5, 4); L.ui.show('clock'); return { ok: true };
      case 'timer5': L.tasks.add('timer', { text: 'Timer 5 minit', inMinutes: 5 }); L.ui.toast('Timer 5 minit bermula'); return { ok: true };
      case 'translate': L.ui.show('translate'); return { ok: true };
      case 'meeting': L.ui.show('meeting'); return { ok: true };
      case 'apps': L.ui.show('apps'); return { ok: true };
      case 'clock': L.ui.show('clock'); return { ok: true };
      case 'look': L.app.ask('Lekir, ini apa?', 'voice'); return { ok: true };
      case 'style': { const order = ['minimal', 'hud', 'pixel']; L.S.look = order[(order.indexOf(L.S.look) + 1) % 3]; L.save(); L.ui.applyLook(); return { ok: true }; }
    }
    return { ok: false };
  }
})();
