CREATE TABLE public.practice_transfers (
 id uuid PRIMARY KEY,
 practice_account_id uuid NOT NULL REFERENCES public.practice_accounts(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('deposit','withdrawal')),
 amount numeric(18,2) NOT NULL CHECK (amount > 0),
 balance_after numeric(18,4) NOT NULL CHECK (balance_after >= 0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX practice_transfers_account_created_idx ON public.practice_transfers(practice_account_id, created_at DESC, id);
GRANT ALL ON public.practice_transfers TO service_role;
ALTER TABLE public.practice_transfers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.account_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 practice_account_id uuid NOT NULL REFERENCES public.practice_accounts(id) ON DELETE CASCADE,
 title text NOT NULL CHECK (char_length(title) <= 120),
 body text NOT NULL CHECK (char_length(body) <= 300),
 read_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX account_notifications_account_created_idx ON public.account_notifications(practice_account_id, created_at DESC, id);
GRANT ALL ON public.account_notifications TO service_role;
ALTER TABLE public.account_notifications ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.p2p_vendors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
 payment_methods text NOT NULL CHECK (char_length(payment_methods) <= 200),
 min_amount numeric(18,2) NOT NULL CHECK (min_amount >= 0),
 max_amount numeric(18,2) NOT NULL CHECK (max_amount >= min_amount),
 contact text NOT NULL CHECK (char_length(contact) <= 200),
 is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.p2p_vendors TO service_role;
ALTER TABLE public.p2p_vendors ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.execute_practice_transfer(p_account_id uuid, p_transfer_id uuid, p_kind text, p_amount numeric) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_cash numeric; v_after numeric;
BEGIN
 IF p_kind NOT IN ('deposit','withdrawal') OR p_amount IS NULL OR p_amount != round(p_amount,2) THEN RAISE EXCEPTION 'Invalid transfer'; END IF;
 IF p_amount < 10 THEN RAISE EXCEPTION 'Amount below minimum'; END IF;
 SELECT cash INTO v_cash FROM practice_accounts WHERE id = p_account_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 IF EXISTS (SELECT 1 FROM practice_transfers WHERE id = p_transfer_id AND practice_account_id = p_account_id) THEN RETURN; END IF;
 IF p_kind = 'deposit' THEN
  IF p_amount > 50000 THEN RAISE EXCEPTION 'Amount above deposit limit'; END IF;
  v_after := v_cash + p_amount;
  IF v_after > 10000000 THEN RAISE EXCEPTION 'Balance limit reached'; END IF;
 ELSE
  IF p_amount > v_cash THEN RAISE EXCEPTION 'Not enough balance'; END IF;
  v_after := v_cash - p_amount;
 END IF;
 UPDATE practice_accounts SET cash = v_after WHERE id = p_account_id;
 INSERT INTO practice_transfers(id,practice_account_id,kind,amount,balance_after) VALUES(p_transfer_id,p_account_id,p_kind,p_amount,v_after);
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(
  p_account_id,
  CASE WHEN p_kind = 'deposit' THEN 'Account funded' ELSE 'Withdrawal completed' END,
  '$' || to_char(p_amount,'FM999,999,999,990.00') || CASE WHEN p_kind = 'deposit' THEN ' added. ' ELSE ' withdrawn. ' END || 'New balance $' || to_char(v_after,'FM999,999,999,990.00') || '.');
END; $$;
REVOKE ALL ON FUNCTION public.execute_practice_transfer(uuid,uuid,text,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_practice_transfer(uuid,uuid,text,numeric) TO service_role;

CREATE FUNCTION public.notify_practice_order() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(
  NEW.practice_account_id,
  CASE WHEN NEW.side = 'buy' THEN 'Buy order filled' ELSE 'Sell order filled' END,
  CASE WHEN NEW.side = 'buy' THEN 'Bought ' ELSE 'Sold ' END || trim(trailing '.' from trim(trailing '0' from NEW.quantity::text)) || ' ' || NEW.symbol || ' for $' || to_char(NEW.total,'FM999,999,999,990.00') || '.');
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.notify_practice_order() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notify_practice_order() TO service_role;
CREATE TRIGGER practice_orders_notify AFTER INSERT ON public.practice_orders FOR EACH ROW EXECUTE FUNCTION public.notify_practice_order();