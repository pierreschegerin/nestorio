export interface ApiSecurityOptions {
  authentication?: "user" | "webhook" | "public";
  quota?: "source-search" | "source-scrape" | "source-create" | "reply";
  maxBodyBytes?: number;
  allowEmptyBody?: boolean;
}
