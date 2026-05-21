import { create } from "zustand";
import { api } from "../../shared/api/client";

export interface Department {
  id: string;
  name: string;
  parent_id: string | null;
  created_at: string;
}

interface DepartmentState {
  departments: Department[];
  loading: boolean;
  fetchDepartments: () => Promise<void>;
  createDepartment: (data: { name: string; parent_id?: string }) => Promise<void>;
  updateDepartment: (id: string, data: { name?: string; parent_id?: string }) => Promise<void>;
  deleteDepartment: (id: string) => Promise<void>;
}

export const useDepartmentStore = create<DepartmentState>((set, get) => ({
  departments: [],
  loading: false,

  fetchDepartments: async () => {
    set({ loading: true });
    try {
      const { data } = await api.get<Department[]>("/api/departments");
      set({ departments: data });
    } finally {
      set({ loading: false });
    }
  },

  createDepartment: async (data) => {
    const { data: created } = await api.post<Department>("/api/departments", data);
    set((state) => ({ departments: [...state.departments, created] }));
  },

  updateDepartment: async (id, data) => {
    const { data: updated } = await api.put<Department>(`/api/departments/${id}`, data);
    set((state) => ({
      departments: state.departments.map((d) => (d.id === id ? updated : d)),
    }));
  },

  deleteDepartment: async (id) => {
    await api.delete(`/api/departments/${id}`);
    set((state) => ({ departments: state.departments.filter((d) => d.id !== id) }));
  },
}));
