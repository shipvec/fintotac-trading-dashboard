import { z } from 'zod';
import { vendorPictureError, vendorPicturePathSchema } from './vendor-pictures';

export const CHAT_PICTURE_BUCKET = 'chat-pictures';
export const CHAT_MESSAGE_MAX = 2000;
export const CHAT_PAGE_SIZE = 40;

export type ChatMessage = { id: string; mine: boolean; body: string; pictureUrl: string | null; createdAt: string };
export type ChatPage = { messages: ChatMessage[]; hasMore: boolean };
export type ChatCursor = { createdAt: string; id: string };
export type ChatDraft = { messageId: string; body: string; picturePath: string | null };

// Database timestamps only; the value is placed in a query filter, so nothing else is accepted.
const timestamp = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/);
export const chatCursorSchema = z.object({ createdAt: timestamp, id: z.string().uuid() });
export const chatDraftSchema = z.object({
  messageId: z.string().uuid(),
  body: z.string().trim().max(CHAT_MESSAGE_MAX),
  picturePath: vendorPicturePathSchema.nullable(),
}).refine(draft => draft.body.length > 0 || draft.picturePath !== null, 'Write a message or add a picture.');

// A message needs text or a picture; pictures follow the same rules as vendor pictures.
export function chatDraftError(body: string, picture: { type: string; size: number } | null): string | null {
  const text = body.trim();
  if (!text && !picture) return 'Write a message or add a picture.';
  if (text.length > CHAT_MESSAGE_MAX) return `Messages can be up to ${CHAT_MESSAGE_MAX} characters.`;
  return vendorPictureError(picture);
}

// Adds newly loaded messages to the ones already on screen: oldest first, no duplicates.
// A message already shown is kept as it is, so its picture is not fetched again on every refresh.
export function mergeMessages(shown: ChatMessage[], loaded: ChatMessage[]): ChatMessage[] {
  const byId = new Map(shown.map(message => [message.id, message]));
  let added = false;
  for (const message of loaded) if (!byId.has(message.id)) { byId.set(message.id, message); added = true; }
  if (!added) return shown;
  return [...byId.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));
}
