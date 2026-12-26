CREATE TABLE public.vendor_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES public.p2p_vendors(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  last_preview text NOT NULL DEFAULT '',
  member_unread boolean NOT NULL DEFAULT false,
  admin_unread boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vendor_id, user_id)
);
CREATE INDEX vendor_chats_user_id_idx ON public.vendor_chats (user_id);
CREATE INDEX vendor_chats_latest_idx ON public.vendor_chats (last_message_at DESC, id DESC);
GRANT ALL ON public.vendor_chats TO service_role;
ALTER TABLE public.vendor_chats ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.vendor_chat_messages (
  id uuid PRIMARY KEY,
  chat_id uuid NOT NULL REFERENCES public.vendor_chats(id) ON DELETE CASCADE,
  sender text NOT NULL CHECK (sender IN ('member', 'admin')),
  sender_id uuid NOT NULL,
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 2000),
  picture_path text CHECK (
    picture_path IS NULL OR picture_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (btrim(body) <> '' OR picture_path IS NOT NULL)
);
CREATE INDEX vendor_chat_messages_chat_idx ON public.vendor_chat_messages (chat_id, created_at DESC, id DESC);
GRANT ALL ON public.vendor_chat_messages TO service_role;
ALTER TABLE public.vendor_chat_messages ENABLE ROW LEVEL SECURITY;

-- Saves one message and updates its conversation together; the message id makes a repeated send harmless.
CREATE FUNCTION public.send_vendor_chat_message(
  p_message_id uuid, p_vendor_id uuid, p_user_id uuid, p_sender text, p_sender_id uuid, p_body text, p_picture_path text
) RETURNS boolean
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_chat uuid;
  v_new integer;
  v_body text := btrim(coalesce(p_body, ''));
BEGIN
  IF p_sender = 'member' THEN
    IF p_sender_id <> p_user_id THEN RAISE EXCEPTION 'Not your chat'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.p2p_vendors WHERE id = p_vendor_id AND is_active) THEN RAISE EXCEPTION 'Vendor unavailable'; END IF;
    INSERT INTO public.vendor_chats (vendor_id, user_id) VALUES (p_vendor_id, p_user_id)
      ON CONFLICT (vendor_id, user_id) DO UPDATE SET vendor_id = EXCLUDED.vendor_id
      RETURNING id INTO v_chat;
  ELSIF p_sender = 'admin' THEN
    IF NOT public.has_role(p_sender_id, 'admin'::public.app_role) THEN RAISE EXCEPTION 'Not an admin'; END IF;
    SELECT id INTO v_chat FROM public.vendor_chats WHERE vendor_id = p_vendor_id AND user_id = p_user_id FOR UPDATE;
    IF v_chat IS NULL THEN RAISE EXCEPTION 'Chat not found'; END IF;
  ELSE
    RAISE EXCEPTION 'Invalid sender';
  END IF;
  INSERT INTO public.vendor_chat_messages (id, chat_id, sender, sender_id, body, picture_path)
    VALUES (p_message_id, v_chat, p_sender, p_sender_id, v_body, p_picture_path)
    ON CONFLICT (id) DO NOTHING;
  GET DIAGNOSTICS v_new = ROW_COUNT;
  IF v_new = 0 THEN RETURN false; END IF;
  UPDATE public.vendor_chats
    SET last_message_at = now(),
        last_preview = CASE WHEN v_body <> '' THEN left(v_body, 120) ELSE 'Picture' END,
        member_unread = (p_sender = 'admin'),
        admin_unread = (p_sender = 'member')
    WHERE id = v_chat;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.send_vendor_chat_message(uuid, uuid, uuid, text, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_vendor_chat_message(uuid, uuid, uuid, text, uuid, text, text) TO service_role;

CREATE POLICY "People upload chat pictures to their own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'chat-pictures'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
  AND lower(storage.extension(name)) IN ('jpg', 'png', 'webp')
);
CREATE POLICY "People read their own chat pictures"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'chat-pictures' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "People remove their own chat pictures"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'chat-pictures' AND (storage.foldername(name))[1] = (select auth.uid())::text);