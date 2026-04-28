"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  CalendarDays,
  Video,
  Clock,
  Stethoscope,
  Inbox,
  CheckCircle2,
  XCircle,
  Hourglass,
  CircleDot,
  MapPin,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Appointment {
  _id: string;
  doctorName?: string;
  doctorSpecialty?: string;
  status:
    | "pending"
    | "confirmed"
    | "completed"
    | "cancelled"
    | "rejected"
    | string;
  type?: string;
  createdAt: string;
  appointmentDate?: string;
  appointmentTime?: string;
  meetingLink?: string;
}

type FilterKey = "upcoming" | "past" | "all";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "past", label: "Past" },
  { key: "all", label: "All" },
];

export function ConsultationHistory({
  appointments = [],
  loading = false,
}: {
  appointments?: Appointment[];
  loading?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("upcoming");

  useEffect(() => {
    setMounted(true);
  }, []);

  const filtered = useMemo(() => {
    const upcomingStatuses = new Set(["pending", "confirmed"]);
    const pastStatuses = new Set(["completed", "cancelled", "rejected"]);
    const sorted = [...appointments].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    if (filter === "upcoming") {
      return sorted.filter((a) => upcomingStatuses.has(a.status));
    }
    if (filter === "past") {
      return sorted.filter((a) => pastStatuses.has(a.status));
    }
    return sorted;
  }, [appointments, filter]);

  return (
    <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm md:p-8">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
            <Stethoscope className="h-3.5 w-3.5" />
            Step 2
          </div>
          <h3 className="mt-1 text-xl font-semibold">
            Your consultation history
          </h3>
          <p className="text-sm text-muted-foreground">
            Track every appointment, past and present.
          </p>
        </div>

        <div className="flex rounded-full bg-muted p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-medium transition-colors",
                filter === f.key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState filter={filter} />
      ) : (
        <div className="grid gap-3">
          {filtered.map((appointment) => (
            <AppointmentCard
              key={appointment._id}
              appointment={appointment}
              mounted={mounted}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Appointment card                                               */
/* -------------------------------------------------------------- */
function AppointmentCard({
  appointment,
  mounted,
}: {
  appointment: Appointment;
  mounted: boolean;
}) {
  const initials = (appointment.doctorName || "Dr")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2);

  const status = appointment.status as
    | "pending"
    | "confirmed"
    | "completed"
    | "cancelled"
    | "rejected";

  const statusInfo = STATUS_META[status] || STATUS_META.pending;
  const StatusIcon = statusInfo.icon;
  const isVirtual = (appointment.type || "").toLowerCase().includes("virtual");

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border/60 bg-background/50 transition-all hover:border-primary/30 hover:shadow-md">
      {/* Left status accent bar */}
      <div
        className="absolute inset-y-0 left-0 w-1"
        style={{ background: statusInfo.color }}
        aria-hidden
      />

      <div className="flex flex-col gap-4 p-5 pl-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <Avatar className="h-12 w-12 ring-2 ring-background">
            <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0">
            <p className="font-semibold leading-tight">
              {appointment.doctorName || "Unknown provider"}
            </p>
            <p className="text-xs text-muted-foreground">
              {appointment.doctorSpecialty || "Specialist"}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                {mounted ? formatDate(appointment.createdAt) : appointment.createdAt}
              </span>
              {appointment.appointmentTime && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  {appointment.appointmentTime}
                </span>
              )}
              {appointment.type && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5">
                  {isVirtual ? (
                    <Video className="h-3 w-3" />
                  ) : (
                    <MapPin className="h-3 w-3" />
                  )}
                  <span className="capitalize">{appointment.type}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 md:flex-shrink-0">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize",
              statusInfo.bg,
              statusInfo.text,
            )}
          >
            <StatusIcon className="h-3.5 w-3.5" />
            {appointment.status}
          </span>

          {appointment.status === "confirmed" && appointment.meetingLink && (
            <Button
              size="sm"
              className="rounded-full shadow-md"
              onClick={() => window.open(appointment.meetingLink, "_blank")}
            >
              <Video className="mr-2 h-4 w-4" />
              Join meeting
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* States                                                         */
/* -------------------------------------------------------------- */
function LoadingState() {
  return (
    <div className="flex items-center justify-center gap-3 rounded-2xl border border-dashed border-border/60 bg-muted/20 py-12 text-muted-foreground">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <span className="text-sm">Loading appointments…</span>
    </div>
  );
}

function EmptyState({ filter }: { filter: FilterKey }) {
  const labels: Record<FilterKey, { title: string; sub: string }> = {
    upcoming: {
      title: "No upcoming sessions",
      sub: "Pick a provider above to schedule your first appointment.",
    },
    past: {
      title: "No past appointments",
      sub: "Once a session is completed, it'll show up here.",
    },
    all: {
      title: "No appointments yet",
      sub: "Your consultation history will appear here.",
    },
  };
  const { title, sub } = labels[filter];

  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/60 bg-muted/20 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 ring-8 ring-primary/5">
        <Inbox className="h-6 w-6 text-primary" />
      </span>
      <div>
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Helpers                                                        */
/* -------------------------------------------------------------- */
function formatDate(dateString: string): string {
  try {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateString;
  }
}

const STATUS_META: Record<
  "pending" | "confirmed" | "completed" | "cancelled" | "rejected",
  {
    icon: React.ComponentType<{ className?: string }>;
    bg: string;
    text: string;
    color: string;
  }
> = {
  pending: {
    icon: Hourglass,
    bg: "bg-amber-500/10",
    text: "text-amber-600 dark:text-amber-300",
    color: "rgb(245 158 11)",
  },
  confirmed: {
    icon: CircleDot,
    bg: "bg-sky-500/10",
    text: "text-sky-600 dark:text-sky-300",
    color: "rgb(14 165 233)",
  },
  completed: {
    icon: CheckCircle2,
    bg: "bg-emerald-500/10",
    text: "text-emerald-600 dark:text-emerald-300",
    color: "rgb(16 185 129)",
  },
  cancelled: {
    icon: XCircle,
    bg: "bg-muted",
    text: "text-muted-foreground",
    color: "rgb(148 163 184)",
  },
  rejected: {
    icon: XCircle,
    bg: "bg-rose-500/10",
    text: "text-rose-600 dark:text-rose-300",
    color: "rgb(244 63 94)",
  },
};
