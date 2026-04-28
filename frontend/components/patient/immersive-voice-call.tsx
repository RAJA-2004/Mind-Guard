"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, MicOff, X, AudioLines } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Status of the conversational voice agent.
 *  - `connecting` – warming up TTS / waiting for the first question.
 *  - `talking`    – the AI is currently speaking.
 *  - `listening`  – the mic is open, waiting for the user.
 *  - `thinking`   – we have an answer and are processing / scoring it.
 *  - `analyzing`  – the assessment is complete and we're producing
 *    insights from the backend.
 */
export type VoiceCallStatus =
  | "connecting"
  | "talking"
  | "listening"
  | "thinking"
  | "analyzing";

interface ImmersiveVoiceCallProps {
  /** Whether the immersive overlay is open. */
  open: boolean;
  /** Current status of the agent / mic. */
  status: VoiceCallStatus;
  /** Friendly title shown under the avatar (e.g. "MindGuard AI"). */
  agentName?: string;
  /** Tagline shown below the agent name. */
  agentTagline?: string;
  /** URL of the avatar image rendered in the centre of the orb. */
  avatarUrl?: string;
  /** Optional caption (e.g. the current question being asked). */
  caption?: string;
  /** Optional progress (0..1) — shown as a thin bar at the top. */
  progress?: number;
  /** Whether the mic is currently muted. */
  muted?: boolean;
  /** Toggle the mute state. */
  onToggleMute?: () => void;
  /** End the call / close the overlay. */
  onEndCall?: () => void;
}

/**
 * A full-screen, JotForm-style conversational voice UI.
 *
 * Renders a centred animated avatar surrounded by a cloud of
 * continuously revolving particle dots, plus a status indicator
 * (Talking / Listening / Thinking…) and large Mute / End-call
 * controls at the bottom — designed to feel immersive and
 * "phone-call"-like rather than a clinical questionnaire.
 */
