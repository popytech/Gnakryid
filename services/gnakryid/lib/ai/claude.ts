import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Reading, SYSTEM_PROMPT, userPrompt, type Reader } from './types';

export function claudeReader(model = process.env.ANTHROPIC_MODEL || 'claude-opus-5-6'): Reader {
  const client = new Anthropic();
  return {
    id: `anthropic:${model}`,
    async read({ data, mime, expected }) {
      const source = { type: 'base64' as const, media_type: mime as any, data: data.toString('base64') };
      // Repli automatique si le modèle décline : disponible sur les modèles récents seulement.
      const fallback = /^claude-(opus-5|sonnet-5-[56]|fable-5-[12])/.test(model);
      const response = await client.beta.messages.parse({
        model,
        max_tokens: 16000,
        system: SYSTEM_PROMPT,
        messages: [{
          role: 'user',
          content: [
            mime === 'application/pdf' ? { type: 'document', source } : { type: 'image', source },
            { type: 'text', text: userPrompt(expected) },
          ],
        }],
        output_config: { effort: 'high', format: betaZodOutputFormat(Reading) },
        ...(fallback ? { betas: ['server-side-fallback-2026-07-01' as const], fallbacks: 'default' as const } : {}),
      });
      if (response.stop_reason !== 'end_turn' || !response.parsed_output) throw new Error(`Lecture Claude inexploitable : ${response.stop_reason}`);
      return response.parsed_output;
    },
  };
}
