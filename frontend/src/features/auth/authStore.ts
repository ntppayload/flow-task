import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "../../shared/api/client";
import type { User } from "./types";

export type { UserRole } from "./types";
export type { User } from "./types";

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (userId: string) => Promise<void>;
  logout: () => void;
  switchUser: (userId: string) => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,

      login: async (userId: string) => {
        const { data } = await api.post<User>("/api/auth/login", { user_id: userId });
        set({ user: data, isAuthenticated: true });
      },

      logout: () => {
        set({ user: null, isAuthenticated: false });
      },

      switchUser: async (userId: string) => {
        await get().login(userId);
      },
    }),
    { name: "taskflow-auth" }
  )
);
