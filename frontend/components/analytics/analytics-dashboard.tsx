"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import {
  Activity,
  Brain,
  Heart,
  MessageSquare,
  TrendingUp,
  Users,
} from "lucide-react";

/**
 * MindGuard Analytics Dashboard
 *
 * Shared between /admin/ai-analytics and /doctor/analytics. Fetches a
 * normalized analytics payload from the backend and renders four
 * visualizations:
 *
 *   1. Overview stat cards (patients, reports, chat sessions)
 *   2. Mood / anxiety / sleep trend line chart (last 30 days)
 *   3. Emotion frequency bar chart
 *   4. Average questionnaire scores bar chart
 *
 * `endpoint` is the relative API path (e.g. /api/analytics/admin). The auth
 * token is read from localStorage (same convention used elsewhere in the app).
 */

export type AnalyticsPayload = {
  overview: {
    totalPatients: number;
    totalReports: number;
    totalChatSessions: number;
  };
  moodTrend: Array<{
    date: string;
    avgMood: number | null;
    avgAnxiety: number | null;
    avgSleep: number | null;
  }>;
  emotionFrequency: Array<{ emotion: string; count: number }>;
  questionnaireAverages: Record<string, number>;
};

const EMOTION_COLORS = [
  "#6366f1",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#a855f7",
  "#ec4899",
  "#84cc16",
  "#f97316",
  "#14b8a6",
];

const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "12px",
  boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
  padding: "10px 12px",
  fontSize: "12px",
};

interface Props {
  title: string;
  subtitle: string;
  endpoint: string;
  scopeHint?: string;
}

