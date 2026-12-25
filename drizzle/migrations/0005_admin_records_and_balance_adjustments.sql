CREATE TABLE public.balance_adjustments (id uuid PRIMARY KEY, practice_account_id uuid NOT NULL REFERENCES public.practice_accounts(id), admin_id uuid NOT NULL, amount numeric NOT NULL, reason text NOT NULL, balance_before numeric NOT NULL, balance_after numeric NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.balance_adjustments TO service_role;
ALTER TABLE public.balance_adjustments ENABLE ROW LEVEL SECURITY;
CREATE INDEX balance_adjustments_account_created_idx ON public.balance_adjustments(practice_account_id,created_at DESC);
CREATE INDEX balance_adjustments_admin_idx ON public.balance_adjustments(admin_id);
CREATE INDEX balance_adjustments_created_idx ON public.balance_adjustments(created_at DESC,id);
CREATE OR REPLACE FUNCTION public.adjust_member_balance(p_account_id uuid,p_admin_id uuid,p_request_id uuid,p_amount numeric,p_reason text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_before numeric; v_after numeric; v_existing balance_adjustments%ROWTYPE;
BEGIN
IF NOT public.has_role(p_admin_id,'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
IF p_amount IS NULL OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_amount=0 OR p_amount<>round(p_amount,2) THEN RAISE EXCEPTION 'Invalid adjustment amount'; END IF;
IF p_reason IS NULL OR length(trim(p_reason))<1 OR length(trim(p_reason))>500 THEN RAISE EXCEPTION 'A reason is required'; END IF;
SELECT cash INTO v_before FROM practice_accounts WHERE id=p_account_id AND user_id IS NOT NULL FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Member account not found'; END IF;
SELECT * INTO v_existing FROM balance_adjustments WHERE id=p_request_id;
IF FOUND THEN
 IF v_existing.practice_account_id<>p_account_id OR v_existing.admin_id<>p_admin_id OR v_existing.amount<>p_amount OR v_existing.reason<>trim(p_reason) THEN RAISE EXCEPTION 'Adjustment reference already used'; END IF;
 RETURN false;
END IF;
v_after:=v_before+p_amount;
IF v_after<0 THEN RAISE EXCEPTION 'Not enough balance'; END IF;
UPDATE practice_accounts SET cash=v_after WHERE id=p_account_id;
INSERT INTO balance_adjustments(id,practice_account_id,admin_id,amount,reason,balance_before,balance_after) VALUES(p_request_id,p_account_id,p_admin_id,p_amount,trim(p_reason),v_before,v_after);
INSERT INTO practice_transfers(id,practice_account_id,kind,amount,balance_after,detail) VALUES(p_request_id,p_account_id,CASE WHEN p_amount>0 THEN 'deposit' ELSE 'withdrawal' END,abs(p_amount),v_after,'Admin adjustment: '||trim(p_reason));
INSERT INTO account_notifications(practice_account_id,title,body) VALUES(p_account_id,'Balance adjusted','Your balance was adjusted by $'||p_amount::text||'. Reason: '||trim(p_reason));
RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.adjust_member_balance(uuid,uuid,uuid,numeric,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_member_balance(uuid,uuid,uuid,numeric,text) TO service_role;
CREATE OR REPLACE FUNCTION public.admin_records(p_section text,p_page integer) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_result jsonb; v_offset integer:= (greatest(1,least(coalesce(p_page,1),1000000))-1)*25;
BEGIN
IF p_section='members' THEN
WITH records AS (SELECT u.id,u.email,coalesce(p.display_name,'Member') AS name,u.created_at AS joined,a.id AS account_id,coalesce(a.cash,0) AS balance FROM auth.users u LEFT JOIN profiles p ON p.id=u.id LEFT JOIN practice_accounts a ON a.user_id=u.id), page AS (SELECT * FROM records ORDER BY joined DESC,id LIMIT 25 OFFSET v_offset)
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
END $$;
REVOKE ALL ON FUNCTION public.admin_records(text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_records(text,integer) TO service_role;