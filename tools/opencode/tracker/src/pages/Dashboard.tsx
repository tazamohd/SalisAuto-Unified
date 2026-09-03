import { useState, useEffect } from "react";
import { Agent, Task, Phase, Activity } from "@/data/types";
import { OverallProgress } from "@/components/OverallProgress";
import { PhaseTimeline } from "@/components/PhaseTimeline";
import { AgentCard } from "@/components/AgentCard";
import { TaskTable } from "@/components/TaskTable";
import { ActivityFeed } from "@/components/ActivityFeed";
import { Charts } from "@/components/Charts";
import agentsData from "../../data/agents.json";
import tasksData from "../../data/tasks.json";
import phasesData from "../../data/phases.json";
import activityData from "../../data/activity.json";

interface DashboardProps {
  activeTab: string;
}

export function Dashboard({ activeTab }: DashboardProps) {
  const [agents, setAgents] = useState<Agent[]>(agentsData as Agent[]);
  const [tasks, setTasks] = useState<Task[]>(tasksData as Task[]);
  const [phases, setPhases] = useState<Phase[]>(phasesData as Phase[]);
  const [activities, setActivities] = useState<Activity[]>(activityData as Activity[]);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      fetch("/data/agents.json")
        .then((r) => r.json())
        .then((d) => { setAgents(d); setLastRefresh(new Date()); })
        .catch(() => {});
      fetch("/data/tasks.json")
        .then((r) => r.json())
        .then((d) => setTasks(d))
        .catch(() => {});
      fetch("/data/phases.json")
        .then((r) => r.json())
        .then((d) => setPhases(d))
        .catch(() => {});
      fetch("/data/activity.json")
        .then((r) => r.json())
        .then((d) => setActivities(d))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  if (activeTab === "agents") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">All Agents ({agents.length})</h2>
          <p className="text-xs text-muted-foreground">Last refresh: {lastRefresh.toLocaleTimeString()}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {agents.map((agent) => (
            <AgentCard key={agent.id} agent={agent} />
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === "tasks") {
    return (
      <div className="space-y-4">
        <TaskTable tasks={tasks} />
      </div>
    );
  }

  if (activeTab === "activity") {
    return (
      <div className="space-y-4">
        <ActivityFeed activities={activities} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Project Overview</h2>
        <p className="text-xs text-muted-foreground">Auto-refresh: 5s &middot; Last: {lastRefresh.toLocaleTimeString()}</p>
      </div>

      <OverallProgress agents={agents} tasks={tasks} />

      <PhaseTimeline phases={phases} />

      <Charts agents={agents} tasks={tasks} phases={phases} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-muted-foreground">Top Agents</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {agents.slice(0, 6).map((agent) => (
              <AgentCard key={agent.id} agent={agent} />
            ))}
          </div>
        </div>
        <ActivityFeed activities={activities} />
      </div>
    </div>
  );
}
