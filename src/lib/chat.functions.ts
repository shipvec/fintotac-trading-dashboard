import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { chatCursorSchema, chatDraftSchema } from './chat';

const before = chatCursorSchema.nullable();
const memberRead = z.object({ vendorId: z.string().uuid(), before });
const memberSend = z.object({ vendorId: z.string().uuid(), draft: chatDraftSchema });
const adminRead = z.object({ chatId: z.string().uuid(), before });
const adminSend = z.object({ chatId: z.string().uuid(), draft: chatDraftSchema });

// Members only ever reach the conversation tied to their own sign-in.
export const getVendorChat = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator(memberRead)
  .handler(async ({ data, context }) => {
    const { loadMemberChat } = await import('./chat.server');
    return loadMemberChat(context.userId, data.vendorId, data.before);
  });
export const sendVendorChatMessage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(memberSend)
  .handler(async ({ data, context }) => {
    const { sendMemberMessage } = await import('./chat.server');
    return sendMemberMessage(context.userId, { vendorId: data.vendorId, ...data.draft });
  });
export const getChatUnread = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { memberUnreadVendors } = await import('./chat.server');
  return memberUnreadVendors(context.userId);
});

// The admin role is checked with the caller's own session before any privileged work.
async function isAdmin(context: { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null; error: unknown }> }; userId: string }) {
  const { data, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  return !error && data === true;
}
export const getAdminChats = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  if (!(await isAdmin(context))) return { allowed: false as const, chats: [] };
  const { loadAdminChats } = await import('./chat.server');
  return { allowed: true as const, chats: await loadAdminChats() };
});
export const getAdminChat = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator(adminRead)
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context))) return { messages: [], hasMore: false };
    const { loadAdminChat } = await import('./chat.server');
    return loadAdminChat(data.chatId, data.before);
  });
export const sendAdminChatMessage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(adminSend)
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context))) return { error: 'You are not allowed to do that.' };
    const { sendAdminMessage } = await import('./chat.server');
    return sendAdminMessage(context.userId, { chatId: data.chatId, ...data.draft });
  });
