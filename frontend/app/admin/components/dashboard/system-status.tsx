'use client';

import { CheckCircle2, AlertCircle, Cpu, HardDrive, Zap } from 'lucide-react';

interface Metric {
  label: string;
  value: number;
  display: string;
  icon: React.ElementType;
  gradient: string;
}

interface Event {
  type: 'success' | 'warning';
  title: string;
  time: string;
}

const METRICS: Metric[] = [
  {
    label: 'API Response',
    value: 20,
    display: '120ms',
    icon: Zap,
    gradient: 'from-emerald-500 to-teal-400',
  },
  {
    label: 'Server Load',
    value: 42,
    display: '42%',
    icon: Cpu,
    gradient: 'from-blue-500 to-cyan-400',
  },
  {
    label: 'Memory Usage',
    value: 68,
    display: '68%',
    icon: HardDrive,
    gradient: 'from-amber-500 to-yellow-400',
  },
];

const EVENTS: Event[] = [
  { type: 'success', title: 'Database backup completed', time: 'Today, 04:30 AM' },
  { type: 'warning', title: 'High API traffic detected', time: 'Yesterday, 2:45 PM' },
  { type: 'success', title: 'System update completed', time: 'Yesterday, 1:12 AM' },
];

export function SystemStatus() {
  return (
    <div className="space-y-5">
      {/* Operational badge */}
      <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent p-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <span className="text-sm font-semibold">All Systems Operational</span>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          Live
        </span>
      </div>

      {/* Metrics */}
      <div className="space-y-3">
        {METRICS.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.label} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  {m.label}
                </span>
                <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                  {m.display}
                </span>
              </div>
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${m.gradient} transition-all duration-700 ease-out`}
                  style={{ width: `${m.value}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Events timeline */}
      <div className="space-y-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Recent Events
        </span>
        <div className="space-y-2">
          {EVENTS.map((e, i) => (
            <div
              key={i}
              className="flex items-start gap-3 rounded-lg border border-border/40 bg-muted/30 p-2.5 transition-colors hover:bg-muted/50"
            >
              <div
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  e.type === 'success'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                {e.type === 'success' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold leading-tight">{e.title}</p>
                <p className="text-[11px] text-muted-foreground">{e.time}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
