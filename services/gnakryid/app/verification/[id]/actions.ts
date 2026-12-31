'use server';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { addDocument, addLivePhoto, appeal, consent, ownVerification, Refus, saveBusiness, submit } from '@/lib/dossier';

async function run(id: string, fn: (v: any, userId: string) => Promise<unknown>) {
  const user = await requireUser(`/verification/${id}`);
  let error = '';
  try {
    await fn(await ownVerification(id, user.id), user.id);
  } catch (e) {
    if (e instanceof Refus) error = e.message;
    else if ((e as Error).name === 'ZodError') error = 'Vérifiez les champs du formulaire.';
    else { console.error(e); error = 'Une erreur est survenue. Réessayez.'; }
  }
  redirect(`/verification/${id}${error ? `?erreur=${encodeURIComponent(error)}` : ''}`);
}
const bytes = async (f: FormDataEntryValue | null) => Buffer.from(await (f as File).arrayBuffer());

export async function acceptAction(id: string, kind: 'data' | 'selfie') {
  await run(id, (v, u) => consent(v.id, u, v.product, kind));
}
export async function businessAction(id: string, form: FormData) {
  await run(id, (v, u) => saveBusiness(v, u, Object.fromEntries(form)));
}
export async function uploadAction(id: string, type: string, form: FormData) {
  await run(id, async (v, u) => addDocument(v, u, type, await bytes(form.get('file'))));
}
export async function liveAction(id: string, form: FormData) {
  await run(id, async (v, u) => addLivePhoto(v, u, await bytes(form.get('held')), await bytes(form.get('moved')), String(form.get('gesture')), String(form.get('camera'))));
}
export async function submitAction(id: string) {
  await run(id, (v) => submit(v));
}
export async function appealAction(id: string) {
  await run(id, (v) => appeal(v));
}
