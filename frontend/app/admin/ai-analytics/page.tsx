"use client";

import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";

export default function AdminAIAnalyticsPage() {
  return (
    <AnalyticsDashboard
      title="AI Analytics"
      subtitle="Global mental-health insights across every MindGuard patient"
      endpoint="/api/analytics/admin"
      scopeHint="Scope: entire platform"
    />
  );
}
