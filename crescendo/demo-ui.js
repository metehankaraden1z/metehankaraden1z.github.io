/* Crescendo web demo: loaded after app.js. Everything that needs an account (joining, logging in,
   rating, reviews, following, listen later) opens the demo notice instead of the sign-in window,
   except rating the two open albums, where the visitor rates as a guest. */
(() => {
  const { OPEN, GUEST } = window.crescendoDemo;
  const TRY = `<a href="#/album/d44c50ad-61fd-3fce-95fc-27024d7f1d30">Graduation</a> and
    <a href="#/album/e9585ed4-d148-3711-bbee-55a97b58325a">The Eminem Show</a>`;

  function crescendoDemoNotice() {
    sessionStorage.removeItem("pendingRating");
    const m = openModal(`
      <h2>This is a demo</h2>
      <p class="lede">You're trying the demo version of Crescendo. Creating an account, rating songs and writing
        reviews will be available soon.</p>
      <p class="demo-note">Until then, you can rate ${TRY} track by track. Your ratings stay in this browser.</p>
      <button class="btn btn-gold btn-lg btn-block" type="button" data-demo-ok>Keep exploring</button>
      <a class="demo-home" href="https://metehankaradeniz.com/">Back to metehankaradeniz.com</a>
    `);
    m.querySelector("[data-demo-ok]").addEventListener("click", closeModal);
    m.querySelectorAll(".demo-note a").forEach((a) => a.addEventListener("click", closeModal));
  }
  window.crescendoDemoNotice = crescendoDemoNotice;
  // app.js calls openAuth() from every place that needs an account
  window.openAuth = crescendoDemoNotice;

  // On an open album the app sees a guest, so its own rating flow runs. The top bar always sees
  // the real state (nobody signed in), so it keeps offering "Join free".
  let me = state.me, inBar = false;
  const onOpenAlbum = () => {
    const m = /^#\/album\/([0-9a-f-]{36})/.exec(location.hash);
    return !!m && OPEN.has(m[1]);
  };
  Object.defineProperty(state, "me", {
    get: () => (me == null && !inBar && onOpenAlbum() ? GUEST : me),
    set: (v) => { me = v; },
    configurable: true,
  });
  const topbar = renderTopbar;
  window.renderTopbar = function (...args) {
    inBar = true;
    try { return topbar.apply(this, args); } finally { inBar = false; }
  };

  const bar = document.createElement("div");
  bar.className = "demo-bar";
  bar.innerHTML = `<span><b>Demo version.</b> Rate ${TRY}. Accounts and the rest are coming soon.</span>
    <a href="https://metehankaradeniz.com/">metehankaradeniz.com</a>`;
  document.body.prepend(bar);
})();
