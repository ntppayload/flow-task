import { create } from "zustand";
import { api } from "../../shared/api/client";
import type { User } from "./types";

export type { User } from "./types";

interface UserState {
  users: User[];
  loading: boolean;
  fetchUsers: () => Promise<void>;
  createUser: (data: Omit<User, "id" | "created_at">) => Promise<void>;
  updateUser: (id: string, data: Partial<Omit<User, "id" | "created_at">>) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
}

export const useUserStore = create<UserState>((set) => ({
  users: [],
  loading: false,

  fetchUsers: async () => {
    set({ loading: true });
    try {
      const { data } = await api.get<User[]>("/api/users");
      set({ users: data });
    } finally {
      set({ loading: false });
    }
  },

  createUser: async (data) => {
    const { data: created } = await api.post<User>("/api/users", data);
    set((state) => ({ users: [...state.users, created] }));
  },

  updateUser: async (id, data) => {
    const { data: updated } = await api.put<User>(`/api/users/${id}`, data);
    set((state) => ({
      users: state.users.map((u) => (u.id === id ? updated : u)),
    }));
  },

  deleteUser: async (id) => {
    await api.delete(`/api/users/${id}`);
    set((state) => ({ users: state.users.filter((u) => u.id !== id) }));
  },
}));
