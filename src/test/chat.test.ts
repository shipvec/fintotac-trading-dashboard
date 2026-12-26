import { describe, expect, it } from 'vitest';
import { CHAT_MESSAGE_MAX, chatCursorSchema, chatDraftError, chatDraftSchema, mergeMessages } from '@/lib/chat';
import type { ChatMessage } from '@/lib/chat';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const message = (n: number, createdAt: string, pictureUrl: string | null = null): ChatMessage => ({ id: id(n), mine: false, body: `m${n}`, pictureUrl, createdAt });
const path = '4ef5e08a-2415-40b2-be92-ca7994c250e2/0e2a1d64-1694-4f24-9f47-c534d8b72799.png';

describe('vendor chat', () => {
  it('needs text or a picture', () => {
    expect(chatDraftError('   ', null)).toMatch(/message or add a picture/);
    expect(chatDraftError('hello', null)).toBeNull();
    expect(chatDraftError('', { type: 'image/png', size: 1000 })).toBeNull();
    expect(chatDraftSchema.safeParse({ messageId: id(1), body: '  ', picturePath: null }).success).toBe(false);
    expect(chatDraftSchema.safeParse({ messageId: id(1), body: '', picturePath: path }).success).toBe(true);
  });
  it('limits message length and picture type', () => {
    expect(chatDraftError('a'.repeat(CHAT_MESSAGE_MAX), null)).toBeNull();
    expect(chatDraftError('a'.repeat(CHAT_MESSAGE_MAX + 1), null)).toMatch(/2000 characters/);
    expect(chatDraftSchema.safeParse({ messageId: id(1), body: 'a'.repeat(CHAT_MESSAGE_MAX + 1), picturePath: null }).success).toBe(false);
    expect(chatDraftError('look', { type: 'image/svg+xml', size: 1000 })).toMatch(/PNG, JPEG or WebP/);
  });
  it('keeps messages oldest first without duplicates and without replacing ones already shown', () => {
    const shown = [message(2, '2026-12-26T01:00:02+00:00', 'first-link')];
    const merged = mergeMessages(shown, [message(3, '2026-12-26T01:00:03+00:00'), message(2, '2026-12-26T01:00:02+00:00', 'new-link'), message(1, '2026-12-26T01:00:01+00:00')]);
    expect(merged.map(m => m.id)).toEqual([id(1), id(2), id(3)]);
    expect(merged[1]?.pictureUrl).toBe('first-link');
    expect(mergeMessages(merged, [message(3, '2026-12-26T01:00:03+00:00')])).toBe(merged);
  });
  it('accepts only database timestamps as the paging position', () => {
    expect(chatCursorSchema.safeParse({ createdAt: '2026-12-26T01:09:00.123456+00:00', id: id(1) }).success).toBe(true);
    expect(chatCursorSchema.safeParse({ createdAt: '2026-12-26",id.gt.0', id: id(1) }).success).toBe(false);
  });
});
