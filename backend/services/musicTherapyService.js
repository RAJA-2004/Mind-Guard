const { GoogleGenerativeAI } = require('@google/generative-ai');
const MusicTherapySession = require('../models/MusicTherapySession');
const { scrapeFirstVideoUrl } = require('./youtubeScraper');

/**
 * Music Therapy Service
 *
 * Strategy for guaranteeing every link works:
 *  - Every recommended track has BOTH a `youtubeUrl` and `spotifyUrl`.
 *  - For YouTube we ALWAYS use `https://www.youtube.com/results?search_query=...`
 *    search URLs (which always resolve to a working results page) instead of
 *    `watch?v=<id>` direct video URLs (which can break if a video is taken
 *    down). The auto-played first result is consistently the canonical track.
 *  - For Spotify we use `https://open.spotify.com/search/<query>` which works
 *    for both logged-in and anonymous users.
 *  - When Gemini returns AI-generated recommendations we sanitize every URL
 *    before returning it to the client so we never leak a hallucinated/broken
 *    `watch?v=` link.
 *  - Curated entries reference REAL, well-known therapeutic tracks (Marconi
 *    Union "Weightless", Max Richter "Sleep", Ludovico Einaudi "Nuvole
 *    Bianche", etc.) so the search URLs reliably surface the intended track.
 */
