"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  History as HistoryIcon,
  MessageSquare,
  ClipboardList,
  FileText,
  Loader2,
  AlertCircle,
  Sparkles,
  Bot,
  User,
  ExternalLink,
  Inbox,
  Clock,
} from "lucide-react";
import { apiUrl } from "@/lib/config";
import { cn } from "@/lib/utils";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

interface QuestionResponse {
  questionId: string;
  questionText: string;
  response: string | number;
  timestamp: string;
}

interface UserInteraction {
  _id: string;
  sessionId: string;
  interactionType: "chat" | "questionnaire" | "report";
  chatHistory: ChatMessage[];
  questionnaireResponses: QuestionResponse[];
  reportData?: {
    title: string;
    filename: string;
    filePath?: string;
    fileType: string;
    fileSize: number;
    uploadDate: string;
  };
  startTime: string;
  endTime: string;
}

interface PaginationInfo {
  total: number;
  page: number;
  pages: number;
}

type TabKey = "chat" | "questionnaire" | "report";

const TAB_META: Record<
  TabKey,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    description: string;
    accent: string; // hsl color used for active glow
  }
> = {
  chat: {
    label: "Chat",
    icon: MessageSquare,
    description: "Conversations with your AI companion",
    accent: "hsl(162 78% 45%)",
  },
  questionnaire: {
    label: "Questionnaires",
    icon: ClipboardList,
    description: "Mental health assessment responses",
    accent: "hsl(200 90% 55%)",
  },
  report: {
    label: "Reports",
    icon: FileText,
    description: "Uploaded medical reports & analysis",
    accent: "hsl(280 70% 60%)",
  },
};

