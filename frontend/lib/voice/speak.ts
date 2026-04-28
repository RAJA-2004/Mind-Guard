/**
 * speakWithBestVoice
 * ─────────────────────────────────────────────────────────────────────────
 *
 * A drop-in replacement for `window.speechSynthesis` that always uses the
 * highest-quality FREE voice available. Automatic fallback chain:
 *
 *   1. Backend `/voice/tts-free`   → Hugging Face neural TTS (if HF_API_TOKEN
 *                                    is configured on the server)
 *   2. Browser cloud neural voice  → Microsoft Aria / Jenny Online (Natural)
 *                                    on Edge/Chrome/Win, "Google US English"
 *                                    on Chrome, "Samantha" on macOS, "Karen"
 *                                    on iOS — these are all free and sound
 *                                    essentially identical to Jotform.
 *   3. Best local female voice     → any voice with "female"/"woman" hints,
 *                                    or any voice marked `default = true`.
 *   4. First English voice         → last-resort guarantee.
 *
 * Usage:
 *
 *   import { speakWithBestVoice, cancelSpeech } from "@/lib/voice/speak";
 *   await speakWithBestVoice("Hello, how are you feeling today?");
 *
 * The promise resolves when speech (or audio playback) finishes.
 */

const apiBase =
  (typeof process !== "undefined" && process.env && process.env.NEXT_PUBLIC_API_URL) ||
  "http://localhost:5001";

// Module-level state
let cachedVoice: SpeechSynthesisVoice | null = null;
let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;
let backendAvailable: boolean | null = null; // null = unknown, false = NoContent, true = audio
let activeAudio: HTMLAudioElement | null = null;

// Tier 2 voice priority. Higher index = higher priority match.
// We intentionally prefer the "Online" Microsoft voices (cloud neural) over
// "Microsoft Zira/David" (the old robotic ones).
const VOICE_PREFERENCE: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /^Microsoft.*Aria.*Online.*Natural/i, label: "Microsoft Aria Online (Natural)" },
  { pattern: /^Microsoft.*Jenny.*Online.*Natural/i, label: "Microsoft Jenny Online (Natural)" },
  { pattern: /^Microsoft.*Ava.*Online.*Natural/i, label: "Microsoft Ava Online (Natural)" },
  { pattern: /^Microsoft.*Sonia.*Online.*Natural/i, label: "Microsoft Sonia Online (Natural)" },
  { pattern: /^Microsoft.*Online.*Natural.*female/i, label: "Microsoft Online Natural (female)" },
  { pattern: /^Microsoft.*Online.*Natural/i, label: "Microsoft Online Natural" },
  // Google Chrome ships these on most platforms
  { pattern: /Google.*US English/i, label: "Google US English" },
  { pattern: /Google.*UK English Female/i, label: "Google UK English Female" },
  // macOS / iOS
  { pattern: /^Samantha$/i, label: "Samantha" },
  { pattern: /^Karen$/i, label: "Karen" },
  { pattern: /^Moira$/i, label: "Moira" },
  // Generic fallbacks
  { pattern: /female/i, label: "Generic female voice" },
  { pattern: /natural/i, label: "Voice with 'natural' in the name" },
];

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (voicesReady) return voicesReady;
  voicesReady = new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve([]);
      return;
    }
    const synth = window.speechSynthesis;
    const existing = synth.getVoices();
    if (existing.length > 0) {
      resolve(existing);
      return;
    }
    // Some browsers populate voices asynchronously
    const onChange = () => {
      const v = synth.getVoices();
      if (v.length > 0) {
        synth.removeEventListener("voiceschanged", onChange);
        resolve(v);
      }
    };
    synth.addEventListener("voiceschanged", onChange);
    // Belt-and-suspenders timeout in case the event never fires
    setTimeout(() => resolve(synth.getVoices()), 1500);
  });
  return voicesReady;
}

/**
 * Pick the highest-quality available browser voice. Cached on first call.
 */
