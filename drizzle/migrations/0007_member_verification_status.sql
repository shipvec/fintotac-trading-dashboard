CREATE TABLE public.member_verifications (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified','pending','verified','rejected')),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.member_verifications TO service_role;
ALTER TABLE public.member_verifications ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.set_member_verification(p_user_id uuid, p_admin_id uuid, p_status text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_old text; v_account uuid;
BEGIN
  IF NOT public.has_role(p_admin_id, 'admin') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF p_status NOT IN ('unverified','pending','verified','rejected') THEN RAISE EXCEPTION 'Unknown status'; END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_user_id) THEN RAISE EXCEPTION 'Unknown member'; END IF;
  SELECT status INTO v_old FROM member_verifications WHERE user_id = p_user_id FOR UPDATE;
  IF coalesce(v_old, 'unverified') = p_status THEN RETURN false; END IF;
  INSERT INTO member_verifications (user_id, status, updated_by, updated_at) VALUES (p_user_id, p_status, p_admin_id, now())
  ON CONFLICT (user_id) DO UPDATE SET status = excluded.status, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  SELECT id INTO v_account FROM practice_accounts WHERE user_id = p_user_id;
  IF v_account IS NOT NULL THEN
    INSERT INTO account_notifications (practice_account_id, title, body) VALUES (v_account, 'Verification status updated',
      CASE p_status WHEN 'verified' THEN 'Your account is now verified.' WHEN 'pending' THEN 'Your verification is being reviewed.' WHEN 'rejected' THEN 'Your verification was not approved. Contact us for help.' ELSE 'Your account is not verified.' END);
  END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.set_member_verification(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_member_verification(uuid, uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_records(p_section text, p_page integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_result jsonb; v_offset integer:= (greatest(1,least(coalesce(p_page,1),1000000))-1)*25;
BEGIN
IF p_section='members' THEN
WITH records AS (SELECT u.id,u.email,coalesce(p.display_name,'Member') AS name,u.created_at AS joined,a.id AS account_id,coalesce(a.cash,0) AS balance,coalesce(v.status,'unverified') AS verification,(p.id IS NOT NULL) AS has_profile FROM auth.users u LEFT JOIN profiles p ON p.id=u.id LEFT JOIN practice_accounts a ON a.user_id=u.id LEFT JOIN member_verifications v ON v.user_id=u.id), page AS (SELECT * FROM records ORDER BY joined DESC,id LIMIT 25 OFFSET v_offset)
SELECT jsonb_build_object('total',(SELECT count(*) FROM records),'rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'::jsonb)) INTO v_result;
ELSIF p_section='transactions' THEN
WITH records AS (
 SELECT f.id,'deposit'::text AS kind,f.amount,f.status,f.created_at,f.practice_account_id,concat(f.method,' funding · ',coalesce(f.reference,''),CASE WHEN f.environment IS NOT NULL THEN ' · '||f.environment ELSE '' END) AS detail FROM funding_requests f
 UNION ALL SELECT w.id,'withdrawal',w.amount,w.status,w.created_at,w.practice_account_id,w.payout_details FROM withdrawal_requests w
 UNION ALL SELECT o.id,'trade',o.total,'completed',o.created_at,o.practice_account_id,concat(o.side,' ',o.quantity,' ',o.symbol,' @ $',o.price) FROM practice_orders o
 UNION ALL SELECT b.id,'adjustment',b.amount,'completed',b.created_at,b.practice_account_id,concat(b.reason,' · Admin ',coalesce(u.email,b.admin_id::text),' · $',b.balance_before,' → $',b.balance_after) FROM balance_adjustments b LEFT JOIN auth.users u ON u.id=b.admin_id
), page AS (SELECT r.*,coalesce(p.display_name,'Member') AS member,u.email FROM records r LEFT JOIN practice_accounts a ON a.id=r.practice_account_id LEFT JOIN auth.users u ON u.id=a.user_id LEFT JOIN profiles p ON p.id=a.user_id ORDER BY r.created_at DESC,r.kind,r.id LIMIT 25 OFFSET v_offset)
SELECT jsonb_build_object('total',(SELECT count(*) FROM records),'rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'::jsonb)) INTO v_result;
ELSIF p_section='messages' THEN
WITH page AS (SELECT id,name,email,message,created_at FROM contact_submissions ORDER BY created_at DESC,id LIMIT 25 OFFSET v_offset)
SELECT jsonb_build_object('total',(SELECT count(*) FROM contact_submissions),'rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'::jsonb)) INTO v_result;
ELSE RAISE EXCEPTION 'Unknown admin section'; END IF;
RETURN v_result;
END $function$;