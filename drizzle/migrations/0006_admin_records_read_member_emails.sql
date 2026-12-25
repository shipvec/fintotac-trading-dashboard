ALTER FUNCTION public.admin_records(text,integer) SECURITY DEFINER;
ALTER FUNCTION public.admin_records(text,integer) SET search_path = public;
REVOKE ALL ON FUNCTION public.admin_records(text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_records(text,integer) TO service_role;