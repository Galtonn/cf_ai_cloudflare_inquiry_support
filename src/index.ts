type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type AiRunResult = {
  response?: string;
  output_text?: string;
};

type Env = {
  AI: {
    run: (model: string, input: unknown) => Promise<AiRunResult>;
  };
  CHAT_KV: KVNamespace;
  ASSETS: Fetcher;
};

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const SYSTEM_PROMPT =
  "You are a helpful assistant for a Cloudflare AI chat demo. Keep answers concise and practical.";
const MAX_HISTORY = 12;
const TTL_SECONDS = 60 * 60 * 24;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8"
    }
  });
}

async function loadHistory(env: Env, sessionId: string): Promise<ChatMessage[]> {
  const raw = await env.CHAT_KV.get(`chat:${sessionId}`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveHistory(env: Env, sessionId: string, messages: ChatMessage[]): Promise<void> {
  const trimmed = messages.slice(-MAX_HISTORY);
  await env.CHAT_KV.put(`chat:${sessionId}`, JSON.stringify(trimmed), {
    expirationTtl: TTL_SECONDS
  });
}

function extractText(result: AiRunResult): string {
  if (typeof result.response === "string" && result.response.length > 0) {
    return result.response;
  }
  if (typeof result.output_text === "string" && result.output_text.length > 0) {
    return result.output_text;
  }
  return "Sorry, I could not generate a response.";
}

function stripBoldMarkdown(text: string): string {
  return text.replace(/\*\*(.*?)\*\*/g, "$1");
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      let payload: { message?: string; sessionId?: string };
      try {
        payload = await request.json();
      } catch {
        return jsonResponse(400, { error: "Invalid JSON" });
      }

      const message = (payload.message || "").trim();
      const sessionId = (payload.sessionId || "").trim();

      if (!message) {
        return jsonResponse(400, { error: "Message is required" });
      }
      if (!sessionId) {
        return jsonResponse(400, { error: "Session ID is required" });
      }

      const history = await loadHistory(env, sessionId);
      const messages: ChatMessage[] = [
        { role: "system", content: SYSTEM_PROMPT },
        ...history,
        { role: "user", content: message }
      ];

      let assistantText = "";
      try {
        const result = await env.AI.run(MODEL, { messages });
        assistantText = stripBoldMarkdown(extractText(result));
      } catch (error) {
        const messageText = error instanceof Error ? error.message : "Unknown error";
        return jsonResponse(500, {
          error: "AI request failed",
          details: messageText
        });
      }

      const updatedHistory: ChatMessage[] = [
        ...history,
        { role: "user", content: message },
        { role: "assistant", content: assistantText }
      ];
      ctx.waitUntil(saveHistory(env, sessionId, updatedHistory));

      return jsonResponse(200, { response: assistantText });
    }

    return env.ASSETS.fetch(request);
  }
};
