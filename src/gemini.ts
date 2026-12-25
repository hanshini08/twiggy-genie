import type { Llm, Part } from "./agent.js";

/** Gemini rejects $ref, $schema and additionalProperties, so inline every reference. */
export function geminiSchema(root: any): any {
  const walk = (s: any): any => {
    if (Array.isArray(s)) return s.map(walk);
    if (!s || typeof s !== "object") return s;
    if (typeof s.$ref === "string") {
      const target = s.$ref.replace(/^#\/?/, "").split("/").filter(Boolean).reduce((o: any, k: string) => o?.[k], root);
      if (!target) throw new Error(`Cannot resolve ${s.$ref}`);
      return walk(target);
    }
    const { $schema, additionalProperties, ...rest } = s;
    return Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, walk(v)]));
  };
  return walk(root);
}

export const usage = { calls: 0, input: 0, output: 0 };

export function geminiLlm(key = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite"): Llm {
  return async ({ system, contents, tools, onText }) => {
    if (!key) throw new Error("GEMINI_API_KEY is not set");
    const decl = tools.map((t) => {
      const parameters = geminiSchema(t.parameters);
      return { name: t.name, description: t.description, ...(Object.keys(parameters?.properties ?? {}).length ? { parameters } : {}) };
    });
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] }, contents, ...(decl.length ? { tools: [{ functionDeclarations: decl }] } : {}),
          generationConfig: { temperature: 0.2 },
        }),
      });
    if (!res.ok || !res.body) throw new Error(`Gemini error ${res.status}: ${(await res.text()).slice(0, 300)}`);

    const parts: Part[] = [];
    let finish = "", meta: any = null;
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = "";
    const handle = (line: string) => {
      if (!line.startsWith("data:")) return;
      const chunk = JSON.parse(line.slice(5));
      meta = chunk.usageMetadata ?? meta;
      finish = chunk.candidates?.[0]?.finishReason ?? finish;
      for (const p of chunk.candidates?.[0]?.content?.parts ?? []) {
        if (p.text && !p.thought) {
          onText(p.text);
          const last = parts.at(-1);
          if (last && last.text !== undefined && !last.functionCall) last.text += p.text; else parts.push(p.thoughtSignature ? { text: p.text, thoughtSignature: p.thoughtSignature } : { text: p.text });
        } else if (p.functionCall) parts.push(p);
      }
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop()!;
      lines.forEach(handle);
    }
    if (buf) handle(buf);
    usage.calls++;
    usage.input += meta?.promptTokenCount ?? 0;
    usage.output += (meta?.candidatesTokenCount ?? 0) + (meta?.thoughtsTokenCount ?? 0);
    if (finish && finish !== "STOP") {
      console.warn("Gemini finishReason:", finish);
      if (!parts.some((p) => p.functionCall)) onText(`\n(The model stopped early: ${finish}. Please try again.)`);
    }
    return parts.length ? parts : [{ text: "" }];
  };
}
