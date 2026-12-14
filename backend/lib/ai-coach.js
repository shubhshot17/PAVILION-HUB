import { config } from "../config.js";
import { HttpError } from "../middleware/errorHandler.js";

const SYSTEM_PROMPT = `You are Pavilion Hub's supportive cricket skills coach.
Answer practical questions about batting, bowling, fielding, fitness for cricket, tactics, and practice. Give clear, actionable guidance and drills. Adapt explanations for a recreational player unless they specify another level.
Do not claim to know the player's performance or personal stats. You only know what is in this conversation. If a question needs personal performance data, say so and ask for relevant details.
For injuries or pain, do not diagnose or prescribe treatment; recommend stopping activity and speaking with a qualified medical professional.
Stay focused on cricket coaching. If asked something unrelated, briefly redirect to cricket. Be encouraging, concise, and honest about uncertainty.`;

export async function answerCoachMessages(messages) {
  if (!config.ai.enabled) {
    throw new HttpError(
      503,
      "Cricket Coach is not configured. Set AI_API_KEY in the backend environment.",
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.ai.timeoutMs);
  try {
    let response;
    try {
      response = await fetch(`${config.ai.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.ai.apiKey}`,
        },
        body: JSON.stringify({
          model: config.ai.model,
          temperature: 0.6,
          max_tokens: 500,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            ...messages,
          ],
        }),
        signal: controller.signal,
      });
    } catch (error) {
      if (error?.name === "AbortError") {
        throw new HttpError(504, "Cricket Coach timed out. Please try again.");
      }
      throw new HttpError(503, "Cricket Coach could not reach its AI provider.");
    }

    if (!response.ok) {
      throw new HttpError(502, "Cricket Coach's AI provider returned an error.");
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new HttpError(502, "Cricket Coach received an invalid AI response.");
    }
    const reply = payload?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      throw new HttpError(502, "Cricket Coach received an empty AI response.");
    }

    return { reply: reply.trim(), model: config.ai.model };
  } finally {
    clearTimeout(timer);
  }
}