export function AnalyticsDashboard({
  title,
  subtitle,
  endpoint,
  scopeHint,
}: Props) {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const apiBase =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001";
        const token =
          (typeof window !== "undefined" &&
            (localStorage.getItem("token") ||
              localStorage.getItem("mindguard_token") ||
              localStorage.getItem("doctor_token") ||
              localStorage.getItem("admin_token"))) ||
          "";

        const res = await fetch(`${apiBase}${endpoint}`, {
          headers: {
            "Content-Type": "application/json",
            Authorization: token ? `Bearer ${token}` : "",
          },
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.msg || json.error || `HTTP ${res.status}`);
        }
        if (!cancelled) setData(json.data);
      } catch (e: any) {
        if (!cancelled) setError(e.message || "Failed to load analytics");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Loading analytics…</p>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive/30 bg-destructive/5">
        <CardContent className="py-10 text-center">
          <Activity className="w-10 h-10 mx-auto mb-3 text-destructive" />
          <p className="font-semibold">Unable to load analytics</p>
          <p className="text-sm text-muted-foreground mt-1">{error}</p>
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const questionnaireBars = Object.entries(data.questionnaireAverages).map(
    ([key, value]) => ({
      category: prettyLabel(key),
      average: value,
    })
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Premium gradient hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-violet-500/10 via-card to-card p-6 shadow-sm">
        <div className="absolute -top-20 -right-16 h-56 w-56 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-12 h-56 w-56 rounded-full bg-blue-500/15 blur-3xl" />
        <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-500 dark:text-violet-300 ring-1 ring-violet-500/20">
              <Brain className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            </div>
          </div>
          {scopeHint && (
            <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-border/50 bg-background/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur sm:self-auto">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
              {scopeHint}
            </span>
          )}
        </div>
      </div>

      {/* ── Premium stat cards ─────────────────────────────────────────── */}
      <div className="grid gap-4 md:grid-cols-3">
        <PremiumStatCard
          icon={Users}
          label="Patients"
          value={data.overview.totalPatients}
          hint="Within scope"
          iconBg="bg-blue-500/15 text-blue-500 dark:text-blue-400"
          glow="shadow-blue-500/10"
          gradient="from-blue-500/10 via-transparent to-transparent"
        />
        <PremiumStatCard
          icon={Activity}
          label="Health Reports"
          value={data.overview.totalReports}
          hint="Submitted assessments"
          iconBg="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          glow="shadow-emerald-500/10"
          gradient="from-emerald-500/10 via-transparent to-transparent"
        />
        <PremiumStatCard
          icon={MessageSquare}
          label="AI Chat Sessions"
          value={data.overview.totalChatSessions}
          hint="Recorded conversations"
          iconBg="bg-violet-500/15 text-violet-500 dark:text-violet-400"
          glow="shadow-violet-500/10"
          gradient="from-violet-500/10 via-transparent to-transparent"
        />
      </div>

      {/* ── Mood trend ─────────────────────────────────────────────── */}
      <ChartCard
        icon={TrendingUp}
        iconBg="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
        title="Mood, Anxiety & Sleep Trend"
        description="Average self-reported scores across the last 30 days (0–10 scale)"
      >
        {data.moodTrend.length === 0 ? (
          <EmptyState label="No trend data yet. Ask patients to submit a health report." />
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={data.moodTrend}>
              <defs>
                <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
              <XAxis
                dataKey="date"
                tickFormatter={(d) =>
                  new Date(d).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })
                }
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={[0, 10]}
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelFormatter={(d) => new Date(d).toLocaleDateString()}
              />
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
                iconType="circle"
              />
              <Line
                type="monotone"
                dataKey="avgMood"
                name="Mood"
                stroke="#22c55e"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#22c55e" }}
                activeDot={{ r: 5 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="avgAnxiety"
                name="Anxiety"
                stroke="#ef4444"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#ef4444" }}
                activeDot={{ r: 5 }}
                connectNulls
              />
              <Line
                type="monotone"
                dataKey="avgSleep"
                name="Sleep Quality"
                stroke="#6366f1"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#6366f1" }}
                activeDot={{ r: 5 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* ── Emotion frequency + Questionnaire averages side by side ── */}
      <div className="grid gap-6 md:grid-cols-2">
        <ChartCard
          icon={Heart}
          iconBg="bg-rose-500/15 text-rose-500 dark:text-rose-400"
          title="Most Frequent Emotions"
          description="Extracted from AI emotion reports across recent assessments"
        >
          {data.emotionFrequency.length === 0 ? (
            <EmptyState label="No emotion data available yet." />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={data.emotionFrequency}
                margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                  opacity={0.4}
                />
                <XAxis
                  dataKey="emotion"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "hsl(var(--muted))", opacity: 0.3 }} />
                <Bar dataKey="count" name="Occurrences" radius={[6, 6, 0, 0]}>
                  {data.emotionFrequency.map((_, i) => (
                    <Cell
                      key={`emo-${i}`}
                      fill={EMOTION_COLORS[i % EMOTION_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          icon={Activity}
          iconBg="bg-cyan-500/15 text-cyan-500 dark:text-cyan-400"
          title="Average Questionnaire Scores"
          description="Mean across submitted health reports (0–10 scale)"
        >
          {questionnaireBars.every((b) => b.average === 0) ? (
            <EmptyState label="No questionnaire responses yet." />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={questionnaireBars}
                layout="vertical"
                margin={{ top: 8, right: 16, left: 40, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="qBarGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#06b6d4" />
                    <stop offset="100%" stopColor="#0ea5e9" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="hsl(var(--border))"
                  opacity={0.4}
                />
                <XAxis
                  type="number"
                  domain={[0, 10]}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  dataKey="category"
                  type="category"
                  width={140}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "hsl(var(--muted))", opacity: 0.3 }} />
                <Bar
                  dataKey="average"
                  fill="url(#qBarGrad)"
                  name="Average"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function PremiumStatCard({
  icon: Icon,
  label,
  value,
  hint,
  iconBg,
  glow,
  gradient,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  hint: string;
  iconBg: string;
  glow: string;
  gradient: string;
}) {
  return (
    <Card
      className={`group relative overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:shadow-lg ${glow}`}
    >
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${gradient}`}
      />
      <CardContent className="relative p-5">
        <div className="flex items-start justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBg} ring-1 ring-inset ring-white/10 transition-transform group-hover:scale-105`}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">
          {value.toLocaleString()}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function ChartCard({
  icon: Icon,
  iconBg,
  title,
  description,
  children,
}: {
  icon: React.ElementType;
  iconBg: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-shadow hover:shadow-lg hover:shadow-primary/5">
      <div className="flex items-start gap-3 p-6 pb-2">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBg} ring-1 ring-inset ring-white/10`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-lg font-semibold leading-tight">{title}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="py-16 text-center text-muted-foreground text-sm">
      {label}
    </div>
  );
}

function prettyLabel(key: string) {
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