export function ImmersiveVoiceCall({
  open,
  status,
  agentName = "MindGuard",
  agentTagline = "Mental Health Support Buddy and Companion",
  avatarUrl,
  caption,
  progress,
  muted = false,
  onToggleMute,
  onEndCall,
}: ImmersiveVoiceCallProps) {
  const [elapsed, setElapsed] = useState(0);
  const startedAtRef = useRef<number | null>(null);

  // Track call duration while the overlay is open, similar to a
  // phone-call timer.
  useEffect(() => {
    if (!open) {
      startedAtRef.current = null;
      setElapsed(0);
      return;
    }
    startedAtRef.current = Date.now();
    const id = setInterval(() => {
      if (startedAtRef.current) {
        setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [open]);

  // Pre-compute particle positions once.  We render two concentric
  // clouds rotating in opposite directions for a richer, more
  // organic feel than a single ring.
  const innerParticles = useMemo(() => buildParticles(60, 110, 140), []);
  const outerParticles = useMemo(() => buildParticles(80, 150, 195), []);

  if (!open) return null;

  const statusLabel: Record<VoiceCallStatus, string> = {
    connecting: "Connecting",
    talking: "Talking",
    listening: "Listening",
    thinking: "Thinking",
    analyzing: "Analyzing",
  };

  const accentColor =
    status === "listening"
      ? "rgb(34 197 94)" /* green-500 */
      : status === "analyzing"
      ? "rgb(168 85 247)" /* purple-500 */
      : "hsl(var(--primary))";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="voice-ambient-bg relative w-full max-w-md overflow-hidden rounded-3xl border border-border/50 shadow-2xl">
        {/* ---------------------------------------------- */}
        {/* Top bar — branding + optional progress         */}
        {/* ---------------------------------------------- */}
        <div className="flex items-center justify-between px-6 pt-6">
          <div className="flex items-center gap-2 rounded-full bg-background/70 px-3 py-1.5 backdrop-blur">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <AudioLines className="h-4 w-4" />
            </span>
            <span className="text-sm font-medium">Voice</span>
          </div>

          <div className="rounded-full bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
            {formatTime(elapsed)}
          </div>
        </div>

        {progress !== undefined && (
          <div className="mx-6 mt-3 h-1 overflow-hidden rounded-full bg-border/60">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }}
            />
          </div>
        )}

        {/* ---------------------------------------------- */}
        {/* Centre stage — orbiting particles + avatar     */}
        {/* ---------------------------------------------- */}
        <div className="relative mx-auto mt-6 flex h-[420px] w-full items-center justify-center">
          {/* Soft rotating halo behind everything */}
          <div
            className="absolute h-[360px] w-[360px] rounded-full opacity-60"
            style={{
              background:
                "conic-gradient(from 0deg, hsl(var(--primary) / 0.0), hsl(var(--primary) / 0.45), hsl(var(--primary) / 0.0) 60%)",
              filter: "blur(40px)",
              animation: "voice-orb-spin 14s linear infinite",
            }}
          />

          {/* Outer particle cloud (revolves slowly counter-clockwise) */}
          <ParticleCloud
            particles={outerParticles}
            durationSeconds={28}
            reverse
            color={accentColor}
            active={status !== "connecting"}
          />

          {/* Inner particle cloud (revolves clockwise, faster) */}
          <ParticleCloud
            particles={innerParticles}
            durationSeconds={18}
            color={accentColor}
            active={status !== "connecting"}
          />

          {/* Avatar bubble */}
          <div
            className={cn(
              "relative z-10 h-[180px] w-[180px] rounded-full border-4 border-background shadow-xl overflow-hidden",
              "ring-4 ring-primary/20",
            )}
            style={{
              animation:
                status === "talking" || status === "listening"
                  ? "voice-breathe 2.4s ease-in-out infinite"
                  : undefined,
            }}
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={agentName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary to-secondary text-5xl font-bold text-primary-foreground">
                {agentName.charAt(0)}
              </div>
            )}
          </div>
        </div>

        {/* ---------------------------------------------- */}
        {/* Agent identity                                 */}
        {/* ---------------------------------------------- */}
        <div className="px-6 text-center">
          <div className="flex items-center justify-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight">{agentName}</h2>
            <span className="rounded-md bg-foreground px-1.5 py-0.5 text-[10px] font-bold uppercase text-background">
              AI
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{agentTagline}</p>
        </div>

        {/* ---------------------------------------------- */}
        {/* Status indicator                               */}
        {/* ---------------------------------------------- */}
        <div className="mt-4 flex items-center justify-center gap-3 px-6">
          <span
            className="text-base font-medium"
            style={{ color: accentColor }}
          >
            {statusLabel[status]}
          </span>

          {status === "talking" || status === "listening" ? (
            <span aria-hidden className="flex items-end h-4">
              <span className="voice-eq-bar" style={{ background: accentColor }} />
              <span className="voice-eq-bar" style={{ background: accentColor }} />
              <span className="voice-eq-bar" style={{ background: accentColor }} />
              <span className="voice-eq-bar" style={{ background: accentColor }} />
            </span>
          ) : (
            <span className="flex gap-1">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  background: accentColor,
                  animation: "voice-particle-twinkle 1.2s ease-in-out infinite",
                }}
              />
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  background: accentColor,
                  animation: "voice-particle-twinkle 1.2s ease-in-out infinite 0.2s",
                }}
              />
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  background: accentColor,
                  animation: "voice-particle-twinkle 1.2s ease-in-out infinite 0.4s",
                }}
              />
            </span>
          )}

          <span className="font-mono text-sm text-muted-foreground">
            {formatTime(elapsed)}
          </span>
        </div>

        {/* Optional caption (current question / hint) */}
        {caption && (
          <p className="mx-auto mt-4 max-w-sm px-6 text-center text-sm leading-relaxed text-foreground/80">
            {caption}
          </p>
        )}

        {/* ---------------------------------------------- */}
        {/* Controls                                        */}
        {/* ---------------------------------------------- */}
        <div className="flex items-center justify-center gap-12 px-6 py-8">
          <button
            type="button"
            onClick={onToggleMute}
            className="group flex flex-col items-center gap-2"
            aria-label={muted ? "Unmute" : "Mute"}
          >
            <span
              className={cn(
                "flex h-14 w-14 items-center justify-center rounded-full transition-all",
                "bg-foreground/5 hover:bg-foreground/10 active:scale-95",
                muted && "bg-destructive/15 text-destructive",
              )}
            >
              {muted ? (
                <MicOff className="h-6 w-6" />
              ) : (
                <Mic className="h-6 w-6" />
              )}
            </span>
            <span className="text-xs text-muted-foreground">
              {muted ? "Unmute" : "Mute"}
            </span>
          </button>

          <button
            type="button"
            onClick={onEndCall}
            className="group flex flex-col items-center gap-2"
            aria-label="End call"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500 text-white shadow-lg transition-all hover:bg-red-600 active:scale-95">
              <X className="h-6 w-6" />
            </span>
            <span className="text-xs text-muted-foreground">End Call</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Helpers                                                        */
/* -------------------------------------------------------------- */

interface Particle {
  angle: number;
  radius: number;
  size: number;
  delay: number;
  twinkleDelay: number;
}

function buildParticles(count: number, minRadius: number, maxRadius: number): Particle[] {
  const out: Particle[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      angle: Math.round((360 / count) * i + Math.random() * 8),
      radius: Math.round(minRadius + Math.random() * (maxRadius - minRadius)),
      size: Math.random() < 0.15 ? 4 : Math.random() < 0.5 ? 3 : 2,
      delay: -Math.random() * 28,
      twinkleDelay: Math.random() * 2,
    });
  }
  return out;
}

interface ParticleCloudProps {
  particles: Particle[];
  durationSeconds: number;
  reverse?: boolean;
  color: string;
  active: boolean;
}

function ParticleCloud({
  particles,
  durationSeconds,
  reverse = false,
  color,
  active,
}: ParticleCloudProps) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {particles.map((p, idx) => (
        <span
          key={idx}
          aria-hidden
          className="absolute rounded-full"
          style={{
            width: p.size,
            height: p.size,
            background: color,
            boxShadow: `0 0 6px ${color}`,
            // Two layered animations: continuous orbit + soft twinkle.
            animation: `voice-particle-orbit ${durationSeconds}s linear infinite ${p.delay}s${reverse ? " reverse" : ""}, voice-particle-twinkle 2.4s ease-in-out infinite ${p.twinkleDelay}s`,
            // Custom properties consumed by the orbit keyframes.
            // We cast to any because React typings don't know about
            // CSS custom property strings.
            ["--angle" as any]: `${p.angle}deg`,
            ["--radius" as any]: `${p.radius}px`,
            opacity: active ? 1 : 0.5,
            transition: "opacity 0.4s ease",
          }}
        />
      ))}
    </div>
  );
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}
