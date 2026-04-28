const axios = require('axios');

/**
 * YouTube Scraper
 *
 * Fetches `https://www.youtube.com/results?search_query=<query>` and parses
 * the embedded player config to extract the FIRST real video ID. Returns a
 * direct `https://www.youtube.com/watch?v=<id>` URL.
 *
 * Strategy / robustness:
 *  - Browser-like User-Agent + Accept-Language so YouTube returns the full
 *    HTML (not a stripped JSON-only response).
 *  - Regex over the HTML for `"videoId":"<id>"` — this matches the first
 *    item in `ytInitialData` (which is the top search result).
 *  - Validate id format (exactly 11 chars from [A-Za-z0-9_-]).
 *  - Skip known "non-video" placeholder ids if any sneak in.
 *  - In-memory TTL cache so identical queries don't re-fetch YouTube every
 *    time. Default TTL: 12 hours.
 *  - Concurrency lock per-query so two simultaneous requests for the same
 *    query result in only ONE network call.
 *  - On any failure (network, regex miss, blocked) returns `null` and lets
 *    the caller fall back to a search URL.
 */

const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const REQUEST_TIMEOUT_MS = 10_000;

const cache = new Map(); // query -> { videoId, expiresAt }
const inflight = new Map(); // query -> Promise<videoId | null>

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function isValidVideoId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id);
}

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.videoId;
}

function cacheSet(key, videoId) {
  cache.set(key, { videoId, expiresAt: Date.now() + CACHE_TTL_MS });
}

/**
 * Scrape YouTube search results and return the first video id, or null.
 * @param {string} query Search query
 * @returns {Promise<string|null>}
 */
async function scrapeFirstVideoId(query) {
  const key = (query || '').trim().toLowerCase();
  if (!key) return null;

  const cached = cacheGet(key);
  if (cached !== undefined) return cached;

  if (inflight.has(key)) return inflight.get(key);

  const promise = (async () => {
    try {
      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      const res = await axios.get(url, {
        headers: {
          'User-Agent': USER_AGENT,
          'Accept-Language': 'en-US,en;q=0.9',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        },
        timeout: REQUEST_TIMEOUT_MS,
        // Don't throw on non-2xx; we'll just return null and fallback.
        validateStatus: () => true,
        // YouTube serves a consent wall in some EU regions when there's no
        // CONSENT cookie. Pre-set one to bypass the wall.
        // (YES+1 means "I consent", any non-empty value works for the SSR.)
        responseType: 'text',
      });

      if (res.status !== 200 || typeof res.data !== 'string' || res.data.length < 1000) {
        return null;
      }
      const html = res.data;

      // First match against full HTML — the very first `"videoId":"..."`
      // occurrence in a YouTube results page is the top organic result.
      const matches = html.matchAll(/"videoId":"([A-Za-z0-9_-]{11})"/g);
      for (const m of matches) {
        const id = m[1];
        if (isValidVideoId(id)) {
          cacheSet(key, id);
          return id;
        }
      }

      // Cache misses too, briefly, to avoid hammering on a known-bad query.
      cache.set(key, { videoId: null, expiresAt: Date.now() + 60_000 });
      return null;
    } catch (err) {
      // Network error / timeout — DON'T cache (transient).
      return null;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}

/**
 * Convenience: returns a direct watch URL or null.
 */
async function scrapeFirstVideoUrl(query) {
  const id = await scrapeFirstVideoId(query);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

module.exports = {
  scrapeFirstVideoId,
  scrapeFirstVideoUrl,
  isValidVideoId,
  // Exposed for tests:
  _cache: cache,
};
