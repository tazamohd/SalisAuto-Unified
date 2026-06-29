import { Activity } from "@/data/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CheckCircle, XCircle, Play, Ban } from "lucide-react";

interface ActivityFeedProps {
  activities: Activity[];
}

const actionConfig = {
  completed: { icon: CheckCircle, color: "text-green-500" },
  started: { icon: Play, color: "text-blue-500" },
  error: { icon: XCircle, color: "text-red-500" },
  blocked: { icon: Ban, color: "text-orange-500" },
};

function formatTime(timestamp: string): string {
  try {
    const d = new Date(timestamp);
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return timestamp;
  }
}

export function ActivityFeed({ activities }: ActivityFeedProps) {
  const sorted = [...activities].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No activity yet</p>
        ) : (
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {sorted.map((activity) => {
              const config = actionConfig[activity.action];
              return (
                <div key={activity.id} className="flex items-start gap-3">
                  <config.icon className={cn("w-4 h-4 mt-0.5 shrink-0", config.color)} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm">{activity.message}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatTime(activity.timestamp)} &middot; {activity.agentId}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
