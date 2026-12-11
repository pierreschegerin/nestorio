import { withApiSecurity } from "@/lib/api-security";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { generateReply } from "@/lib/llm/generate-reply";
import { tones } from "@/lib/constants/demo";

const schema = z.strictObject({
  rating: z.number().int().min(1).max(5),
  content: z.string().trim().min(1).max(8000),
  tone: z.enum(tones).default("Professionnel"),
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
    if (projectId) {
      const { data, error } = await db
        .from("projects")
        .select("custom_ai_prompt")
        .eq("id", projectId)
        .maybeSingle();
      if (error || !data)
        return Response.json(
          {
            success: false,
            error: "Consignes de l’établissement indisponibles.",
          },
          { status: 404 },
        );
      guidance = data.custom_ai_prompt ?? "";
    }
    const context = [
      content,
      frustration && "Frustration relevée : " + frustration,
      featureRequested && "Amélioration demandée : " + featureRequested,
    ]
      .filter(Boolean)
      .join("\n");
    return Response.json({
      success: true,
      reply: await generateReply(context, rating, tone, guidance),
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
