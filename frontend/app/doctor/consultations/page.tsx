"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Calendar,
  Clock,
  Video,
  CheckCircle,
  XCircle,
  AlertCircle,
  ExternalLink,
  Loader2,
  CalendarCheck,
  Inbox,
  CalendarDays,
} from "lucide-react";
import { apiUrl } from "@/lib/config";
import { toast } from "@/components/ui/use-toast";
import { ApproveConsultationDialog } from "@/components/doctor/approve-consultation-dialog";
import { format } from "date-fns";

interface Consultation {
  _id: string;
  patientName: string;
  patientEmail: string;
  patientAge: string;
  patientGender: string;
  mentalHealthConcern?: string;
  symptoms?: string;
  status: string;
  appointmentDate?: string;
  appointmentTime?: string;
  meetingLink?: string;
  meetingProvider?: string;
  doctorNotes?: string;
  createdAt: string;
}

type StatusKind = "pending" | "confirmed" | "completed" | "rejected" | "cancelled";

const STATUS_STYLES: Record<
  StatusKind,
  { label: string; chip: string; dot: string; ring: string; iconBg: string }
> = {
  pending: {
    label: "Pending",
    chip: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    dot: "bg-amber-500",
    ring: "ring-amber-500/40",
    iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  },
  confirmed: {
    label: "Confirmed",
    chip: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    dot: "bg-emerald-500",
    ring: "ring-emerald-500/40",
    iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
  completed: {
    label: "Completed",
    chip: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
    dot: "bg-blue-500",
    ring: "ring-blue-500/40",
    iconBg: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  },
  rejected: {
    label: "Rejected",
    chip: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
    dot: "bg-rose-500",
    ring: "ring-rose-500/40",
    iconBg: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  },
  cancelled: {
    label: "Cancelled",
    chip: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
    dot: "bg-rose-500",
    ring: "ring-rose-500/40",
    iconBg: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  },
};

function StatusBadge({ status }: { status: string }) {
  const kind = (status as StatusKind) || "pending";
  const style = STATUS_STYLES[kind] || STATUS_STYLES.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${style.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  iconBg,
  glow,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  iconBg: string;
  glow: string;
}) {
  return (
    <Card
      className={`group relative overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:shadow-lg ${glow}`}
    >
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
            {value}
          </p>
        </div>
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl ${iconBg} ring-1 ring-inset ring-white/10 transition-transform group-hover:scale-105`}
        >
          <Icon className="h-6 w-6" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function ConsultationsPage() {
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedConsultation, setSelectedConsultation] =
    useState<Consultation | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);

  const fetchConsultations = async () => {
    try {
      setLoading(true);

      const doctorId =
        localStorage.getItem("doctor_id") ||
        localStorage.getItem("mindguard_user_id") ||
        localStorage.getItem("doctorId");

      if (!doctorId) {
        throw new Error("Doctor ID not found. Please log in again.");
      }

      const token =
        localStorage.getItem("doctor_token") ||
        localStorage.getItem("mindguard_token") ||
        localStorage.getItem("token");

      if (!token) {
        throw new Error("Authentication token not found. Please log in again.");
      }

      const authToken = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
      const xAuthToken = token.startsWith("Bearer ")
        ? token.split(" ")[1]
        : token;

      const appointmentsResponse = await fetch(
        `${apiUrl}/api/appointments/doctor/${doctorId}`,
        {
          headers: {
            Authorization: authToken,
            "x-auth-token": xAuthToken,
            "Content-Type": "application/json",
          },
        }
      );

      if (appointmentsResponse.ok) {
        const appointmentsData = await appointmentsResponse.json();
        if (appointmentsData.success && appointmentsData.data) {
          setConsultations(appointmentsData.data);
          return;
        }
      }

      const response = await fetch(
        `${apiUrl}/api/consultations/doctor/${doctorId}`,
        {
          headers: {
            Authorization: authToken,
            "x-auth-token": xAuthToken,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch consultations: ${response.status}`);
      }

      const data = await response.json();
      if (data.success && data.data) {
        setConsultations(data.data);
      } else {
        setConsultations([]);
      }
    } catch (error) {
      console.error("Error fetching consultations:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to load consultations",
        variant: "destructive",
      });
      setConsultations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConsultations();
  }, []);

  const handleApproveClick = (consultation: Consultation) => {
    setSelectedConsultation(consultation);
    setApproveDialogOpen(true);
  };

  const handleReject = async (consultationId: string) => {
    if (!confirm("Are you sure you want to reject this consultation request?")) {
      return;
    }

    try {
      const token =
        localStorage.getItem("doctor_token") ||
        localStorage.getItem("mindguard_token") ||
        localStorage.getItem("token");

      if (!token) {
        throw new Error("Authentication token not found");
      }

      const authToken = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
      const xAuthToken = token.startsWith("Bearer ")
        ? token.split(" ")[1]
        : token;

      const response = await fetch(
        `${apiUrl}/api/consultations/${consultationId}/reject`,
        {
          method: "PUT",
          headers: {
            Authorization: authToken,
            "x-auth-token": xAuthToken,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reason: "Unable to accommodate at this time",
          }),
        }
      );

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.msg || "Failed to reject consultation");
      }

      toast({
        title: "Success",
        description: "Consultation request rejected",
      });

      fetchConsultations();
    } catch (error) {
      console.error("Error rejecting consultation:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to reject consultation",
        variant: "destructive",
      });
    }
  };

  const renderConsultationCard = (consultation: Consultation) => {
    const kind = (consultation.status as StatusKind) || "pending";
    const style = STATUS_STYLES[kind] || STATUS_STYLES.pending;
    return (
      <Card
        key={consultation._id}
        className="group overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-all hover:border-border hover:shadow-lg hover:shadow-primary/5"
      >
        <CardContent className="p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4 flex-1 min-w-0">
              <Avatar
                className={`h-12 w-12 ring-2 ring-offset-2 ring-offset-background ${style.ring}`}
              >
                <AvatarFallback className="bg-gradient-to-br from-primary/80 to-primary/40 text-primary-foreground font-semibold">
                  {consultation.patientName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-lg leading-tight truncate">
                      {consultation.patientName}
                    </h3>
                    <p className="text-sm text-muted-foreground truncate">
                      {consultation.patientEmail}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {consultation.patientAge} years old •{" "}
                      <span className="capitalize">{consultation.patientGender}</span>
                    </p>
                  </div>
                  <StatusBadge status={consultation.status} />
                </div>

                {(consultation.mentalHealthConcern || consultation.symptoms) && (
                  <div className="rounded-lg border border-border/40 bg-muted/30 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Concern
                    </p>
                    <p className="text-sm">
                      {consultation.mentalHealthConcern || consultation.symptoms}
                    </p>
                  </div>
                )}

                {consultation.appointmentDate && (
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-muted/40 px-2.5 py-0.5 text-xs">
                      <Calendar className="h-3.5 w-3.5 text-emerald-500" />
                      {format(new Date(consultation.appointmentDate), "PPP")}
                    </span>
                    {consultation.appointmentTime && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-muted/40 px-2.5 py-0.5 text-xs">
                        <Clock className="h-3.5 w-3.5 text-blue-500" />
                        {consultation.appointmentTime}
                      </span>
                    )}
                  </div>
                )}

                {consultation.meetingLink && (
                  <div className="flex items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-500/5 p-2.5">
                    <Video className="h-4 w-4 text-blue-500 shrink-0" />
                    <a
                      href={consultation.meetingLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 truncate"
                    >
                      Join Meeting
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    {consultation.meetingProvider && (
                      <span className="ml-auto inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider shrink-0">
                        {consultation.meetingProvider}
                      </span>
                    )}
                  </div>
                )}

                {consultation.doctorNotes && (
                  <div className="text-sm">
                    <span className="font-medium">Notes: </span>
                    <span className="text-muted-foreground">
                      {consultation.doctorNotes}
                    </span>
                  </div>
                )}

                <p className="text-[11px] text-muted-foreground">
                  Requested {format(new Date(consultation.createdAt), "PPP p")}
                </p>
              </div>
            </div>

            <div className="flex flex-row sm:flex-col gap-2 shrink-0">
              {consultation.status === "pending" && (
                <>
                  <Button
                    size="sm"
                    onClick={() => handleApproveClick(consultation)}
                    className="whitespace-nowrap bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <CheckCircle className="h-4 w-4 mr-1.5" />
                    Approve & Schedule
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleReject(consultation._id)}
                    className="whitespace-nowrap border-rose-500/30 text-rose-600 hover:bg-rose-500/10 hover:text-rose-600 dark:text-rose-400"
                  >
                    <XCircle className="h-4 w-4 mr-1.5" />
                    Reject
                  </Button>
                </>
              )}
              {consultation.status === "confirmed" && consultation.meetingLink && (
                <Button size="sm" asChild className="whitespace-nowrap">
                  <a
                    href={consultation.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Video className="h-4 w-4 mr-1.5" />
                    Join Meeting
                  </a>
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const pendingConsultations = useMemo(
    () => consultations.filter((c) => c.status === "pending"),
    [consultations]
  );
  const confirmedConsultations = useMemo(
    () => consultations.filter((c) => c.status === "confirmed"),
    [consultations]
  );
  const completedConsultations = useMemo(
    () => consultations.filter((c) => c.status === "completed"),
    [consultations]
  );
  const rejectedConsultations = useMemo(
    () =>
      consultations.filter(
        (c) => c.status === "rejected" || c.status === "cancelled"
      ),
    [consultations]
  );

  const renderEmpty = (
    icon: React.ElementType,
    title: string,
    description: string
  ) => {
    const Icon = icon;
    return (
      <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
        <CardContent className="flex flex-col items-center justify-center py-14 text-center">
          <div className="rounded-full bg-muted/60 p-4 mb-4 ring-1 ring-border/50">
            <Icon className="h-7 w-7 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">{title}</h3>
          <p className="text-muted-foreground max-w-sm text-sm">{description}</p>
        </CardContent>
      </Card>
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading consultations…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Premium gradient hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-primary/10 via-card to-card p-6 shadow-sm">
        <div className="absolute -top-20 -right-20 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-12 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/20">
              <CalendarCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Consultation Requests
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Manage patient consultation requests and schedule appointments.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="bg-background/50 backdrop-blur self-start sm:self-auto"
            onClick={fetchConsultations}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Premium stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Inbox}
          label="Pending"
          value={pendingConsultations.length}
          iconBg="bg-amber-500/15 text-amber-600 dark:text-amber-400"
          glow="shadow-amber-500/10"
        />
        <StatCard
          icon={CalendarCheck}
          label="Confirmed"
          value={confirmedConsultations.length}
          iconBg="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          glow="shadow-emerald-500/10"
        />
        <StatCard
          icon={CheckCircle}
          label="Completed"
          value={completedConsultations.length}
          iconBg="bg-blue-500/15 text-blue-600 dark:text-blue-400"
          glow="shadow-blue-500/10"
        />
        <StatCard
          icon={XCircle}
          label="Rejected / Cancelled"
          value={rejectedConsultations.length}
          iconBg="bg-rose-500/15 text-rose-600 dark:text-rose-400"
          glow="shadow-rose-500/10"
        />
      </div>

      <Tabs defaultValue="pending" className="space-y-4">
        <TabsList className="bg-muted/60 backdrop-blur-sm p-1 h-auto">
          <TabsTrigger
            value="pending"
            className="data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            Pending
            {pendingConsultations.length > 0 && (
              <span className="ml-2 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                {pendingConsultations.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger
            value="confirmed"
            className="data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            Confirmed
            {confirmedConsultations.length > 0 && (
              <span className="ml-2 rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                {confirmedConsultations.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger
            value="completed"
            className="data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            Completed
            {completedConsultations.length > 0 && (
              <span className="ml-2 rounded-full bg-blue-500/15 px-1.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                {completedConsultations.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger
            value="rejected"
            className="data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            Rejected / Cancelled
            {rejectedConsultations.length > 0 && (
              <span className="ml-2 rounded-full bg-rose-500/15 px-1.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                {rejectedConsultations.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-3 mt-2">
          {pendingConsultations.length === 0
            ? renderEmpty(
                AlertCircle,
                "No Pending Requests",
                "You don't have any pending consultation requests at the moment."
              )
            : pendingConsultations.map(renderConsultationCard)}
        </TabsContent>

        <TabsContent value="confirmed" className="space-y-3 mt-2">
          {confirmedConsultations.length === 0
            ? renderEmpty(
                CalendarDays,
                "No Confirmed Consultations",
                "You don't have any confirmed consultations scheduled."
              )
            : confirmedConsultations.map(renderConsultationCard)}
        </TabsContent>

        <TabsContent value="completed" className="space-y-3 mt-2">
          {completedConsultations.length === 0
            ? renderEmpty(
                CheckCircle,
                "No Completed Consultations",
                "Completed consultations will appear here."
              )
            : completedConsultations.map(renderConsultationCard)}
        </TabsContent>

        <TabsContent value="rejected" className="space-y-3 mt-2">
          {rejectedConsultations.length === 0
            ? renderEmpty(
                XCircle,
                "No Rejected Consultations",
                "Rejected or cancelled consultations will appear here."
              )
            : rejectedConsultations.map(renderConsultationCard)}
        </TabsContent>
      </Tabs>

      {selectedConsultation && (
        <ApproveConsultationDialog
          open={approveDialogOpen}
          onOpenChange={setApproveDialogOpen}
          consultation={selectedConsultation}
          onSuccess={fetchConsultations}
        />
      )}
    </div>
  );
}
