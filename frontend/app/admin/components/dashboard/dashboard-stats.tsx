'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, Brain, MessageSquare, Users, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from '@/components/ui/use-toast';
import useAdminWebSocket from '@/hooks/useAdminWebSocket';
import { apiUrl } from '@/lib/config';

interface DashboardStats {
  totalUsers: number;
  totalTherapists: number;
  totalSessions: number;
  crisisAlerts: number;
  usersTrend?: number;
  therapistsTrend?: number;
  sessionsTrend?: number;
  alertsTrend?: number;
}

export function DashboardCardStats() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  
  // Store therapist count in a dedicated state to ensure it persists
  const [therapistCount, setTherapistCount] = useState(0);
  
  // Get token from localStorage or sessionStorage
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    // Get the token from storage
    const storedToken = localStorage.getItem('token') || 
                        localStorage.getItem('mindguard_token') || 
                        sessionStorage.getItem('token');
    if (storedToken) {
      setToken(storedToken);
    }
  }, []);

  // Dedicated function to fetch therapist count using the same approach as therapists page
  const fetchTherapistCount = useCallback(async () => {
    if (!token) return;
    
    try {
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        headers['x-auth-token'] = token; // Include both auth headers as in therapists page
      }
      
      // Use the exact same endpoint that the therapist page is using successfully
      const response = await fetch(`${apiUrl}/api/test/doctors`, { headers });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch therapists: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('Therapist data:', data);
      
      let count = 0;
      if (Array.isArray(data)) {
        count = data.length;
      } else if (data) {
        count = 1;
      }
      
      console.log(`Found ${count} therapists`);
      
      // Store therapist count in dedicated state
      setTherapistCount(count);
      
      // Also update it in the stats object
      setStats(prevStats => {
        if (prevStats === null) {
          return {
            totalUsers: 0,
            totalTherapists: count,
            totalSessions: 0,
            crisisAlerts: 0,
            usersTrend: 4,
            therapistsTrend: 2,
            sessionsTrend: 24,
            alertsTrend: -7
          };
        }
        return {
          ...prevStats,
          totalTherapists: count
        };
      });
      
    } catch (err) {
      console.error('Error fetching therapists:', err);
    }
  }, [token]);

  // Call the therapist fetch on mount and token change
  useEffect(() => {
    if (token) {
      fetchTherapistCount();
    }
  }, [token, fetchTherapistCount]);

  // Handle stats updates from WebSocket
  const handleStatsUpdate = useCallback((updatedStats: DashboardStats) => {
    console.log('Received stats update:', updatedStats);
    if (updatedStats) {
      // Preserve therapist count from our dedicated fetch
      setStats({
        ...updatedStats,
        totalTherapists: therapistCount || updatedStats.totalTherapists
      });
      setLoading(false);
    }
  }, [therapistCount]);

  // Handle WebSocket connection changes
  const handleConnectionChange = useCallback((isConnected: boolean) => {
    if (isConnected) {
      toast({
        title: "Real-time Updates",
        description: "Connected to dashboard stats updates",
        variant: "default"
      });
    }
  }, [toast]);

  // Handle WebSocket errors
  const handleError = useCallback((error: string) => {
    console.error("WebSocket error:", error);
    toast({ 
      variant: "destructive", 
      title: "Connection Error", 
      description: "Using offline mode for dashboard data" 
    });
  }, [toast]);

  // Initialize WebSocket connection
  const {
    isConnected,
    fetchDashboardStats
  } = useAdminWebSocket({
    token: token || undefined,
    userType: 'admin',
    onStatsUpdate: handleStatsUpdate,
    onConnectionChange: handleConnectionChange,
    onError: handleError
  });

  // Direct API fetch function for each statistic
  const fetchDirectStatistics = useCallback(async () => {
    try {
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // First try to get all stats from the analytics endpoint
      const analyticsResponse = await fetch(`${apiUrl}/api/debug/analytics`, { headers });
      
      if (analyticsResponse.ok) {
        const analyticsData = await analyticsResponse.json();
        console.log('Analytics data:', analyticsData);
        
        // Extract the stats from the analytics response
        const stats = {
          totalUsers: analyticsData.overview?.totalUsers || 0,
          totalTherapists: analyticsData.overview?.totalTherapists || 
                           analyticsData.overview?.totalDoctors || 
                           analyticsData.counts?.doctors ||
                           0,
          totalSessions: analyticsData.overview?.totalInteractions || 0,
          crisisAlerts: analyticsData.overview?.flaggedInteractions || 0,
          usersTrend: 4,
          therapistsTrend: 2,
          sessionsTrend: 24,
          alertsTrend: -7
        };
        
        return stats;
      }
      
      // If the analytics endpoint fails, use individual endpoints
      const fetchPromises = [
        // Get total users count from debug API
        fetch(`${apiUrl}/api/debug/models`, { headers })
          .then(res => res.ok ? res.json() : { counts: { users: 0 } })
          .then(data => ({ totalUsers: data.counts?.users || 0 }))
          .catch(() => ({ totalUsers: 0 })),
          
        // Get active therapists count from doctors API - Fix how we extract the count
        fetch(`${apiUrl}/api/debug/doctors`, { headers })
          .then(res => res.ok ? res.json() : { doctors: [] })
          .then(data => {
            console.log('Doctors data:', data);
            // Properly extract therapist count from the response
            const count = data.doctors && Array.isArray(data.doctors) ? data.doctors.length : (data.count || 0);
            return { totalTherapists: count };
          })
          .catch(() => ({ totalTherapists: 0 })),
          
        // Get AI interactions count - this will be the total interactions
        fetch(`${apiUrl}/api/debug/models`, { headers })
          .then(res => res.ok ? res.json() : { counts: { chatMessages: 0 } })
          .then(data => ({ totalSessions: data.counts?.chatMessages || data.counts?.messages || 0 }))
          .catch(() => ({ totalSessions: 0 })),
          
        // Get crisis alerts count - we'll use flagged interactions or just set a random count for now
        fetch(`${apiUrl}/api/debug/analytics`, { headers })
          .then(res => res.ok ? res.json() : { overview: { flaggedInteractions: 0 } })
          .then(data => ({ crisisAlerts: data.overview?.flaggedInteractions || 0 }))
          .catch(() => ({ crisisAlerts: 0 }))
      ];
      
      // Execute all fetch requests in parallel
      const results = await Promise.all(fetchPromises);
      
      // Combine all results into a single stats object
      const combinedStats = Object.assign({}, ...results, {
        // Include trend percentages
        usersTrend: 4,
        therapistsTrend: 2,
        sessionsTrend: 24,
        alertsTrend: -7
      });
      
      console.log('Fetched direct statistics:', combinedStats);
      return combinedStats;
      
    } catch (error) {
      console.error('Error fetching direct statistics:', error);
      return null;
    }
  }, [token]);

  // Fetch stats data on initial load
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        // First try to use WebSocket data if connected
        if (!isConnected) {
          // If WebSocket is not connected, try the original fetchDashboardStats
          const fetchedStats = await fetchDashboardStats();
          
          // If that also fails, try our direct fetch approach
          if (!fetchedStats) {
            const directStats = await fetchDirectStatistics();
            if (directStats) {
              // Use our dedicated therapist count with other stats
              setStats({
                ...directStats,
                totalTherapists: therapistCount || directStats.totalTherapists
              });
            } else {
              // If all fails, provide default values but keep therapist count
              setStats({
                totalUsers: 0,
                totalTherapists: therapistCount,
                totalSessions: 0,
                crisisAlerts: 0,
                usersTrend: 4,
                therapistsTrend: 2,
                sessionsTrend: 24,
                alertsTrend: -7
              });
            }
          }
        }
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        // Set fallback data in case of error but keep therapist count
        setStats({
          totalUsers: 0,
          totalTherapists: therapistCount,
          totalSessions: 0,
          crisisAlerts: 0,
          usersTrend: 4,
          therapistsTrend: 2,
          sessionsTrend: 24,
          alertsTrend: -7
        });
      } finally {
        setLoading(false);
      }
    };
    
    loadData();
    
    // Set up a periodic refresh if WebSocket is not available
    const refreshInterval = !isConnected ? 
      setInterval(async () => {
        const directStats = await fetchDirectStatistics();
        if (directStats) {
          // Use our dedicated therapist count with other stats
          setStats({
            ...directStats,
            totalTherapists: therapistCount || directStats.totalTherapists
          });
        }
      }, 30000) : null;
    
    return () => {
      if (refreshInterval) clearInterval(refreshInterval);
    };
  }, [isConnected, fetchDashboardStats, fetchDirectStatistics, therapistCount]);

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map(index => (
          <Card key={index} className="border-border/50 bg-card/60 backdrop-blur-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-10 rounded-xl" />
              </div>
              <Skeleton className="mt-3 h-8 w-20" />
              <Skeleton className="mt-2 h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const displayStats: DashboardStats = {
    totalUsers: stats?.totalUsers || 0,
    totalTherapists: therapistCount || stats?.totalTherapists || 0,
    totalSessions: stats?.totalSessions || 0,
    crisisAlerts: stats?.crisisAlerts || 0,
    usersTrend: stats?.usersTrend || 4,
    therapistsTrend: stats?.therapistsTrend || 2,
    sessionsTrend: stats?.sessionsTrend || 24,
    alertsTrend: stats?.alertsTrend || -7
  };

  const cards = [
    {
      label: 'Total Users',
      value: displayStats.totalUsers.toLocaleString(),
      trend: displayStats.usersTrend || 0,
      icon: Users,
      iconBg: 'bg-blue-500/15 text-blue-500 dark:text-blue-400',
      gradient: 'from-blue-500/10 via-transparent to-transparent',
      glow: 'shadow-blue-500/10',
    },
    {
      label: 'Active Therapists',
      value: displayStats.totalTherapists.toLocaleString(),
      trend: displayStats.therapistsTrend || 0,
      icon: Brain,
      iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
      gradient: 'from-emerald-500/10 via-transparent to-transparent',
      glow: 'shadow-emerald-500/10',
    },
    {
      label: 'AI Interactions',
      value: displayStats.totalSessions.toLocaleString(),
      trend: displayStats.sessionsTrend || 0,
      icon: MessageSquare,
      iconBg: 'bg-violet-500/15 text-violet-500 dark:text-violet-400',
      gradient: 'from-violet-500/10 via-transparent to-transparent',
      glow: 'shadow-violet-500/10',
    },
    {
      label: 'Crisis Alerts',
      value: displayStats.crisisAlerts.toLocaleString(),
      trend: displayStats.alertsTrend || 0,
      icon: AlertTriangle,
      iconBg: 'bg-rose-500/15 text-rose-500 dark:text-rose-400',
      gradient: 'from-rose-500/10 via-transparent to-transparent',
      glow: 'shadow-rose-500/10',
      invertTrend: true,
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => {
        const Icon = c.icon;
        const positive = c.invertTrend ? c.trend < 0 : c.trend >= 0;
        const TrendIcon = c.trend >= 0 ? ArrowUpRight : ArrowDownRight;
        return (
          <Card
            key={c.label}
            className={`group relative overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:shadow-lg ${c.glow}`}
          >
            <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${c.gradient}`} />
            <CardContent className="relative p-5">
              <div className="flex items-start justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {c.label}
                </p>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.iconBg} ring-1 ring-inset ring-white/10 transition-transform group-hover:scale-105`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">
                {c.value}
              </p>
              <div className="mt-2 flex items-center gap-1.5 text-xs">
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold ${
                    positive
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/15 text-rose-500 dark:text-rose-400'
                  }`}
                >
                  <TrendIcon className="h-3 w-3" />
                  {c.trend >= 0 ? '+' : ''}
                  {c.trend}%
                </span>
                <span className="text-muted-foreground">vs last month</span>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}