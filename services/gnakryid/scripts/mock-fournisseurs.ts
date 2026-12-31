/**
 * Faux Claude, OpenAI et GNAKRYSMS pour essayer le code réel sans clé ni crédit.
 * npx tsx scripts/mock-fournisseurs.ts puis lancez le service avec
 * ANTHROPIC_BASE_URL=http://localhost:3498 OPENAI_BASE_URL=http://localhost:3498/v1 GNAKRYSMS_API_URL=http://localhost:3498/sms-api
 */
import { createServer } from 'node:http';

const identity = { full_name: 'Mamadou Diallo', id_number: 'GN123456', expiry_date: '2031-05-01' };
export const FIELDS: Record<string, Record<string, string>> = {
  rccm: { rccm_number: 'GN.KAL.2024.B.0042', company_name: 'Sahel Services SARL', director_name: 'Mamadou Diallo', registration_date: '2024-02-01' },
  nif: { nif_number: '123456789', company_name: 'Sahel Services SARL' },
  statutes: { company_name: 'Sahel Services SARL', manager_name: 'Mamadou Diallo', associates: 'Mamadou Diallo:100%' },
  id_front: identity, id_back: {}, held_id: { full_name: identity.full_name, id_number: identity.id_number }, passport: identity,
};
export const calls: { provider: string; type?: string; block?: string; model?: string; beta?: string; body?: any }[] = [];

const reading = (type: string) => JSON.stringify({ document_type: type, type_confidence: 0.99, readable: true, tampering_signs: [],
  fields: Object.entries(FIELDS[type] ?? {}).map(([name, value]) => ({ name, value, confidence: 0.98, zone: 'page 1' })) });

createServer((req, res) => {
  let raw = '';
  req.on('data', (d) => (raw += d));
  req.on('end', () => {
    const send = (status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body)); };
    const url = req.url ?? '';
    if (url === '/journal') return send(200, calls);
    const body = raw ? JSON.parse(raw) : {};
    const type = /Pièce déclarée par le marchand : (\w+)/.exec(raw)?.[1] ?? 'other';
    if (url.startsWith('/v1/messages')) {
      calls.push({ provider: 'anthropic', type, block: body.messages[0].content[0].type, model: body.model, beta: String(req.headers['anthropic-beta'] ?? '') });
      return send(200, { id: 'msg_1', type: 'message', role: 'assistant', model: body.model, stop_reason: 'end_turn', stop_sequence: null,
        content: [{ type: 'text', text: reading(type) }], usage: { input_tokens: 1, output_tokens: 1 } });
    }
    if (url.startsWith('/v1/responses')) {
      calls.push({ provider: 'openai', type, block: body.input[0].content[0].type, model: body.model });
      return send(200, { id: 'resp_1', object: 'response', status: 'completed', model: body.model,
        output: [{ type: 'message', id: 'm', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: reading(type), annotations: [] }] }] });
    }
    if (url === '/sms-api/sms/send') {
      if (!String(req.headers.authorization).startsWith('Bearer ')) return send(401, { error: { code: 'invalid_api_key' } });
      if (!body.dry_run && !req.headers['idempotency-key']) return send(400, { error: { code: 'missing_idempotency_key' } });
      calls.push({ provider: 'gnakrysms', body });
      return send(202, { request_id: 'req_1', status: 'queued' });
    }
    send(404, {});
  });
}).listen(3498, () => console.log('faux fournisseurs sur :3498'));
