import { notifyOwner } from '@lovable.dev/email-js';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import type { ContactInput } from './contact';

// Every message is stored first; the visitor's answer depends only on that.
export async function saveContactMessage({ name, email, message, trap }: ContactInput) {
  const id = crypto.randomUUID();
  const { error } = await supabaseAdmin.from('contact_submissions').insert({ id, name, email, message });
  if (error) return { ok: false };
  if (trap) return { ok: true }; // a bot: stored, not emailed
  await notifyOwner(
    { subject: 'New Fintotac contact message', text: `Name: ${name}\nEmail: ${email}\n\n${message}`, replyTo: email },
    { apiKey: process.env['LOVABLE_API_KEY'], idempotencyKey: `contact-${id}` },
  );
  return { ok: true };
}
