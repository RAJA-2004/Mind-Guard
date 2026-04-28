"use client";

import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VoiceQuestionnaire } from "@/components/patient/voice-questionnaire";
import { HealthInsights } from "@/components/patient/health-insights";
import { ProgressCharts } from "@/components/patient/progress-charts";
import Recommendations from "@/components/patient/recommendations";
import { apiUrl } from '@/lib/config';

interface HealthData {
  insights: {
    mainInsight: {
      [key: string]: number;
    };
    emotionalOverview?: {
      primary_emotion: string;
      emotion_intensity: number;
      overall_assessment: string;
    };
    riskAnalysis: {
      low: number;
      moderate: number;
      high: number;
      lowRiskFactors?: string[];
      moderateRiskFactors?: string[];
      highRiskFactors?: string[];
      crisisIndicators?: string[];
      overallRiskLevel?: string;
    };
    anxietyTrend: {
      status: "increasing" | "decreasing" | "stable" | "improving" | "worsening";
      percentage: number;
      detail: string;
    };
    stressResponse: {
      status: "improving" | "worsening" | "stable";
      percentage: number;
      detail: string;
    };
    moodStability: {
      status: "stable" | "fluctuating" | "declining";
      detail: string;
      patterns?: string[];
    };
    patterns: string[];
    risk_factors?: string[];
    keyInsights?: string[];
    strengths?: string[];
    areasForImprovement?: string[];
  };
  progress: {
    moodData: Array<{
      date: string;
      mood: number;
      anxiety: number;
      stress: number;
    }>;
    sleepData: Array<{
      date: string;
      hours: number;
      quality: number;
    }>;
    activityData: Array<{
      date: string;
      exercise: number;
      meditation: number;
      social: number;
    }>;
    summary: {
      mood: { change: number };
      anxiety: { change: number };
      stress: { change: number };
      sleep: {
        durationChange: number;
        qualityChange: number;
      };
      activities: {
        exerciseChange: number;
        meditationChange: number;
        socialChange: number;
      };
    };
  };
  recommendations: {
    articles: Array<{
      title: string;
      type: string;
      duration: string;
      description: string;
      action: {
        label: string;
        url: string;
      };
    }>;
    videos: Array<{
      title: string;
      type: string;
      duration: string;
      description: string;
      action: {
        label: string;
        url: string;
      };
    }>;
    wellness: {
      lifestyle: {
        title: string;
        type: string;
        duration: string;
        description: string;
        steps: string[];
      }[];
      exercises: {
        title: string;
        type: string;
        duration: string;
        description: string;
        routine: string[];
      }[];
      mindfulness: {
        title: string;
        type: string;
        duration: string;
        description: string;
        techniques: string[];
      }[];
      natural_remedies: {
        title: string;
        type: string;
        description: string;
        remedies: string[];
        disclaimer: string;
      }[];
    };
  };
}

