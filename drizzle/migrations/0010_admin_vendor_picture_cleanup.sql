CREATE POLICY "Admins read their own vendor pictures"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'vendor-pictures'
  AND public.has_role(auth.uid(), 'admin'::public.app_role)
  AND (storage.foldername(name))[1] = auth.uid()::text
);