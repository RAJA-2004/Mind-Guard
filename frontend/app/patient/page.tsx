'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DashboardOverview } from "@/components/patient/dashboard-overview";
import { UpcomingAppointments } from "@/components/patient/upcoming-appointments";
import { MoodTracker } from "@/components/patient/mood-tracker";
import { apiUrl } from '@/lib/config';

interface UserData {
  username: string;
  email: string;
}

export default function PatientDashboard() {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [hasCompletedAssessment, setHasCompletedAssessment] = useState(false);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const token = localStorage.getItem('token');
    const userId = localStorage.getItem('mindguard_user_id');
    const username = localStorage.getItem('username');
    const email = localStorage.getItem('email');

    if (!token || !userId) {
      router.push('/login');
      return;
    }

    setUserData({
      username: username || '',
      email: email || ''
    });
  }, [router, mounted]);

  useEffect(() => {
    const checkAssessmentStatus = async () => {
      const userId = localStorage.getItem('mindguard_user_id');
      if (!userId) return;

      try {
        const response = await fetch(`${apiUrl}/api/health-tracking/${userId}`);
        if (response.ok) {
          const data = await response.json();
          setHasCompletedAssessment(data.healthreports && data.healthreports.length > 0);
        }
      } catch (error) {
        console.error('Error checking assessment status:', error);
      }
    };

    checkAssessmentStatus();
  }, []);

  if (!mounted || !userData) return null;

  return (
    <div className="w-full space-y-6">
      <DashboardOverview onAssessmentStatusChange={setHasCompletedAssessment} />

      {hasCompletedAssessment && (
        <div className="grid gap-4 md:grid-cols-2">
          <MoodTracker />
          <UpcomingAppointments />
        </div>
      )}
    </div>
  );
}
