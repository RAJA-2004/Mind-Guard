"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  CalendarDays,
  Sparkles,
  Music,
  Bot,
  Mic,
  Heart,
  Moon,
  Battery,
  Focus,
  Users,
  Sun,
  ArrowRight,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiUrl } from "@/lib/config";

interface DashboardOverviewProps {
  onAssessmentStatusChange?: (hasCompleted: boolean) => void;
}

/**
 * One mental-health metric shown on the dashboard.
 *
 * `value` is normalised to 0..100.  For "positive" metrics (mood,
 * sleep, energy, concentration, social, optimism) higher == better.
 * For anxiety, higher == worse — we invert it before ranking focus
 * areas so a high anxiety score is flagged as "needs attention".
 */
interface Metric {
  key: string;
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: string; // tailwind bg/text color class for the icon chip
  invert?: boolean;
}

export function DashboardOverview({
  onAssessmentStatusChange,
}: DashboardOverviewProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [username, setUsername] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasCompletedAssessment, setHasCompletedAssessment] = useState(false);
  const [previousScore, setPreviousScore] = useState<number | null>(null);
  const [rawReports, setRawReports] = useState<any[]>([]);

  const [healthData, setHealthData] = useState({
    healthreports: {
      mood: 0,
      anxiety: 0,
      sleep_quality: 0,
      energy_levels: 0,
      concentration: 0,
      social_interactions: 0,
      optimism: 0,
    },
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const updateAssessmentStatus = (status: boolean) => {
    setHasCompletedAssessment(status);
    onAssessmentStatusChange?.(status);
  };

  // ---------- Load username ---------- //
  useEffect(() => {
    if (!mounted) return;

    const storedUsername = localStorage.getItem("username");
    const token = localStorage.getItem("token");

    if (storedUsername && storedUsername !== "undefined") {
      setUsername(storedUsername);
      return;
    }

    if (token) {
      try {
        const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(window.atob(base64));
        if (payload.username) {
          setUsername(payload.username);
          localStorage.setItem("username", payload.username);
          return;
        }
      } catch {
        /* ignore */
      }
    }

    setUsername("there");
  }, [mounted]);

  // ---------- Load health data ---------- //
  useEffect(() => {
    if (!mounted) return;

    const fetchHealthData = async () => {
      try {
        const userId = localStorage.getItem("mindguard_user_id");
        if (!userId) {
          updateAssessmentStatus(false);
          setIsLoading(false);
          return;
        }

        const response = await fetch(`${apiUrl}/api/health-tracking/${userId}`);
        if (!response.ok) {
          if (response.status === 404) {
            updateAssessmentStatus(false);
            setIsLoading(false);
            return;
          }
          throw new Error("Failed to fetch health data");
        }

        const data = await response.json();

        if (data?.healthreports) {
          const reportsArr = Array.isArray(data.healthreports)
            ? data.healthreports
            : [];

          if (reportsArr.length > 0) {
            const latest = reportsArr[0];
            setHealthData({
              healthreports: {
                mood: (latest.mood || 0) * 10,
                anxiety:
                  typeof latest.anxiety === "number"
                    ? latest.anxiety
                    : anxietyLabelToScore(latest.anxiety),
                sleep_quality: (latest.sleep_quality || 0) * 10,
                energy_levels: (latest.energy_levels || 0) * 10,
                concentration: (latest.concentration || 0) * 10,
                social_interactions: (latest.social_interactions || 0) * 10,
                optimism: (latest.optimism || 0) * 10,
              },
            });
            setRawReports(reportsArr);

            // Calculate previous overall score for trend arrow.
            if (reportsArr.length > 1) {
              const prev = reportsArr[1];
              const prevScore = overallScoreFromReport(prev);
              setPreviousScore(prevScore);
            }

            updateAssessmentStatus(true);
          } else {
            updateAssessmentStatus(false);
          }
        } else {
          updateAssessmentStatus(false);
        }
      } catch (err) {
        console.error("Error loading health data:", err);
        setError(err instanceof Error ? err.message : "Failed to load health data");
        updateAssessmentStatus(false);
      } finally {
        setIsLoading(false);
      }
    };

    fetchHealthData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // ---------- Derived data ---------- //
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 5) return "Working late";
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    if (h < 21) return "Good evening";
    return "Winding down";
  }, []);

  const firstName = useMemo(() => {
    if (!username) return "";
    return username.split(" ")[0];
  }, [username]);

  const metrics: Metric[] = [
    { key: "mood", label: "Mood", value: healthData.healthreports.mood, icon: Heart, color: "text-rose-500 bg-rose-500/10" },
    { key: "sleep_quality", label: "Sleep", value: healthData.healthreports.sleep_quality, icon: Moon, color: "text-sky-500 bg-sky-500/10" },
    { key: "energy_levels", label: "Energy", value: healthData.healthreports.energy_levels, icon: Battery, color: "text-amber-500 bg-amber-500/10" },
    { key: "concentration", label: "Focus", value: healthData.healthreports.concentration, icon: Focus, color: "text-emerald-500 bg-emerald-500/10" },
    { key: "social_interactions", label: "Social", value: healthData.healthreports.social_interactions, icon: Users, color: "text-violet-500 bg-violet-500/10" },
    { key: "optimism", label: "Optimism", value: healthData.healthreports.optimism, icon: Sun, color: "text-pink-500 bg-pink-500/10" },
    { key: "anxiety", label: "Calm", value: 100 - healthData.healthreports.anxiety, icon: Sparkles, color: "text-teal-500 bg-teal-500/10", invert: true },
  ];

  // Overall wellness = average of the six positive metrics + calm
  // (inverted anxiety).  This gives a single, easy-to-grok number
  // instead of seven separate rings.
  const wellnessScore = Math.round(
    metrics.reduce((acc, m) => acc + m.value, 0) / metrics.length,
  );

  const scoreDelta =
    previousScore !== null ? wellnessScore - previousScore : null;

  // Top 3 areas that need the most attention (lowest values).  This
  // replaces the previous wall of 7 rings that all said "Needs
  // attention" — we instead highlight only where the user should
  // focus today.
  const focusAreas = [...metrics]
    .sort((a, b) => a.value - b.value)
    .slice(0, 3);

  const { moodLabel, moodEmoji, moodColor } = interpretScore(wellnessScore);

  // ---------- Render: loading ---------- //
  if (!mounted || isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm">Preparing your space…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-destructive">
        <p className="font-medium">We couldn't load your dashboard</p>
        <p className="mt-1 text-sm opacity-80">{error}</p>
      </div>
    );
  }

  // ---------- Render: first-time / no assessment ---------- //
  if (!hasCompletedAssessment) {
    return (
      <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-accent/10 p-8 md:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-primary/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-accent/20 blur-3xl"
        />

        <div className="relative grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Welcome to MindGuard
            </div>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              {greeting}, {firstName || "friend"}.
            </h1>
            <p className="max-w-lg text-muted-foreground md:text-lg">
              Let's get to know you. A short voice check-in is all it takes to
              personalise your space — insights, recommendations, and gentle
              reminders tailored to how you really feel.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button
                size="lg"
                className="rounded-full px-6 shadow-lg"
                onClick={() =>
                  router.push("/patient/health-tracking?firstTime=true")
                }
              >
                <Mic className="mr-2 h-4 w-4" />
                Start voice check-in
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="rounded-full"
                asChild
              >
                <Link href="/patient/ai-assistant">
                  <Bot className="mr-2 h-4 w-4" />
                  Chat with AI first
                </Link>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Takes ~5 minutes • Private & encrypted
            </p>
          </div>

          <div className="relative mx-auto flex aspect-square w-full max-w-[280px] items-center justify-center">
            <div
              className="absolute inset-0 rounded-full opacity-70"
              style={{
                background:
                  "conic-gradient(from 0deg, transparent, hsl(var(--primary) / 0.55), transparent 60%)",
                filter: "blur(32px)",
                animation: "voice-orb-spin 14s linear infinite",
              }}
            />
            <div className="relative flex h-44 w-44 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-primary-foreground shadow-2xl ring-4 ring-primary/20">
              <Sparkles className="h-16 w-16" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Render: normal dashboard ---------- //
  return (
    <div className="space-y-6">
      {/* -------------------------------------------------- */}
      {/* 1. Hero greeting                                    */}
      {/* -------------------------------------------------- */}
      <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/10 via-background to-accent/5 p-6 md:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/15 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-muted-foreground">
              {greeting},
            </p>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              {firstName || "friend"}{" "}
              <span className="ml-1 align-middle text-3xl">{moodEmoji}</span>
            </h1>
            <p className="mt-1 max-w-xl text-muted-foreground">
              {moodLabel}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="rounded-full gap-2" asChild>
              <Link href="/patient/consultations">
                <CalendarDays className="h-4 w-4" />
                Book session
              </Link>
            </Button>
            <Button className="rounded-full gap-2 shadow-md" asChild>
              <Link href="/patient/health-tracking">
                <Mic className="h-4 w-4" />
                Daily check-in
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* -------------------------------------------------- */}
      {/* 2. Wellness snapshot (single ring + focus areas)    */}
      {/* -------------------------------------------------- */}
      <div className="grid gap-4 md:grid-cols-5">
        <div className="md:col-span-2">
          <WellnessOrbCard
            score={wellnessScore}
            delta={scoreDelta}
            label={moodLabel}
            color={moodColor}
          />
        </div>
        <div className="md:col-span-3">
          <FocusAreasCard focusAreas={focusAreas} />
        </div>
      </div>

      {/* -------------------------------------------------- */}
      {/* 3. Quick actions                                    */}
      {/* -------------------------------------------------- */}
      <div className="grid gap-4 md:grid-cols-3">
        <QuickActionCard
          title="Voice check-in"
          description="Talk through your day with MindGuard AI"
          icon={Mic}
          href="/patient/health-tracking"
          gradient="from-primary/20 via-primary/5 to-transparent"
          iconBg="bg-primary text-primary-foreground"
        />
        <QuickActionCard
          title="Music therapy"
          description="Curated audio for how you're feeling"
          icon={Music}
          href="/patient/music-therapy"
          gradient="from-purple-500/20 via-purple-500/5 to-transparent"
          iconBg="bg-purple-500 text-white"
          badge="New"
        />
        <QuickActionCard
          title="AI companion"
          description="A judgement-free space to talk, anytime"
          icon={Bot}
          href="/patient/ai-assistant"
          gradient="from-sky-500/20 via-sky-500/5 to-transparent"
          iconBg="bg-sky-500 text-white"
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Wellness orb card                                              */
/* -------------------------------------------------------------- */
interface WellnessOrbCardProps {
  score: number;
  delta: number | null;
  label: string;
  color: string;
}

function WellnessOrbCard({
  score,
  delta,
  label,
  color,
}: WellnessOrbCardProps) {
  // Build an SVG circular progress ring.
  const size = 180;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(100, score));
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative h-full overflow-hidden rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-60 blur-3xl"
        style={{ background: color }}
      />
      <div className="relative flex h-full flex-col items-center justify-center text-center">
        <p className="text-sm font-medium text-muted-foreground">
          Today's wellness
        </p>

        <div className="relative my-4 h-[180px] w-[180px]">
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              strokeWidth={stroke}
              fill="none"
              className="stroke-muted"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{
                stroke: color,
                transition: "stroke-dashoffset 0.9s ease-out",
              }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-5xl font-bold tracking-tight">{score}</span>
            <span className="text-xs text-muted-foreground">out of 100</span>
          </div>
        </div>

        <p className="text-base font-medium">{label}</p>

        {delta !== null && (
          <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs">
            <span
              className={
                delta > 0
                  ? "text-emerald-500"
                  : delta < 0
                  ? "text-rose-500"
                  : "text-muted-foreground"
              }
            >
              {delta > 0 ? "▲" : delta < 0 ? "▼" : "■"}{" "}
              {Math.abs(delta)} pts
            </span>
            <span className="text-muted-foreground">
              since last check-in
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Focus areas card                                               */
/* -------------------------------------------------------------- */
interface FocusAreasCardProps {
  focusAreas: Metric[];
}

function FocusAreasCard({ focusAreas }: FocusAreasCardProps) {
  return (
    <div className="h-full rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Today's focus</h3>
          <p className="text-sm text-muted-foreground">
            Three areas that would benefit from a little extra care
          </p>
        </div>
        <Button variant="ghost" size="sm" className="gap-1 rounded-full" asChild>
          <Link href="/patient/health-tracking?tab=insights">
            View insights <ChevronRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <div className="mt-5 grid gap-3">
        {focusAreas.map((m) => (
          <FocusRow key={m.key} metric={m} />
        ))}
      </div>
    </div>
  );
}

function FocusRow({ metric }: { metric: Metric }) {
  const Icon = metric.icon;
  const displayValue = Math.round(metric.value);
  return (
    <div className="group flex items-center gap-4 rounded-2xl border border-border/60 bg-background/50 p-4 transition-all hover:border-primary/30 hover:bg-background">
      <span
        className={`flex h-11 w-11 items-center justify-center rounded-xl ${metric.color}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium">{metric.label}</p>
          <span className="text-sm font-medium tabular-nums text-muted-foreground">
            {displayValue}%
          </span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${displayValue}%`,
              background: progressColor(displayValue),
            }}
          />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Quick action card                                              */
/* -------------------------------------------------------------- */
interface QuickActionCardProps {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  gradient: string;
  iconBg: string;
  badge?: string;
}

function QuickActionCard({
  title,
  description,
  icon: Icon,
  href,
  gradient,
  iconBg,
  badge,
}: QuickActionCardProps) {
  return (
    <Link
      href={href}
      className={`group relative flex h-full flex-col overflow-hidden rounded-3xl border border-border/60 bg-card p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg`}
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${gradient}`}
      />
      <div className="relative flex items-start justify-between">
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm ${iconBg}`}
        >
          <Icon className="h-6 w-6" />
        </span>
        {badge && (
          <span className="rounded-full bg-gradient-to-r from-purple-500 to-pink-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
            {badge}
          </span>
        )}
      </div>
      <div className="relative mt-6 flex-1">
        <h4 className="text-lg font-semibold">{title}</h4>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="relative mt-5 flex items-center gap-1.5 text-sm font-medium text-primary">
        Open
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------- */
/* Helpers                                                        */
/* -------------------------------------------------------------- */
function interpretScore(score: number): {
  moodLabel: string;
  moodEmoji: string;
  moodColor: string;
} {
  if (score >= 75) {
    return {
      moodLabel: "You're doing wonderfully. Keep nurturing the good habits.",
      moodEmoji: "✨",
      moodColor: "hsl(162 78% 45%)",
    };
  }
  if (score >= 55) {
    return {
      moodLabel: "Steady progress — small, consistent wins make a big difference.",
      moodEmoji: "🌿",
      moodColor: "hsl(200 90% 55%)",
    };
  }
  if (score >= 35) {
    return {
      moodLabel: "Take it gently today. Let's focus on one thing that feels kind.",
      moodEmoji: "🌤️",
      moodColor: "hsl(40 95% 55%)",
    };
  }
  return {
    moodLabel: "Tough days happen. You're not alone — a short check-in can help.",
    moodEmoji: "💙",
    moodColor: "hsl(350 80% 60%)",
  };
}

function progressColor(value: number): string {
  if (value >= 70) return "hsl(162 78% 45%)";
  if (value >= 40) return "hsl(40 95% 55%)";
  return "hsl(350 80% 60%)";
}

function anxietyLabelToScore(label: string | number | undefined): number {
  if (typeof label === "number") return label;
  const v = String(label ?? "").toLowerCase();
  if (v === "severe") return 90;
  if (v === "moderate") return 60;
  if (v === "mild") return 30;
  if (v === "none") return 0;
  return 0;
}

function overallScoreFromReport(report: any): number {
  const mood = (report.mood || 0) * 10;
  const anxiety =
    typeof report.anxiety === "number"
      ? report.anxiety
      : anxietyLabelToScore(report.anxiety);
  const values = [
    mood,
    100 - anxiety,
    (report.sleep_quality || 0) * 10,
    (report.energy_levels || 0) * 10,
    (report.concentration || 0) * 10,
    (report.social_interactions || 0) * 10,
    (report.optimism || 0) * 10,
  ];
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}
