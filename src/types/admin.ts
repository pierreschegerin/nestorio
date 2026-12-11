export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  company: string;
  created_at: string;
  sources_count: number;
  role: "user" | "admin";
}

export interface AdminOverview {
  total_users: number;
  total_sources: number;
  total_analyzed_reviews: number;
  users: AdminUserRow[];
}
