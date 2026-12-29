ALTER TABLE public.direction_trades DROP CONSTRAINT direction_trades_status_check;
ALTER TABLE public.direction_trades ADD CONSTRAINT direction_trades_status_check CHECK (status IN ('pending','open','won','lost','refunded','rejected'));
ALTER TABLE public.direction_trades ADD COLUMN started_at timestamptz, ADD COLUMN started_by uuid;
CREATE INDEX direction_trades_pending_idx ON public.direction_trades(opened_at) WHERE status = 'pending';

-- A request: the stake is set aside and the trade waits for an admin. entry_price and expires_at are provisional until it starts.
CREATE OR REPLACE FUNCTION public.open_direction_trade(p_account_id uuid, p_trade_id uuid, p_symbol text, p_direction text, p_stake numeric, p_duration integer, p_entry_price numeric, p_payout_rate numeric) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_cash numeric;
BEGIN
 IF p_direction NOT IN ('high','low') OR p_stake IS NULL OR p_stake < 0.01 OR p_stake <> round(p_stake,2) OR p_duration IS NULL OR p_duration < 30 OR p_duration > 86400
  OR p_entry_price IS NULL OR p_entry_price <= 0 OR p_payout_rate IS NULL OR p_payout_rate <= 0 OR p_payout_rate > 1 OR p_symbol IS NULL THEN RAISE EXCEPTION 'Invalid trade'; END IF;
 SELECT cash INTO v_cash FROM practice_accounts WHERE id = p_account_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 IF EXISTS (SELECT 1 FROM direction_trades WHERE id = p_trade_id) THEN RETURN; END IF;
 IF (SELECT count(*) FROM direction_trades WHERE practice_account_id = p_account_id AND status IN ('pending','open')) >= 10 THEN RAISE EXCEPTION 'Too many open trades'; END IF;
 IF v_cash < p_stake THEN RAISE EXCEPTION 'Not enough balance'; END IF;
 UPDATE practice_accounts SET cash = cash - p_stake WHERE id = p_account_id;
 INSERT INTO direction_trades(id,practice_account_id,symbol,direction,stake,payout_rate,duration_seconds,entry_price,expires_at,status)
  VALUES(p_trade_id,p_account_id,p_symbol,p_direction,p_stake,p_payout_rate,p_duration,p_entry_price, now() + make_interval(secs => p_duration),'pending');
END; $$;

CREATE FUNCTION public.start_direction_trade(p_trade_id uuid, p_entry_price numeric, p_admin_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE t direction_trades%ROWTYPE;
BEGIN
 IF p_entry_price IS NULL OR p_entry_price <= 0 THEN RAISE EXCEPTION 'Invalid price'; END IF;
 SELECT * INTO t FROM direction_trades WHERE id = p_trade_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
 IF t.status <> 'pending' THEN RETURN false; END IF;
 UPDATE direction_trades SET status = 'open', entry_price = p_entry_price, started_at = now(), started_by = p_admin_id, expires_at = now() + make_interval(secs => t.duration_seconds) WHERE id = t.id;
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(t.practice_account_id, 'High/Low trade started',
  'Your ' || t.symbol || ' ' || initcap(t.direction) || ' trade was accepted and is now running.');
 RETURN true;
END; $$;

CREATE FUNCTION public.reject_direction_trade(p_trade_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE t direction_trades%ROWTYPE;
BEGIN
 SELECT * INTO t FROM direction_trades WHERE id = p_trade_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
 IF t.status <> 'pending' THEN RETURN false; END IF;
 UPDATE practice_accounts SET cash = cash + t.stake WHERE id = t.practice_account_id;
 UPDATE direction_trades SET status = 'rejected', payout = t.stake, settled_at = now() WHERE id = t.id;
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(t.practice_account_id, 'High/Low trade not accepted',
  'Your ' || t.symbol || ' ' || initcap(t.direction) || ' trade was not accepted. Your $' || to_char(t.stake,'FM999,999,999,990.00') || ' stake is back in your balance.');
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.start_direction_trade(uuid,numeric,uuid), public.reject_direction_trade(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_direction_trade(uuid,numeric,uuid), public.reject_direction_trade(uuid) TO service_role;