export type UserRole = "employee" | "team_lead" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department_id: string | null;
  telegram_id: string | null;
  created_at: string;
}
