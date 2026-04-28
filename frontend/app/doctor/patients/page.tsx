"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { PatientList } from "@/components/doctor/patient-list";
import { Button } from "@/components/ui/button";
import { PlusCircle, RefreshCcw, Users } from "lucide-react";
import Link from "next/link";
import { userIdKey } from "@/lib/config";
import { toast } from "@/components/ui/use-toast";

export default function PatientsPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refreshPatientData = async () => {
    try {
      setIsRefreshing(true);

      const doctorId = localStorage.getItem(userIdKey);
      if (!doctorId) {
        toast({
          title: "Error",
          description: "Doctor ID not found. Please log in again.",
          variant: "destructive",
        });
        return;
      }

      const token =
        localStorage.getItem("mindguard_token") || localStorage.getItem("token");
      if (!token) {
        toast({
          title: "Error",
          description: "Authentication token not found. Please log in again.",
          variant: "destructive",
        });
        return;
      }

      setRefreshTrigger((prev) => prev + 1);

      toast({
        title: "Refreshed",
        description: "Patient data refreshed successfully",
      });
    } catch (error) {
      console.error("Error refreshing patient data:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to refresh patient data",
        variant: "destructive",
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    refreshPatientData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      {/* Premium gradient hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-primary/10 via-card to-card p-6 shadow-sm">
        <div className="absolute -top-20 -right-20 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-12 h-56 w-56 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/20">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Patient Management
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                View and manage all your patient appointments and records.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={refreshPatientData}
              disabled={isRefreshing}
              className="bg-background/50 backdrop-blur"
            >
              <RefreshCcw
                className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
              <span className="sr-only">Refresh</span>
            </Button>

            <Link href="/doctor/patients/add">
              <Button className="flex items-center gap-2">
                <PlusCircle className="h-4 w-4" />
                New Patient
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm shadow-sm">
        <CardContent className="p-6">
          <PatientList key={refreshTrigger} />
        </CardContent>
      </Card>
    </div>
  );
}
