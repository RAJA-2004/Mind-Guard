"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { ConsultationHistory } from "./consultation-history";
import { DoctorInfoPopup } from "./doctor-info-popup";
import { apiUrl, userIdKey } from "@/lib/config";
import {
  Star,
  Sparkles,
  ArrowRight,
  Users,
  CalendarClock,
  AlertCircle,
  Search,
  Inbox,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Doctor {
  id: number | string;
  _id?: string;
  name: string;
  fullName?: string;
  email: string;
  specialty: string;
  specialization?: string;
  yearsOfExperience: number;
  rating: number;
  reviews: number;
  avatar: string;
  available: boolean;
  bookingLink: string;
}

interface Appointment {
  _id: string;
  doctorName: string;
  doctorSpecialty: string;
  patientName: string;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "rejected";
  type: string;
  createdAt: string;
  appointmentDate?: string;
  appointmentTime?: string;
}

export function ConsultationCalendar() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [showDoctorInfo, setShowDoctorInfo] = useState(false);
  const [fetchingDoctors, setFetchingDoctors] = useState(true);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [fetchingAppointments, setFetchingAppointments] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "available">("all");

  const fetchAppointments = async () => {
    try {
      setFetchingAppointments(true);
      const patientId = localStorage.getItem(userIdKey);
      const token = localStorage.getItem("mindguard_token");

      if (!patientId || !token) {
        return;
      }

      const response = await fetch(
        `${apiUrl}/api/appointments/patient/${patientId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) throw new Error("Failed to fetch appointments");

      const data = await response.json();
      if (data.success && Array.isArray(data.data)) {
        setAppointments(data.data);
      }
    } catch (err) {
      console.error("Error fetching appointments:", err);
    } finally {
      setFetchingAppointments(false);
    }
  };

  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        setFetchingDoctors(true);
        const response = await fetch("/api/doctors");
        if (!response.ok) throw new Error("Failed to fetch doctors");
        const data = await response.json();
        if (data.status === "success" && Array.isArray(data.data)) {
          setDoctors(data.data);
        } else {
          throw new Error("Invalid data format");
        }
      } catch (err) {
        console.error("Error fetching doctors:", err);
        setError("Unable to load doctors. Please try again later.");
      } finally {
        setFetchingDoctors(false);
      }
    };

    fetchDoctors();
    fetchAppointments();
  }, []);

  const handleDoctorClick = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setShowDoctorInfo(true);
  };

  const handleAppointmentBooked = () => {
    fetchAppointments();
  };

  // Find next upcoming appointment for the side panel.
  const nextAppointment = useMemo(() => {
    return appointments
      .filter((a) => a.status === "pending" || a.status === "confirmed")
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0];
  }, [appointments]);

  // Filter / search providers.
  const filteredDoctors = useMemo(() => {
    return doctors.filter((d) => {
      if (filter === "available" && !d.available) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          d.name.toLowerCase().includes(q) ||
          (d.specialty || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [doctors, search, filter]);

  const availableCount = doctors.filter((d) => d.available).length;

  return (
    <div className="space-y-6">
      {/* -------------------------------------------------- */}
      {/* Provider section + side stats                       */}
      {/* -------------------------------------------------- */}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Provider list card */}
        <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card p-6 shadow-sm md:p-8">
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                Step 1
              </div>
              <h2 className="mt-1 text-xl font-semibold">Choose your provider</h2>
              <p className="text-sm text-muted-foreground">
                Browse our verified clinicians and tap one to view full profile
                & book.
              </p>
            </div>

            <div className="flex flex-1 flex-col gap-2 md:max-w-md md:flex-row md:items-center md:justify-end">
              <div className="relative flex-1 md:max-w-[220px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or specialty"
                  className="w-full rounded-full border border-border/60 bg-background py-2 pl-9 pr-3 text-sm outline-none transition-colors focus:border-primary"
                />
              </div>
              <div className="flex rounded-full bg-muted p-1">
                <button
                  onClick={() => setFilter("all")}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    filter === "all"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  All
                </button>
                <button
                  onClick={() => setFilter("available")}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    filter === "available"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Available
                </button>
              </div>
            </div>
          </div>

          {/* Errors */}
          {error && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-destructive">
              <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold">Couldn't load providers</p>
                <p className="text-sm opacity-80">{error}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => window.location.reload()}
              >
                Retry
              </Button>
            </div>
          )}

          {/* Provider grid */}
          <div className="grid gap-3 sm:grid-cols-2">
            {fetchingDoctors ? (
              <DoctorSkeletons />
            ) : (
              filteredDoctors.map((doctor) => (
                <DoctorCard
                  key={doctor.id}
                  doctor={doctor}
                  selected={selectedDoctor?.id === doctor.id}
                  onClick={() => handleDoctorClick(doctor)}
                />
              ))
            )}
          </div>

          {/* Empty state */}
          {!fetchingDoctors && filteredDoctors.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/60 bg-muted/30 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                <Inbox className="h-6 w-6 text-muted-foreground" />
              </span>
              <div>
                <p className="font-medium">No providers match</p>
                <p className="text-sm text-muted-foreground">
                  Try adjusting your search or filters.
                </p>
              </div>
            </div>
          )}

          {/* Helper */}
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground/80">
            <Sparkles className="h-4 w-4 flex-shrink-0 text-primary" />
            <p>
              Tap any provider to view their bio, specialties and pick a time
              that works for you.
            </p>
          </div>
        </div>

        {/* Side: stats + next session */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <StatCard
              icon={Users}
              label="Providers"
              value={fetchingDoctors ? "—" : String(doctors.length)}
              tint="text-sky-500 bg-sky-500/10"
            />
            <StatCard
              icon={Sparkles}
              label="Available now"
              value={fetchingDoctors ? "—" : String(availableCount)}
              tint="text-emerald-500 bg-emerald-500/10"
            />
          </div>

          <NextAppointmentCard
            appointment={nextAppointment}
            loading={fetchingAppointments}
          />
        </div>
      </div>

      {/* -------------------------------------------------- */}
      {/* Consultation history                               */}
      {/* -------------------------------------------------- */}
      <ConsultationHistory
        appointments={appointments}
        loading={fetchingAppointments}
      />

      {/* Booking modal */}
      {showDoctorInfo && selectedDoctor && (
        <DoctorInfoPopup
          doctor={selectedDoctor}
          onClose={() => setShowDoctorInfo(false)}
          onAppointmentBooked={handleAppointmentBooked}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Doctor card                                                    */
/* -------------------------------------------------------------- */
function DoctorCard({
  doctor,
  selected,
  onClick,
}: {
  doctor: Doctor;
  selected: boolean;
  onClick: () => void;
}) {
  const initials = doctor.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2);

  return (
    <button
      onClick={onClick}
      className={cn(
        "group relative overflow-hidden rounded-2xl border bg-background p-4 text-left transition-all",
        "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
        selected
          ? "border-primary/60 ring-2 ring-primary/30"
          : "border-border/60",
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-primary/10 opacity-0 blur-2xl transition-opacity group-hover:opacity-100"
      />
      <div className="relative flex items-start gap-3">
        <div className="relative">
          <Avatar className="h-12 w-12 ring-2 ring-background">
            <AvatarImage src={doctor.avatar} />
            <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
          <span
            className={cn(
              "absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-background",
              doctor.available ? "bg-emerald-500" : "bg-muted-foreground/40",
            )}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-semibold">{doctor.name}</p>
            <span
              className={cn(
                "flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                doctor.available
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {doctor.available ? "Available" : "Busy"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{doctor.specialty}</p>

          <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="font-medium text-foreground">
                {doctor.rating?.toFixed(1) ?? "—"}
              </span>
              <span>({doctor.reviews ?? 0})</span>
            </span>
            {doctor.yearsOfExperience > 0 && (
              <span>{doctor.yearsOfExperience} yrs exp</span>
            )}
          </div>
        </div>
      </div>

      <div className="relative mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-sm">
        <span className="text-muted-foreground">View profile</span>
        <ArrowRight className="h-4 w-4 text-primary transition-transform group-hover:translate-x-0.5" />
      </div>
    </button>
  );
}

function DoctorSkeletons() {
  return (
    <>
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-border/60 bg-background p-4"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="h-12 w-12 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
          <Skeleton className="mt-4 h-3 w-full" />
        </div>
      ))}
    </>
  );
}

/* -------------------------------------------------------------- */
/* Side panels                                                    */
/* -------------------------------------------------------------- */
function StatCard({
  icon: Icon,
  label,
  value,
  tint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tint: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", tint)}>
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="text-xl font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}

function NextAppointmentCard({
  appointment,
  loading,
}: {
  appointment?: Appointment;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="rounded-3xl border border-border/60 bg-card p-5 shadow-sm">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="mt-3 h-12 w-full" />
        <Skeleton className="mt-2 h-3 w-2/3" />
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-primary/15 blur-2xl"
        />
        <div className="relative">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Next session
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarClock className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold">No upcoming sessions</p>
              <p className="text-xs text-muted-foreground">
                Pick a provider to book your first one
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/15 via-card to-card p-6 shadow-sm">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-primary/30 blur-2xl"
      />
      <div className="relative">
        <p className="text-[11px] uppercase tracking-wide text-primary">
          Next session
        </p>
        <p className="mt-2 text-lg font-semibold leading-tight">
          {appointment.doctorName}
        </p>
        <p className="text-xs text-muted-foreground">
          {appointment.doctorSpecialty}
        </p>
        <div className="mt-3 flex items-center gap-2 text-sm">
          <CalendarClock className="h-4 w-4 text-primary" />
          <span className="font-medium">{formatShortDate(appointment.createdAt)}</span>
        </div>
        <div className="mt-3">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
              statusBadgeClasses(appointment.status),
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", statusDotClass(appointment.status))} />
            {appointment.status}
          </span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Helpers                                                        */
/* -------------------------------------------------------------- */
function formatShortDate(d: string): string {
  try {
    return new Date(d).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return d;
  }
}

function statusBadgeClasses(status: Appointment["status"]): string {
  switch (status) {
    case "pending":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-300";
    case "confirmed":
      return "bg-sky-500/10 text-sky-600 dark:text-sky-300";
    case "completed":
      return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300";
    case "cancelled":
      return "bg-muted text-muted-foreground";
    case "rejected":
      return "bg-rose-500/10 text-rose-600 dark:text-rose-300";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function statusDotClass(status: Appointment["status"]): string {
  switch (status) {
    case "pending":
      return "bg-amber-500";
    case "confirmed":
      return "bg-sky-500";
    case "completed":
      return "bg-emerald-500";
    case "cancelled":
      return "bg-muted-foreground";
    case "rejected":
      return "bg-rose-500";
    default:
      return "bg-muted-foreground";
  }
}
