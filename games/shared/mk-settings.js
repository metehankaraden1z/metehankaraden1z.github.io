/* MK Games shared settings: the skin (classic or arcade) and the music and sound volume.
   Loaded in <head> before anything else, so the skin is in place before the first paint.
   Every game reads the same saves whichever skin is on: the skin only changes how things are drawn. */
(function () {
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const level = v => { v = +v; return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.8; };
  const subs = [];
  const MK = window.MK = {
    skin: get('mk-skin', 'classic') === 'arcade' ? 'arcade' : 'classic',
    get arcade() { return this.skin === 'arcade'; },
    musicVol: level(get('mk-music-vol', 0.8)),
    sfxVol: level(get('mk-sfx-vol', 0.8)),
    get inApp() { return !!window.PrismNative; },
    setSkin(s) { MK.skin = s === 'arcade' ? 'arcade' : 'classic'; put('mk-skin', MK.skin); document.documentElement.dataset.skin = MK.skin; emit('skin'); },
    setVol(kind, v) { v = level(v); if (kind === 'music') { MK.musicVol = v; put('mk-music-vol', v); } else { MK.sfxVol = v; put('mk-sfx-vol', v); } emit(kind); },
    on(fn) { subs.push(fn); }
  };
  document.documentElement.dataset.skin = MK.skin;
  function emit(what) { subs.forEach(f => { try { f(what); } catch (e) {} }); syncSliders(); }
  function syncSliders() {
    document.querySelectorAll('input[data-vol]').forEach(i => {
      const v = Math.round((i.dataset.vol === 'music' ? MK.musicVol : MK.sfxVol) * 100);
      if (+i.value !== v) i.value = v; i.style.setProperty('--v', v + '%');
    });
  }
  // a slider: dragging it changes the level live; dragging up from silent also turns that channel back on
  function wire() {
    document.querySelectorAll('input[data-vol]').forEach(i => {
      i.addEventListener('input', () => {
        const kind = i.dataset.vol, row = i.closest('.mix-row'), tog = row && row.querySelector('[data-tog]');
        MK.setVol(kind, i.value / 100);
        if (+i.value > 0 && tog && tog.getAttribute('aria-pressed') === 'false') tog.click();
      });
    });
    syncSliders();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  // coming back to a page (Back button): pick up a skin or volume changed on another page
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    const s = get('mk-skin', 'classic') === 'arcade' ? 'arcade' : 'classic';
    if (s !== MK.skin) { location.reload(); return; }
    MK.musicVol = level(get('mk-music-vol', 0.8)); MK.sfxVol = level(get('mk-sfx-vol', 0.8)); emit('music');
  });
})();
