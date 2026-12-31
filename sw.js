// Made by pwa-kit/build.mjs: do not edit by hand. Run it again after adding, removing or renaming files.
// Online, the site always wins and the stored copy is refreshed. Offline, or when a page takes over 4 s, the stored copy opens.
const PREFIX = "back-to-1985-offline-", CACHE = PREFIX + "c6b8c461cf31";
const FILES = [
 "favicon.svg",
 "icons/180.png",
 "icons/192.png",
 "icons/512.png",
 "icons/mask.png",
 "./",
 "manifest.webmanifest",
 "pwa.js",
 "src/apps/calculator.js",
 "src/apps/calendar.js",
 "src/apps/cardfile.js",
 "src/apps/clock.js",
 "src/apps/executive.js",
 "src/apps/notepad.js",
 "src/apps/paint.js",
 "src/apps/registry.js",
 "src/apps/reversi.js",
 "src/apps/write.js",
 "src/bitmap.js",
 "src/doc.js",
 "src/font.js",
 "src/fs.js",
 "src/gfx.js",
 "src/main.js",
 "src/music.js",
 "src/richedit.js",
 "src/samples.js",
 "src/screens.js",
 "src/textedit.js",
 "src/texts.js",
 "src/tour.js",
 "src/ui.js",
 "src/wm.js",
 "vendor/cellframe/cellframe.css",
 "vendor/cellframe/cellframe.js",
 "vendor/cellframe/themes.css"
];
const ours = new Set(FILES.map((f) => new URL(f, self.registration.scope).href));
const stored = new Set(); // pages opened from the stored copy keep using it, so two versions never mix

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE)
  .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
  .then(() => self.skipWaiting())));

// Other projects share this address: only delete old copies of this one.
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((names) => Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n))))
  .then(() => self.clients.claim())));

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url), key = u.origin + u.pathname.replace(/index\.html$/, "");
  if (e.request.method === "GET" && ours.has(key)) e.respondWith(answer(e, key));
});

async function answer(e, key) {
  const cache = await caches.open(CACHE), copy = () => cache.match(key, { ignoreVary: true });
  if (stored.has(e.clientId)) { const r = await copy(); if (r) return r; }
  const net = fetch(e.request).then((r) => {
    if (r.status === 200) { const c = r.clone(); e.waitUntil(cache.put(key, c).catch(() => {})); }
    return r;
  });
  const page = e.request.mode === "navigate";
  try {
    return await (page ? Promise.race([net, new Promise((_, no) => setTimeout(no, 4000, new Error("slow")))]) : net);
  } catch (err) {
    const r = await copy();
    if (!r) return net;
    net.catch(() => {});
    if (page && e.resultingClientId) stored.add(e.resultingClientId);
    return r;
  }
}
