"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp } from "lucide-react";

interface TrendData {
  name: string;
  newPatients: number;
  recoveredPatients: number;
}

interface PatientTrendChartProps {
  data: TrendData[];
}

const TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "12px",
  boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
  padding: "10px 12px",
  fontSize: "12px",
};

export function PatientTrendChart({ data }: PatientTrendChartProps) {
  return (
    <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-shadow hover:shadow-lg hover:shadow-primary/5">
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-1 ring-inset ring-white/10">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <CardTitle>Patient Trends</CardTitle>
            <CardDescription>New and recovered patients over time</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 5, right: 24, left: 4, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="hsl(var(--border))"
                opacity={0.4}
              />
              <XAxis
                dataKey="name"
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
                iconType="circle"
              />
              <Line
                type="monotone"
                dataKey="newPatients"
                name="New Patients"
                stroke="#22c55e"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#22c55e" }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="recoveredPatients"
                name="Recovered"
                stroke="#6366f1"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#6366f1" }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
