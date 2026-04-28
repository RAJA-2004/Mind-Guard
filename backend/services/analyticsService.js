const HealthReport = require('../models/HealthReport');
const UserInteraction = require('../models/UserInteraction');
const PatientRegistration = require('../models/PatientRegistration');
const User = require('../models/User');

/**
 * Analytics Service
 *
 * Computes aggregate stats for the MindGuard dashboards. Two scopes:
 *
 *   - getGlobalAnalytics()              → every patient in the system (admin view)
 *   - getDoctorAnalytics(doctorId)      → only patients who registered with
 *                                         this doctor (doctor view)
 *
 * Both return the SAME response shape so the frontend can share a component:
 *
 *   {
 *     overview: { totalPatients, totalReports, totalChatSessions },
 *     moodTrend: [{ date: 'YYYY-MM-DD', avgMood, avgAnxiety, avgSleep }],
 *     emotionFrequency: [{ emotion, count }],
 *     questionnaireAverages: { mood, sleep_quality, energy_levels, concentration, social_interactions, optimism, social_support }
 *   }
 */

// How many days of mood history to show on the chart.
const TREND_DAYS = 30;

/**
 * Global stats across all patients. Returns the standard analytics payload.
 */
async function getGlobalAnalytics() {
  const reports = await HealthReport.find({})
    .sort({ timestamp: -1 })
    .limit(500)
    .lean();

  const totalPatients = await User.countDocuments({});
  const totalChatSessions = await UserInteraction.countDocuments({ interactionType: 'chat' });

  return buildPayload(reports, { totalPatients, totalChatSessions });
}

/**
 * Stats limited to a doctor's registered patients.
 */
async function getDoctorAnalytics(doctorId) {
  if (!doctorId) throw new Error('doctorId is required');

  // Doctor -> list of patient userIds (from approved or pending registrations).
  const registrations = await PatientRegistration.find({ doctorId })
    .select('patientId patientName patientEmail')
    .lean();

  if (registrations.length === 0) {
    return buildPayload([], { totalPatients: 0, totalChatSessions: 0 });
  }

  const patientIds = registrations.map((r) => String(r.patientId));

  // HealthReport.userId is stored as a String.
  const reports = await HealthReport.find({ userId: { $in: patientIds } })
    .sort({ timestamp: -1 })
    .limit(500)
    .lean();

  const totalChatSessions = await UserInteraction.countDocuments({
    interactionType: 'chat',
    userId: { $in: patientIds },
  });

  return buildPayload(reports, {
    totalPatients: patientIds.length,
    totalChatSessions,
  });
}

/**
 * Shared payload builder — keeps the frontend dashboard identical for both scopes.
 */
function buildPayload(reports, { totalPatients, totalChatSessions }) {
  // --- Mood trend (by day) ---
  const trendBuckets = new Map(); // 'YYYY-MM-DD' -> { moodSum, anxSum, sleepSum, n }
  const cutoff = Date.now() - TREND_DAYS * 24 * 60 * 60 * 1000;

  for (const r of reports) {
    const ts = r.timestamp ? new Date(r.timestamp).getTime() : 0;
    if (!ts || ts < cutoff) continue;

    const day = new Date(ts).toISOString().slice(0, 10);
    const q = r.questionnaireData || {};
    const mood = Number(q.mood ?? NaN);
    const sleep = Number(q.sleep_quality ?? NaN);
    // anxiety in questionnaireData is a string; we approximate numeric anxiety
    // from progressData when available, otherwise skip.
    const anxiety = averageField(r?.progressData?.moodData, 'anxiety');

    const bucket = trendBuckets.get(day) || { moodSum: 0, moodN: 0, anxSum: 0, anxN: 0, sleepSum: 0, sleepN: 0 };
    if (!Number.isNaN(mood)) {
      bucket.moodSum += mood;
      bucket.moodN += 1;
    }
    if (!Number.isNaN(sleep)) {
      bucket.sleepSum += sleep;
      bucket.sleepN += 1;
    }
    if (anxiety !== null) {
      bucket.anxSum += anxiety;
      bucket.anxN += 1;
    }
    trendBuckets.set(day, bucket);
  }

  const moodTrend = Array.from(trendBuckets.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, b]) => ({
      date: day,
      avgMood: b.moodN ? +(b.moodSum / b.moodN).toFixed(2) : null,
      avgAnxiety: b.anxN ? +(b.anxSum / b.anxN).toFixed(2) : null,
      avgSleep: b.sleepN ? +(b.sleepSum / b.sleepN).toFixed(2) : null,
    }));

  // --- Emotion frequency ---
  const emotionTotals = {};
  for (const r of reports) {
    const counts = r?.emotionReport?.summary?.emotions_count;
    if (!counts) continue;
    const entries = counts instanceof Map ? Array.from(counts.entries()) : Object.entries(counts);
    for (const [e, n] of entries) {
      emotionTotals[e] = (emotionTotals[e] || 0) + Number(n || 0);
    }
  }
  const emotionFrequency = Object.entries(emotionTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([emotion, count]) => ({ emotion, count }));

  // --- Questionnaire averages (across all considered reports) ---
  const qFields = [
    'mood',
    'sleep_quality',
    'energy_levels',
    'concentration',
    'social_interactions',
    'optimism',
    'social_support',
  ];
  const qAggregates = {};
  for (const f of qFields) qAggregates[f] = { sum: 0, n: 0 };

  for (const r of reports) {
    const q = r.questionnaireData || {};
    for (const f of qFields) {
      const v = Number(q[f]);
      if (!Number.isNaN(v)) {
        qAggregates[f].sum += v;
        qAggregates[f].n += 1;
      }
    }
  }

  const questionnaireAverages = {};
  for (const f of qFields) {
    questionnaireAverages[f] = qAggregates[f].n
      ? +(qAggregates[f].sum / qAggregates[f].n).toFixed(2)
      : 0;
  }

  return {
    overview: {
      totalPatients: totalPatients || 0,
      totalReports: reports.length,
      totalChatSessions: totalChatSessions || 0,
    },
    moodTrend,
    emotionFrequency,
    questionnaireAverages,
  };
}

function averageField(arr, field) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  let sum = 0;
  let n = 0;
  for (const item of arr) {
    const v = Number(item?.[field]);
    if (!Number.isNaN(v)) {
      sum += v;
      n += 1;
    }
  }
  return n > 0 ? sum / n : null;
}

module.exports = {
  getGlobalAnalytics,
  getDoctorAnalytics,
};
