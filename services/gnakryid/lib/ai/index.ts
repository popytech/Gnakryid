import { claudeReader } from './claude';
import { openaiReader } from './openai';
import { Reading, type Reader } from './types';

/**
 * Connecteur interne : chaque pièce est lue deux fois, par Claude et OpenAI,
 * ou par deux modèles Claude différents quand seule la clé Anthropic est posée.
 * AI_PROVIDER=fake (tests seulement) lit un JSON placé dans le fichier après le marqueur %%GNAKRY-TEST%%.
 */
export const secondModel = () => process.env.ANTHROPIC_SECOND_MODEL || 'claude-sonnet-5-6';

export function readers(): [Reader, Reader] {
  if (process.env.AI_PROVIDER === 'fake') {
    if (process.env.NODE_ENV === 'production') throw new Error('Lecteur factice interdit en production');
    const fake = (id: 'a' | 'b'): Reader => ({
      id: `fake:${id}`,
      async read({ data }) {
        const raw = data.toString('utf8').split('%%GNAKRY-TEST%%')[1];
        if (!raw) return { document_type: 'other', type_confidence: 0, readable: false, fields: [], tampering_signs: [] };
        const json = JSON.parse(raw);
        return Reading.parse(id === 'b' && json.b ? json.b : json);
      },
    });
    return [fake('a'), fake('b')];
  }
  return [claudeReader(), process.env.OPENAI_API_KEY ? openaiReader() : claudeReader(secondModel())];
}
export const aiConfigured = () =>
  process.env.AI_PROVIDER === 'fake' || Boolean(process.env.ANTHROPIC_API_KEY);
