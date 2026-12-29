COMMENT ON COLUMN public.direction_trades.duration_seconds IS 'DEPRECATED: trades have no length; an admin declares the result at any time.';
COMMENT ON COLUMN public.direction_trades.expires_at IS 'DEPRECATED: trades have no length; an admin declares the result at any time.';
COMMENT ON FUNCTION public.start_direction_trade(uuid, numeric, uuid) IS 'DEPRECATED: trades are no longer started on a timer; declare_direction_result settles a request directly.';

-- The owner's rule: no trade length. An admin declares a waiting trade won or lost at any time, once; a win is paid at once.
CREATE OR REPLACE FUNCTION public.declare_direction_result(p_trade_id uuid, p_admin_id uuid, p_won boolean, p_payout_rate numeric) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE t direction_trades%ROWTYPE; v_rate numeric; v_payout numeric; v_after numeric;
BEGIN
 IF p_won IS NULL OR p_admin_id IS NULL THEN RAISE EXCEPTION 'Invalid result'; END IF;
 IF p_payout_rate IS NOT NULL AND (p_payout_rate <= 0 OR p_payout_rate > 1 OR p_payout_rate <> round(p_payout_rate, 4)) THEN RAISE EXCEPTION 'Invalid profit rate'; END IF;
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
REVOKE ALL ON FUNCTION public.declare_direction_result(uuid,uuid,boolean,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.declare_direction_result(uuid,uuid,boolean,numeric) TO service_role;