class MusicTherapyService {
  constructor() {
    this.apiKeyValid = true;
    this.models = []; // ordered list of model names to try (primary -> fallback)
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'your_gemini_api_key_here') {
        console.warn('⚠️ GEMINI_API_KEY not configured. AI personalization will use fallback messages.');
        this.apiKeyValid = false;
      } else {
        this.genAI = new GoogleGenerativeAI(apiKey);
        // Ordered fallback chain (highest free-tier quota + most reliable
        // first). Verified against the user's API key against the
        // ListModels endpoint. If the first model is overloaded or 503s,
        // we try the next one until one succeeds.
        this.models = [
          'gemini-2.5-flash-lite', // proven working for this account
          'gemini-2.0-flash-lite', // very high quota
          'gemini-2.0-flash',      // stable workhorse
          'gemini-flash-latest',   // alias to current best flash
          'gemini-2.5-flash',      // last resort (free quota 20/day)
        ].map((name) => ({
          name,
          model: this.genAI.getGenerativeModel({ model: name }),
        }));
        // Keep `this.model` for backward compatibility with any other callers.
        this.model = this.models[0].model;
      }
    } catch (error) {
      console.error('Error initializing Gemini AI:', error.message);
      this.apiKeyValid = false;
    }

    // Curated catalog of REAL, well-known therapeutic tracks. These titles +
    // artists are intentionally famous so a YouTube/Spotify search returns
    // the correct track as the first result.
    this.playlists = this._buildPlaylists();
    this.binauralBeats = this._buildBinauralBeats();
    this.guidedMeditations = this._buildGuidedMeditations();

    // Background prewarm: scrape direct URLs for every catalog track so the
    // first user request is instant. We don't await this — it runs in the
    // background, throttled, and any failures fall back to search URLs.
    setImmediate(() => this._prewarmCache());

    // emotion -> [playlistKey, brainwaveKey, meditationKey]
    this.emotionMapping = {
      // Anxiety
      anxiety: ['anxiety_reduction', 'alpha', 'anxiety'],
      anxious: ['anxiety_reduction', 'alpha', 'anxiety'],
      fear: ['anxiety_reduction', 'theta', 'anxiety'],
      fearful: ['anxiety_reduction', 'theta', 'anxiety'],
      worry: ['anxiety_reduction', 'alpha', 'anxiety'],
      worried: ['anxiety_reduction', 'alpha', 'anxiety'],
      nervous: ['anxiety_reduction', 'alpha', 'anxiety'],
      panic: ['anxiety_reduction', 'theta', 'anxiety'],
      tense: ['anxiety_reduction', 'alpha', 'anxiety'],
      uneasy: ['anxiety_reduction', 'alpha', 'anxiety'],

      // Stress
      stress: ['stress_relief', 'alpha', 'stress'],
      stressed: ['stress_relief', 'alpha', 'stress'],
      overwhelmed: ['stress_relief', 'theta', 'stress'],
      burnout: ['stress_relief', 'theta', 'stress'],
      pressured: ['stress_relief', 'alpha', 'stress'],
      overworked: ['stress_relief', 'theta', 'stress'],

      // Sadness / Depression
      sadness: ['mood_elevation', 'alpha', 'depression'],
      sad: ['mood_elevation', 'alpha', 'depression'],
      depression: ['mood_elevation', 'alpha', 'depression'],
      depressed: ['mood_elevation', 'alpha', 'depression'],
      hopelessness: ['mood_elevation', 'theta', 'depression'],
      hopeless: ['mood_elevation', 'theta', 'depression'],
      lonely: ['mood_elevation', 'alpha', 'depression'],
      loneliness: ['mood_elevation', 'alpha', 'depression'],
      down: ['mood_elevation', 'alpha', 'depression'],
      low: ['mood_elevation', 'alpha', 'depression'],
      blue: ['mood_elevation', 'alpha', 'depression'],
      melancholy: ['mood_elevation', 'theta', 'depression'],
      grief: ['emotional_balance', 'theta', 'depression'],

      // Sleep / Tiredness
      tired: ['sleep_improvement', 'delta', 'sleep'],
      exhausted: ['sleep_improvement', 'delta', 'sleep'],
      exhaustion: ['sleep_improvement', 'delta', 'sleep'],
      fatigue: ['sleep_improvement', 'delta', 'sleep'],
      fatigued: ['sleep_improvement', 'delta', 'sleep'],
      sleepy: ['sleep_improvement', 'delta', 'sleep'],
      insomnia: ['sleep_improvement', 'delta', 'sleep'],
      restless: ['sleep_improvement', 'theta', 'sleep'],

      // Focus
      unfocused: ['focus_concentration', 'beta', 'focus'],
      distracted: ['focus_concentration', 'beta', 'focus'],
      scattered: ['focus_concentration', 'alpha', 'focus'],
      foggy: ['focus_concentration', 'beta', 'focus'],
      confused: ['focus_concentration', 'alpha', 'focus'],
      unmotivated: ['focus_concentration', 'beta', 'focus'],
      procrastinating: ['focus_concentration', 'beta', 'focus'],

      // Anger
      angry: ['emotional_balance', 'theta', 'stress'],
      anger: ['emotional_balance', 'theta', 'stress'],
      frustrated: ['emotional_balance', 'alpha', 'stress'],
      frustration: ['emotional_balance', 'alpha', 'stress'],
      irritable: ['stress_relief', 'alpha', 'stress'],
      irritated: ['stress_relief', 'alpha', 'stress'],
      annoyed: ['stress_relief', 'alpha', 'stress'],
      resentful: ['emotional_balance', 'theta', 'stress'],

      // Positive / neutral
      happy: ['mood_elevation', 'alpha', 'focus'],
      calm: ['stress_relief', 'alpha', 'focus'],
      relaxed: ['stress_relief', 'theta', 'focus'],
      peaceful: ['stress_relief', 'theta', 'sleep'],
      content: ['mood_elevation', 'alpha', 'focus'],
      grateful: ['mood_elevation', 'alpha', 'focus'],
      neutral: ['stress_relief', 'alpha', 'stress'],
      okay: ['mood_elevation', 'alpha', 'focus'],
      fine: ['mood_elevation', 'alpha', 'focus'],
      bored: ['mood_elevation', 'beta', 'focus'],
    };
  }

  // ---------------------------------------------------------------------------
  // Cache prewarm
  // ---------------------------------------------------------------------------

  /**
   * Pre-scrape YouTube for every track in the curated catalog so the first
   * real user request returns instantly. Runs in background, throttled to
   * one request at a time to avoid hammering YouTube.
   */
  async _prewarmCache() {
    const queries = new Set();

    for (const playlist of Object.values(this.playlists)) {
      for (const t of playlist.tracks) {
        const q = `${t.title} ${t.artist || ''}`.trim();
        if (q) queries.add(q);
      }
    }
    for (const wave of Object.values(this.binauralBeats)) {
      for (const t of wave.tracks) {
        const q = `${t.title} ${t.artist || ''}`.trim();
        if (q) queries.add(q);
      }
    }
    for (const meds of Object.values(this.guidedMeditations)) {
      for (const m of meds) {
        const q = `${m.title} ${m.instructor || ''}`.trim();
        if (q) queries.add(q);
      }
    }

    console.log(`🎵 Music therapy: pre-warming YouTube cache for ${queries.size} tracks...`);
    let ok = 0;
    let fail = 0;
    for (const q of queries) {
      try {
        const url = await scrapeFirstVideoUrl(q);
        if (url) ok++;
        else fail++;
      } catch {
        fail++;
      }
      // Small delay between requests so we don't look like a bot to YouTube.
      await new Promise((r) => setTimeout(r, 350));
    }
    console.log(`🎵 Music therapy: cache pre-warm complete (${ok} ok, ${fail} fallback).`);
  }

  // ---------------------------------------------------------------------------
  // URL helpers
  // ---------------------------------------------------------------------------

  /**
   * Build a YouTube search URL. Always resolves, and the first result is
   * almost always the intended track when title+artist are specific.
   */
  _ytSearch(query) {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  }

  /**
   * Build a Spotify search URL. Works for anonymous users (redirects to
   * web player) and logged-in users (in-app search).
   */
  _spotifySearch(query) {
    return `https://open.spotify.com/search/${encodeURIComponent(query)}`;
  }

  /**
   * Sanitize any URL we receive (e.g. from the AI). If it's missing, blank,
   * or a suspect direct video URL we can't trust, we replace it with a
   * search URL built from `fallbackQuery`.
   */
  _safeYouTubeUrl(url, fallbackQuery) {
    if (!url || typeof url !== 'string') return this._ytSearch(fallbackQuery);
    const trimmed = url.trim();
    if (!trimmed) return this._ytSearch(fallbackQuery);

    // Already a search URL: keep as-is.
    if (/^https?:\/\/(www\.)?youtube\.com\/results\?/i.test(trimmed)) return trimmed;

    // Direct watch URL: extract video id and validate format. YouTube ids
    // are exactly 11 chars from [A-Za-z0-9_-]. If it doesn't match, fall
    // back to a search URL so the user never lands on a 404 page.
    const watchMatch = trimmed.match(/[?&]v=([^&#]+)/);
    if (watchMatch) {
      const id = watchMatch[1];
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
        return `https://www.youtube.com/watch?v=${id}`;
      }
      return this._ytSearch(fallbackQuery);
    }

    // Short youtu.be URL: same validation.
    const shortMatch = trimmed.match(/youtu\.be\/([^?&#]+)/i);
    if (shortMatch) {
      const id = shortMatch[1];
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) {
        return `https://www.youtube.com/watch?v=${id}`;
      }
      return this._ytSearch(fallbackQuery);
    }

    // Anything else (playlist, channel, weird URL): just search.
    return this._ytSearch(fallbackQuery);
  }

  _safeSpotifyUrl(url, fallbackQuery) {
    if (!url || typeof url !== 'string') return this._spotifySearch(fallbackQuery);
    const trimmed = url.trim();
    if (!trimmed) return this._spotifySearch(fallbackQuery);

    // Accept known-good Spotify URL shapes.
    if (
      /^https?:\/\/open\.spotify\.com\/(track|album|playlist|search|artist)\//i.test(trimmed) ||
      /^spotify:(track|album|playlist|artist):/i.test(trimmed)
    ) {
      return trimmed;
    }

    return this._spotifySearch(fallbackQuery);
  }

  /**
   * Decorate every track in a list with safe `url`, `youtubeUrl`, and
   * `spotifyUrl` derived from title + artist.
   */
  _decorateTracks(tracks) {
    return tracks.map((t) => {
      const query = `${t.title} ${t.artist || ''}`.trim();
      const youtubeUrl = this._safeYouTubeUrl(t.url || t.youtubeUrl, query);
      const spotifyUrl = this._safeSpotifyUrl(t.spotifyUrl, query);
      return { ...t, url: youtubeUrl, youtubeUrl, spotifyUrl };
    });
  }

  // ---------------------------------------------------------------------------
  // Curated catalog
  // ---------------------------------------------------------------------------

  _buildPlaylists() {
    const raw = {
      anxiety_reduction: {
        id: 'anxiety_reduction',
        name: 'Anxiety Relief',
        category: 'anxiety',
        description: 'Scientifically calming tracks to reduce anxiety and promote relaxation',
        duration: '45 min',
        therapist: 'Dr. Sarah Johnson',
        coverArt: '/api/placeholder/400/400',
        tracks: [
          { id: 'anx_1', title: 'Weightless', artist: 'Marconi Union', duration: '8:08', type: 'instrumental', description: 'Clinically shown to reduce anxiety by up to 65%', binauralFrequency: null },
          { id: 'anx_2', title: 'Clair de Lune', artist: 'Claude Debussy', duration: '5:10', type: 'instrumental', description: 'Gentle classical piano to soothe the nervous system', binauralFrequency: null },
          { id: 'anx_3', title: 'Ocean Waves Sleep Sounds', artist: 'Nature Sounds', duration: '10:00', type: 'nature', description: 'Natural ocean waves to induce calm', binauralFrequency: null },
          { id: 'anx_4', title: 'Alpha Waves 10 Hz Anxiety Relief', artist: 'Binaural Beats', duration: '30:00', type: 'binaural', description: 'Alpha waves for deep relaxation', binauralFrequency: '10 Hz' },
        ],
      },
      mood_elevation: {
        id: 'mood_elevation',
        name: 'Mood Boost',
        category: 'mood',
        description: 'Uplifting tracks to gently improve mood and energy',
        duration: '30 min',
        therapist: 'Dr. James Wilson',
        coverArt: '/api/placeholder/400/400',
        tracks: [
          { id: 'mood_1', title: 'Here Comes the Sun', artist: 'The Beatles', duration: '3:05', type: 'uplifting', description: 'Universally uplifting song known to boost mood', binauralFrequency: null },
          { id: 'mood_2', title: 'Lovely Day', artist: 'Bill Withers', duration: '4:14', type: 'uplifting', description: 'Warm, positive vibes to lift your spirit', binauralFrequency: null },
          { id: 'mood_3', title: 'Three Little Birds', artist: 'Bob Marley', duration: '3:00', type: 'uplifting', description: '"Every little thing is gonna be alright"', binauralFrequency: null },
          { id: 'mood_4', title: 'Lo-Fi Happy Beats', artist: 'Lofi Girl', duration: '60:00', type: 'instrumental', description: 'Mellow lo-fi to lift mood gently', binauralFrequency: null },
        ],
      },
      stress_relief: {
        id: 'stress_relief',
        name: 'Stress Reducer',
        category: 'stress',
        description: 'Calming sounds to release tension and stress',
        duration: '35 min',
        therapist: 'Emma Roberts, MT-BC',
        coverArt: '/api/placeholder/400/400',
        tracks: [
          { id: 'str_1', title: 'Nuvole Bianche', artist: 'Ludovico Einaudi', duration: '5:58', type: 'instrumental', description: 'Famous calming piano piece', binauralFrequency: null },
          { id: 'str_2', title: 'Experience', artist: 'Ludovico Einaudi', duration: '5:15', type: 'instrumental', description: 'Builds gently then resolves — perfect for releasing tension', binauralFrequency: null },
          { id: 'str_3', title: 'Forest Rain Ambience', artist: 'Nature Sounds', duration: '60:00', type: 'nature', description: 'Gentle rain in a forest setting', binauralFrequency: null },
          { id: 'str_4', title: 'Theta Waves 6 Hz Stress Relief', artist: 'Binaural Beats', duration: '30:00', type: 'binaural', description: 'Theta waves for deep meditation', binauralFrequency: '6 Hz' },
        ],
      },
      sleep_improvement: {
        id: 'sleep_improvement',
        name: 'Deep Sleep',
        category: 'sleep',
        description: 'Soothing sounds to improve sleep quality',
        duration: '60 min',
        therapist: 'Dr. Michael Chen',
        coverArt: '/api/placeholder/400/400',
        tracks: [
          { id: 'slp_1', title: 'Sleep', artist: 'Max Richter', duration: '8:00', type: 'ambient', description: '8-hour neuroscience-informed lullaby — opening movement', binauralFrequency: null },
          { id: 'slp_2', title: 'Spiegel im Spiegel', artist: 'Arvo Pärt', duration: '10:00', type: 'instrumental', description: 'Minimalist piece used in clinical settings for relaxation', binauralFrequency: null },
          { id: 'slp_3', title: 'Rain Sounds for Sleeping', artist: 'Nature Sounds', duration: '60:00', type: 'nature', description: 'Steady rainfall for restful sleep', binauralFrequency: null },
          { id: 'slp_4', title: 'Delta Waves 2 Hz Deep Sleep', artist: 'Binaural Beats', duration: '60:00', type: 'binaural', description: 'Delta waves for deep restorative sleep', binauralFrequency: '2 Hz' },
        ],
      },
      focus_concentration: {
        id: 'focus_concentration',
        name: 'Focus & Clarity',
        category: 'focus',
        description: 'Enhance concentration and mental clarity',
        duration: '40 min',
        therapist: 'Dr. Lisa Anderson',
        coverArt: '/api/placeholder/400/400',
        tracks: [
          { id: 'foc_1', title: 'lofi hip hop radio - beats to relax/study to', artist: 'Lofi Girl', duration: '60:00', type: 'instrumental', description: 'The classic study-with-me lo-fi stream', binauralFrequency: null },
          { id: 'foc_2', title: 'Time', artist: 'Hans Zimmer (Inception)', duration: '4:35', type: 'instrumental', description: 'Builds focus and momentum', binauralFrequency: null },
          { id: 'foc_3', title: 'Re:Stacks', artist: 'Bon Iver', duration: '6:40', type: 'instrumental', description: 'Quiet, reflective piece for deep work', binauralFrequency: null },
          { id: 'foc_4', title: 'Beta Waves 15 Hz Focus', artist: 'Binaural Beats', duration: '30:00', type: 'binaural', description: 'Beta waves for active focus and concentration', binauralFrequency: '15 Hz' },
        ],
      },
      emotional_balance: {
        id: 'emotional_balance',
        name: 'Emotional Balance',
        category: 'emotional',
        description: 'A musical journey to process complex emotions',
        duration: '50 min',
        therapist: 'Michael Chang, MT-BC',
        coverArt: '/api/placeholder/400/400',
        tracks: [
          { id: 'emo_1', title: 'On the Nature of Daylight', artist: 'Max Richter', duration: '6:14', type: 'instrumental', description: 'Cathartic strings for emotional processing', binauralFrequency: null },
          { id: 'emo_2', title: 'Nuvole Bianche', artist: 'Ludovico Einaudi', duration: '5:58', type: 'instrumental', description: 'Tender piano for sitting with feelings', binauralFrequency: null },
          { id: 'emo_3', title: 'Saman', artist: 'Ólafur Arnalds', duration: '5:51', type: 'instrumental', description: 'Modern classical piece for inner peace', binauralFrequency: null },
          { id: 'emo_4', title: 'Alpha-Theta 8 Hz Emotional Balance', artist: 'Binaural Beats', duration: '30:00', type: 'binaural', description: 'Bridging frequencies for emotional regulation', binauralFrequency: '8 Hz' },
        ],
      },
    };

    // Decorate every playlist's tracks with safe URLs.
    for (const key of Object.keys(raw)) {
      raw[key].tracks = this._decorateTracks(raw[key].tracks);
    }
    return raw;
  }

  _buildBinauralBeats() {
    const raw = {
      delta: {
        name: 'Delta Waves (0.5-4 Hz)',
        description: 'Deep sleep, healing, and regeneration',
        frequency: '0.5-4 Hz',
        benefits: ['Deep sleep', 'Healing', 'Pain relief', 'Anti-aging'],
        tracks: [
          { id: 'delta_1', title: 'Delta Waves 2 Hz Deep Sleep Binaural Beats', artist: 'Binaural Beats Meditation', frequency: '2 Hz', duration: '60:00' },
        ],
      },
      theta: {
        name: 'Theta Waves (4-8 Hz)',
        description: 'Deep relaxation, meditation, creativity',
        frequency: '4-8 Hz',
        benefits: ['Meditation', 'Creativity', 'Intuition', 'Memory'],
        tracks: [
          { id: 'theta_1', title: 'Theta Waves 6 Hz Meditation Binaural Beats', artist: 'Binaural Beats Meditation', frequency: '6 Hz', duration: '30:00' },
        ],
      },
      alpha: {
        name: 'Alpha Waves (8-14 Hz)',
        description: 'Relaxed alertness, stress reduction, learning',
        frequency: '8-14 Hz',
        benefits: ['Stress relief', 'Relaxation', 'Learning', 'Positivity'],
        tracks: [
          { id: 'alpha_1', title: 'Alpha Waves 10 Hz Relaxation Binaural Beats', artist: 'Binaural Beats Meditation', frequency: '10 Hz', duration: '30:00' },
        ],
      },
      beta: {
        name: 'Beta Waves (14-30 Hz)',
        description: 'Active thinking, focus, alertness',
        frequency: '14-30 Hz',
        benefits: ['Focus', 'Concentration', 'Energy', 'Problem solving'],
        tracks: [
          { id: 'beta_1', title: 'Beta Waves 15 Hz Focus Binaural Beats', artist: 'Binaural Beats Meditation', frequency: '15 Hz', duration: '25:00' },
        ],
      },
      gamma: {
        name: 'Gamma Waves (30-100 Hz)',
        description: 'Peak concentration, cognitive enhancement',
        frequency: '30-100 Hz',
        benefits: ['Peak performance', 'Cognitive enhancement', 'Processing speed'],
        tracks: [
          { id: 'gamma_1', title: 'Gamma Waves 40 Hz Cognitive Enhancement', artist: 'Binaural Beats Meditation', frequency: '40 Hz', duration: '20:00' },
        ],
      },
    };

    for (const key of Object.keys(raw)) {
      raw[key].tracks = raw[key].tracks.map((t) => {
        const query = `${t.title}`;
        const youtubeUrl = this._ytSearch(query);
        const spotifyUrl = this._spotifySearch(query);
        return { ...t, url: youtubeUrl, youtubeUrl, spotifyUrl };
      });
    }
    return raw;
  }

  _buildGuidedMeditations() {
    const raw = {
      anxiety: [
        { id: 'med_anxiety_1', title: 'Guided Meditation for Anxiety Relief', duration: '15:00', description: 'Guided meditation to reduce anxiety and find calm', instructor: 'The Honest Guys' },
        { id: 'med_anxiety_2', title: '5 Minute Meditation for Panic and Anxiety', duration: '5:00', description: 'Quick meditation for anxiety attacks', instructor: 'Goodful' },
      ],
      depression: [
        { id: 'med_depression_1', title: 'Guided Meditation for Depression and Low Mood', duration: '20:00', description: 'Guided practice to elevate mood and find joy', instructor: 'Michael Sealey' },
      ],
      sleep: [
        { id: 'med_sleep_1', title: 'Guided Sleep Meditation for Deep Sleep', duration: '30:00', description: 'Guided meditation for falling asleep', instructor: 'Jason Stephenson' },
      ],
      stress: [
        { id: 'med_stress_1', title: 'Guided Meditation for Stress Relief', duration: '15:00', description: 'Let go of tension and stress', instructor: 'Goodful' },
      ],
      focus: [
        { id: 'med_focus_1', title: 'Guided Meditation for Focus and Concentration', duration: '12:00', description: 'Develop concentration and attention', instructor: 'Calm' },
      ],
    };

    for (const key of Object.keys(raw)) {
      raw[key] = raw[key].map((m) => {
        const query = `${m.title} ${m.instructor}`.trim();
        const youtubeUrl = this._ytSearch(query);
        const spotifyUrl = this._spotifySearch(query);
        return { ...m, url: youtubeUrl, youtubeUrl, spotifyUrl };
      });
    }
    return raw;
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Get AI-powered music therapy recommendations based on emotion.
   *
   * Pipeline:
   *  1. Pick the therapy "lane" (playlist category, brainwave, meditation
   *     type) from the emotion mapping. Used for metadata + fallback.
   *  2. Ask Gemini to PICK a specific track + artist, a specific binaural
   *     track, and a specific guided meditation for this emotion (no URLs).
   *  3. For each AI pick, web-scrape YouTube to get a direct `watch?v=<id>`
   *     URL. If AI didn't return a usable pick, fall back to the curated
   *     catalog for THAT item only.
   *  4. Spotify continues to use a search URL (Spotify's search page is a
   *     JS SPA so we can't reliably scrape track URIs without OAuth).
   *
   * The curated catalog acts as a SAFETY NET — if Gemini is down/slow/
   * returns garbage, the user still gets a working recommendation.
   */
  async getRecommendations(userId, emotion, intensity = 0.5) {
    const therapyTypes = this.emotionMapping[emotion.toLowerCase()] || ['stress_relief', 'alpha', 'stress'];
    const [playlistType, brainwaveType, meditationType] = therapyTypes;

    const playlist = this.playlists[playlistType] || this.playlists['stress_relief'];
    const binaural = this.binauralBeats[brainwaveType] || this.binauralBeats['alpha'];
    const meditations = this.guidedMeditations[meditationType] || this.guidedMeditations['stress'];

    const curatedTrack = this._selectBestTrack(playlist.tracks, intensity);
    const curatedBinaural = binaural.tracks[0];
    const curatedMed = meditations[0];

    const aiPicks = await this._aiPickTracks(emotion, intensity, {
      brainwaveHint: binaural.frequency,
      meditationHint: meditationType,
    });

    const playlistPick = this._mergePick(aiPicks?.playlistTrack, curatedTrack);
    const binauralPick = this._mergePick(aiPicks?.binauralTrack, curatedBinaural, {
      defaultFrequency: binaural.frequency,
    });
    const medPick = this._mergePick(aiPicks?.guidedMeditation, curatedMed);

    const [
      resolvedRecommendedTrack,
      resolvedBinauralTrack,
      resolvedGuidedMed,
    ] = await Promise.all([
      this._resolveTrackToDirectUrl(playlistPick),
      this._resolveTrackToDirectUrl(binauralPick),
      this._resolveTrackToDirectUrl(medPick),
    ]);

    const personalizedMessage = aiPicks?.personalizedMessage || this._getFallbackMessage(emotion, intensity);

    return {
      emotion,
      intensity,
      personalizedMessage,
      aiPowered: Boolean(aiPicks?.playlistTrack || aiPicks?.personalizedMessage),
      playlist: {
        ...playlist,
        recommendedTrack: resolvedRecommendedTrack,
      },
      binauralBeats: {
        ...binaural,
        recommendedTrack: resolvedBinauralTrack,
      },
      guidedMeditation: resolvedGuidedMed,
      allMeditations: meditations,
    };
  }

  /**
   * Merge an AI pick with the curated fallback. Returns a track shape that
   * `_resolveTrackToDirectUrl` understands. AI pick wins for title/artist/
   * description if it looks usable; everything else inherits from curated.
   */
  _mergePick(aiPick, curated, opts = {}) {
    if (!this._isUsablePick(aiPick)) return curated;
    return {
      ...curated,
      title: aiPick.title.trim(),
      artist: (aiPick.artist || curated.artist || '').trim(),
      instructor: aiPick.instructor ? aiPick.instructor.trim() : curated.instructor,
      description: aiPick.reason || curated.description || '',
      duration: aiPick.duration || curated.duration,
      frequency: aiPick.frequency || curated.frequency || opts.defaultFrequency,
      type: aiPick.type || curated.type,
      // IMPORTANT: drop any URL the AI provided. We always scrape it.
      url: undefined,
      youtubeUrl: undefined,
      spotifyUrl: undefined,
    };
  }

  _isUsablePick(p) {
    if (!p || typeof p !== 'object') return false;
    if (typeof p.title !== 'string' || p.title.trim().length < 2) return false;
    return true;
  }

  /**
   * Try `prompt` against each Gemini model in order; return the first
   * successful text response. Returns null if every model failed.
   *
   * Most error types are TREATED AS RECOVERABLE (try the next model):
   *  - 503 Service Unavailable / overloaded
   *  - 429 quota exceeded
   *  - 404 model not found (account may not have access)
   *  - 400 / unsupported method (model may not support generateContent)
   * Only auth errors (401/403) and the final model's failure stop the chain.
   */
  async _callGeminiWithFallback(prompt) {
    if (!this.apiKeyValid || !this.models || this.models.length === 0) return null;

    let lastError = null;
    for (const { name, model } of this.models) {
      try {
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();
        if (text && text.trim().length > 0) {
          return { text, modelName: name };
        }
      } catch (err) {
        lastError = err;
        const msg = (err && err.message ? err.message : String(err)).split('\n')[0];

        // Auth errors are NOT recoverable by trying another model.
        if (msg.includes('401') || msg.includes('403') || msg.includes('API key')) {
          console.warn(`Gemini[${name}] auth error, aborting:`, msg);
          this.apiKeyValid = false;
          return null;
        }

        // Everything else: log and try the next model.
        console.warn(`Gemini[${name}] failed (${msg.slice(0, 120)}), trying next...`);
      }
    }

    if (lastError) {
      console.warn('Gemini: all models failed; falling back to curated catalog.');
    }
    return null;
  }

  /**
   * Ask Gemini to pick specific tracks for the user's emotion. Returns
   * { playlistTrack, binauralTrack, guidedMeditation, personalizedMessage }
   * or `null` if AI is unavailable or returns garbage. URLs from the AI
   * are NEVER returned here — only title/artist/reason — because the
   * caller will scrape YouTube to get a real URL.
   */
  async _aiPickTracks(emotion, intensity, hints = {}) {
    if (!this.apiKeyValid || !this.models || this.models.length === 0) return null;

    const intensityPct = Math.round(intensity * 100);
    const prompt = `You are an expert music therapist with deep knowledge of therapeutic music, binaural beats, and guided meditations.

A user reports feeling "${emotion}" at intensity ${intensityPct}%.

Pick THREE specific, REAL pieces of audio that will help. Use famous, easily-findable tracks so they can be located on YouTube. Use real artists like Marconi Union, Max Richter, Ludovico Einaudi, Ólafur Arnalds, Nils Frahm, Arvo Pärt, Brian Eno, Hans Zimmer, Bon Iver, Lofi Girl, etc. Do NOT invent track names.

Respond with ONLY valid JSON in this EXACT shape (no markdown fences, no commentary):

{
  "playlistTrack": {
    "title": "<exact real track title>",
    "artist": "<exact real artist name>",
    "type": "instrumental | nature | ambient | uplifting | meditation",
    "duration": "M:SS or MM:SS",
    "reason": "<one short sentence explaining why this track helps with ${emotion}>"
  },
  "binauralTrack": {
    "title": "<descriptive title, e.g. 'Alpha Waves 10 Hz Anxiety Relief'>",
    "artist": "<channel name like 'Binaural Beats Meditation' or 'Magnetic Minds'>",
    "frequency": "${hints.brainwaveHint || 'X Hz'}",
    "duration": "MM:SS",
    "reason": "<why this frequency helps with ${emotion}>"
  },
  "guidedMeditation": {
    "title": "<descriptive title, e.g. 'Guided Meditation for ${emotion}'>",
    "instructor": "<real meditation channel/teacher: The Honest Guys, Goodful, Michael Sealey, Jason Stephenson, Calm, Headspace>",
    "duration": "MM:SS",
    "reason": "<why this meditation helps>"
  },
  "personalizedMessage": "<2-3 warm, empathetic sentences acknowledging the user's ${emotion} and explaining how the picks above will help. No clinical jargon, no markdown.>"
}

Rules:
- For high intensity (>70%), favor slower, deeper tracks (e.g. Marconi Union "Weightless", delta/theta waves).
- For low intensity (<30%), favor gentler, brighter tracks.
- Track titles + artists must be REAL so a YouTube search returns the correct video.
- Output JSON only.`;

    const aiResult = await this._callGeminiWithFallback(prompt);
    if (!aiResult || !aiResult.text) {
      console.warn('AI track picking: no model returned a usable response');
      return null;
    }
    let text = aiResult.text.trim().replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      console.warn('AI returned non-JSON response, ignoring picks. First 200 chars:', text.slice(0, 200));
      return null;
    }

    // Be lenient: validate each field independently. If one is bad, set it
    // to null so the caller falls back per-item.
    const cleaned = {
      playlistTrack: this._isUsablePick(parsed.playlistTrack) ? parsed.playlistTrack : null,
      binauralTrack: this._isUsablePick(parsed.binauralTrack) ? parsed.binauralTrack : null,
      guidedMeditation: this._isUsablePick(parsed.guidedMeditation) ? parsed.guidedMeditation : null,
      personalizedMessage:
        typeof parsed.personalizedMessage === 'string' && parsed.personalizedMessage.trim().length > 20
          ? parsed.personalizedMessage.trim()
          : null,
    };

    // If literally everything is bad, return null so the caller treats this
    // as "AI unavailable".
    if (
      !cleaned.playlistTrack &&
      !cleaned.binauralTrack &&
      !cleaned.guidedMeditation &&
      !cleaned.personalizedMessage
    ) {
      return null;
    }

    console.log(
      `🤖 AI[${aiResult.modelName}] picked for "${emotion}":`,
      cleaned.playlistTrack ? `${cleaned.playlistTrack.title} - ${cleaned.playlistTrack.artist}` : '(no playlist track)'
    );
    return cleaned;
  }

  /**
   * Resolve a track to a SHAPE that always has a direct, playable
   * `youtubeUrl` (and `url` mirror) plus a Spotify search URL. Uses the
   * web scraper to fetch the first real video id; if scraping fails,
   * falls back to a search URL so the user is never sent to a broken page.
   */
  async _resolveTrackToDirectUrl(t) {
    if (!t) return null;
    const queryParts = [t.title, t.artist || t.instructor || ''].filter(Boolean).join(' ').trim();

    let youtubeUrl = null;
    if (queryParts) {
      try {
        youtubeUrl = await scrapeFirstVideoUrl(queryParts);
      } catch (err) {
        // _scrapeFirstVideoUrl already swallows errors, but be defensive.
        console.warn('YouTube scrape error for', queryParts, '-', err.message);
      }
    }

    // Fallback chain: scraped URL > existing safe URL on the track > search.
    if (!youtubeUrl) {
      youtubeUrl = this._safeYouTubeUrl(t.youtubeUrl || t.url, queryParts);
    }
    const spotifyUrl = this._safeSpotifyUrl(t.spotifyUrl, queryParts);

    return { ...t, url: youtubeUrl, youtubeUrl, spotifyUrl };
  }

  _getFallbackMessage(emotion, intensity) {
    const fallbackMessages = {
      anxiety: [
        `I notice you're feeling anxious right now. That's a natural response, and you're taking a positive step by seeking support. These calming tracks and binaural beats are specifically designed to help soothe your nervous system. Take a deep breath and let the music guide you to a more peaceful state.`,
        `Anxiety can feel overwhelming, but you don't have to face it alone. The therapeutic sounds I've selected can help slow your racing thoughts and bring you back to the present moment. Remember to breathe deeply as you listen — you've got this.`,
        `It takes courage to acknowledge anxiety and seek help. These carefully chosen tracks use scientifically-backed frequencies to promote relaxation. Allow yourself this moment of calm — you deserve it.`,
      ],
      stress: [
        `I can see you're carrying a lot of stress. Life can be demanding, but taking time for self-care is essential. These soothing tracks will help release tension from your body and mind. Let the music wash over you and feel the stress melting away.`,
        `Stress builds up over time, and it's important to give yourself permission to decompress. The music therapy I've selected includes calming rhythms designed to activate your parasympathetic nervous system. Let yourself relax.`,
        `You're doing the right thing by addressing your stress. These therapeutic sounds can help lower cortisol levels and promote a sense of well-being. Take this time just for you.`,
      ],
      depression: [
        `I understand you may be going through a difficult time. It's okay not to be okay, and reaching out for support shows real strength. These uplifting tracks are chosen to gently elevate your mood without overwhelming you. Take things one moment at a time.`,
        `When we feel low, music can be a gentle companion. I've selected pieces that can help lift your spirits while honoring where you are right now. Remember, it's okay to feel your feelings.`,
        `Some days are harder than others, and that's completely valid. These therapeutic sounds are designed to support you through difficult moments. Let the music be a source of comfort and hope.`,
      ],
      sleep: [
        `Rest is essential for your well-being, and I'm here to help you find peace. These calming tracks use delta wave frequencies that naturally guide your brain into sleep-ready states. Create a comfortable environment, dim the lights, and let yourself drift off.`,
        `Quality sleep is one of the best gifts you can give yourself. The sounds I've selected mimic natural sleep patterns and can help quiet a busy mind. Relax your body, release the day's tension, and embrace restful sleep.`,
        `Having trouble sleeping can be frustrating, but you're taking a positive step. These carefully curated tracks are designed to promote deep, restorative sleep. Let go of today's worries and allow yourself to rest.`,
      ],
      focus: [
        `Ready to boost your concentration? These tracks are designed to enhance your mental clarity without distracting you. The carefully chosen frequencies can help optimize your brainwaves for productive, focused work. Let's get you in the zone!`,
        `Sometimes our minds need a little help to stay on track. These focus-enhancing sounds use proven techniques to improve concentration and reduce mental fatigue. Put on your headphones and get ready to accomplish great things.`,
        `Staying focused in today's world can be challenging. These therapeutic audio tracks are specifically designed to support sustained attention and mental clarity.`,
      ],
      default: [
        `Whatever you're feeling right now is valid. Music therapy offers a gentle, non-invasive way to support your emotional well-being. I've selected these tracks to help you find balance and peace. Take your time, breathe deeply, and let the therapeutic sounds guide you.`,
        `Thank you for taking this step toward self-care. The music I've curated can help regulate emotions and promote overall wellness. Find a comfortable space, close your eyes if you'd like, and allow yourself to be present with the music.`,
        `Your well-being matters, and music therapy is a powerful tool for emotional support. These carefully selected tracks are here to accompany you on your wellness journey. Embrace this moment of healing.`,
      ],
    };

    let category = 'default';
    const e = emotion.toLowerCase();
    if (['anxiety', 'anxious', 'fear', 'fearful', 'worry', 'worried', 'nervous', 'panic', 'tense'].includes(e)) category = 'anxiety';
    else if (['stress', 'stressed', 'overwhelmed', 'burnout', 'pressured'].includes(e)) category = 'stress';
    else if (['sad', 'sadness', 'depression', 'depressed', 'hopeless', 'lonely', 'down', 'low', 'blue'].includes(e)) category = 'depression';
    else if (['tired', 'exhausted', 'fatigue', 'fatigued', 'sleepy', 'insomnia', 'restless'].includes(e)) category = 'sleep';
    else if (['unfocused', 'distracted', 'scattered', 'foggy', 'unmotivated'].includes(e)) category = 'focus';

    const messages = fallbackMessages[category];
    const index = intensity > 0.7 ? 0 : intensity > 0.4 ? 1 : 2;
    return messages[Math.min(index, messages.length - 1)];
  }

  _selectBestTrack(tracks, intensity) {
    if (intensity > 0.7) {
      return tracks.find((t) => t.type === 'binaural' || t.type === 'nature') || tracks[0];
    } else if (intensity > 0.4) {
      return tracks.find((t) => t.type === 'meditation' || t.type === 'instrumental' || t.type === 'therapeutic') || tracks[0];
    }
    return tracks[0];
  }

  // ---------------------------------------------------------------------------
  // Other endpoints (playlists, history, etc.)
  // ---------------------------------------------------------------------------

  async getPlaylists(category = null) {
    const all = Object.values(this.playlists);
    if (category && category !== 'all') return all.filter((p) => p.category === category);
    return all;
  }

  async getPlaylistByIdentifier(identifier) {
    return this.playlists[identifier] || null;
  }

  async getBinauralBeats(waveType = null) {
    if (waveType) return this.binauralBeats[waveType.toLowerCase()] || null;
    return Object.values(this.binauralBeats);
  }

  async getGuidedMeditations(purpose = null) {
    if (purpose) return this.guidedMeditations[purpose.toLowerCase()] || [];
    return Object.values(this.guidedMeditations).flat();
  }

  async generateDailyMix(/* userId */) {
    const mixTracks = [];
    for (const cat of ['anxiety_reduction', 'mood_elevation', 'emotional_balance']) {
      const playlist = this.playlists[cat];
      if (playlist && playlist.tracks.length > 0) mixTracks.push(playlist.tracks[0]);
    }
    return {
      name: 'Your Daily Mix',
      description: 'AI-curated mix based on your emotional wellness journey',
      tracks: mixTracks,
      generatedAt: new Date(),
      duration: mixTracks.reduce((sum, t) => {
        const [min, sec] = (t.duration || '0:00').split(':').map((n) => parseInt(n, 10) || 0);
        return sum + min * 60 + sec;
      }, 0),
    };
  }

  async trackSession(userId, sessionData) {
    const session = new MusicTherapySession({ userId, ...sessionData });
    await session.save();
    return session;
  }

  async getSessionHistory(userId, limit = 10, skip = 0) {
    return MusicTherapySession.find({ userId })
      .sort({ timestamp: -1 })
      .limit(limit)
      .skip(skip);
  }
}

module.exports = MusicTherapyService;