export default function HealthTracking() {
  const [activeTab, setActiveTab] = useState("questionnaire");
  const [healthData, setHealthData] = useState<HealthData | null>(null);
  // Monotonic version bumped every time `healthData` is replaced with
  // a fresh assessment result.  Used as the `key` on the Insights /
  // Progress / Recommendations `TabsContent` to force a full remount
  // of their subtrees so any cached/derived state from the previous
  // assessment is discarded.
  const [dataVersion, setDataVersion] = useState(0);
  const [error, setError] = useState<string>("");
  const [isFirstTime, setIsFirstTime] = useState(false);

  useEffect(() => {
    // Check URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    setIsFirstTime(urlParams.get('firstTime') === 'true');

    // Handle tab parameter
    const tabParam = urlParams.get('tab');

    const userId = localStorage.getItem("mindguard_user_id");
    if (userId) {
      fetchHealthHistory(userId).then((hasData) => {
        // If we have data and a tab parameter, switch to that tab
        if (hasData && tabParam && ['questionnaire', 'insights', 'progress', 'recommendations'].includes(tabParam)) {
          setActiveTab(tabParam);
        }
      });
    }
  }, []);

  const fetchHealthHistory = async (userId: string) => {
    try {
      console.log("Fetching health history for user:", userId);
      const response = await fetch(`${apiUrl}/api/health-tracking/${userId}`);
      console.log("Health history response status:", response.status);

      if (!response.ok) {
        if (response.status === 404) {
          console.log("No health data found for user");
          setIsFirstTime(true);
          return false;
        }
        throw new Error("Failed to fetch health history");
      }

      const data = await response.json();
      console.log("Received health data:", data);
      console.log("Progress data:", data.progress);

      setHealthData(data);
      setDataVersion((v) => v + 1);
      setIsFirstTime(false);
      return true;
    } catch (err) {
      console.error("Error fetching health history:", err);
      setError("Failed to load health history");
      return false;
    }
  };

  const handleQuestionnaireComplete = (result?: any) => {
    // The voice questionnaire performs its own POST and forwards the
    // fresh payload here.  Without this, the Insights tab would keep
    // showing whatever `healthData` was loaded from history and the
    // user would need to refresh the page to see their latest
    // analysis.  The text flow passes nothing (it updates state in
    // `handleQuestionnaireSubmit`), so we only touch `healthData`
    // when a result is actually provided.
    if (result && (result.insights || result.progress || result.recommendations)) {
      console.log("Applying fresh assessment result from voice flow:", result);
      setHealthData({
        insights: result.insights,
        progress: result.progress,
        recommendations: result.recommendations,
      } as HealthData);
      setDataVersion((v) => v + 1);
    }

    // Defer the tab switch one tick so React commits the new
    // `healthData` before the `TabsContent` for insights mounts —
    // otherwise the first render would still see the old data.
    setTimeout(() => {
      setActiveTab("insights");
    }, 0);
  };

  return (
    <div className="container mx-auto py-6">
      <h1 className="text-3xl font-bold mb-2">Health Tracking</h1>
      <p className="text-muted-foreground mb-6">
        {isFirstTime
          ? "Welcome! Please complete your first mental health assessment"
          : "Monitor your mental health progress and receive personalized insights"}
      </p>

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          console.log(`Tab changing from ${activeTab} to ${value}`);
          setActiveTab(value);
        }}
        className="space-y-4"
      >
        <TabsList className="grid w-full grid-cols-4 h-auto">
          <TabsTrigger
            value="questionnaire"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            Questionnaire
          </TabsTrigger>
          <TabsTrigger
            value="insights"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            disabled={!healthData}
          >
            Insights
          </TabsTrigger>
          <TabsTrigger
            value="progress"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            disabled={!healthData}
          >
            Progress
          </TabsTrigger>
          <TabsTrigger
            value="recommendations"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            disabled={!healthData}
          >
            Recommendations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="questionnaire">
          <VoiceQuestionnaire onComplete={handleQuestionnaireComplete} />
        </TabsContent>

        <TabsContent value="insights" key={`insights-${dataVersion}`}>
          {healthData ? (
            <HealthInsights insights={healthData.insights} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Complete the questionnaire to see your insights
            </div>
          )}
        </TabsContent>

        <TabsContent value="progress" key={`progress-${dataVersion}`}>
          {healthData ? (
            <ProgressCharts progressData={healthData.progress} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Complete the questionnaire to see your progress
            </div>
          )}
        </TabsContent>

        <TabsContent value="recommendations" key={`recommendations-${dataVersion}`}>
          {healthData ? (
            <Recommendations recommendations={healthData.recommendations} insights={healthData.insights} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Complete the questionnaire to see personalized recommendations
            </div>
          )}
        </TabsContent>
      </Tabs>

      {error && (
        <div className="mt-4 p-4 bg-destructive/10 text-destructive rounded-md">
          {error}
        </div>
      )}
    </div>
  );
}