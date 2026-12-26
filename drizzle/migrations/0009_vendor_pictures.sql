ALTER TABLE public.p2p_vendors
  ADD COLUMN picture_path text;

ALTER TABLE public.p2p_vendors
  ADD CONSTRAINT p2p_vendors_picture_path_format CHECK (
    picture_path IS NULL OR picture_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
  );

CREATE POLICY "Admins upload their own vendor pictures"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'vendor-pictures'
  AND public.has_role(auth.uid(), 'admin'::public.app_role)
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND lower(storage.extension(name)) IN ('jpg', 'png', 'webp')
);

CREATE POLICY "Admins remove their own vendor pictures"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'vendor-pictures'
  AND public.has_role(auth.uid(), 'admin'::public.app_role)
  AND (storage.foldername(name))[1] = auth.uid()::text
);