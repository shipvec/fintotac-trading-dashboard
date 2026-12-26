import { useEffect, useRef, useState } from 'react';
import { queryOptions, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ImagePlus, MessageCircle, Send, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuthUser } from '@/hooks/use-auth';
import { getAdminChat, getAdminChats, getChatUnread, getVendorChat, sendAdminChatMessage, sendVendorChatMessage } from '@/lib/chat.functions';
import { CHAT_MESSAGE_MAX, CHAT_PICTURE_BUCKET, chatDraftError, mergeMessages } from '@/lib/chat';
import type { ChatCursor, ChatDraft, ChatMessage, ChatPage } from '@/lib/chat';
import { makeVendorPicturePath, VENDOR_PICTURE_ACCEPT, vendorPictureError } from '@/lib/vendor-pictures';
import { VendorPicture } from './vendor-picture';

export const chatUnreadQuery = queryOptions({ queryKey: ['chat-unread'], queryFn: () => getChatUnread(), staleTime: 0, refetchInterval: 30_000 });
export const adminChatsQuery = queryOptions({ queryKey: ['admin-chats'], queryFn: () => getAdminChats(), staleTime: 0, refetchInterval: 10_000 });
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

// One conversation: the latest messages refresh every few seconds while it is open,
// and earlier ones are fetched a page at a time so long chats stay quick.
function ChatThread({ queryKey, load, send, emptyText }: { queryKey: readonly string[]; load: (before: ChatCursor | null) => Promise<ChatPage>; send: (draft: ChatDraft) => Promise<{ error: string | null }>; emptyText: string }) {
  const { data: user } = useAuthUser();
  const latest = useQuery({ queryKey, queryFn: () => load(null), staleTime: 0, refetchInterval: 4000 });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState<boolean | null>(null);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [text, setText] = useState('');
  const [picture, setPicture] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!latest.data) return; const page = latest.data; setMessages(shown => mergeMessages(shown, page.messages)); setHasMore(known => known ?? page.hasMore); }, [latest.data]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => { const box = list.current; if (box) box.scrollTop = box.scrollHeight; }, [lastId]);
  const clearPicture = () => { setPicture(null); setPreview(null); if (fileInput.current) fileInput.current.value = ''; };
  const choosePicture = (file: File | null) => {
    const invalid = vendorPictureError(file);
    if (invalid) { setError(invalid); clearPicture(); return; }
    setError(''); setPicture(file); setPreview(file ? URL.createObjectURL(file) : null);
  };
  const loadEarlier = async () => {
    const first = messages[0];
    if (!first || loadingEarlier) return;
    setLoadingEarlier(true);
    try {
      const page = await load({ createdAt: first.createdAt, id: first.id });
      setMessages(shown => mergeMessages(shown, page.messages)); setHasMore(page.hasMore);
    } catch { setError('Earlier messages could not be loaded. Try again.'); }
    setLoadingEarlier(false);
  };
  const submit = async () => {
    if (sending) return;
    const invalid = chatDraftError(text, picture);
    if (invalid) { setError(invalid); return; }
    if (!user) { setError('Your sign-in has expired. Log in again to send messages.'); return; }
    setSending(true); setError('');
    let picturePath: string | null = null;
    try {
      if (picture) {
        picturePath = makeVendorPicturePath(user.id, picture, crypto.randomUUID());
        const uploaded = await supabase.storage.from(CHAT_PICTURE_BUCKET).upload(picturePath, picture, { contentType: picture.type, cacheControl: '3600', upsert: false });
        if (uploaded.error) { setError('The picture could not be uploaded. Try a different image.'); setSending(false); return; }
      }
      const result = await send({ messageId: crypto.randomUUID(), body: text.trim(), picturePath });
      if (result.error) {
        if (picturePath) await supabase.storage.from(CHAT_PICTURE_BUCKET).remove([picturePath]);
        setError(result.error);
      } else { setText(''); clearPicture(); await latest.refetch(); }
    } catch {
      if (picturePath) await supabase.storage.from(CHAT_PICTURE_BUCKET).remove([picturePath]);
      setError('The message could not be sent. Please try again.');
    }
    setSending(false);
  };
  return <div className="chat-thread">
    <div className="chat-messages" ref={list} role="log" aria-label="Messages" aria-live="polite">
      {hasMore && <button type="button" className="chat-earlier" disabled={loadingEarlier} onClick={() => void loadEarlier()}>{loadingEarlier ? 'Loading…' : 'Show earlier messages'}</button>}
      {latest.isPending ? <p className="chat-empty">Loading messages…</p> : latest.isError && messages.length === 0 ? <p className="chat-empty" role="alert">The chat could not be loaded. Check your connection.</p> : messages.length === 0 ? <p className="chat-empty">{emptyText}</p> :
        messages.map(m => <div key={m.id} className={`chat-bubble ${m.mine ? 'mine' : 'theirs'}`} data-testid="chat-message">
          {m.pictureUrl && <a href={m.pictureUrl} target="_blank" rel="noopener noreferrer"><img src={m.pictureUrl} alt="Picture sent in chat" width={220} height={220} loading="lazy"/></a>}
          {m.body && <p>{m.body}</p>}
          <time dateTime={m.createdAt}>{when(m.createdAt)}</time>
        </div>)}
    </div>
    {error && <p className="practice-feedback negative" role="alert">{error}</p>}
    {preview && <div className="chat-attachment"><img src={preview} alt="Picture to send" width={48} height={48}/><span>{picture?.name}</span><button type="button" className="chat-icon-button" aria-label="Remove picture" disabled={sending} onClick={clearPicture}><X size={14}/></button></div>}
    <form className="chat-composer" onSubmit={e => { e.preventDefault(); void submit(); }}>
      <input ref={fileInput} className="sr-only" type="file" tabIndex={-1} aria-label="Add a picture" accept={VENDOR_PICTURE_ACCEPT} disabled={sending} onChange={e => choosePicture(e.target.files?.[0] ?? null)}/>
      <button type="button" className="chat-icon-button" aria-label="Attach a picture" title="Attach a picture (PNG, JPEG or WebP, up to 5 MB)" disabled={sending} onClick={() => fileInput.current?.click()}><ImagePlus size={17}/></button>
      <textarea className="transfer-text" aria-label="Message" rows={1} maxLength={CHAT_MESSAGE_MAX} placeholder="Write a message…" value={text} disabled={sending} onChange={e => { setText(e.target.value); setError(''); }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } }}/>
      <button className="chat-send" aria-label="Send message" disabled={sending}><Send size={15}/>{sending ? 'Sending…' : 'Send'}</button>
    </form>
  </div>;
}

