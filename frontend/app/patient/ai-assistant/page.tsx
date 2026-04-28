"use client";

import { AIChat } from "@/components/patient/ai-chat";
import { Sparkles, ShieldCheck, HeartPulse } from "lucide-react";

export default function AIAssistant() {
  return (
    <div className="relative -m-6 flex h-[calc(100vh-4rem)] flex-col overflow-hidden md:-m-8">
      {/* Ambient background blobs */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-primary/20 blur-[100px]" />
        <div className="absolute top-1/3 -right-32 h-72 w-72 rounded-full bg-accent/20 blur-[100px]" />
        <div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-secondary/15 blur-[100px]" />
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3 overflow-hidden p-4 md:gap-4 md:p-6">
        {/* Compact hero */}
        <header className="flex shrink-0 flex-col items-start justify-between gap-3 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary backdrop-blur">
              <Sparkles className="h-3 w-3" />
              <span>AI · Always available · Private</span>
            </div>
            <h1 className="font-poppins text-2xl font-semibold tracking-tight md:text-3xl">
              Meet your <span className="gradient-text">mindful companion</span>
            </h1>
            <p className="hidden text-sm text-muted-foreground md:block">
              A calm, intelligent space to talk things through and find clarity.
            </p>
          </div>

          <div className="hidden flex-wrap gap-2 lg:flex">
            <div className="flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1.5 text-xs shadow-sm backdrop-blur">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              <span className="text-muted-foreground">End-to-end private</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-3 py-1.5 text-xs shadow-sm backdrop-blur">
              <HeartPulse className="h-3.5 w-3.5 text-primary" />
              <span className="text-muted-foreground">Trained for wellbeing</span>
            </div>
          </div>
        </header>

        {/* Chat surface — fills remaining space */}
        <div className="relative flex flex-1 overflow-hidden">
          <div className="absolute -inset-px rounded-2xl bg-gradient-to-br from-primary/40 via-accent/20 to-secondary/40 opacity-60 blur-[1px]" />
          <div className="relative flex flex-1 overflow-hidden rounded-2xl border border-white/10 bg-card/70 shadow-2xl shadow-primary/5 backdrop-blur-xl dark:bg-card/40">
            <AIChat />
          </div>
        </div>
      </div>
    </div>
  );
}
