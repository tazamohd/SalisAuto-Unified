import { useState } from "react";
import { Task, PhaseNumber } from "@/data/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CheckCircle, XCircle, Clock, Loader2, Ban, Filter } from "lucide-react";

interface TaskTableProps {
  tasks: Task[];
}

const statusConfig = {
  completed: { icon: CheckCircle, color: "text-green-500", bg: "bg-green-500/10 text-green-600", label: "Done" },
  running: { icon: Loader2, color: "text-yellow-500", bg: "bg-yellow-500/10 text-yellow-600", label: "Running" },
  pending: { icon: Clock, color: "text-muted-foreground", bg: "bg-muted text-muted-foreground", label: "Pending" },
  error: { icon: XCircle, color: "text-red-500", bg: "bg-red-500/10 text-red-600", label: "Error" },
  blocked: { icon: Ban, color: "text-orange-500", bg: "bg-orange-500/10 text-orange-600", label: "Blocked" },
};

const phaseColors: Record<number, string> = {
  1: "bg-blue-500/10 text-blue-600",
  2: "bg-purple-500/10 text-purple-600",
  3: "bg-green-500/10 text-green-600",
  4: "bg-yellow-500/10 text-yellow-600",
  5: "bg-gray-500/10 text-gray-600",
};

export function TaskTable({ tasks }: TaskTableProps) {
  const [filterPhase, setFilterPhase] = useState<PhaseNumber | "all">("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const filtered = tasks.filter((t) => {
    if (filterPhase !== "all" && t.phase !== filterPhase) return false;
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    return true;
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Tasks ({filtered.length})</CardTitle>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <select
              value={filterPhase}
              onChange={(e) => setFilterPhase(e.target.value === "all" ? "all" : Number(e.target.value) as PhaseNumber)}
              className="text-xs border border-border rounded-md px-2 py-1 bg-background"
            >
              <option value="all">All Phases</option>
              <option value={1}>Phase 1</option>
              <option value={2}>Phase 2</option>
              <option value={3}>Phase 3</option>
              <option value={4}>Phase 4</option>
              <option value={5}>Phase 5</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="text-xs border border-border rounded-md px-2 py-1 bg-background"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
              <option value="error">Error</option>
              <option value="blocked">Blocked</option>
            </select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 max-h-[500px] overflow-y-auto">
          {filtered.map((task) => {
            const config = statusConfig[task.status];
            return (
              <div
                key={task.id}
                className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
              >
                <config.icon className={cn("w-4 h-4 shrink-0", config.color, task.status === "running" && "animate-spin")} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{task.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{task.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="secondary" className={cn("text-[10px] px-1.5 py-0", phaseColors[task.phase])}>
                    P{task.phase}
                  </Badge>
                  <Badge variant="secondary" className={cn("text-[10px] px-1.5 py-0", config.bg)}>
                    {config.label}
                  </Badge>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
