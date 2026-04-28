'use client';

import { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Activity,
  Clock,
  LayoutDashboard,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Overview } from '@/app/admin/components/dashboard/overview';
import { RecentUsers } from '@/app/admin/components/dashboard/recent-users';
import { RecentTherapists } from '@/app/admin/components/dashboard/recent-therapists';
import { EngagementMetrics } from '@/app/admin/components/dashboard/engagement-metrics';
import { MoodTrends } from '@/app/admin/components/dashboard/mood-trends';
import { SystemStatus } from '@/app/admin/components/dashboard/system-status';
import { DashboardCardStats } from '@/app/admin/components/dashboard/dashboard-stats';
import Link from 'next/link';
import { MobileNav } from './components/mobile-nav';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', icon: Activity },
  { href: '/admin/therapists', label: 'Therapists', icon: Sparkles },
  { href: '/admin/ai-analytics', label: 'Analytics', icon: TrendingUp },
];

export default function AdminDashboard() {
  const [isClient, setIsClient] = useState(false);
  const [now, setNow] = useState<Date>(new Date());
  const pathname = usePathname();

  useEffect(() => {
    setIsClient(true);
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  if (!isClient) return null;

  return (
    <div className="flex flex-col gap-6">
      {/* Premium gradient hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-primary/10 via-card to-card p-6 shadow-sm">
        <div className="absolute -top-20 -right-20 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-12 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/20">
              <LayoutDashboard className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Dashboard
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Real-time pulse of the MindGuard platform.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-border/50 bg-background/60 px-3 py-1.5 text-xs sm:text-sm text-muted-foreground backdrop-blur">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <Clock className="h-3.5 w-3.5" />
            <span>
              Last updated:{' '}
              {now.toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      <div className="md:hidden">
        <MobileNav />
      </div>

      {/* Desktop Navigation - premium pill bar */}
      <div className="hidden md:block rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-1.5">
        <div className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="space-y-6">
        <DashboardCardStats />

        <div className="grid gap-4 grid-cols-1 lg:grid-cols-6">
          <Card className="col-span-1 lg:col-span-3 overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-shadow hover:shadow-lg hover:shadow-primary/5">
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="text-lg sm:text-xl flex items-center gap-2">
                  <Activity className="h-5 w-5 text-primary" />
                  User Activity Overview
                </CardTitle>
                <CardDescription className="text-sm">
                  Summary of recent activity levels
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pl-2">
              <Overview />
            </CardContent>
          </Card>

          <Card className="col-span-1 lg:col-span-3 overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-shadow hover:shadow-lg hover:shadow-primary/5">
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="text-lg sm:text-xl flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-emerald-500" />
                  User Sentiment Over Time
                </CardTitle>
                <CardDescription className="text-sm">
                  Trends in emotional states
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <MoodTrends />
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
          <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Recent Users</CardTitle>
              <CardDescription>New user registrations</CardDescription>
            </CardHeader>
            <CardContent>
              <RecentUsers />
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Recent Therapists</CardTitle>
              <CardDescription>Newly onboarded therapists</CardDescription>
            </CardHeader>
            <CardContent>
              <RecentTherapists />
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
          <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Engagement Metrics</CardTitle>
              <CardDescription>User engagement and retention</CardDescription>
            </CardHeader>
            <CardContent>
              <EngagementMetrics />
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>System Status</CardTitle>
              <CardDescription>Platform health and performance</CardDescription>
            </CardHeader>
            <CardContent>
              <SystemStatus />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
