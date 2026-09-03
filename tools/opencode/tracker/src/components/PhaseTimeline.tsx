import { Phase } from "@/data/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CheckCircle, Clock, Circle } from "lucide-react";

interface PhaseTimelineProps {
  phases: Phase[];
}

const statusConfig = {
  completed: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-500" },
  in_progress: { icon: Clock, color: "text-yellow-500", bg: "bg-yellow-500" },
  pending: { icon: Circle, color: "text-muted-foreground", bg: "bg-muted" },
};

export function PhaseTimeline({ phases }: PhaseTimelineProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Phase Progress</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {phases.map((phase) => {
          const config = statusConfig[phase.status];
          const pct = phase.taskCount > 0 ? Math.round((phase.completedCount / phase.taskCount) * 100) : 0;

          return (
            <div key={phase.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <config.icon className={`w-4 h-4 ${config.color}`} />
                  <span className="text-sm font-medium">
                    Phase {phase.id}: {phase.name}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">
                  {phase.completedCount}/{phase.taskCount} ({pct}%)
                </span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all duration-500", config.bg)}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">{phase.description}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
