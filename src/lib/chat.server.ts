import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { CHAT_PAGE_SIZE, CHAT_PICTURE_BUCKET } from './chat';
import type { ChatCursor, ChatDraft, ChatPage } from './chat';
import { vendorPictureBelongsTo } from './vendor-pictures';

const SEND_FAILED = 'The message could not be sent. Please try again.';

// Chat tables are private: every function here is called only after the caller has been identified,
// and members are only ever given the conversation that carries their own user id.
async function loadMessages(chatId: string, viewer: 'member' | 'admin', before: ChatCursor | null): Promise<ChatPage> {
  let query = supabaseAdmin.from('vendor_chat_messages').select('id,sender,body,picture_path,created_at').eq('chat_id', chatId)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(CHAT_PAGE_SIZE + 1);
  if (before) query = query.or(`created_at.lt."${before.createdAt}",and(created_at.eq."${before.createdAt}",id.lt.${before.id})`);
  const { data, error } = await query;
  if (error) throw new Error('The chat could not be loaded. Try again.');
  const rows = data.slice(0, CHAT_PAGE_SIZE).reverse();
  const paths = rows.map(row => row.picture_path).filter((path): path is string => Boolean(path));
  const urls = new Map<string, string>();
  if (paths.length) {
    const signed = await supabaseAdmin.storage.from(CHAT_PICTURE_BUCKET).createSignedUrls(paths, 2 * 60 * 60);
    if (signed.error) console.error('Chat picture links could not be created:', signed.error.message);
    for (const item of signed.data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return {
    messages: rows.map(row => ({ id: row.id, mine: row.sender === viewer, body: row.body, pictureUrl: row.picture_path ? urls.get(row.picture_path) ?? null : null, createdAt: row.created_at })),
    hasMore: data.length > CHAT_PAGE_SIZE,
  };
}

export async function loadMemberChat(userId: string, vendorId: string, before: ChatCursor | null): Promise<ChatPage> {
  const chat = await supabaseAdmin.from('vendor_chats').select('id,member_unread').eq('vendor_id', vendorId).eq('user_id', userId).maybeSingle();
  if (chat.error) throw new Error('The chat could not be loaded. Try again.');
  if (!chat.data) return { messages: [], hasMore: false };
  const page = await loadMessages(chat.data.id, 'member', before);
  if (!before && chat.data.member_unread) await supabaseAdmin.from('vendor_chats').update({ member_unread: false }).eq('id', chat.data.id);
  return page;
}
export async function sendMemberMessage(userId: string, input: ChatDraft & { vendorId: string }) {
  if (input.picturePath && !vendorPictureBelongsTo(input.picturePath, userId)) return { error: 'That picture could not be attached. Choose it again.' };
  const { error } = await supabaseAdmin.rpc('send_vendor_chat_message', { p_message_id: input.messageId, p_vendor_id: input.vendorId, p_user_id: userId, p_sender: 'member', p_sender_id: userId, p_body: input.body, p_picture_path: input.picturePath as string });
  if (error) return { error: error.message.includes('Vendor unavailable') ? 'This vendor is no longer available.' : SEND_FAILED };
  return { error: null };
}
export async function memberUnreadVendors(userId: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin.from('vendor_chats').select('vendor_id').eq('user_id', userId).eq('member_unread', true).limit(200);
  if (error) return [];
  return data.map(row => row.vendor_id);
}

// ---- Admin side. Callers must have checked the admin role with the member's own session first. ----
export async function loadAdminChats() {
  const chats = await supabaseAdmin.from('vendor_chats').select('id,vendor_id,user_id,last_message_at,last_preview,admin_unread').order('last_message_at', { ascending: false }).order('id', { ascending: false }).limit(100);
  if (chats.error) throw new Error('Chats could not be loaded. Try again.');
  const vendorIds = [...new Set(chats.data.map(chat => chat.vendor_id))];
  const userIds = [...new Set(chats.data.map(chat => chat.user_id))];
  const [vendors, profiles] = await Promise.all([
    vendorIds.length ? supabaseAdmin.from('p2p_vendors').select('id,name').in('id', vendorIds) : { data: [] },
    userIds.length ? supabaseAdmin.from('profiles').select('id,display_name').in('id', userIds) : { data: [] },
  ]);
  return chats.data.map(chat => ({
    id: chat.id,
    vendor: (vendors.data ?? []).find(vendor => vendor.id === chat.vendor_id)?.name ?? 'Vendor',
    member: (profiles.data ?? []).find(profile => profile.id === chat.user_id)?.display_name || 'Member',
    preview: chat.last_preview,
    lastAt: chat.last_message_at,
    unread: chat.admin_unread,
  }));
}
export async function loadAdminChat(chatId: string, before: ChatCursor | null): Promise<ChatPage> {
  const page = await loadMessages(chatId, 'admin', before);
  if (!before) await supabaseAdmin.from('vendor_chats').update({ admin_unread: false }).eq('id', chatId).eq('admin_unread', true);
  return page;
}
export async function sendAdminMessage(adminId: string, input: ChatDraft & { chatId: string }) {
  if (input.picturePath && !vendorPictureBelongsTo(input.picturePath, adminId)) return { error: 'That picture could not be attached. Choose it again.' };
  const chat = await supabaseAdmin.from('vendor_chats').select('vendor_id,user_id').eq('id', input.chatId).maybeSingle();
  if (chat.error || !chat.data) return { error: 'That chat no longer exists.' };
  const { error } = await supabaseAdmin.rpc('send_vendor_chat_message', { p_message_id: input.messageId, p_vendor_id: chat.data.vendor_id, p_user_id: chat.data.user_id, p_sender: 'admin', p_sender_id: adminId, p_body: input.body, p_picture_path: input.picturePath as string });
  return { error: error ? SEND_FAILED : null };
}
