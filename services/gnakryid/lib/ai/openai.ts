import OpenAI from 'openai';
import { zodTextFormat } from 'openai/helpers/zod';
import { Reading, SYSTEM_PROMPT, userPrompt, type Reader } from './types';

export function openaiReader(model = process.env.OPENAI_MODEL || 'gpt-6.3-astra'): Reader {
  const client = new OpenAI();
  return {
    id: `openai:${model}`,
    async read({ data, mime, expected }) {
      const url = `data:${mime};base64,${data.toString('base64')}`;
      const response = await client.responses.parse({
        model,
        instructions: SYSTEM_PROMPT,
        input: [{
          role: 'user',
          content: [
            mime === 'application/pdf'
              ? { type: 'input_file', filename: 'piece.pdf', file_data: url }
              : { type: 'input_image', image_url: url, detail: 'high' },
            { type: 'input_text', text: userPrompt(expected) },
          ],
        }],
        text: { format: zodTextFormat(Reading, 'lecture') },
        store: false,
      });
      if (!response.output_parsed) throw new Error('Lecture OpenAI inexploitable');
      return response.output_parsed;
    },
  };
}
