import { withApiSecurity } from "@/lib/api-security";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { generateReply } from "@/lib/llm/generate-reply";
import { tones } from "@/lib/constants/demo";
import { assistantToneLabels } from "@/lib/restaurant-preferences";
import { assistantTones } from "@/types/settings";

const schema = z.strictObject({
  rating: z.number().int().min(1).max(5),
  content: z.string().trim().min(1).max(8000),
  tone: z.enum(tones).optional(),
  projectId: z.string().uuid().optional(),
  frustration: z.string().max(1000).nullish(),
  featureRequested: z.string().max(1000).nullish(),
});
async function handlePOST(request: Request) {
  try {
    const db = await createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user)
      return Response.json(
        { success: false, error: "Connectez-vous pour générer une réponse." },
        { status: 401 },
      );
    const result = schema.safeParse(await request.json().catch(() => null));
    if (!result.success)
      return Response.json(
        { success: false, error: "Les informations de l’avis sont invalides." },
        { status: 400 },
      );
    const { content, rating, tone, projectId, frustration, featureRequested } =
      result.data;
    let guidance = "";
    let replyTone: string = tone ?? "Professionnel";
    let signature = "";
    if (projectId) {
      const [{ data, error }, { data: preferences }] = await Promise.all([
        db.from("projects").select("custom_ai_prompt").eq("id", projectId).maybeSingle(),
        db.from("restaurants").select("ai_tone, ai_signature").eq("project_id", projectId).maybeSingle(),
      ]);
      if (error || !data)
        return Response.json(
          {
            success: false,
            error: "Consignes de l’établissement indisponibles.",
          },
          { status: 404 },
        );
      guidance = data.custom_ai_prompt ?? "";
      const savedTone = z.enum(assistantTones).safeParse(preferences?.ai_tone).data;
      if (!tone && savedTone) replyTone = assistantToneLabels[savedTone];
      if (typeof preferences?.ai_signature === "string") signature = preferences.ai_signature.trim();
    }
    const context = [
      content,
      frustration && "Frustration relevée : " + frustration,
      featureRequested && "Amélioration demandée : " + featureRequested,
    ]
      .filter(Boolean)
      .join("\n");
    const reply = await generateReply(context, rating, replyTone, guidance);
    return Response.json({
      success: true,
      reply: signature && !reply.endsWith(signature) ? `${reply}\n\n${signature}` : reply,
    });
  } catch {
    return Response.json(
      {
        success: false,
        error: "Génération temporairement indisponible. Réessayez.",
      },
      { status: 502 },
    );
  }
}

export const POST = withApiSecurity(handlePOST, { quota: "reply" });
