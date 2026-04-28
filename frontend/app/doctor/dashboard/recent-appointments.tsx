import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Calendar,
  Clock,
  Video,
  Calendar as CalendarIcon,
  MapPin,
} from "lucide-react";
import Link from "next/link";

interface Appointment {
  id: string;
  patientName: string;
  patientImage?: string;
  date: string;
  time: string;
  status: "upcoming" | "completed" | "cancelled";
  type: "in-person" | "video";
}

interface RecentAppointmentsProps {
  appointments: Appointment[];
}

const STATUS_STYLES: Record<
  Appointment["status"],
  { label: string; chip: string; dot: string; ring: string }
> = {
  upcoming: {
    label: "Upcoming",
    chip: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    dot: "bg-amber-500",
    ring: "ring-amber-500/40",
  },
  completed: {
    label: "Completed",
    chip: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    dot: "bg-emerald-500",
    ring: "ring-emerald-500/40",
  },
  cancelled: {
    label: "Cancelled",
    chip: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
    dot: "bg-rose-500",
    ring: "ring-rose-500/40",
  },
};

export function RecentAppointments({ appointments }: RecentAppointmentsProps) {
  return (
    <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-shadow hover:shadow-lg hover:shadow-primary/5">
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-inset ring-white/10">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div>
            <CardTitle>Today&apos;s Appointments</CardTitle>
            <CardDescription>
              {appointments.length > 0
                ? `You have ${appointments.length} appointment${appointments.length > 1 ? "s" : ""} scheduled for today.`
                : "You don't have any appointments scheduled for today."}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {appointments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-full bg-muted/60 p-4 mb-4 ring-1 ring-border/50">
              <CalendarIcon className="h-7 w-7 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No Appointments Today</h3>
            <p className="text-muted-foreground text-center mb-6 text-sm max-w-sm">
              When patients schedule appointments, they&apos;ll appear here.
            </p>
            <Link href="/doctor/patients">
              <Button variant="outline">View Patients</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {appointments.map((appointment) => {
              const style = STATUS_STYLES[appointment.status] || STATUS_STYLES.upcoming;
              return (
                <div
                  key={appointment.id}
                  className="group flex items-center justify-between gap-4 rounded-xl border border-border/40 bg-muted/20 p-4 transition-all hover:border-border/70 hover:bg-muted/40"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative">
                      <Avatar
                        className={`h-11 w-11 ring-2 ring-offset-2 ring-offset-background ${style.ring}`}
                      >
                        <AvatarImage src={appointment.patientImage} />
                        <AvatarFallback className="bg-gradient-to-br from-primary/80 to-primary/40 text-primary-foreground font-semibold">
                          {appointment.patientName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background ${style.dot}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-tight truncate">
                        {appointment.patientName}
                      </p>
                      <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {appointment.date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {appointment.time}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {appointment.type === "video" ? (
                            <>
                              <Video className="h-3 w-3 text-blue-500" />
                              Video
                            </>
                          ) : (
                            <>
                              <MapPin className="h-3 w-3 text-emerald-500" />
                              In-person
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${style.chip}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                      {style.label}
                    </span>
                    <Link href="/doctor/patients">
                      <Button
                        size="sm"
                        variant="outline"
                        className="opacity-70 transition-opacity group-hover:opacity-100"
                      >
                        View
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
