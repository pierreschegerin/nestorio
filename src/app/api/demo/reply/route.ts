import { withApiSecurity } from "@/lib/api-security";
import { z } from "zod";
import { demoReviews, tones } from "@/lib/constants/demo";

const schema = z.strictObject({
  index: z
    .number()
    .int()
    .min(0)
    .max(demoReviews.length - 1),
  tone: z.enum(tones),
});
function example(index: number, tone: string) {
  const concern = demoReviews[index].concern;
  if (tone === "Empathique") return `Nous comprenons votre déception concernant ${concern}. Merci de nous en avoir parlé. Pouvez-vous nous contacter pour que nous reprenions ensemble ce qui s’est passé ?`;
  if (tone === "Professionnel") return `Merci pour votre retour. Nous prenons au sérieux votre remarque concernant ${concern}. Nous vous invitons à contacter notre équipe pour examiner votre situation.`;
  return `Merci de nous avoir signalé ${concern}. Nous aimerions regagner votre confiance. Notre équipe se tient à votre disposition pour échanger sur votre expérience.`;
}
async function handlePOST(request: Request) {
  const result = schema.safeParse(await request.json().catch(() => null));
  if (!result.success)
    return Response.json({ error: "Exemple invalide." }, { status: 400 });
  try {
    return Response.json({
      reply: await example(result.data.index, result.data.tone),
    });
  } catch {
    return Response.json(
      { error: "Génération indisponible." },
      { status: 503 },
    );
  }
}

export const POST = withApiSecurity(handlePOST, { authentication: "public" });
