"use client";

import { ExerciseTracker } from "@/components/patient/exercise-tracker/index";

export default function ExerciseTrackingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Exercise Tracking</h1>
        <p className="text-muted-foreground">
          Track your exercises in real-time using your camera with AI-powered pose detection
        </p>
      </div>

      <ExerciseTracker />
    </div>
  );
}
