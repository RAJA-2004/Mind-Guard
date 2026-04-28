const UserInteraction = require('../models/UserInteraction');
const HealthReport = require('../models/HealthReport');
const Memory = require('../models/Memory');

/**
 * Chat Memory Service
 *
 * Gives the AI chatbot a sense of continuity by summarising what we already
 * know about the user before sending a new prompt to the LLM. The returned
 * string is prepended to the system prompt as a "What you remember about
 * this user" block. No FAISS / vector DB is required — we just query the
 * MongoDB collections we already populate elsewhere.
 *
 * Sources mixed in:
 *   - HealthReport        -> most recent mood, anxiety, crisis signals,
 *                            emotion counts, risk factors
 *   - Memory              -> the last few daily-journal entries
 *   - UserInteraction     -> the most recent chat turn summaries so the
 *                            bot can continue an earlier conversation
 */

// How many items to pull from each source.
const RECENT_REPORTS = 3;
const RECENT_JOURNAL = 3;
const RECENT_CHAT_SESSIONS = 2;
const MAX_CHAT_MESSAGES_PER_SESSION = 4;

// Defensive: trim long strings so we don't blow past the LLM context window.
const trim = (s, max = 240) => {
  if (!s || typeof s !== 'string') return '';
  const cleaned = s.replace(/\s+/g, ' ').trim();
  return cleaned.length > max ? cleaned.slice(0, max - 1) + '…' : cleaned;
};

function formatDate(d) {
  if (!d) return '';
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return '';
  }
}

/**
 * Build a compact natural-language memory block for the given user.
 * Returns '' if we can't find any signal (fresh account, anonymous, etc.)
 * so the caller can safely concatenate it unconditionally.
 */
async function buildMemoryContext(userId) {
  if (!userId || userId === 'anonymous') return '';

  // Query the three sources in parallel.
  const [reports, journal, chatSessions] = await Promise.all([
    HealthReport.find({ userId })
      .sort({ timestamp: -1 })
      .limit(RECENT_REPORTS)
      .lean()
      .catch(() => []),
    Memory.find({ userId })
      .sort({ date: -1 })
      .limit(RECENT_JOURNAL)
      .lean()
      .catch(() => []),
    UserInteraction.find({ userId, interactionType: 'chat' })
      .sort({ startTime: -1 })
      .limit(RECENT_CHAT_SESSIONS)
      .lean()
      .catch(() => []),
  ]);

  const lines = [];

  // -- Health reports / mood trend --
  if (reports.length > 0) {
    const latest = reports[0];
    const q = latest.questionnaireData || {};
    lines.push(
      `Latest self-report (${formatDate(latest.timestamp)}): mood ${q.mood ?? '?'}/10, ` +
        `sleep ${q.sleep_quality ?? '?'}/10, energy ${q.energy_levels ?? '?'}/10, ` +
        `anxiety "${q.anxiety || 'n/a'}", optimism ${q.optimism ?? '?'}/10.`
    );

    // Recurring emotions across recent reports.
    const emotionTotals = {};
    for (const r of reports) {
      const counts = r?.emotionReport?.summary?.emotions_count || {};
      // `counts` may arrive as a Map or plain object depending on Mongoose.
      const entries =
        counts instanceof Map
          ? Array.from(counts.entries())
          : Object.entries(counts);
      for (const [e, n] of entries) {
        emotionTotals[e] = (emotionTotals[e] || 0) + Number(n || 0);
      }
    }
    const topEmotions = Object.entries(emotionTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([e, n]) => `${e} (${n})`);
    if (topEmotions.length > 0) {
      lines.push(`Recurring emotions: ${topEmotions.join(', ')}.`);
    }

    // Crisis signal across recent reports.
    const crisisTotal = reports.reduce(
      (sum, r) => sum + Number(r?.emotionReport?.summary?.crisis_count || 0),
      0
    );
    if (crisisTotal > 0) {
      lines.push(
        `Crisis signals detected in recent reports: ${crisisTotal}. Be especially gentle and surface supportive, safe-language suggestions.`
      );
    }

    // Risk factors flagged in the most recent report.
    const riskFactors = latest?.emotionReport?.summary?.risk_factors || [];
    if (riskFactors.length > 0) {
      lines.push(
        `Risk factors flagged recently: ${riskFactors.slice(0, 4).map(trim).join(', ')}.`
      );
    }
  }

  // -- Journal entries --
  if (journal.length > 0) {
    lines.push('Recent journal entries:');
    for (const j of journal) {
      lines.push(`  • ${j.date}: ${trim(j.content, 180)}`);
    }
  }

  // -- Last couple of chat sessions --
  if (chatSessions.length > 0) {
    lines.push('Previous chat sessions (most recent first):');
    for (const session of chatSessions) {
      const when = formatDate(session.startTime);
      // Condense: last N messages of that session.
      const msgs = (session.chatHistory || []).slice(-MAX_CHAT_MESSAGES_PER_SESSION);
      const snippet = msgs
        .map((m) => `${m.role === 'user' ? 'User' : 'You'}: ${trim(m.content, 140)}`)
        .join(' | ');
      if (snippet) {
        lines.push(`  • ${when}: ${snippet}`);
      }
    }
  }

  if (lines.length === 0) return '';

  return [
    '## What you already know about this user',
    '(Use this naturally when relevant — reference prior topics, acknowledge progress, and avoid asking the user to repeat themselves. Never expose raw numbers or IDs; paraphrase warmly.)',
    '',
    ...lines,
  ].join('\n');
}

module.exports = {
  buildMemoryContext,
};
