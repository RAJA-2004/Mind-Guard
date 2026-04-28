"use client";

import { ConsultationCalendar } from "@/components/patient/consultation-calendar";
import { RoomBookingProvider } from "@/lib/hooks/use-room-booking";
import { CalendarDays, Stethoscope, ShieldCheck, Video } from "lucide-react";

export default function Consultations() {
  return (
    <RoomBookingProvider>
      <div className="w-full space-y-6">
        {/* Hero header */}
        <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/10 via-background to-accent/5 p-6 md:p-8">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/15 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-20 -left-20 h-56 w-56 rounded-full bg-accent/15 blur-3xl"
          />
          <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <Stethoscope className="h-3.5 w-3.5" />
                Doctor Consultations
              </div>
              <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
                Talk to a licensed therapist
              </h1>
              <p className="max-w-2xl text-muted-foreground">
                Book virtual or in-person appointments with experienced
                clinicians who understand what you're going through. Most
                sessions can be scheduled within 24 hours.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-background/70 px-3 py-1.5 backdrop-blur">
                <Video className="h-3.5 w-3.5 text-primary" />
                Virtual & in-person
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-background/70 px-3 py-1.5 backdrop-blur">
                <CalendarDays className="h-3.5 w-3.5 text-primary" />
                Same-week availability
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-background/70 px-3 py-1.5 backdrop-blur">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                Confidential
              </span>
            </div>
          </div>
        </div>

        <ConsultationCalendar />
      </div>
    </RoomBookingProvider>
  );
}
