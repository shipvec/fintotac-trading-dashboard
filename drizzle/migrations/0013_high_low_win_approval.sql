ALTER TABLE public.direction_trades ADD COLUMN payout_approved_at timestamptz, ADD COLUMN approved_by uuid;
CREATE INDEX direction_trades_awaiting_idx ON public.direction_trades(settled_at) WHERE status = 'won' AND payout_approved_at IS NULL;

CREATE OR REPLACE FUNCTION public.settle_direction_trade(p_trade_id uuid, p_exit_price numeric) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE t direction_trades%ROWTYPE; v_status text; v_payout numeric := 0;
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
 -- A returned stake goes back at once; a win is paid only by approve_direction_payout.
 IF v_status = 'refunded' THEN UPDATE practice_accounts SET cash = cash + v_payout WHERE id = t.practice_account_id; END IF;
 UPDATE direction_trades SET status = v_status, exit_price = p_exit_price, payout = v_payout, settled_at = now() WHERE id = t.id;
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(t.practice_account_id,
  CASE v_status WHEN 'won' THEN 'High/Low trade won' WHEN 'lost' THEN 'High/Low trade lost' ELSE 'High/Low trade returned' END,
  CASE v_status
   WHEN 'won' THEN t.symbol || ' ' || initcap(t.direction) || ': $' || to_char(v_payout,'FM999,999,999,990.00') || ' will reach your balance once approved.'
   WHEN 'lost' THEN t.symbol || ' ' || initcap(t.direction) || ': your $' || to_char(t.stake,'FM999,999,999,990.00') || ' stake was lost.'
   ELSE t.symbol || ' ' || initcap(t.direction) || ': your $' || to_char(t.stake,'FM999,999,999,990.00') || ' stake is back in your balance.' END);
 RETURN v_status;
END; $$;

CREATE FUNCTION public.approve_direction_payout(p_trade_id uuid, p_admin_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE t direction_trades%ROWTYPE; v_after numeric;
BEGIN
 SELECT * INTO t FROM direction_trades WHERE id = p_trade_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
 IF t.status <> 'won' OR t.payout_approved_at IS NOT NULL THEN RETURN false; END IF;
 UPDATE practice_accounts SET cash = cash + t.payout WHERE id = t.practice_account_id RETURNING cash INTO v_after;
 UPDATE direction_trades SET payout_approved_at = now(), approved_by = p_admin_id WHERE id = t.id;
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(t.practice_account_id, 'High/Low winnings paid',
  '$' || to_char(t.payout,'FM999,999,999,990.00') || ' from your ' || t.symbol || ' trade added. New balance $' || to_char(v_after,'FM999,999,999,990.00') || '.');
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.approve_direction_payout(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_direction_payout(uuid,uuid) TO service_role;