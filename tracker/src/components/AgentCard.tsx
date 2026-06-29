import { Agent } from "@/data/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CheckCircle, XCircle, Clock, Loader2, Ban } from "lucide-react";

interface AgentCardProps {
  agent: Agent;
  onClick?: () => void;
}

const statusConfig = {
  completed: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-500/10", border: "border-green-500/20", label: "Done" },
  running: { icon: Loader2, color: "text-yellow-500", bg: "bg-yellow-500/10", border: "border-yellow-500/20", label: "Running" },
  pending: { icon: Clock, color: "text-muted-foreground", bg: "bg-muted/50", border: "border-border", label: "Pending" },
  error: { icon: XCircle, color: "text-red-500", bg: "bg-red-500/10", border: "border-red-500/20", label: "Error" },
  blocked: { icon: Ban, color: "text-orange-500", bg: "bg-orange-500/10", border: "border-orange-500/20", label: "Blocked" },
};

const categoryColors: Record<string, string> = {
  review: "bg-blue-500/10 text-blue-500",
  build: "bg-purple-500/10 text-purple-500",
  test: "bg-green-500/10 text-green-500",
  security: "bg-red-500/10 text-red-500",
  db: "bg-cyan-500/10 text-cyan-500",
  perf: "bg-yellow-500/10 text-yellow-500",
  tdd: "bg-emerald-500/10 text-emerald-500",
  doc: "bg-gray-500/10 text-gray-500",
  plan: "bg-indigo-500/10 text-indigo-500",
  arch: "bg-pink-500/10 text-pink-500",
  specialized: "bg-orange-500/10 text-orange-500",
};

export function AgentCard({ agent, onClick }: AgentCardProps) {
  const config = statusConfig[agent.status];
  const pct = agent.totalCount > 0 ? Math.round((agent.completedCount / agent.totalCount) * 100) : 0;

  return (
    <Card
      className={cn(
        "cursor-pointer transition-all hover:shadow-md",
        config.border,
        agent.status === "running" && "ring-1 ring-yellow-500/30"
      )}
      onClick={onClick}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <CardTitle className="text-sm font-medium leading-tight">{agent.name}</CardTitle>
          <Badge variant="secondary" className={cn("text-[10px] px-1.5 py-0", categoryColors[agent.category])}>
            {agent.category}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{agent.completedCount}/{agent.totalCount} tasks</span>
          <span>{pct}%</span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={cn("h-full rounded-full transition-all duration-500", config.bg.replace("/10", ""))}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center gap-1">
          <config.icon className={cn("w-3 h-3", config.color, agent.status === "running" && "animate-spin")} />
          <span className="text-xs font-medium">{config.label}</span>
        </div>
      </CardContent>
    </Card>
  );
}
