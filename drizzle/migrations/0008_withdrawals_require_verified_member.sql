CREATE OR REPLACE FUNCTION public.request_withdrawal(p_account_id uuid, p_request_id uuid, p_amount numeric, p_details text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE v_cash numeric; v_after numeric; v_user uuid;
BEGIN
 IF p_amount IS NULL OR p_amount <> round(p_amount,2) OR p_amount < 10 THEN RAISE EXCEPTION 'Invalid amount'; END IF;
 SELECT cash, user_id INTO v_cash, v_user FROM practice_accounts WHERE id = p_account_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 IF EXISTS (SELECT 1 FROM withdrawal_requests WHERE id = p_request_id) THEN RETURN; END IF;
 IF NOT EXISTS (SELECT 1 FROM member_verifications WHERE user_id = v_user AND status = 'verified') THEN RAISE EXCEPTION 'Member not verified'; END IF;
 IF p_amount > v_cash THEN RAISE EXCEPTION 'Not enough balance'; END IF;
 v_after := v_cash - p_amount;
 UPDATE practice_accounts SET cash = v_after WHERE id = p_account_id;
 INSERT INTO withdrawal_requests(id,practice_account_id,amount,payout_details) VALUES(p_request_id,p_account_id,p_amount,p_details);
 INSERT INTO practice_transfers(id,practice_account_id,kind,amount,balance_after,detail) VALUES(p_request_id,p_account_id,'withdrawal',p_amount,v_after,'Withdrawal requested');
 INSERT INTO account_notifications(practice_account_id,title,body) VALUES(p_account_id, 'Withdrawal requested',
  '$' || to_char(p_amount,'FM999,999,999,990.00') || ' is set aside while your withdrawal is reviewed.');
END; $function$;