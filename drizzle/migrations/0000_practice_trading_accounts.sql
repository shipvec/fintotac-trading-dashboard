CREATE TABLE public.practice_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 session_hash text NOT NULL UNIQUE,
 cash numeric(18,4) NOT NULL DEFAULT 100000 CHECK (cash >= 0),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.practice_accounts TO service_role;
ALTER TABLE public.practice_accounts ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.practice_holdings (
 practice_account_id uuid NOT NULL REFERENCES public.practice_accounts(id) ON DELETE CASCADE,
 symbol text NOT NULL,
 quantity numeric(22,8) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
 PRIMARY KEY(practice_account_id, symbol)
);
GRANT ALL ON public.practice_holdings TO service_role;
ALTER TABLE public.practice_holdings ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.practice_orders (
 id uuid PRIMARY KEY,
 practice_account_id uuid NOT NULL REFERENCES public.practice_accounts(id) ON DELETE CASCADE,
 symbol text NOT NULL,
 side text NOT NULL CHECK (side IN ('buy','sell')),
 quantity numeric(22,8) NOT NULL CHECK (quantity > 0),
 price numeric(18,4) NOT NULL CHECK (price > 0),
 total numeric(18,4) NOT NULL CHECK (total > 0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX practice_orders_account_created_idx ON public.practice_orders(practice_account_id, created_at DESC, id);
GRANT ALL ON public.practice_orders TO service_role;
ALTER TABLE public.practice_orders ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.execute_practice_order(p_account_id uuid, p_order_id uuid, p_symbol text, p_side text, p_quantity numeric, p_price numeric) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_cash numeric; v_quantity numeric; v_total numeric;
BEGIN
 IF p_side NOT IN ('buy','sell') OR p_quantity IS NULL OR p_quantity <= 0 OR p_quantity > 1000000 OR p_price IS NULL OR p_price <= 0 OR p_symbol NOT IN ('BTC','ETH','SOL','BNB','AAPL','NVDA','EUR','GBP') OR p_quantity != round(p_quantity,8) THEN RAISE EXCEPTION 'Invalid order'; END IF;
 SELECT cash INTO v_cash FROM practice_accounts WHERE id = p_account_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 IF EXISTS (SELECT 1 FROM practice_orders WHERE id = p_order_id AND practice_account_id = p_account_id) THEN RETURN; END IF;
 v_total := round(p_quantity * p_price,4);
 IF v_total < 0.01 THEN RAISE EXCEPTION 'Order must be at least $0.01'; END IF;
 SELECT quantity INTO v_quantity FROM practice_holdings WHERE practice_account_id = p_account_id AND symbol = p_symbol;
 v_quantity := coalesce(v_quantity,0);
 IF p_side = 'buy' THEN
  IF v_cash < v_total THEN RAISE EXCEPTION 'Not enough simulated cash'; END IF;
  UPDATE practice_accounts SET cash = cash - v_total WHERE id = p_account_id;
  INSERT INTO practice_holdings(practice_account_id,symbol,quantity) VALUES(p_account_id,p_symbol,p_quantity)
   ON CONFLICT(practice_account_id,symbol) DO UPDATE SET quantity = practice_holdings.quantity + excluded.quantity;
 ELSE
  IF v_quantity < p_quantity THEN RAISE EXCEPTION 'Not enough units to sell'; END IF;
  UPDATE practice_accounts SET cash = cash + v_total WHERE id = p_account_id;
  UPDATE practice_holdings SET quantity = quantity - p_quantity WHERE practice_account_id = p_account_id AND symbol = p_symbol;
 END IF;
 INSERT INTO practice_orders(id,practice_account_id,symbol,side,quantity,price,total) VALUES(p_order_id,p_account_id,p_symbol,p_side,p_quantity,p_price,v_total);
END; $$;
REVOKE ALL ON FUNCTION public.execute_practice_order(uuid,uuid,text,text,numeric,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_practice_order(uuid,uuid,text,text,numeric,numeric) TO service_role;