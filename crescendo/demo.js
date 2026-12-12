/* Crescendo web demo: the app runs unchanged, and this file answers its API calls from a recorded
   catalog in data/. Reading works; anything that would need an account shows the demo notice, except
   on the two open albums, where a visitor rates as a guest and the ratings stay in their browser. */
(() => {
  const DATA = new URL("data/", document.currentScript.src).href;
  const realFetch = window.fetch.bind(window);
  const cache = new Map();
  const file = (rel) => {
    if (!cache.has(rel)) cache.set(rel, realFetch(DATA + rel + "?v=4").then((r) => (r.ok ? r.json() : null)).catch(() => null));
    return cache.get(rel);
  };
  const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
  const NOT_IN_DEMO = "This page isn't part of the demo yet. Try an album from the home page or a search.";

  /* ---- the open albums: rated as a guest, saved in this browser only ---- */
  // Graduation and The Eminem Show (build.js puts the same two first on the home page)
  const OPEN = new Set(["d44c50ad-61fd-3fce-95fc-27024d7f1d30", "e9585ed4-d148-3711-bbee-55a97b58325a"]);
  const GUEST = { id: 0, username: "you", bio: "", created_at: 0 };
  const KEY = "crescendo-demo-ratings";
  const load = () => { try { return Object.assign({ songs: {}, albums: {} }, JSON.parse(localStorage.getItem(KEY))); } catch { return { songs: {}, albums: {} }; } };
  const store = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: ratings last for this page */ } };
  let saved = load();
  /** An average of `count` ratings with one more score of mine added to it. */
  const withMine = (avg, count, mine) => (mine ? { avg: ((avg || 0) * count + mine) / (count + 1), count: count + 1 } : { avg, count });
  async function openAlbum(id) {
    const d = JSON.parse(JSON.stringify(await file(`album/${id}.json`)));
    let rated = false;
    for (const t of d.tracks) {
      t.my = saved.songs[t.id] || null;
      if (t.my) { rated = true; Object.assign(t, withMine(t.avg, t.count, t.my)); }
    }
    const mine = saved.albums[id] || { score: null, review: "" };
    Object.assign(d.stats, withMine(d.stats.avg, d.stats.count, mine.score));
    if (mine.score) d.stats.distribution[mine.score - 1]++;
    if (rated) d.stats.track_raters++;
    if (mine.score && mine.review) d.reviews.unshift({ username: GUEST.username, score: mine.score, review: mine.review, updated_at: mine.at });
    d.mine = { score: mine.score, review: mine.review, listen_later: false };
    return d;
  }
  async function saveRating(kind, body) {
    const album = body.album;
    if (!OPEN.has(album) || (kind !== "song" && kind !== "album")) return null;
    const d = await file(`album/${album}.json`);
    const score = body.score || null;
    if (kind === "song") {
      const t = d.tracks.find((x) => x.id === body.song);
      if (!t) return null;
      if (score) saved.songs[t.id] = score; else delete saved.songs[t.id];
      store(saved);
      return withMine(t.avg, t.count, score);
    }
    if (score) saved.albums[album] = { score, review: (body.review || "").slice(0, 5000), at: Math.floor(Date.now() / 1000) };
    else delete saved.albums[album];
    store(saved);
    return withMine(d.stats.avg, d.stats.count, score);
  }
  window.crescendoDemo = { OPEN, GUEST };

  /* ---- search over the demo catalog ---- */
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const words = (s) => norm(s).split(" ").filter(Boolean);
  const matches = (q, text) => {
    const have = words(text);
    return words(q).every((w) => have.some((h) => h.startsWith(w)));
  };
  async function search(q) {
    const idx = (await file("index.json")) || { albums: [], artists: [] };
    const nq = norm(q);
    const albums = idx.albums
      .filter((a) => matches(q, `${a.title} ${a.artist}`))
      .sort((a, b) => (norm(b.title) === nq) - (norm(a.title) === nq) || (b.count || 0) - (a.count || 0) || (b.year || "").localeCompare(a.year || ""));
    // an artist also answers to the names on their album credits (MusicBrainz calls Kanye West "Ye")
    const artists = idx.artists.filter((a) => matches(q, `${a.name} ${a.also || ""}`));
    const named = artists.find((a) => nq.length >= 3 && [a.name, a.also].some((n) => n && norm(n).startsWith(nq)));
    return { albums, artists, named };
  }

  async function api(method, url, body) {
    const p = url.pathname, q = url.searchParams.get("q") || "";
    if (method === "PUT" && /^\/api\/ratings\/(song|album)$/.test(p)) {
      const res = await saveRating(p.slice(13), body || {});
      if (res) return reply(res);
    }
    if (method !== "GET") { window.crescendoDemoNotice(); return reply({ error: "This is a demo. Accounts and saving will be available soon." }, 403); }
    if (p === "/api/me") return reply({ user: null });
    if (p === "/api/config") return reply({ google_client_id: null, turnstile_sitekey: null });
    if (p === "/api/home" || p === "/api/people") return reply(await file(p.slice(5) + ".json"));
    let m;
    if (p === "/api/users/" + GUEST.username) { window.crescendoDemoNotice(); return reply({ error: "Your Taste DNA arrives with accounts, soon." }, 404); }
    if ((m = /^\/api\/users\/([^/]+)$/.exec(p))) {
      const d = await file(`users/${encodeURIComponent(decodeURIComponent(m[1]))}.json`);
      return d ? reply(d) : reply({ error: "No such listener in the demo." }, 404);
    }
    if ((m = /^\/api\/album\/([0-9a-f-]{36})$/.exec(p)) && OPEN.has(m[1])) return reply(await openAlbum(m[1]));
    if ((m = /^\/api\/album\/([0-9a-f-]{36})$/.exec(p))) {
      const d = await file(`album/${m[1]}.json`);
      return d ? reply(d) : reply({ error: NOT_IN_DEMO }, 404);
    }
    if ((m = /^\/api\/artist\/([0-9a-f-]{36})\/other$/.exec(p))) return reply((await file(`artist/${m[1]}.other.json`)) || { albums: [] });
    if ((m = /^\/api\/artist\/([0-9a-f-]{36})$/.exec(p))) {
      const d = await file(`artist/${m[1]}.json`);
      return d ? reply(d) : reply({ error: NOT_IN_DEMO }, 404);
    }
    if (p === "/api/search/local" || p === "/api/suggest" || p === "/api/search") {
      if (q.trim().length < 2) return reply(p === "/api/search" ? { results: [] } : { albums: [], artists: [] });
      const { albums, artists, named } = await search(q);
      if (p === "/api/search/local") return reply({ albums, artists });
      if (p === "/api/suggest") return reply({ albums: albums.slice(0, 6), artists: artists.slice(0, 4) });
      if (url.searchParams.get("type") === "artist") return reply({ results: artists });
      const out = { results: albums };
      const page = named && (await file(`artist/${named.id}.json`));
      if (page && page.albums.length) {
        const ids = new Set(page.albums.map((a) => a.id));
        Object.assign(out, { results: albums.filter((a) => !ids.has(a.id)), artist: named, artist_albums: page.albums, albums_first: false });
      }
      return reply(out);
    }
    return reply({ error: NOT_IN_DEMO }, 404);
  }

  window.fetch = (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    // the app asks for "/api/..." from the site root: answer those here, wherever the demo is served
    if (url.origin === location.origin && url.pathname.startsWith("/api/")) return api((init.method || "GET").toUpperCase(), url, init.body ? JSON.parse(init.body) : null);
    return realFetch(input, init);
  };
})();
