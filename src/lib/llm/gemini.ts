import "server-only";

import { setTimeout as delay } from "node:timers/promises";
import { GoogleGenAI, type GenerateContentParameters } from "@google/genai";
import type { z } from "zod";

export function getGeminiApiKey() {
  return process.env.GEMINI_API_KEY?.trim()
    || process.env.GOOGLE_API_KEY?.trim()
    || process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
}

export async function generateGeminiJson<T>(
  request: GenerateContentParameters,
  schema: z.ZodType<T>,
): Promise<T> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("Missing Google Gen AI API key. Set GEMINI_API_KEY, GOOGLE_API_KEY, or GOOGLE_GENERATIVE_AI_API_KEY.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const signal = request.config?.abortSignal;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await ai.models.generateContent(request);
      const text = response.text?.trim();
      if (!text) {
        const reason = response.promptFeedback?.blockReason ?? response.candidates?.[0]?.finishReason;
        throw new Error(`Gemini a renvoyé une réponse vide${reason ? ` (${reason})` : ""}.`);
      }
      const json = text.replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, "$1");
      return schema.parse(JSON.parse(json) as unknown);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const isRetryable = /503|overload|overloaded|unavailable|resource.?exhausted/i.test(message);
      if (signal?.aborted || !isRetryable || attempt === 3) throw error;
      await delay(3000, undefined, { signal });
    }
  }
}