async function pickBestBrowserVoice(): Promise<SpeechSynthesisVoice | null> {
  if (cachedVoice) return cachedVoice;
  const voices = await loadVoices();
  if (voices.length === 0) return null;

  // English-only candidates
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = english.length > 0 ? english : voices;

  for (const { pattern, label } of VOICE_PREFERENCE) {
    const match = pool.find((v) => pattern.test(v.name));
    if (match) {
      cachedVoice = match;
      // eslint-disable-next-line no-console
      console.log(`[voice] Using browser voice: ${match.name} (${match.lang}) [matched: ${label}]`);
      return match;
    }
  }

  // Last resort: any default English voice, otherwise first voice in the list.
  const fallback = pool.find((v) => v.default) || pool[0] || null;
  if (fallback) {
    cachedVoice = fallback;
    console.log(`[voice] No premium voice found; using fallback: ${fallback.name} (${fallback.lang})`);
  }
  return fallback;
}

/**
 * Try the backend HF TTS endpoint. Returns audio Blob, null if HF isn't
 * configured (204), or throws on actual error.
 *
 * Once we get a 204 once we cache it for the session so we don't keep hitting
 * the endpoint pointlessly.
 */
async function fetchBackendTts(text: string): Promise<Blob | null> {
  if (backendAvailable === false) return null;
  try {
    const res = await fetch(`${apiBase}/voice/tts-free`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (res.status === 204) {
      backendAvailable = false;
      return null;
    }
    if (!res.ok) {
      console.warn(`[voice] backend TTS returned ${res.status}; falling back to browser`);
      return null;
    }
    backendAvailable = true;
    return await res.blob();
  } catch (err) {
    console.warn("[voice] backend TTS request failed:", err);
    return null;
  }
}

function playAudioBlob(blob: Blob): Promise<void> {
  return new Promise((resolve) => {
    cancelSpeech(); // stop anything that's already playing
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    activeAudio = audio;
    const cleanup = () => {
      if (activeAudio === audio) activeAudio = null;
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.onended = cleanup;
    audio.onerror = () => {
      console.warn("[voice] audio playback error");
      cleanup();
    };
    // play() returns a promise that may reject if user hasn't interacted yet
    audio.play().catch((err) => {
      console.warn("[voice] play() rejected:", err);
      cleanup();
    });
  });
}

function speakViaBrowser(text: string, voice: SpeechSynthesisVoice | null): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve();
      return;
    }
    cancelSpeech();
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || "en-US";
    // Slightly slower + warmer than defaults — feels less robotic and more
    // therapist-like.
    utterance.rate = 0.95;
    utterance.pitch = 1.05;
    utterance.volume = 1;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    synth.speak(utterance);
  });
}

/**
 * Speak `text` with the best available free voice. Resolves when finished.
 */
export async function speakWithBestVoice(text: string): Promise<void> {
  if (!text || typeof text !== "string") return;
  const safeText = text.trim();
  if (!safeText) return;

  // 1. Try backend HF TTS
  const blob = await fetchBackendTts(safeText);
  if (blob) {
    await playAudioBlob(blob);
    return;
  }

  // 2. Fall back to the best browser voice
  const voice = await pickBestBrowserVoice();
  await speakViaBrowser(safeText, voice);
}

/**
 * Stop any in-progress speech (browser-tts or audio playback).
 */
export function cancelSpeech(): void {
  if (typeof window === "undefined") return;
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      /* noop */
    }
    activeAudio = null;
  }
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* noop */
    }
  }
}

/**
 * Pre-load the best browser voice at app start so the very first
 * `speakWithBestVoice` call is instant.
 */
export function prewarmVoice(): void {
  if (typeof window === "undefined") return;
  pickBestBrowserVoice().catch(() => undefined);
}

/**
 * For diagnostics: dump available voices to the console so you (or an
 * examiner) can verify which voice is being used.
 */
export async function listAvailableVoices(): Promise<{ name: string; lang: string; default: boolean }[]> {
  const voices = await loadVoices();
  return voices.map((v) => ({ name: v.name, lang: v.lang, default: v.default }));
}
