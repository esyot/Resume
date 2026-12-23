/* Service worker: makes repeat visits near-instant and keeps the site working offline.
   - HTML, CSS, JS (files you edit): network first, cached copy if offline, so edits show at once.
   - Images, the 3D model, fonts, three.js from the CDN (rarely change): cache first.
   Bump VERSION after replacing an image or the model under the same file name. */
const SITE = "reinhard"; // keeps this site's caches apart from other resumes built on the same template
const VERSION = "v11";
const STATIC = `${SITE}-static-${VERSION}`;
const RUNTIME = `${SITE}-runtime-${VERSION}`;

const SHELL = [
  "./",
  "index.html",
  "css/tokens.css",
  "css/base.css",
  "css/style.css",
  "js/ui.js",
  "js/scene.js",
  "js/props.js",
  "js/body.js",
  "assets/logo/favicon.svg?v=reinhard4",
  "manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC && k !== RUNTIME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const CACHE_FIRST_HOSTS = ["cdn.jsdelivr.net", "fonts.gstatic.com"];
const isAsset = (url) =>
  url.origin === location.origin && /\.(avif|webp|png|jpe?g|svg|glb|pdf|woff2?)$/i.test(url.pathname);

async function cacheFirst(req) {
  const cache = await caches.open(RUNTIME);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") cache.put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(STATIC);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = (await cache.match(req)) || (req.mode === "navigate" && (await cache.match("index.html")));
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("range")) return; // let range requests pass straight through
  const url = new URL(req.url);

  if (CACHE_FIRST_HOSTS.includes(url.hostname) || isAsset(url)) {
    event.respondWith(cacheFirst(req));
  } else if (url.origin === location.origin || url.hostname === "fonts.googleapis.com") {
    event.respondWith(networkFirst(req));
  }
  // everything else (other sites) goes to the network untouched
});
