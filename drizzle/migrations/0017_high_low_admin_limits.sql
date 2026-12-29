CREATE TABLE public.direction_settings (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 min_stake numeric(18,2) NOT NULL DEFAULT 1 CHECK (min_stake >= 0.01),
 max_stake numeric(18,2) CHECK (max_stake IS NULL OR max_stake >= min_stake),
 updated_by uuid,
 updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.direction_settings IS 'Single row: the admin-set minimum and optional maximum amount for a High/Low trade.';
GRANT ALL ON public.direction_settings TO service_role;
ALTER TABLE public.direction_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.direction_settings (id, min_stake, max_stake) VALUES (true, 1, NULL);

-- A win may now pay up to 1000% profit.
ALTER TABLE public.direction_trades DROP CONSTRAINT direction_trades_payout_rate_check;
ALTER TABLE public.direction_trades ADD CONSTRAINT direction_trades_payout_rate_check CHECK (payout_rate > 0 AND payout_rate <= 10);

CREATE OR REPLACE FUNCTION public.open_direction_trade(p_account_id uuid, p_trade_id uuid, p_symbol text, p_direction text, p_stake numeric, p_duration integer, p_entry_price numeric, p_payout_rate numeric) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_cash numeric; v_min numeric; v_max numeric;
BEGIN
 IF p_direction NOT IN ('high','low') OR p_stake IS NULL OR p_stake < 0.01 OR p_stake <> round(p_stake,2) OR p_duration IS NULL OR p_duration < 30 OR p_duration > 86400
  OR p_entry_price IS NULL OR p_entry_price <= 0 OR p_payout_rate IS NULL OR p_payout_rate <= 0 OR p_payout_rate > 10 OR p_symbol IS NULL THEN RAISE EXCEPTION 'Invalid trade'; END IF;
 SELECT cash INTO v_cash FROM practice_accounts WHERE id = p_account_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 IF EXISTS (SELECT 1 FROM direction_trades WHERE id = p_trade_id) THEN RETURN; END IF;
 SELECT min_stake, max_stake INTO v_min, v_max FROM direction_settings WHERE id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade limits missing'; END IF;
 IF p_stake < v_min THEN RAISE EXCEPTION 'Below minimum trade'; END IF;
 IF v_max IS NOT NULL AND p_stake > v_max THEN RAISE EXCEPTION 'Above maximum trade'; END IF;
 IF (SELECT count(*) FROM direction_trades WHERE practice_account_id = p_account_id AND status IN ('pending','open')) >= 10 THEN RAISE EXCEPTION 'Too many open trades'; END IF;
 IF v_cash < p_stake THEN RAISE EXCEPTION 'Not enough balance'; END IF;
 UPDATE practice_accounts SET cash = cash - p_stake WHERE id = p_account_id;
 INSERT INTO direction_trades(id,practice_account_id,symbol,direction,stake,payout_rate,duration_seconds,entry_price,expires_at,status)
  VALUES(p_trade_id,p_account_id,p_symbol,p_direction,p_stake,p_payout_rate,p_duration,p_entry_price, now() + make_interval(secs => p_duration),'pending');
END; $$;

CREATE OR REPLACE FUNCTION public.declare_direction_result(p_trade_id uuid, p_admin_id uuid, p_won boolean, p_payout_rate numeric) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE t direction_trades%ROWTYPE; v_rate numeric; v_payout numeric; v_after numeric;
BEGIN
 IF p_won IS NULL OR p_admin_id IS NULL THEN RAISE EXCEPTION 'Invalid result'; END IF;
 IF p_payout_rate IS NOT NULL AND (p_payout_rate <= 0 OR p_payout_rate > 10 OR p_payout_rate <> round(p_payout_rate, 4)) THEN RAISE EXCEPTION 'Invalid profit rate'; END IF;
 SELECT * INTO t FROM direction_trades WHERE id = p_trade_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
 IF t.status NOT IN ('pending','open') THEN RETURN false; END IF;
 IF p_won THEN
  v_rate := coalesce(p_payout_rate, t.payout_rate);
  v_payout := t.stake + round(t.stake * v_rate, 2);
  UPDATE practice_accounts SET cash = cash + v_payout WHERE id = t.practice_account_id RETURNING cash INTO v_after;
  UPDATE direction_trades SET status = 'won', payout_rate = v_rate, payout = v_payout, settled_at = now(), payout_approved_at = now(), approved_by = p_admin_id, declared_by = p_admin_id WHERE id = t.id;
  INSERT INTO account_notifications(practice_account_id,title,body) VALUES(t.practice_account_id, 'High/Low trade won',
   'Fintotac declared your ' || t.symbol || ' ' || initcap(t.direction) || ' trade won. $' || to_char(v_payout,'FM999,999,999,990.00') || ' added. New balance $' || to_char(v_after,'FM999,999,999,990.00') || '.');
 ELSE
  UPDATE direction_trades SET status = 'lost', payout = 0, settled_at = now(), declared_by = p_admin_id WHERE id = t.id;
  INSERT INTO account_notifications(practice_account_id,title,body) VALUES(t.practice_account_id, 'High/Low trade lost',
   'Fintotac declared your ' || t.symbol || ' ' || initcap(t.direction) || ' trade lost. Your $' || to_char(t.stake,'FM999,999,999,990.00') || ' amount was not returned.');
 END IF;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.open_direction_trade(uuid,uuid,text,text,numeric,integer,numeric,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_direction_trade(uuid,uuid,text,text,numeric,integer,numeric,numeric) TO service_role;
REVOKE ALL ON FUNCTION public.declare_direction_result(uuid,uuid,boolean,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.declare_direction_result(uuid,uuid,boolean,numeric) TO service_role;