export default function HistoryPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("chat");
  const [interactions, setInteractions] = useState<UserInteraction[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    total: 0,
    page: 1,
    pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const fetchHistory = async (type: TabKey, page: number = 1) => {
    try {
      setLoading(true);
      setError(null);
      const userId = localStorage.getItem("mindguard_user_id");

      if (!userId) {
        throw new Error("User ID not found");
      }

      const response = await fetch(
        `${apiUrl}/api/health-tracking/history/${userId}?type=${type}&page=${page}&limit=10`,
        { headers: { "Content-Type": "application/json" } },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || "Failed to fetch history");
      }

      const data = await response.json();
      setInteractions(data.interactions || []);
      setPagination(data.pagination || { total: 0, page: 1, pages: 1 });
      setExpanded({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load history");
      setInteractions([]);
      setPagination({ total: 0, page: 1, pages: 1 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > pagination.pages) return;
    fetchHistory(activeTab, page);
  };

  const handleViewReport = (reportId: string) => {
    const userId = localStorage.getItem("mindguard_user_id");
    if (!userId) {
      alert("Authentication required to view report");
      return;
    }
    window.open(
      `/api/health-tracking/report/view/${reportId}?userId=${userId}`,
      "_blank",
    );
  };

  const accent = TAB_META[activeTab].accent;
  const totalSessions = pagination.total;

  return (
    <div className="w-full space-y-6">
      {/* -------------------------------------------------- */}
      {/* Hero header                                        */}
      {/* -------------------------------------------------- */}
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
              <HistoryIcon className="h-3.5 w-3.5" />
              Your Journey
            </div>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              Every conversation, perfectly remembered
            </h1>
            <p className="max-w-2xl text-muted-foreground">
              Revisit your chats, assessments and uploaded reports — a private
              archive of how far you've come.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <StatPill
              label="Total sessions"
              value={loading ? "—" : String(totalSessions)}
              icon={Sparkles}
            />
            <StatPill
              label="Currently viewing"
              value={TAB_META[activeTab].label}
              icon={TAB_META[activeTab].icon}
            />
          </div>
        </div>
      </div>

      {/* -------------------------------------------------- */}
      {/* Tabs                                               */}
      {/* -------------------------------------------------- */}
      <div className="md:hidden">
        <Select
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as TabKey)}
        >
          <SelectTrigger className="h-12 rounded-2xl border-border/60 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="chat">Chat history</SelectItem>
            <SelectItem value="questionnaire">Questionnaire history</SelectItem>
            <SelectItem value="report">Report history</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="hidden gap-2 rounded-2xl border border-border/60 bg-card p-1.5 shadow-sm md:flex">
        {(Object.keys(TAB_META) as TabKey[]).map((key) => {
          const meta = TAB_META[key];
          const Icon = meta.icon;
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={cn(
                "group relative flex flex-1 items-center justify-start gap-3 rounded-xl px-4 py-3 text-left transition-all",
                isActive
                  ? "bg-primary text-primary-foreground shadow-md"
                  : "hover:bg-muted",
              )}
              style={
                isActive
                  ? {
                      background: `linear-gradient(135deg, ${meta.accent}, color-mix(in oklab, ${meta.accent}, black 18%))`,
                    }
                  : undefined
              }
            >
              <span
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-lg transition-colors",
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-muted text-foreground/70 group-hover:bg-background",
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p
                  className={cn(
                    "text-sm font-semibold",
                    isActive ? "text-white" : "text-foreground",
                  )}
                >
                  {meta.label}
                </p>
                <p
                  className={cn(
                    "truncate text-xs",
                    isActive ? "text-white/80" : "text-muted-foreground",
                  )}
                >
                  {meta.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* -------------------------------------------------- */}
      {/* Content                                            */}
      {/* -------------------------------------------------- */}
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} />
      ) : interactions.length === 0 ? (
        <EmptyState tab={activeTab} />
      ) : (
        <div className="space-y-4">
          {activeTab === "chat" &&
            interactions.map((it) => (
              <ChatSessionCard
                key={it._id}
                interaction={it}
                accent={accent}
                expanded={!!expanded[it._id]}
                onToggle={() =>
                  setExpanded((s) => ({ ...s, [it._id]: !s[it._id] }))
                }
              />
            ))}

          {activeTab === "questionnaire" &&
            interactions.map((it) => (
              <QuestionnaireSessionCard
                key={it._id}
                interaction={it}
                accent={accent}
              />
            ))}

          {activeTab === "report" &&
            interactions.map((it) => (
              <ReportSessionCard
                key={it._id}
                interaction={it}
                accent={accent}
                onView={() => handleViewReport(it._id)}
              />
            ))}
        </div>
      )}

      {/* -------------------------------------------------- */}
      {/* Pagination                                         */}
      {/* -------------------------------------------------- */}
      {!loading && !error && interactions.length > 0 && pagination.pages > 1 && (
        <div className="flex justify-center pt-2">
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    handlePageChange(pagination.page - 1);
                  }}
                  className={
                    pagination.page === 1 ? "pointer-events-none opacity-50" : ""
                  }
                />
              </PaginationItem>
              {Array.from({ length: pagination.pages }, (_, i) => i + 1).map(
                (page) => (
                  <PaginationItem key={page}>
                    <PaginationLink
                      onClick={() => handlePageChange(page)}
                      isActive={page === pagination.page}
                    >
                      {page}
                    </PaginationLink>
                  </PaginationItem>
                ),
              )}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    handlePageChange(pagination.page + 1);
                  }}
                  className={
                    pagination.page === pagination.pages
                      ? "pointer-events-none opacity-50"
                      : ""
                  }
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Hero stat pill                                                 */
/* -------------------------------------------------------------- */
function StatPill({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-background/70 px-4 py-3 backdrop-blur">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="text-lg font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Loading / error / empty                                        */
/* -------------------------------------------------------------- */
function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-border/60 bg-card py-20 text-muted-foreground">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <p className="text-sm">Loading your history…</p>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-3xl border border-destructive/30 bg-destructive/5 p-6 text-destructive">
      <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
      <div>
        <p className="font-semibold">We couldn't load your history</p>
        <p className="text-sm opacity-80">{message}</p>
      </div>
    </div>
  );
}

function EmptyState({ tab }: { tab: TabKey }) {
  const meta = TAB_META[tab];
  const Icon = meta.icon;
  return (
    <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card p-10 text-center">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background: `radial-gradient(circle at 50% 0%, ${meta.accent}30, transparent 60%)`,
        }}
      />
      <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 ring-8 ring-primary/5">
        <Inbox className="h-8 w-8 text-primary" />
      </div>
      <h3 className="relative text-lg font-semibold">
        Nothing here just yet
      </h3>
      <p className="relative mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        Your {meta.label.toLowerCase()} history will appear here as soon as you
        start using MindGuard. Take your time — there's no rush.
      </p>
      <div className="relative mt-5 inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {meta.description}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* CHAT session card                                              */
/* -------------------------------------------------------------- */
function ChatSessionCard({
  interaction,
  accent,
  expanded,
  onToggle,
}: {
  interaction: UserInteraction;
  accent: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const messages = interaction.chatHistory || [];
  const userMsgs = messages.filter((m) => m.role === "user").length;
  const aiMsgs = messages.filter((m) => m.role === "assistant").length;

  const previewMessages = expanded ? messages : messages.slice(0, 4);

  const dateLabel = useMemo(
    () => format(new Date(interaction.startTime), "EEE, MMM d • h:mm a"),
    [interaction.startTime],
  );

  return (
    <div className="group relative overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm transition-all hover:border-primary/30 hover:shadow-md">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-20 blur-3xl"
        style={{ background: accent }}
      />

      {/* Header */}
      <div className="relative flex flex-col gap-3 border-b border-border/60 px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow"
            style={{
              background: `linear-gradient(135deg, ${accent}, color-mix(in oklab, ${accent}, black 18%))`,
            }}
          >
            <MessageSquare className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">Conversation</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" /> {dateLabel}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">
            {messages.length} messages
          </span>
          <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
            {userMsgs} you · {aiMsgs} AI
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="relative space-y-3 px-5 py-5">
        {previewMessages.length === 0 && (
          <p className="text-sm text-muted-foreground">No messages recorded.</p>
        )}
        {previewMessages.map((m, idx) => (
          <ChatBubble key={idx} message={m} />
        ))}

        {messages.length > 4 && (
          <div className="pt-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggle}
              className="rounded-full text-xs text-muted-foreground hover:text-foreground"
            >
              {expanded
                ? "Show less"
                : `Show all ${messages.length} messages`}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex gap-3", isUser ? "flex-row-reverse" : "flex-row")}>
      <span
        className={cn(
          "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full",
          isUser ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </span>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm",
          isUser
            ? "rounded-tr-sm bg-primary text-primary-foreground"
            : "rounded-tl-sm bg-muted text-foreground",
        )}
      >
        <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
        <p
          className={cn(
            "mt-1 text-[10px]",
            isUser ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          {format(new Date(message.timestamp), "h:mm a")}
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* QUESTIONNAIRE session card                                     */
/* -------------------------------------------------------------- */
function QuestionnaireSessionCard({
  interaction,
  accent,
}: {
  interaction: UserInteraction;
  accent: string;
}) {
  const responses = interaction.questionnaireResponses || [];
  const dateLabel = useMemo(
    () => format(new Date(interaction.startTime), "EEE, MMM d • h:mm a"),
    [interaction.startTime],
  );

  return (
    <div className="group relative overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm transition-all hover:border-primary/30 hover:shadow-md">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-20 blur-3xl"
        style={{ background: accent }}
      />

      <div className="relative flex flex-col gap-3 border-b border-border/60 px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow"
            style={{
              background: `linear-gradient(135deg, ${accent}, color-mix(in oklab, ${accent}, black 18%))`,
            }}
          >
            <ClipboardList className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">Mental health assessment</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" /> {dateLabel}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
          {responses.length} {responses.length === 1 ? "question" : "questions"}
        </span>
      </div>

      <div className="relative grid gap-3 px-5 py-5 md:grid-cols-2">
        {responses.map((r) => (
          <QuestionResponseCard key={r.questionId} response={r} />
        ))}
        {responses.length === 0 && (
          <p className="text-sm text-muted-foreground md:col-span-2">
            No responses recorded.
          </p>
        )}
      </div>
    </div>
  );
}

function QuestionResponseCard({ response }: { response: QuestionResponse }) {
  const value = response.response;
  const isLong = typeof value === "string" && value.length > 60;

  const tone = useMemo(() => severityTone(value), [value]);

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border/60 bg-background/50 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Question
      </p>
      <p className="text-sm font-medium leading-snug">{response.questionText}</p>

      <div className="mt-2">
        {isLong ? (
          <p className="rounded-xl bg-muted/60 p-3 text-sm leading-relaxed text-foreground/90">
            {value as string}
          </p>
        ) : (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
              tone.bg,
              tone.text,
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
            {displayValue(value)}
          </span>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* REPORT session card                                            */
/* -------------------------------------------------------------- */
function ReportSessionCard({
  interaction,
  accent,
  onView,
}: {
  interaction: UserInteraction;
  accent: string;
  onView: () => void;
}) {
  const data = interaction.reportData;
  const responses = interaction.questionnaireResponses || [];
  const dateLabel = useMemo(
    () => format(new Date(interaction.startTime), "EEE, MMM d • h:mm a"),
    [interaction.startTime],
  );

  return (
    <div className="group relative overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm transition-all hover:border-primary/30 hover:shadow-md">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-20 blur-3xl"
        style={{ background: accent }}
      />

      <div className="relative flex flex-col gap-3 border-b border-border/60 px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow"
            style={{
              background: `linear-gradient(135deg, ${accent}, color-mix(in oklab, ${accent}, black 18%))`,
            }}
          >
            <FileText className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {data?.title || "Untitled report"}
            </p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" /> {dateLabel}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onView}
          className="gap-2 rounded-full"
        >
          View PDF
          <ExternalLink className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="relative space-y-4 px-5 py-5">
        <div className="flex flex-wrap gap-2 text-xs">
          {data?.filename && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {data.filename}
            </span>
          )}
          {data?.fileSize && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {(data.fileSize / 1024).toFixed(1)} KB
            </span>
          )}
        </div>

        {responses.length > 0 ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Extracted health data
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              {responses.map((r) => (
                <QuestionResponseCard key={r.questionId} response={r} />
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No analysis data available for this report.
          </p>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Helpers                                                        */
/* -------------------------------------------------------------- */
function displayValue(value: any): string {
  if (Array.isArray(value)) return `${value.length} items`;
  if (typeof value === "number") return `${value}/10`;
  if (typeof value === "string" && value.length > 50) {
    return value.substring(0, 47) + "…";
  }
  if (typeof value === "object" && value !== null) return "View details";
  return String(value);
}

function severityTone(value: any): {
  bg: string;
  text: string;
  dot: string;
} {
  if (typeof value === "string") {
    switch (value.toLowerCase()) {
      case "severe":
      case "high":
        return {
          bg: "bg-rose-500/10",
          text: "text-rose-600 dark:text-rose-300",
          dot: "bg-rose-500",
        };
      case "moderate":
      case "medium":
        return {
          bg: "bg-amber-500/10",
          text: "text-amber-600 dark:text-amber-300",
          dot: "bg-amber-500",
        };
      case "mild":
      case "low":
        return {
          bg: "bg-sky-500/10",
          text: "text-sky-600 dark:text-sky-300",
          dot: "bg-sky-500",
        };
      case "none":
        return {
          bg: "bg-emerald-500/10",
          text: "text-emerald-600 dark:text-emerald-300",
          dot: "bg-emerald-500",
        };
    }
  }
  if (typeof value === "number") {
    if (value >= 8)
      return {
        bg: "bg-emerald-500/10",
        text: "text-emerald-600 dark:text-emerald-300",
        dot: "bg-emerald-500",
      };
    if (value >= 5)
      return {
        bg: "bg-amber-500/10",
        text: "text-amber-600 dark:text-amber-300",
        dot: "bg-amber-500",
      };
    return {
      bg: "bg-rose-500/10",
      text: "text-rose-600 dark:text-rose-300",
      dot: "bg-rose-500",
    };
  }
  return {
    bg: "bg-muted",
    text: "text-foreground",
    dot: "bg-foreground/50",
  };
}
