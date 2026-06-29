export type AgentCategory = "review" | "build" | "test" | "security" | "db" | "perf" | "tdd" | "doc" | "plan" | "arch" | "specialized";
export type Status = "pending" | "running" | "completed" | "error" | "blocked";
export type PhaseNumber = 1 | 2 | 3 | 4 | 5;

export interface Agent {
  id: string;
  name: string;
  category: AgentCategory;
  status: Status;
  tasks: Task[];
  completedCount: number;
  totalCount: number;
  lastActive?: string;
  error?: string;
}

export interface Task {
  id: string;
  agentId: string;
  title: string;
  description: string;
  status: Status;
  phase: PhaseNumber;
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export interface Phase {
  id: PhaseNumber;
  name: string;
  description: string;
  status: "pending" | "in_progress" | "completed";
  taskCount: number;
  completedCount: number;
}

export interface Activity {
  id: string;
  timestamp: string;
  agentId: string;
  action: "started" | "completed" | "error" | "blocked";
  message: string;
}
