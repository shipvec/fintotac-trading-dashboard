CREATE TABLE public.direction_trades (
 id uuid PRIMARY KEY,
 practice_account_id uuid NOT NULL REFERENCES public.practice_accounts(id) ON DELETE CASCADE,
 symbol text NOT NULL CHECK (char_length(symbol) BETWEEN 1 AND 10),
 direction text NOT NULL CHECK (direction IN ('high','low')),
 stake numeric(18,2) NOT NULL CHECK (stake >= 0.01),
 payout_rate numeric(6,4) NOT NULL CHECK (payout_rate > 0 AND payout_rate <= 1),
 duration_seconds integer NOT NULL CHECK (duration_seconds BETWEEN 30 AND 86400),
 entry_price numeric NOT NULL CHECK (entry_price > 0),
 opened_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','won','lost','refunded')),
 exit_price numeric CHECK (exit_price IS NULL OR exit_price > 0),
 payout numeric(18,2) NOT NULL DEFAULT 0 CHECK (payout >= 0),
 settled_at timestamptz
);
CREATE INDEX direction_trades_account_idx ON public.direction_trades(practice_account_id, opened_at DESC);
CREATE INDEX direction_trades_open_idx ON public.direction_trades(practice_account_id, expires_at) WHERE status = 'open';
GRANT ALL ON public.direction_trades TO service_role;
ALTER TABLE public.direction_trades ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.open_direction_trade(p_account_id uuid, p_trade_id uuid, p_symbol text, p_direction text, p_stake numeric, p_duration integer, p_entry_price numeric, p_payout_rate numeric) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_cash numeric;
BEGIN
 IF p_direction NOT IN ('high','low') OR p_stake IS NULL OR p_stake < 0.01 OR p_stake <> round(p_stake,2) OR p_duration IS NULL OR p_duration < 30 OR p_duration > 86400
  OR p_entry_price IS NULL OR p_entry_price <= 0 OR p_payout_rate IS NULL OR p_payout_rate <= 0 OR p_payout_rate > 1 OR p_symbol IS NULL THEN RAISE EXCEPTION 'Invalid trade'; END IF;
 SELECT cash INTO v_cash FROM practice_accounts WHERE id = p_account_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 IF EXISTS (SELECT 1 FROM direction_trades WHERE id = p_trade_id) THEN RETURN; END IF;
 IF (SELECT count(*) FROM direction_trades WHERE practice_account_id = p_account_id AND status = 'open') >= 10 THEN RAISE EXCEPTION 'Too many open trades'; END IF;
 IF v_cash < p_stake THEN RAISE EXCEPTION 'Not enough balance'; END IF;
 UPDATE practice_accounts SET cash = cash - p_stake WHERE id = p_account_id;
 INSERT INTO direction_trades(id,practice_account_id,symbol,direction,stake,payout_rate,duration_seconds,entry_price,expires_at)
  VALUES(p_trade_id,p_account_id,p_symbol,p_direction,p_stake,p_payout_rate,p_duration,p_entry_price, now() + make_interval(secs => p_duration));
END; $$;

-- p_exit_price NULL means no closing price could be found; allowed only an hour after the end time, and returns the stake.
CREATE FUNCTION public.settle_direction_trade(p_trade_id uuid, p_exit_price numeric) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE t direction_trades%ROWTYPE; v_status text; v_payout numeric := 0; v_after numeric;
BEGIN
 SELECT * INTO t FROM direction_trades WHERE id = p_trade_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
 IF t.status <> 'open' THEN RETURN t.status; END IF;
 IF now() < t.expires_at THEN RAISE EXCEPTION 'Trade has not ended'; END IF;
 IF p_exit_price IS NULL THEN
  IF now() < t.expires_at + interval '1 hour' THEN RAISE EXCEPTION 'Closing price required'; END IF;
  v_status := 'refunded'; v_payout := t.stake;
 ELSIF p_exit_price <= 0 THEN RAISE EXCEPTION 'Invalid closing price';
 ELSIF p_exit_price = t.entry_price THEN v_status := 'refunded'; v_payout := t.stake;
 ELSIF (t.direction = 'high' AND p_exit_price > t.entry_price) OR (t.direction = 'low' AND p_exit_price < t.entry_price) THEN
  v_status := 'won'; v_payout := t.stake + round(t.stake * t.payout_rate, 2);
 ELSE v_status := 'lost';
 END IF;
 IF v_payout > 0 THEN UPDATE practice_accounts SET cash = cash + v_payout WHERE id = t.practice_account_id RETURNING cash INTO v_after; END IF;
 UPDATE direction_trades SET status = v_status, exit_price = p_exit_price, payout = v_payout, settled_at = now() WHERE id = t.id;
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(t.practice_account_id,
  CASE v_status WHEN 'won' THEN 'High/Low trade won' WHEN 'lost' THEN 'High/Low trade lost' ELSE 'High/Low trade returned' END,
  CASE v_status
   WHEN 'won' THEN t.symbol || ' ' || initcap(t.direction) || ': $' || to_char(v_payout,'FM999,999,999,990.00') || ' paid to your balance.'
   WHEN 'lost' THEN t.symbol || ' ' || initcap(t.direction) || ': your $' || to_char(t.stake,'FM999,999,999,990.00') || ' stake was lost.'
   ELSE t.symbol || ' ' || initcap(t.direction) || ': your $' || to_char(t.stake,'FM999,999,999,990.00') || ' stake is back in your balance.' END);
 RETURN v_status;
END; $$;

REVOKE ALL ON FUNCTION public.open_direction_trade(uuid,uuid,text,text,numeric,integer,numeric,numeric), public.settle_direction_trade(uuid,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_direction_trade(uuid,uuid,text,text,numeric,integer,numeric,numeric), public.settle_direction_trade(uuid,numeric) TO service_role;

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
 UNION ALL SELECT d.id,'high/low',d.stake,d.status,d.opened_at,d.practice_account_id,concat(d.direction,' ',d.symbol,' · ',d.duration_seconds,'s · entry $',d.entry_price,CASE WHEN d.exit_price IS NOT NULL THEN ' → close $'||d.exit_price ELSE '' END,CASE WHEN d.status<>'open' THEN ' · paid back $'||d.payout ELSE '' END) FROM direction_trades d
 UNION ALL SELECT b.id,'adjustment',b.amount,'completed',b.created_at,b.practice_account_id,concat(b.reason,' · Admin ',coalesce(u.email,b.admin_id::text),' · $',b.balance_before,' → $',b.balance_after) FROM balance_adjustments b LEFT JOIN auth.users u ON u.id=b.admin_id
), page AS (SELECT r.*,coalesce(p.display_name,'Member') AS member,u.email FROM records r LEFT JOIN practice_accounts a ON a.id=r.practice_account_id LEFT JOIN auth.users u ON u.id=a.user_id LEFT JOIN profiles p ON p.id=a.user_id ORDER BY r.created_at DESC,r.kind,r.id LIMIT 25 OFFSET v_offset)
SELECT jsonb_build_object('total',(SELECT count(*) FROM records),'rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'::jsonb)) INTO v_result;
ELSIF p_section='messages' THEN
WITH page AS (SELECT id,name,email,message,created_at FROM contact_submissions ORDER BY created_at DESC,id LIMIT 25 OFFSET v_offset)
SELECT jsonb_build_object('total',(SELECT count(*) FROM contact_submissions),'rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'::jsonb)) INTO v_result;
ELSE RAISE EXCEPTION 'Unknown admin section'; END IF;
RETURN v_result;
END $function$;