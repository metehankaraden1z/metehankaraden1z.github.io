/* Spend Elon Musk's Money. The things for sale and his net worth live in items.js. */
(() => {
  const $ = (id) => document.getElementById(id);
  const KEY = 'spend-elon-cart';
  const usd = (n) => '$' + n.toLocaleString('en-US');
  /* raise the number after replacing a photo, so browsers drop their old copy */
  const src = (it) => `img/${it.img}?v=2`;
  const ALL = SHELVES.flatMap((s) => s.items);
  const byId = new Map(ALL.map((it) => [it.id, it]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- state ---------- */
  let cart = {};
  const spent = () => ALL.reduce((sum, it) => sum + (cart[it.id] || 0) * it.price, 0);
  const left = () => NET_WORTH - spent();

  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const it of ALL) {
      const q = Math.floor(saved[it.id]);
      if (q > 0 && q * it.price <= left()) cart[it.id] = q;
    }
  } catch { /* no storage or bad data: start with an empty cart */ }

  /* never lets the balance go below zero: asking for too many buys as many as fit */
  function setQty(id, want) {
    const it = byId.get(id);
    const have = cart[id] || 0;
    const cap = have + Math.floor(left() / it.price);
    const q = Math.max(0, Math.min(Math.floor(want) || 0, cap));
    if (q) cart[id] = q; else delete cart[id];
    changed();
    return q;
  }

  function changed() {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* private mode */ }
    if (undo && Object.keys(cart).length) { undo = null; $('reset').textContent = 'Start over'; }
    draw();
  }

  /* ---------- build the shelves ---------- */
  const icon = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
  SHELVES.forEach((s, i) => {
    const sec = document.createElement('section');
    sec.className = `shelf wrap s${i + 1}`;
    sec.setAttribute('aria-labelledby', `shelf-${i + 1}`);
    sec.innerHTML = `<h2 class="signage" id="shelf-${i + 1}">${s.title}</h2><ul class="items">` + s.items.map((it) => `
      <li class="item" id="item-${it.id}" data-id="${it.id}">
        <div class="plate"><img src="${src(it)}" alt="${it.name}" loading="lazy" decoding="async"${it.scene ? ' class="scene"' : it.dark ? ' class="dark"' : ''}></div>
        <h3>${it.name}</h3>
        <p class="price num">${usd(it.price)}</p>
        <div class="buy" role="group" aria-label="How many: ${it.name}">
          <button type="button" class="less" aria-label="Sell one ${it.name}">${icon('M2 8h12')}</button>
          <input type="text" inputmode="numeric" autocomplete="off" value="0" aria-label="Quantity of ${it.name}">
          <button type="button" class="more" aria-label="Buy one ${it.name}">${icon('M2 8h12M8 2v12')}</button>
          <button type="button" class="max" aria-label="Buy as many as possible: ${it.name}">Max</button>
        </div>
      </li>`).join('') + '</ul>';
    $('shop').append(sec);
  });
  $('lineup').innerHTML = LINEUP.map((id) => byId.get(id)).map((it) => `
    <li><a href="#item-${it.id}"><span class="plate"><img src="${src(it)}" alt=""${it.scene ? ' class="scene"' : it.dark ? ' class="dark"' : ''}></span>
      <span class="lineup-name">${it.name}</span><span class="lineup-price num">${usd(it.price)}</span></a></li>`).join('');

  const cells = [...document.querySelectorAll('.item')].map((el) => ({
    el, it: byId.get(el.dataset.id), input: el.querySelector('input'),
    less: el.querySelector('.less'), more: el.querySelector('.more'), max: el.querySelector('.max'),
  }));

  /* ---------- buying ---------- */
  for (const c of cells) {
    const id = c.it.id;
    const step = (d) => setQty(id, (cart[id] || 0) + d);
    for (const [btn, d] of [[c.less, -1], [c.more, 1]]) {
      /* hold the button and it speeds up: 1, then 10, then 100 at a time */
      let timer = 0, held = false;
      const stop = () => clearTimeout(timer);
      btn.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        held = false;
        let n = 0;
        const run = () => {
          held = true; n++;
          step(d * (n > 50 ? 100 : n > 20 ? 10 : 1));
          if (!btn.disabled) timer = setTimeout(run, 70);
        };
        stop();
        timer = setTimeout(run, 420);
      });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, stop);
      btn.addEventListener('contextmenu', (e) => { if (held) e.preventDefault(); });
      btn.addEventListener('click', () => { if (held) held = false; else step(d); });
    }
    c.max.addEventListener('click', () => setQty(id, Number.MAX_SAFE_INTEGER));
    c.input.addEventListener('focus', () => { c.input.value = String(cart[id] || ''); c.input.select(); });
    c.input.addEventListener('input', () => {
      const digits = c.input.value.replace(/\D/g, '').slice(0, 15);
      const q = setQty(id, Number(digits));
      c.input.value = digits === '' ? '' : String(q);
    });
    c.input.addEventListener('blur', draw);
    c.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') c.input.blur();
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        c.input.value = String(step(e.key === 'ArrowUp' ? 1 : -1));
      }
    });
  }

  /* ---------- drawing ---------- */
  let shown = left(), raf = 0, liveTimer = 0;
  function rollBalance(to) {
    cancelAnimationFrame(raf);
    const from = shown, t0 = performance.now();
    if (calm.matches || document.hidden || from === to) { shown = to; $('balance').textContent = usd(to); return; }
    const tick = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 350));
      shown = p === 1 ? to : Math.round(from + (to - from) * (1 - (1 - p) ** 3));
      $('balance').textContent = usd(shown);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function pct(n) {
    const p = (n / NET_WORTH) * 100;
    if (p === 0) return '0%';
    if (p === 100) return '100%';
    if (p < 0.0001) return 'under 0.0001%';
    /* round down, so it never claims 100% while money is left */
    const d = p < 0.01 ? 4 : p < 1 ? 3 : 1;
    return (Math.floor(p * 10 ** d) / 10 ** d).toFixed(d) + '%';
  }

  function verdict(total, rest) {
    if (!total) return 'You have not bought anything yet. The water is $1.';
    if (!rest) return 'You spent every last dollar.';
    if (total < 1e6) return `You spent ${pct(total)} of his money. He won’t notice.`;
    return `You spent ${pct(total)} of his money. He still has ${usd(rest)}.`;
  }

  const bought = () => ALL.filter((it) => cart[it.id]).map((it) => ({ name: it.name, q: cart[it.id], price: it.price, sum: cart[it.id] * it.price }));
  const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  function draw() {
    const total = spent(), rest = NET_WORTH - total, lines = bought();
    rollBalance(rest);
    $('spent').textContent = total ? `${pct(total)} spent` : 'Nothing spent yet';
    for (const c of cells) {
      const q = cart[c.it.id] || 0, broke = rest < c.it.price;
      c.el.classList.toggle('has', q > 0);
      if (document.activeElement !== c.input) c.input.value = q.toLocaleString('en-US');
      c.less.disabled = !q;
      c.more.disabled = c.max.disabled = broke;
    }
    $('verdict').textContent = verdict(total, rest);
    $('save').disabled = $('print').disabled = !lines.length;
    $('reset').disabled = !lines.length && !undo;
    $('paper').innerHTML = `
      <header class="r-head"><img src="logo-ink.svg?v=2" alt="" width="40" height="40"><div><strong>Spend Elon Musk’s Money</strong><span>${today()}</span></div></header>
      ${lines.length
        ? `<ul>${lines.map((l) => `<li><b>${l.name}</b><b class="num">${usd(l.sum)}</b><small class="num">${l.q.toLocaleString('en-US')} at ${usd(l.price)}</small></li>`).join('')}</ul>`
        : '<p class="r-empty">Nothing here yet.</p>'}
      <dl class="num">
        <dt class="total">Total</dt><dd class="total">${usd(total)}</dd>
        <dt>Money before</dt><dd>${usd(NET_WORTH)}</dd>
        <dt>Money left</dt><dd>${usd(rest)}</dd>
        <dt>Share spent</dt><dd>${pct(total)}</dd>
      </dl>
      <footer class="r-foot"><span>Paid by Elon Musk. No refunds.</span></footer>`;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => { $('live').textContent = `${usd(rest)} left`; }, 700);
  }

  /* ---------- checkout ---------- */
  $('checkout').addEventListener('click', () => {
    const paper = $('paper');
    paper.classList.remove('printing');
    void paper.offsetWidth;
    paper.classList.add('printing');
  });
  $('paper').addEventListener('animationend', () => $('paper').classList.remove('printing'));
  $('print').addEventListener('click', () => window.print());

  let undo = null;
  $('reset').addEventListener('click', () => {
    if (undo) { cart = undo; undo = null; $('reset').textContent = 'Start over'; }
    else { undo = cart; cart = {}; $('reset').textContent = 'Undo'; }
    changed();
  });

  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  $('save').addEventListener('click', async () => {
    const btn = $('save');
    btn.disabled = true;
    try {
      const css = getComputedStyle(document.documentElement);
      const col = (n) => css.getPropertyValue(n).trim();
      const INK = col('--press'), SOFT = col('--paper-2'), RULE = col('--paper-rule'), PAPER = col('--paper');
      const [logo] = await Promise.all([load('logo-ink.svg?v=2'), document.fonts.ready]);
      const lines = bought(), total = spent();
      const W = 640, P = 40, ROW = 62, H = 130 + lines.length * ROW + 268;
      /* a very long cart still has to fit in one canvas */
      const S = Math.min(2, 15000 / H);
      const cv = document.createElement('canvas');
      cv.width = W * S; cv.height = H * S;
      const g = cv.getContext('2d');
      g.scale(S, S);
      g.fillStyle = PAPER;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H - 14);
      for (let i = 1; i <= 20; i++) g.lineTo(W - (i * W) / 20, i % 2 ? H : H - 14);
      g.closePath(); g.fill();
      const text = (s, x, y, size, weight, color, align = 'left', stretch = 'normal') => {
        g.font = `${weight} ${size}px Archivo, Arial, sans-serif`;
        if ('fontStretch' in g) g.fontStretch = stretch;
        g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y);
      };
      const rule = (y, h, c) => { g.fillStyle = c; g.fillRect(P, y, W - P * 2, h); };
      g.drawImage(logo, P, 38, 50, 50);
      text('SPEND ELON MUSK’S MONEY', P + 66, 62, 28, 900, INK, 'left', 'extra-condensed');
      text(today(), P + 66, 86, 16, 400, SOFT);
      let y = 108;
      rule(y, 3, INK);
      for (const l of lines) {
        text(l.name, P, y + 28, 18, 600, INK);
        text(usd(l.sum), W - P, y + 28, 18, 600, INK, 'right');
        text(`${l.q.toLocaleString('en-US')} at ${usd(l.price)}`, P, y + 50, 15, 400, SOFT);
        y += ROW;
        rule(y, 1, RULE);
      }
      y += 46;
      text('Total', P, y, 32, 900, INK, 'left', 'condensed');
      text(usd(total), W - P, y, 32, 900, INK, 'right', 'condensed');
      for (const [k, v] of [['Money before', usd(NET_WORTH)], ['Money left', usd(NET_WORTH - total)], ['Share spent', pct(total)]]) {
        y += 30;
        text(k, P, y, 17, 400, SOFT);
        text(v, W - P, y, 17, 400, INK, 'right');
      }
      y += 28;
      rule(y, 3, INK);
      text('Paid by Elon Musk. No refunds.', P, y + 36, 16, 400, SOFT);
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'elon-receipt.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch {
      $('verdict').textContent = 'The picture could not be made. Try Print instead, and pick “Save as PDF”.';
    } finally {
      btn.disabled = false;
    }
  });

  shown = left();
  draw();
})();
