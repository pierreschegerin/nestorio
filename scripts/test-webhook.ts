import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { z } from "zod";

const payload = {
  // Replace with an existing UUID from the `sources` table before running.
  source_id: process.env.TEST_SOURCE_ID ?? "",
  reviews: [
    {
      external_id: "reviewpulse-test-1-star",
      author: "Camille Martin",
      rating: 1,
      title: "Expérience décevante",
      content: "Le service n'a pas répondu à mes attentes.",
      published_at: "2026-11-04T10:30:00.000Z",
      raw_data: { test: true, source: "webhook-test" },
    },
    {
      external_id: "reviewpulse-test-5-stars",
      author: "Alex Bernard",
      rating: 5,
      title: "Excellent service",
      content: "Une expérience simple et très agréable, je recommande !",
      published_at: "2026-11-05T09:15:00.000Z",
      raw_data: { test: true, source: "webhook-test" },
    },
  ],
};

async function main(): Promise<void> {
  z.string().uuid().parse(payload.source_id);
  const secret = process.env.SCRAPING_WEBHOOK_SECRET;
  if (!secret || secret.length < 32) throw new Error("Configurez SCRAPING_WEBHOOK_SECRET (32 caractères minimum).");
  const target = new URL(process.env.TEST_WEBHOOK_URL ?? "http://localhost:3000/api/webhooks/reviews");
  if (target.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(target.hostname)) throw new Error("HTTPS requis.");
  const response = await fetch(target, {
    redirect: "error",
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
    body: JSON.stringify(payload),
  });

  const responseBody: unknown = await response.json();
  console.log(`HTTP ${response.status}`);
  console.log(JSON.stringify(responseBody, null, 2));

  if (!response.ok) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error("Échec de l'appel au webhook :", error);
  process.exitCode = 1;
});
