CREATE TYPE public.app_role AS ENUM ('admin','user');
CREATE TABLE public.user_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 role public.app_role NOT NULL,
 UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can read their own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

ALTER TABLE public.practice_accounts ALTER COLUMN cash SET DEFAULT 0;
ALTER TABLE public.practice_transfers ADD COLUMN detail text CHECK (char_length(detail) <= 120);

CREATE TABLE public.funding_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 practice_account_id uuid NOT NULL REFERENCES public.practice_accounts(id) ON DELETE CASCADE,
 method text NOT NULL CHECK (method IN ('card','p2p')),
 amount numeric(18,2) NOT NULL CHECK (amount >= 10 AND amount <= 50000),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','rejected','expired')),
 vendor_id uuid REFERENCES public.p2p_vendors(id),
 reference text CHECK (char_length(reference) <= 200),
 stripe_session_id text UNIQUE,
 environment text CHECK (environment IN ('sandbox','live')),
 created_at timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz
);
CREATE INDEX funding_requests_account_idx ON public.funding_requests(practice_account_id, created_at DESC);
CREATE INDEX funding_requests_status_idx ON public.funding_requests(status, created_at);
CREATE INDEX funding_requests_vendor_idx ON public.funding_requests(vendor_id);
GRANT ALL ON public.funding_requests TO service_role;
ALTER TABLE public.funding_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.withdrawal_requests (
 id uuid PRIMARY KEY,
 practice_account_id uuid NOT NULL REFERENCES public.practice_accounts(id) ON DELETE CASCADE,
 amount numeric(18,2) NOT NULL CHECK (amount >= 10),
 payout_details text NOT NULL CHECK (char_length(payout_details) BETWEEN 5 AND 500),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz
);
CREATE INDEX withdrawal_requests_account_idx ON public.withdrawal_requests(practice_account_id, created_at DESC);
CREATE INDEX withdrawal_requests_status_idx ON public.withdrawal_requests(status, created_at);
GRANT ALL ON public.withdrawal_requests TO service_role;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

DROP FUNCTION public.execute_practice_transfer(uuid,uuid,text,numeric);

CREATE FUNCTION public.complete_funding(p_request_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE r funding_requests%ROWTYPE; v_after numeric;
BEGIN
 SELECT * INTO r FROM funding_requests WHERE id = p_request_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Funding request not found'; END IF;
 IF r.status <> 'pending' THEN RETURN false; END IF;
 UPDATE practice_accounts SET cash = cash + r.amount WHERE id = r.practice_account_id RETURNING cash INTO v_after;
 UPDATE funding_requests SET status = 'completed', resolved_at = now() WHERE id = r.id;
 INSERT INTO practice_transfers(id,practice_account_id,kind,amount,balance_after,detail)
  VALUES(r.id, r.practice_account_id, 'deposit', r.amount, v_after, CASE WHEN r.method = 'card' THEN 'Funded by card' ELSE 'Funded through P2P vendor' END);
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(r.practice_account_id, 'Account funded',
  '$' || to_char(r.amount,'FM999,999,999,990.00') || ' added. New balance $' || to_char(v_after,'FM999,999,999,990.00') || '.');
 RETURN true;
END; $$;

CREATE FUNCTION public.close_funding(p_request_id uuid, p_status text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE r funding_requests%ROWTYPE;
BEGIN
 IF p_status NOT IN ('rejected','expired') THEN RAISE EXCEPTION 'Invalid status'; END IF;
 SELECT * INTO r FROM funding_requests WHERE id = p_request_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Funding request not found'; END IF;
 IF r.status <> 'pending' THEN RETURN false; END IF;
 UPDATE funding_requests SET status = p_status, resolved_at = now() WHERE id = r.id;
 IF p_status = 'rejected' THEN
  INSERT INTO account_notifications(practice_account_id,title,body) VALUES(r.practice_account_id, 'Funding not confirmed',
   'Your $' || to_char(r.amount,'FM999,999,999,990.00') || ' funding request was not confirmed. Your balance did not change.');
 END IF;
 RETURN true;
END; $$;

CREATE FUNCTION public.request_withdrawal(p_account_id uuid, p_request_id uuid, p_amount numeric, p_details text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_cash numeric; v_after numeric;
BEGIN
 IF p_amount IS NULL OR p_amount <> round(p_amount,2) OR p_amount < 10 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
 SELECT cash INTO v_cash FROM practice_accounts WHERE id = p_account_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 IF EXISTS (SELECT 1 FROM withdrawal_requests WHERE id = p_request_id) THEN RETURN; END IF;
 IF p_amount > v_cash THEN RAISE EXCEPTION 'Not enough balance'; END IF;
 v_after := v_cash - p_amount;
 UPDATE practice_accounts SET cash = v_after WHERE id = p_account_id;
 INSERT INTO withdrawal_requests(id,practice_account_id,amount,payout_details) VALUES(p_request_id,p_account_id,p_amount,p_details);
 INSERT INTO practice_transfers(id,practice_account_id,kind,amount,balance_after,detail) VALUES(p_request_id,p_account_id,'withdrawal',p_amount,v_after,'Withdrawal requested');
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(p_account_id, 'Withdrawal requested',
  '$' || to_char(p_amount,'FM999,999,999,990.00') || ' is set aside while your withdrawal is reviewed.');
END; $$;

CREATE FUNCTION public.resolve_withdrawal(p_request_id uuid, p_paid boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE r withdrawal_requests%ROWTYPE; v_after numeric;
BEGIN
 SELECT * INTO r FROM withdrawal_requests WHERE id = p_request_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal request not found'; END IF;
 IF r.status <> 'pending' THEN RETURN false; END IF;
 IF p_paid THEN
  UPDATE withdrawal_requests SET status = 'paid', resolved_at = now() WHERE id = r.id;
  INSERT INTO account_notifications(practice_account_id,title,body) VALUES(r.practice_account_id, 'Withdrawal paid',
   'Your $' || to_char(r.amount,'FM999,999,999,990.00') || ' withdrawal has been paid out.');
 ELSE
  UPDATE practice_accounts SET cash = cash + r.amount WHERE id = r.practice_account_id RETURNING cash INTO v_after;
  UPDATE withdrawal_requests SET status = 'rejected', resolved_at = now() WHERE id = r.id;
  INSERT INTO practice_transfers(id,practice_account_id,kind,amount,balance_after,detail) VALUES(gen_random_uuid(),r.practice_account_id,'deposit',r.amount,v_after,'Withdrawal returned');
  INSERT INTO account_notifications(practice_account_id,title,body) VALUES(r.practice_account_id, 'Withdrawal not approved',
   'Your $' || to_char(r.amount,'FM999,999,999,990.00') || ' withdrawal was not approved and is back in your balance.');
 END IF;
 RETURN true;
END; $$;

REVOKE ALL ON FUNCTION public.complete_funding(uuid), public.close_funding(uuid,text), public.request_withdrawal(uuid,uuid,numeric,text), public.resolve_withdrawal(uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_funding(uuid), public.close_funding(uuid,text), public.request_withdrawal(uuid,uuid,numeric,text), public.resolve_withdrawal(uuid,boolean) TO service_role;