import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowDownRight, ArrowUpRight, DivideIcon as LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: typeof LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
  /** Tailwind classes for the icon tile bg + text color, e.g. "bg-blue-500/15 text-blue-500" */
  accent?: string;
  /** Soft gradient tint applied across the card (Tailwind from-/via-/to- classes). */
  gradient?: string;
  /** Tailwind shadow color class for hover glow. */
  glow?: string;
}

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  className,
  accent = "bg-primary/15 text-primary",
  gradient = "from-primary/10 via-transparent to-transparent",
  glow = "shadow-primary/10",
}: StatCardProps) {
  const TrendIcon = trend?.isPositive ? ArrowUpRight : ArrowDownRight;
  return (
    <Card
      className={cn(
        "group relative overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:shadow-lg",
        glow,
        className
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br",
          gradient
        )}
      />
      <CardContent className="relative p-5">
        <div className="flex items-start justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {title}
          </p>
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset ring-white/10 transition-transform group-hover:scale-105",
              accent
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">
          {value}
        </p>
        {description && (
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        )}
        {trend && (
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold",
                trend.isPositive
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-rose-500/15 text-rose-500 dark:text-rose-400"
              )}
            >
              <TrendIcon className="h-3 w-3" />
              {trend.isPositive ? "+" : "-"}
              {trend.value}%
            </span>
            <span className="text-muted-foreground">vs last month</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
