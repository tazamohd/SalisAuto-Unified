import { Agent, Task } from "@/data/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Bot, CheckSquare, TrendingUp, Loader2, AlertTriangle } from "lucide-react";

interface OverallProgressProps {
  agents: Agent[];
  tasks: Task[];
}

export function OverallProgress({ agents, tasks }: OverallProgressProps) {
  const totalAgents = agents.length;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "completed").length;
  const runningTasks = tasks.filter((t) => t.status === "running").length;
  const blockedTasks = tasks.filter((t) => t.status === "blocked" || t.status === "error").length;
  const completionPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const cards = [
    { title: "Total Agents", value: totalAgents, icon: Bot, color: "text-blue-500" },
    { title: "Total Tasks", value: totalTasks, icon: CheckSquare, color: "text-purple-500" },
    { title: "Completion", value: `${completionPct}%`, icon: TrendingUp, color: "text-green-500" },
    { title: "In Progress", value: runningTasks, icon: Loader2, color: "text-yellow-500" },
    { title: "Blocked", value: blockedTasks, icon: AlertTriangle, color: blockedTasks > 0 ? "text-red-500" : "text-muted-foreground" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {card.title}
            </CardTitle>
            <card.icon className={`w-4 h-4 ${card.color}`} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{card.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
