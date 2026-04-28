const axios = require('axios');

/**
 * Hugging Face Text-to-Speech service (FREE).
 *
 * Why this exists:
 *  - Browser SpeechSynthesis sounds robotic by default. The fix is either to
 *    pick the right browser voice (e.g. "Microsoft Aria Online (Natural)")
 *    OR to use a real neural TTS model. This service handles the second
 *    option as a server-side fallback / opt-in upgrade.
 *  - We use Hugging Face's hosted Inference API. The free tier is generous
 *    (~30k requests/month) and requires only a free read-only token.
 *
 * Setup:
 *   1. Sign up at https://huggingface.co (no credit card)
 *   2. Settings → Access Tokens → New token (Read scope is fine)
 *   3. Add HF_API_TOKEN=hf_xxx to backend/.env
 *
 * Behaviour:
 *  - If HF_API_TOKEN is set we call the model.
 *  - If it's missing we return null and the caller falls back to browser TTS.
 *  - If the model is "warming up" (HF puts free models to sleep), the API
 *    returns 503 + an estimated_time. We retry once after that window.
 *  - Result is cached in-memory for `CACHE_TTL_MS` per (text+voice) pair so
 *    re-asking the same question doesn't re-hit HF.
 */

// Default model. SpeechT5 is a small/fast multi-speaker model with good quality.
// Alternative high-quality models you can swap in by editing this constant:
//   - microsoft/speecht5_tts                  (current; ~600 MB, fast, good)
//   - facebook/mms-tts-eng                    (very robust, English-only, fast)
//   - suno/bark                               (most expressive but VERY slow on free tier)
const DEFAULT_MODEL = 'microsoft/speecht5_tts';
const HF_BASE = 'https://api-inference.huggingface.co/models';

const REQUEST_TIMEOUT_MS = 30_000;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const cache = new Map(); // key -> { audio: Buffer, contentType: string, expiresAt: number }

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry;
}

function cacheSet(key, audio, contentType) {
  cache.set(key, { audio, contentType, expiresAt: Date.now() + CACHE_TTL_MS });
}

function isAvailable() {
  return Boolean(process.env.HF_API_TOKEN);
}

/**
 * Call HF Inference API and return { audio: Buffer, contentType: string } or null.
 * Never throws — returns null on any failure so the caller can fall back.
 */
async function synthesize(text, { model = DEFAULT_MODEL } = {}) {
  if (!isAvailable()) return null;
  if (!text || typeof text !== 'string') return null;

  const trimmed = text.trim().slice(0, 600); // safety cap
  if (!trimmed) return null;

  const cacheKey = `${model}::${trimmed}`;
  const cached = cacheGet(cacheKey);
  if (cached) {
    return { audio: cached.audio, contentType: cached.contentType, cached: true };
  }

  const url = `${HF_BASE}/${model}`;
  const headers = {
    Authorization: `Bearer ${process.env.HF_API_TOKEN}`,
    'Content-Type': 'application/json',
    Accept: 'audio/wav, audio/flac, audio/mpeg, application/octet-stream',
  };

  // We may need to retry once if the model is asleep ("loading").
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await axios.post(
        url,
        { inputs: trimmed, options: { wait_for_model: attempt === 1 } },
        {
          headers,
          responseType: 'arraybuffer',
          timeout: REQUEST_TIMEOUT_MS,
          validateStatus: () => true,
        }
      );

      const contentType = (res.headers && res.headers['content-type']) || '';

      if (res.status === 200 && contentType.startsWith('audio/')) {
        const audio = Buffer.from(res.data);
        cacheSet(cacheKey, audio, contentType);
        return { audio, contentType };
      }

      // Cold start: HF returns 503 with JSON {"error": "...", "estimated_time": 20.3}
      if (res.status === 503 && attempt === 0) {
        // Loop will retry with wait_for_model=true
        console.warn('[hfTts] model is warming up, retrying with wait_for_model=true...');
        continue;
      }

      // Try to surface the error usefully without throwing
      const bodyText = (() => {
        try {
          return Buffer.from(res.data).toString('utf-8').slice(0, 200);
        } catch {
          return '';
        }
      })();
      console.warn(`[hfTts] non-audio response status=${res.status} ct=${contentType} body=${bodyText}`);
      return null;
    } catch (err) {
      console.warn('[hfTts] request failed:', err.message);
      return null;
    }
  }

  return null;
}

module.exports = {
  isAvailable,
  synthesize,
  DEFAULT_MODEL,
};
