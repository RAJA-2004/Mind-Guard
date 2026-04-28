"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend } from "recharts";
import { AlertTriangle, Brain, Heart, Sparkles, TrendingDown, TrendingUp } from "lucide-react";

interface InsightData {
  mainInsight: Record<string, number>;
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
}

interface HealthInsightsProps {
  insights?: InsightData;
}

// Function to get emotion summary from data
const getEmotionSummary = (emotions: { [key: string]: number } | undefined | null) => {
  if (!emotions || typeof emotions !== 'object') {
    return 'No emotion data available';
  }

  const sortedEmotions = Object.entries(emotions)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3);

  return sortedEmotions.length > 0
    ? sortedEmotions.map(([emotion, count]) =>
      `${emotion} (${count} instances)`
    ).join(", ")
    : 'No significant emotions detected';
};

export function HealthInsights({ insights }: HealthInsightsProps) {
  const [emotionData, setEmotionData] = useState<string>('');

  useEffect(() => {
    if (insights && insights.mainInsight) {
      setEmotionData(getEmotionSummary(insights.mainInsight));
    } else {
      setEmotionData('No emotion data available');
    }
  }, [insights]);

  if (!insights) {
    return (
      <div className="text-center text-muted-foreground">
        Complete the questionnaire to view your insights
      </div>
    );
  }

  const riskData = [
    { name: "Low", value: insights.riskAnalysis?.low || 0, color: "hsl(var(--chart-2))" },
    { name: "Moderate", value: insights.riskAnalysis?.moderate || 0, color: "hsl(var(--chart-4))" },
    { name: "High", value: insights.riskAnalysis?.high || 0, color: "hsl(var(--chart-1))" },
  ];

  return (
    <div className="space-y-6">
      {/* Emotional Overview from Gemini */}
      {insights.emotionalOverview && (
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              AI-Powered Emotional Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">Primary Emotion:</span>
                <Badge variant="outline" className="capitalize">
                  {insights.emotionalOverview.primary_emotion}
                </Badge>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">Intensity:</span>
                <span>{insights.emotionalOverview.emotion_intensity}/10</span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground border-l-2 border-primary pl-3 italic">
              {insights.emotionalOverview.overall_assessment}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-primary" />
              Emotional Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {emotionData}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              Risk Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {/* Overall Risk Level - Prominently Displayed */}
              {insights.riskAnalysis?.overallRiskLevel ? (
                <div className="text-center p-4 rounded-lg border-2" style={{
                  borderColor: insights.riskAnalysis.overallRiskLevel === 'crisis' || insights.riskAnalysis.overallRiskLevel === 'high'
                    ? 'rgb(239, 68, 68)'
                    : insights.riskAnalysis.overallRiskLevel === 'moderate'
                      ? 'rgb(251, 191, 36)'
                      : 'rgb(34, 197, 94)',
                  backgroundColor: insights.riskAnalysis.overallRiskLevel === 'crisis' || insights.riskAnalysis.overallRiskLevel === 'high'
                    ? 'rgba(239, 68, 68, 0.1)'
                    : insights.riskAnalysis.overallRiskLevel === 'moderate'
                      ? 'rgba(251, 191, 36, 0.1)'
                      : 'rgba(34, 197, 94, 0.1)'
                }}>
                  <div className="text-sm text-muted-foreground mb-1">Overall Risk Level</div>
                  <Badge
                    variant={
                      insights.riskAnalysis.overallRiskLevel === 'high' || insights.riskAnalysis.overallRiskLevel === 'crisis'
                        ? 'destructive'
                        : insights.riskAnalysis.overallRiskLevel === 'moderate'
                          ? 'secondary'
                          : 'outline'
                    }
                    className="text-lg capitalize px-4 py-1"
                  >
                    {insights.riskAnalysis.overallRiskLevel}
                  </Badge>
                </div>
              ) : (
                <div className="text-center p-4 rounded-lg border-2 border-gray-200 bg-gray-50\">
                  <div className="flex items-center justify-center mb-2">
                    <div className="w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full animate-spin mr-2\"></div>
                    <span className="text-sm text-muted-foreground\">Analyzing risk level...</span>
                  </div>
                </div>
              )}

              {/* Risk Factor Counts - Secondary Information */}
              {(insights.riskAnalysis?.lowRiskFactors?.length > 0 ||
                insights.riskAnalysis?.moderateRiskFactors?.length > 0 ||
                insights.riskAnalysis?.highRiskFactors?.length > 0) && (
                  <div className="pt-3 border-t">
                    <p className="text-xs text-muted-foreground mb-2">Risk Factor Breakdown:</p>
                    <div className="space-y-1 text-sm">
                      {insights.riskAnalysis?.lowRiskFactors?.length > 0 && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Low Risk Factors:</span>
                          <Badge variant="outline" className="bg-green-50">
                            {insights.riskAnalysis.lowRiskFactors.length}
                          </Badge>
                        </div>
                      )}
                      {insights.riskAnalysis?.moderateRiskFactors?.length > 0 && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Moderate Risk Factors:</span>
                          <Badge variant="outline" className="bg-yellow-50">
                            {insights.riskAnalysis.moderateRiskFactors.length}
                          </Badge>
                        </div>
                      )}
                      {insights.riskAnalysis?.highRiskFactors?.length > 0 && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">High Risk Factors:</span>
                          <Badge variant="outline" className="bg-red-50">
                            {insights.riskAnalysis.highRiskFactors.length}
                          </Badge>
                        </div>
                      )}
                    </div>
                  </div>
                )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              Anxiety Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span>Status:</span>
                <Badge
                  variant={insights.anxietyTrend?.status === "increasing" || insights.anxietyTrend?.status === "worsening" ? "destructive" : "outline"}
                  className="flex items-center gap-1"
                >
                  {(insights.anxietyTrend?.status === "increasing" || insights.anxietyTrend?.status === "worsening") ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {insights.anxietyTrend?.status || "stable"}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Severity:</span>
                <span>{Math.round(insights.anxietyTrend?.percentage || 0)}%</span>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                {insights.anxietyTrend?.detail || "No details available"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-yellow-500" />
              Stress Response
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span>Status:</span>
                <Badge
                  variant={insights.stressResponse?.status === "improving" ? "outline" : "destructive"}
                  className="flex items-center gap-1"
                >
                  {insights.stressResponse?.status === "improving" ? (
                    <TrendingDown className="h-3 w-3" />
                  ) : (
                    <TrendingUp className="h-3 w-3" />
                  )}
                  {insights.stressResponse?.status || "stable"}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Level:</span>
                <span>{Math.round(insights.stressResponse?.percentage || 0)}%</span>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                {insights.stressResponse?.detail || "No details available"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-primary" />
              Mood Stability
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span>Status:</span>
                <Badge
                  variant={insights.moodStability?.status === "stable" ? "outline" : "secondary"}
                >
                  {insights.moodStability?.status || "unknown"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                {insights.moodStability?.detail || "No details available"}
              </p>
              {insights.moodStability?.patterns && insights.moodStability.patterns.length > 0 && (
                <div className="mt-3 pt-3 border-t">
                  <p className="text-xs font-medium mb-2">Patterns:</p>
                  <ul className="list-disc pl-4 space-y-1">
                    {insights.moodStability.patterns.map((pattern, index) => (
                      <li key={index} className="text-xs text-muted-foreground">
                        {pattern}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Key Insights from Gemini */}
      {insights.keyInsights && insights.keyInsights.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              Key Observations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc pl-4 space-y-2">
              {insights.keyInsights.map((insight, index) => (
                <li key={index} className="text-sm text-muted-foreground">
                  {insight}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Strengths and Areas for Improvement */}
      <div className="grid gap-4 md:grid-cols-2">
        {insights.strengths && insights.strengths.length > 0 && (
          <Card className="border-green-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-green-700">
                <Sparkles className="h-5 w-5" />
                Your Strengths
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-4 space-y-2">
                {insights.strengths.map((strength, index) => (
                  <li key={index} className="text-sm text-muted-foreground">
                    {strength}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {insights.areasForImprovement && insights.areasForImprovement.length > 0 && (
          <Card className="border-yellow-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-yellow-700">
                <TrendingUp className="h-5 w-5" />
                Areas for Growth
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-4 space-y-2">
                {insights.areasForImprovement.map((area, index) => (
                  <li key={index} className="text-sm text-muted-foreground">
                    {area}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-yellow-500" />
            Risk Factors & Patterns
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Crisis Indicators */}
            {insights.riskAnalysis?.crisisIndicators && insights.riskAnalysis.crisisIndicators.length > 0 && (
              <div className="p-3 rounded-md bg-red-50 border border-red-200">
                <h4 className="font-medium text-red-700 mb-2">⚠️ Immediate Attention Required</h4>
                <ul className="list-disc pl-4 space-y-1">
                  {insights.riskAnalysis.crisisIndicators.map((indicator, index) => (
                    <li key={index} className="text-sm text-red-600">
                      {indicator}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* High Risk Factors */}
            {insights.riskAnalysis?.highRiskFactors && insights.riskAnalysis.highRiskFactors.length > 0 && (
              <div>
                <h4 className="font-medium mb-2 text-red-600">High Risk Factors</h4>
                <ul className="list-disc pl-4 space-y-1">
                  {insights.riskAnalysis.highRiskFactors.map((factor, index) => (
                    <li key={index} className="text-sm text-muted-foreground">
                      {factor}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Moderate Risk Factors */}
            {insights.riskAnalysis?.moderateRiskFactors && insights.riskAnalysis.moderateRiskFactors.length > 0 && (
              <div>
                <h4 className="font-medium mb-2 text-yellow-600">Moderate Risk Factors</h4>
                <ul className="list-disc pl-4 space-y-1">
                  {insights.riskAnalysis.moderateRiskFactors.map((factor, index) => (
                    <li key={index} className="text-sm text-muted-foreground">
                      {factor}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {insights.risk_factors && insights.risk_factors.length > 0 && (
              <div>
                <h4 className="font-medium mb-2">Additional Risk Factors</h4>
                <ul className="list-disc pl-4 space-y-1">
                  {insights.risk_factors.map((factor, index) => (
                    <li key={index} className="text-sm text-muted-foreground">
                      {factor}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {insights.patterns && insights.patterns.length > 0 && (
              <div>
                <h4 className="font-medium mb-2">Identified Patterns</h4>
                <ul className="list-disc pl-4 space-y-1">
                  {insights.patterns.map((pattern, index) => (
                    <li key={index} className="text-sm text-muted-foreground">
                      {pattern}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}