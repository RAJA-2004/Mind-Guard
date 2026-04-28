"use client";

import { Badge } from "@/components/ui/badge";
import { AIRecommendations } from "@/components/patient/ai-music-recommendations";

export default function MusicTherapy() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI-Powered Music Therapy</h1>
          <p className="text-muted-foreground">
            Personalized therapeutic audio curated by AI for your emotional wellness
          </p>
          <div className="flex gap-2 mt-2">
            <Badge variant="default" className="bg-gradient-to-r from-purple-500 to-pink-500">
              ✨ AI-Powered
            </Badge>
            <Badge variant="outline">Binaural Beats</Badge>
            <Badge variant="outline">Guided Meditation</Badge>
          </div>
        </div>
      </div>

      <AIRecommendations />
    </div>
  );
}
