import { create } from "zustand";
import { api } from "../../shared/api/client";
import { useAuthStore } from "../auth/authStore";

export type TaskStatus = "new" | "in_progress" | "in_review" | "done" | "overdue";
export type TaskPriority = "low" | "medium" | "high" | "critical";
export type TaskPeriod = "year" | "quarter" | "month" | "week";

export type Task = {
  id: string;
  title: string;
  description: string;
  assignee_id: string;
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

interface TaskFilters {
  department?: string;
  assignee?: string;
  status?: TaskStatus;
  period?: TaskPeriod;
  priority?: TaskPriority;
}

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
      const user = useAuthStore.getState().user;
      const params = new URLSearchParams();
      if (filters.status) params.set("status", filters.status);
      if (filters.priority) params.set("priority", filters.priority);
      if (filters.period) params.set("period", filters.period);
      if (filters.department) params.set("department", filters.department);
      if (filters.assignee) params.set("assignee", filters.assignee);
      if (user) {
        params.set("user_id", user.id);
        params.set("role", user.role);
      }

      const { data } = await api.get<Task[]>(`/api/tasks?${params.toString()}`);
      set({ tasks: data });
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
