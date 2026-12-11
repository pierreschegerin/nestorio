import type { ThemePreference, AccentColor } from "./settings";
import type { DashboardSource } from "./dashboard";

export interface WorkspaceProject {
  id: string;
  name: string;
  theme: ThemePreference;
  accent: AccentColor;
  compact: boolean;
}
export interface WorkspaceSummary {
  sources: DashboardSource[];
  pending: number;
}
