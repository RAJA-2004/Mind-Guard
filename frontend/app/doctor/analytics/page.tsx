"use client";

import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";

export default function DoctorAnalyticsPage() {
  return (
    <AnalyticsDashboard
      title="Patient Analytics"
      subtitle="Insights across the patients registered with your practice"
      endpoint="/api/analytics/doctor"
      scopeHint="Scope: your registered patients"
    />
  );
}
