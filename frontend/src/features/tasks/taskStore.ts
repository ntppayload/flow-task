import { create } from "zustand";
import { api } from "../../shared/api/client";

export type TaskStatus = "new" | "in_progress" | "in_review" | "done" | "overdue";
export type TaskPriority = "low" | "medium" | "high" | "critical";
export type TaskPeriod = "year" | "quarter" | "month" | "week";

export type Task = {
  id: string;
  title: string;
  description: string;
  assignee_id: string;
  collaborator_ids: string[];
  department_id: string;
  parent_task_id: string | null;
  period: TaskPeriod;
  deadline: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
  created_by: string;
  history?: Array<{
    user_id: string;
    action: string;
    timestamp: string;
    old_value: string | null;
    new_value: string | null;
  }>;
};

export type TaskFilters = {
  q?: string;
  department?: string;
  assignee?: string;
  status?: TaskStatus;
  period?: TaskPeriod;
  priority?: TaskPriority;
  deadline_from?: string;
  deadline_to?: string;
};

interface TaskState {
  tasks: Task[];
  loading: boolean;
  filters: TaskFilters;
  fetchTasks: () => Promise<void>;
  setTasks: (tasks: Task[]) => void;
  setLoading: (loading: boolean) => void;
  setFilters: (filters: Partial<TaskFilters>) => void;
  addTask: (task: Task) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  loading: false,
  filters: {},

  fetchTasks: async () => {
    set({ loading: true });
    try {
      const { filters } = get();
      const params = new URLSearchParams();
      if (filters.q) params.set("q", filters.q);
      if (filters.status) params.set("status", filters.status);
      if (filters.priority) params.set("priority", filters.priority);
      if (filters.period) params.set("period", filters.period);
      if (filters.department) params.set("department", filters.department);
      if (filters.assignee) params.set("assignee", filters.assignee);
      if (filters.deadline_from) params.set("deadline_from", filters.deadline_from);
      if (filters.deadline_to) params.set("deadline_to", filters.deadline_to);

      const { data } = await api.get<Task[]>(`/api/tasks?${params.toString()}`);
      set({ tasks: data.map((task) => ({ ...task, collaborator_ids: task.collaborator_ids || [] })) });
    } finally {
      set({ loading: false });
    }
  },

  setTasks: (tasks) => set({ tasks }),
  setLoading: (loading) => set({ loading }),
  setFilters: (filters) => set((state) => ({ filters: { ...state.filters, ...filters } })),
  addTask: (task) => set((state) => ({ tasks: [...state.tasks, task] })),
  updateTask: (id, updates) =>
    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    })),
  deleteTask: (id) => set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) })),
}));
