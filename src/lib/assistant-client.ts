// The browser side of the AI inside the student tools: it sends the tool's own brief to the
// server with the student's session and reads the reply as it is written.

import { supabase } from "@/integrations/supabase/client";
import type { AiTool } from "@/lib/assistant-context";

type StreamEvent = { type?: string; delta?: string; error?: { message?: string } };

async function readStream(response: Response, onText: (text: string) => void): Promise<string> {
  const body = response.body;
  if (!body) throw new Error("No response body");

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";

    for (const chunk of chunks) {
      for (const line of chunk.split("\n")) {
        if (!line.startsWith("data:")) continue;
        const raw = line.slice(5).trim();
        if (raw === "" || raw === "[DONE]") continue;

        let event: StreamEvent;
        try {
          event = JSON.parse(raw) as StreamEvent;
        } catch {
          continue;
        }

        if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
          text += event.delta;
          onText(text);
        } else if (event.type === "error" || event.type === "response.error" || event.type === "response.failed") {
          throw new Error(event.error?.message ?? "AI unavailable");
        }
      }
    }
  }

  return text;
}

export async function askTool(
  tool: AiTool,
  prompt: string,
  onText?: ((text: string) => void) | null,
): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("No session");

  const response = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ tool, prompt }),
  });
  if (!response.ok) throw new Error(`AI unavailable (${response.status})`);

  return readStream(response, (text) => onText?.(text));
}
