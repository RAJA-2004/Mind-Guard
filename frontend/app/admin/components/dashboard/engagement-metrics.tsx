'use client';

import { useState, useEffect } from 'react';
import { apiUrl } from '@/lib/config';
import { Clock, TrendingUp } from 'lucide-react';

interface EngagementData {
  dailyActive: number;
  weeklyActive: number;
  monthlyActive: number;
  retentionRate: number;
  retentionChange: number;
  avgSession: number;
  avgSessionChange: number;
}

export function EngagementMetrics() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<EngagementData>({
    dailyActive: 0,
    weeklyActive: 0,
    monthlyActive: 0,
    retentionRate: 78, // Placeholder until we have real retention data
    retentionChange: 5,
    avgSession: 12, // Placeholder until we have real session data
    avgSessionChange: 2
  });

  useEffect(() => {
    fetchEngagementMetrics();
  }, []);

  const fetchEngagementMetrics = async () => {
    try {
      const token = localStorage.getItem('token') || 
                    localStorage.getItem('mindguard_token') ||
                    sessionStorage.getItem('token');
      
      const headers: HeadersInit = {
        'Content-Type': 'application/json'
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        headers['x-auth-token'] = token;
      }

      const response = await fetch(`${apiUrl}/api/test/users`, { headers });

      if (!response.ok) {
        throw new Error('Failed to fetch user data');
      }

      const users = await response.json();

      // Calculate active users based on registration dates
      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      const totalUsers = users.length;
      const dailyActive = users.filter((user: any) => {
        const regDate = new Date(user.createdAt?.$date || user.createdAt);
        return regDate >= oneDayAgo;
      }).length;

      const weeklyActive = users.filter((user: any) => {
        const regDate = new Date(user.createdAt?.$date || user.createdAt);
        return regDate >= oneWeekAgo;
      }).length;

      const monthlyActive = users.filter((user: any) => {
        const regDate = new Date(user.createdAt?.$date || user.createdAt);
        return regDate >= oneMonthAgo;
      }).length;

      // Calculate percentages
      const dailyActivePercent = totalUsers > 0 ? Math.round((dailyActive / totalUsers) * 100) : 0;
      const weeklyActivePercent = totalUsers > 0 ? Math.round((weeklyActive / totalUsers) * 100) : 0;
      const monthlyActivePercent = totalUsers > 0 ? Math.round((monthlyActive / totalUsers) * 100) : 0;

      setMetrics(prev => ({
        ...prev,
        dailyActive: dailyActivePercent,
        weeklyActive: weeklyActivePercent,
        monthlyActive: monthlyActivePercent
      }));

    } catch (err) {
      console.error('Error fetching engagement metrics:', err);
      setError('Failed to load engagement metrics');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-2 bg-muted rounded"></div>
        <div className="h-2 bg-muted rounded"></div>
        <div className="h-2 bg-muted rounded"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-sm text-destructive">
        {error}
      </div>
    );
  }

  const bars = [
    { label: 'Daily Active Users', value: metrics.dailyActive, gradient: 'from-emerald-500 to-emerald-300' },
    { label: 'Weekly Active Users', value: metrics.weeklyActive, gradient: 'from-blue-500 to-cyan-400' },
    { label: 'Monthly Active Users', value: metrics.monthlyActive, gradient: 'from-violet-500 to-fuchsia-400' },
  ];

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        {bars.map((b) => (
          <div key={b.label} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{b.label}</span>
              <span className="text-sm font-semibold tabular-nums">{b.value}%</span>
            </div>
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted/60">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${b.gradient} shadow-[0_0_12px_rgba(16,185,129,0.35)] transition-all duration-700 ease-out`}
                style={{ width: `${Math.min(100, Math.max(2, b.value))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 pt-2">
        <div className="rounded-xl border border-border/50 bg-gradient-to-br from-emerald-500/10 via-card to-card p-3">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <TrendingUp className="h-3.5 w-3.5" />
            Retention Rate
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums">{metrics.retentionRate}%</span>
            <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              +{metrics.retentionChange}%
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-border/50 bg-gradient-to-br from-blue-500/10 via-card to-card p-3">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            Avg. Session
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums">{metrics.avgSession}m</span>
            <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              +{metrics.avgSessionChange}m
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}