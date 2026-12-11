import { z } from "zod";

export const createSourceSchema = z.strictObject({
  project_id: z.string().uuid(),
  platform: z.enum(["google", "google_maps", "tripadvisor", "appstore", "app_store", "google_play", "trustpilot"]).optional(),
  target_url: z.string().trim().url().max(2000),
});
