import type { Config } from './config.ts';

export type Llm = (system: string, user: string, timeoutMs?: number) => Promise<string | null>;

/** Returns null on any failure so every caller has to have a fallback. */
export function createLlm(config: Config): Llm {
  if (!config.llmApiKey) return async () => null;
  let pausedUntil = 0;
  return async (system, user, timeoutMs = 3000) => {
    if (Date.now() < pausedUntil) return null;
    try {
      const res = await fetch(`${config.llmBaseUrl}/chat/completions`, {
        method: 'POST',
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'content-type': 'application/json', authorization: `Bearer ${config.llmApiKey}` },
        body: JSON.stringify({
          model: config.llmModel,
          temperature: 0.4,
          max_tokens: 600,
          // gpt-oss models think before answering; keep that short.
          ...(config.llmModel.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}),
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        }),
      });
      if (res.status === 429) pausedUntil = Date.now() + 30_000;
      if (!res.ok) {
        console.warn(`llm: HTTP ${res.status}`);
        return null;
      }
      const data: any = await res.json();
      return data.choices?.[0]?.message?.content?.trim() || null;
    } catch (err) {
      console.warn('llm:', (err as Error).message);
      return null;
    }
  };
}