type Vendor = { id: string; name: string; paymentMethods: string; pictureUrl: string | null };
// Member side: opened from a vendor on the dashboard.
export function VendorChatDialog({ vendor, onClose }: { vendor: Vendor | null; onClose: () => void }) {
  const load = useServerFn(getVendorChat);
  const send = useServerFn(sendVendorChatMessage);
  const queryClient = useQueryClient();
  const close = () => { void queryClient.invalidateQueries({ queryKey: ['chat-unread'] }); onClose(); };
  return <Dialog open={vendor !== null} onOpenChange={open => { if (!open) close(); }}><DialogContent className="resource-dialog chat-dialog">
    {vendor && <>
      <div className="chat-header"><VendorPicture url={vendor.pictureUrl} name={vendor.name}/><div><DialogTitle>Chat with {vendor.name}</DialogTitle><DialogDescription>{vendor.paymentMethods}. Send messages and pictures, such as a payment receipt.</DialogDescription></div></div>
      <ChatThread key={vendor.id} queryKey={['vendor-chat', vendor.id]} load={before => load({ data: { vendorId: vendor.id, before } })} send={draft => send({ data: { vendorId: vendor.id, draft } })} emptyText={`No messages yet. Say hello to ${vendor.name}.`}/>
    </>}
  </DialogContent></Dialog>;
}
export function VendorChatButton({ vendor, unread, onOpen }: { vendor: Vendor; unread: boolean; onOpen: () => void }) {
  return <button type="button" className="account-secondary chat-open" aria-label={`Chat with ${vendor.name}${unread ? ' (new message)' : ''}`} onClick={onOpen}><MessageCircle size={14}/>Chat{unread && <i className="chat-dot" data-testid="chat-unread"/>}</button>;
}

// Admin side: every member conversation, answered on behalf of the vendor.
export function AdminChats() {
  const { data } = useSuspenseQuery(adminChatsQuery);
  const [selected, setSelected] = useState<string | null>(null);
  const load = useServerFn(getAdminChat);
  const send = useServerFn(sendAdminChatMessage);
  const queryClient = useQueryClient();
  const chat = data.chats.find(c => c.id === selected) ?? null;
  const waiting = data.chats.filter(c => c.unread).length;
  const refreshList = () => queryClient.invalidateQueries({ queryKey: ['admin-chats'] });
  return <section className="panel" id="admin-chats"><h2>P2P chats <span className="count-badge">{waiting ? `${waiting} new` : data.chats.length}</span></h2>
    {data.chats.length === 0 ? <p className="account-empty">No chats yet. When a member messages a vendor, the conversation appears here for you to answer.</p> : <div className="admin-chat-grid">
      <ul className="admin-chat-list" aria-label="Conversations">{data.chats.map(c => <li key={c.id}><button type="button" className={c.id === selected ? 'selected' : ''} aria-pressed={c.id === selected} onClick={() => setSelected(c.id)}><b>{c.member} <span>with {c.vendor}</span>{c.unread && c.id !== selected && <i className="chat-dot" aria-label="New message"/>}</b><span className="admin-chat-preview">{c.preview}</span><time dateTime={c.lastAt}>{when(c.lastAt)}</time></button></li>)}</ul>
      <div className="admin-chat-pane">{chat ? <><h3>{chat.member} · {chat.vendor}</h3><p className="transfer-hint">Your replies appear to the member as coming from {chat.vendor}.</p>
        <ChatThread key={chat.id} queryKey={['admin-chat', chat.id]} load={async before => { const page = await load({ data: { chatId: chat.id, before } }); if (!before && chat.unread) void refreshList(); return page; }} send={async draft => { const result = await send({ data: { chatId: chat.id, draft } }); void refreshList(); return result; }} emptyText="No messages in this chat yet."/></> : <p className="account-empty">Choose a conversation to read and answer it.</p>}</div>
    </div>}
  </section>;
}
