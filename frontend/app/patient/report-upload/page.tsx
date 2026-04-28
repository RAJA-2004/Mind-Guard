"use client";

import React, { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import {
  Loader2,
  Upload,
  FileText,
  AlertCircle,
  CheckCircle2,
  X,
  FileCheck,
  Activity,
  Brain,
  Heart,
  Sparkles,
  Moon,
  ShieldCheck,
  ArrowRight,
  FileScan,
  Zap,
  Lightbulb,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { apiUrl } from "@/lib/config";

interface AnalysisResult {
  reportId: string;
  insights: {
    mood: number;
    anxiety: string;
    sleep: number;
    energy: number;
    diagnoses: string[];
    medications: string[];
    recommendations: string[];
  };
}

export default function ReportUploadPage() {
  const { toast } = useToast();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);

  const validateFile = (file: File): boolean => {
    if (file.type !== "application/pdf") {
      setError("Only PDF files are supported");
      return false;
    }
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      setError("File size must be less than 10MB");
      return false;
    }
    return true;
  };

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && validateFile(droppedFile)) {
      setFile(droppedFile);
      setError(null);
      setAnalysisResult(null);
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && validateFile(selectedFile)) {
      setFile(selectedFile);
      setError(null);
      setAnalysisResult(null);
    }
  };

  const removeFile = () => {
    setFile(null);
    setError(null);
    setProgress(0);
    setAnalysisResult(null);
  };

  const handleUpload = async () => {
    if (!file) {
      setError("Please select a PDF file to upload");
      return;
    }

    let userId: string;
    let token: string | null = null;

    try {
      userId = localStorage.getItem("mindguard_user_id") || "";
      if (!userId) {
        const userData = localStorage.getItem("userData");
        if (userData) {
          const parsedData = JSON.parse(userData);
          userId = parsedData.id || parsedData._id || "";
        }
      }
      if (!userId) {
        userId = localStorage.getItem("user_id") || "";
      }
      if (!userId) {
        userId = crypto.randomUUID();
        localStorage.setItem("mindguard_user_id", userId);
      }
      token = localStorage.getItem("token");
    } catch {
      userId = crypto.randomUUID();
      localStorage.setItem("mindguard_user_id", userId);
    }

    setUploading(true);
    setError(null);
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("userId", userId);

      setProgress(10);
      await new Promise((resolve) => setTimeout(resolve, 200));

      setProgress(25);
      const headers: HeadersInit = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      setProgress(40);
      const response = await fetch(`${apiUrl}/api/health-tracking/pdf-analysis`, {
        method: "POST",
        headers,
        body: formData,
      });

      setProgress(70);
      await new Promise((resolve) => setTimeout(resolve, 300));

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || errorData.message || "Failed to analyze report",
        );
      }

      setProgress(85);
      const result = await response.json();
      const data = result.data || result;

      setProgress(95);
      await new Promise((resolve) => setTimeout(resolve, 200));

      setProgress(100);
      setAnalysisResult({
        reportId: data.reportId || data._id,
        insights: {
          mood: data.mood || 5,
          anxiety: data.anxiety || "mild",
          sleep: data.sleep || 5,
          energy: data.energy || 5,
          diagnoses: data.diagnoses || [],
          medications: data.medications || [],
          recommendations: data.recommendations || [],
        },
      });

      toast({
        title: "Report analyzed successfully",
        description:
          "Your medical report has been processed and insights extracted.",
      });
    } catch (err: any) {
      console.error("Upload error:", err);
      setError(err.message || "Failed to upload and analyze report");
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const viewFullReport = () => {
    if (analysisResult?.reportId) {
      router.push(`/patient/health-tracking?reportId=${analysisResult.reportId}`);
    } else {
      router.push("/patient/health-tracking");
    }
  };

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
        <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <FileScan className="h-3.5 w-3.5" />
              Medical Report Analysis
            </div>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              Turn medical PDFs into clear insights
            </h1>
            <p className="max-w-2xl text-muted-foreground">
              Drop in a lab report, therapy note or discharge summary —
              MindGuard's AI will extract key health signals and translate them
              into personalised, easy-to-understand recommendations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-background/70 px-3 py-1.5 backdrop-blur">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              HIPAA-aligned
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-background/70 px-3 py-1.5 backdrop-blur">
              <Zap className="h-3.5 w-3.5 text-primary" />
              Results in seconds
            </span>
          </div>
        </div>
      </div>

      {/* -------------------------------------------------- */}
      {/* Main grid                                          */}
      {/* -------------------------------------------------- */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ----- Upload column ----- */}
        <div className="space-y-6 lg:col-span-2">
          <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-card p-6 shadow-sm md:p-8">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Upload report</h2>
                <p className="text-sm text-muted-foreground">
                  PDF, up to 10MB • analysed instantly
                </p>
              </div>
              {file && (
                <span className="hidden items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary md:inline-flex">
                  <FileCheck className="h-3.5 w-3.5" /> File ready
                </span>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="mb-4 flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-destructive">
                <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold">Something went wrong</p>
                  <p className="text-sm opacity-80">{error}</p>
                </div>
              </div>
            )}

            {/* Drop zone */}
            {!file && (
              <div
                className={`group relative cursor-pointer overflow-hidden rounded-3xl border-2 border-dashed p-12 text-center transition-all ${
                  dragging
                    ? "scale-[1.01] border-primary bg-primary/10"
                    : "border-muted-foreground/30 hover:border-primary/60 hover:bg-primary/5"
                }`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onClick={() => document.getElementById("file-input")?.click()}
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-50"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 0%, hsl(var(--primary) / 0.15), transparent 60%)",
                  }}
                />

                <input
                  id="file-input"
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileSelect}
                  className="hidden"
                />

                <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 ring-8 ring-primary/5 transition-all group-hover:scale-105 group-hover:ring-primary/10">
                  <Upload className="h-9 w-9 text-primary" />
                </div>
                <h3 className="relative text-xl font-semibold">
                  {dragging ? "Drop to upload" : "Drag & drop your PDF here"}
                </h3>
                <p className="relative mt-1 text-sm text-muted-foreground">
                  or click to browse from your computer
                </p>
                <Button
                  type="button"
                  className="relative mt-6 rounded-full px-6 shadow-md"
                >
                  <FileText className="mr-2 h-4 w-4" />
                  Select PDF file
                </Button>
                <p className="relative mt-5 text-xs text-muted-foreground">
                  Maximum file size: 10MB • Encrypted in transit
                </p>
              </div>
            )}

            {/* Selected file (pre-analysis) */}
            {file && !analysisResult && (
              <div className="rounded-2xl border border-border/60 bg-background p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <FileText className="h-6 w-6" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{file.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {(file.size / (1024 * 1024)).toFixed(2)} MB • PDF document
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={removeFile}
                    disabled={uploading}
                    className="rounded-full"
                    aria-label="Remove file"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {uploading && (
                  <div className="mt-5 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">
                        {progress < 70
                          ? "Uploading securely…"
                          : "AI is reading your report…"}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {progress}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                <Button
                  onClick={handleUpload}
                  disabled={uploading}
                  size="lg"
                  className="mt-5 w-full rounded-full shadow-md"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processing…
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4" />
                      Analyse with AI
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* Analysis results */}
            {analysisResult && (
              <div className="space-y-5">
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-700 dark:text-emerald-300">
                  <FileCheck className="mt-0.5 h-5 w-5 flex-shrink-0" />
                  <div>
                    <p className="font-semibold">Analysis complete</p>
                    <p className="text-sm opacity-90">
                      Key signals from your report are summarised below.
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 text-base font-semibold">Health snapshot</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <InsightTile
                      icon={Brain}
                      label="Mood"
                      value={`${analysisResult.insights.mood}/10`}
                      color="text-rose-500 bg-rose-500/10"
                    />
                    <InsightTile
                      icon={Activity}
                      label="Anxiety"
                      value={analysisResult.insights.anxiety}
                      color="text-amber-500 bg-amber-500/10"
                      capitalize
                    />
                    <InsightTile
                      icon={Moon}
                      label="Sleep"
                      value={`${analysisResult.insights.sleep}/10`}
                      color="text-sky-500 bg-sky-500/10"
                    />
                    <InsightTile
                      icon={Heart}
                      label="Energy"
                      value={`${analysisResult.insights.energy}/10`}
                      color="text-emerald-500 bg-emerald-500/10"
                    />
                  </div>
                </div>

                {analysisResult.insights.diagnoses.length > 0 && (
                  <ChipSection
                    title="Diagnoses"
                    items={analysisResult.insights.diagnoses}
                    chipClass="bg-rose-500/10 text-rose-600 dark:text-rose-300"
                  />
                )}

                {analysisResult.insights.medications.length > 0 && (
                  <ChipSection
                    title="Medications"
                    items={analysisResult.insights.medications}
                    chipClass="bg-sky-500/10 text-sky-600 dark:text-sky-300"
                  />
                )}

                {analysisResult.insights.recommendations.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-sm font-semibold">
                      AI recommendations
                    </h4>
                    <ul className="space-y-2">
                      {analysisResult.insights.recommendations
                        .slice(0, 5)
                        .map((rec, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-3 rounded-2xl border border-border/60 bg-background/50 p-3 text-sm"
                          >
                            <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
                            <span className="text-foreground/90">{rec}</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                  <Button
                    onClick={viewFullReport}
                    size="lg"
                    className="flex-1 rounded-full shadow-md"
                  >
                    View full analysis
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                  <Button
                    onClick={removeFile}
                    variant="outline"
                    size="lg"
                    className="rounded-full"
                  >
                    Upload another
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ----- Sidebar column ----- */}
        <div className="space-y-6">
          <SidePanel
            title="How it works"
            icon={Lightbulb}
            iconClass="text-primary bg-primary/10"
          >
            <Step
              n={1}
              title="Upload a PDF"
              text="Drop in any medical or therapy report"
            />
            <Step
              n={2}
              title="AI extracts signals"
              text="Mood, sleep, medications & diagnoses"
            />
            <Step
              n={3}
              title="Get clear insights"
              text="Personalised, easy-to-act recommendations"
            />
          </SidePanel>

          <SidePanel
            title="Supported reports"
            icon={FileText}
            iconClass="text-sky-500 bg-sky-500/10"
          >
            <SupportedItem text="Medical lab reports" />
            <SupportedItem text="Psychological assessments" />
            <SupportedItem text="Therapy session notes" />
            <SupportedItem text="Hospital discharge summaries" />
            <SupportedItem text="Mental health evaluations" />
          </SidePanel>

          <SidePanel
            title="Privacy & security"
            icon={ShieldCheck}
            iconClass="text-emerald-500 bg-emerald-500/10"
          >
            <p className="text-sm text-muted-foreground">
              Your medical data is encrypted in transit and at rest, stored
              under HIPAA-aligned controls, and only ever visible to you.
              Reports are never shared with third parties.
            </p>
          </SidePanel>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- */
/* Helpers                                                        */
/* -------------------------------------------------------------- */

interface InsightTileProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: string;
  capitalize?: boolean;
}

function InsightTile({
  icon: Icon,
  label,
  value,
  color,
  capitalize,
}: InsightTileProps) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-background/50 p-4">
      <span
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${color}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className={`font-semibold ${capitalize ? "capitalize" : ""}`}>
          {value}
        </p>
      </div>
    </div>
  );
}

interface ChipSectionProps {
  title: string;
  items: string[];
  chipClass: string;
}

function ChipSection({ title, items, chipClass }: ChipSectionProps) {
  return (
    <div>
      <h4 className="mb-2 text-sm font-semibold">{title}</h4>
      <div className="flex flex-wrap gap-2">
        {items.map((item, idx) => (
          <span
            key={idx}
            className={`rounded-full px-3 py-1 text-xs font-medium ${chipClass}`}
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

interface SidePanelProps {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
  children: React.ReactNode;
}

function SidePanel({ title, icon: Icon, iconClass, children }: SidePanelProps) {
  return (
    <div className="rounded-3xl border border-border/60 bg-card p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconClass}`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <h3 className="text-base font-semibold">{title}</h3>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <div className="flex gap-3">
      <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
        {n}
      </span>
      <div className="text-sm">
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

function SupportedItem({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" />
      <span>{text}</span>
    </div>
  );
}
