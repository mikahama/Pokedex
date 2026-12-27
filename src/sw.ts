/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { precacheAndRoute, cleanupOutdatedCaches, matchPrecache } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkOnly } from 'workbox-strategies';

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

const ARTWORK_CACHE = 'pokedex-artwork-v1';

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

precacheAndRoute(self.__WB_MANIFEST);

// Never cache API calls or live dex.json in SW
registerRoute(
  ({ url }) => url.pathname.endsWith('/api.php') || url.pathname.endsWith('/dex.json'),
  new NetworkOnly()
);

// Cache-first for bundled local artwork WebP files
registerRoute(
  ({ url }) => /\/artwork\/[^/]+\.webp$/.test(url.pathname),
  new CacheFirst({
    cacheName: ARTWORK_CACHE,
  })
);

// App shell fallback for SPA navigations offline
registerRoute(
  ({ request }) => request.mode === 'navigate',
  async () => {
    const cached = (await matchPrecache('index.html')) || (await matchPrecache('./index.html'));
    if (cached) return cached;
    return fetch('./index.html');
  }
);

let warming = false;

async function countCachedArtwork(): Promise<number> {
  const cache = await caches.open(ARTWORK_CACHE);
  const keys = await cache.keys();
  return keys.length;
}

async function broadcast(msg: Record<string, unknown>) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) {
    client.postMessage(msg);
  }
}

async function warmArtworkCache(forceReport = false) {
  if (warming) {
    if (forceReport) {
      const cached = await countCachedArtwork();
      await broadcast({ type: 'ARTWORK_PROGRESS', cached, total: 0, warming: true });
    }
    return;
  }

  warming = true;
  try {
    const manifestRes = await fetch('./data/artwork-manifest.json');
    if (!manifestRes.ok) {
      warming = false;
      return;
    }
    const manifest = (await manifestRes.json()) as { files: string[] };
    const files = manifest.files || [];
    const total = files.length;
    const cache = await caches.open(ARTWORK_CACHE);

    const existingKeys = await cache.keys();
    const existingSet = new Set(existingKeys.map((r) => new URL(r.url).pathname));

    const baseUrl = new URL('./artwork/', self.registration.scope);
    const missing = files.filter((f) => {
      const fullPath = new URL(f, baseUrl).pathname;
      return !existingSet.has(fullPath);
    });

    let cached = total - missing.length;
    await broadcast({ type: 'ARTWORK_PROGRESS', cached, total, warming: missing.length > 0 });

    const BATCH = 12;
    for (let i = 0; i < missing.length; i += BATCH) {
      const slice = missing.slice(i, i + BATCH);
      await Promise.all(
        slice.map(async (file) => {
          const url = new URL(file, baseUrl).toString();
          try {
            const res = await fetch(url);
            if (res.ok) {
              await cache.put(url, res);
              cached++;
            }
          } catch {
            // Skip transiently failed image; can retry later or on demand
          }
        })
      );
      if (i % (BATCH * 4) === 0 || i + BATCH >= missing.length) {
        await broadcast({ type: 'ARTWORK_PROGRESS', cached, total, warming: i + BATCH < missing.length });
      }
    }

    await broadcast({ type: 'ARTWORK_PROGRESS', cached, total, warming: false });
  } finally {
    warming = false;
  }
}

self.addEventListener('message', (event) => {
  const data = event.data as { type?: string } | undefined;
  if (!data?.type) return;

  if (data.type === 'WARM_ARTWORK') {
    event.waitUntil(warmArtworkCache(true));
  } else if (data.type === 'GET_ARTWORK_STATUS') {
    event.waitUntil(
      (async () => {
        const cached = await countCachedArtwork();
        let total = 0;
        try {
          const manifestRes = await fetch('./data/artwork-manifest.json');
          if (manifestRes.ok) {
            const manifest = (await manifestRes.json()) as { count?: number; files?: string[] };
            total = manifest.count ?? manifest.files?.length ?? 0;
          }
        } catch {
          // ignore
        }
        await broadcast({ type: 'ARTWORK_PROGRESS', cached, total, warming });
      })()
    );
  }
});
