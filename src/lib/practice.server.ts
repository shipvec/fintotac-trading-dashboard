import { getCookie, setCookie, setResponseHeader } from '@tanstack/react-start/server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
const COOKIE = 'fintotac-practice-v1';
async function hashToken(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}
export async function findPracticeAccount() {
  setResponseHeader('Cache-Control', 'private, no-store');
  const token = getCookie(COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const { data, error } = await supabaseAdmin.from('practice_accounts').select('id,cash').eq('session_hash', await hashToken(token)).maybeSingle();
  if (error) throw new Error('Your practice account could not be loaded. Try again.');
  return data;
}
export async function createPracticeAccount() {
  const current = await findPracticeAccount();
  if (current) return;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  const { error } = await supabaseAdmin.from('practice_accounts').insert({ session_hash: await hashToken(token) });
  if (error) throw new Error('Your practice account could not be started. Try again.');
  setCookie(COOKIE, token, { httpOnly: true, secure: true, sameSite: 'none', partitioned: true, maxAge: 60 * 60 * 24 * 365, path: '/' });
}
export async function loadPracticeAccount() {
  const account = await findPracticeAccount();
  if (!account) return null;
  const [holdings, orders] = await Promise.all([
    supabaseAdmin.from('practice_holdings').select('symbol,quantity').eq('practice_account_id', account.id).gt('quantity', 0).order('symbol'),
    supabaseAdmin.from('practice_orders').select('id,symbol,side,quantity,price,total,created_at').eq('practice_account_id', account.id).order('created_at', { ascending: false }).order('id').limit(10),
  ]);
  if (holdings.error || orders.error) throw new Error('Your practice portfolio could not be loaded. Try again.');
  return { cash: Number(account.cash), holdings: holdings.data.map(h => ({ symbol: h.symbol, quantity: Number(h.quantity) })), orders: orders.data.map(o => ({ ...o, quantity: Number(o.quantity), price: Number(o.price), total: Number(o.total) })) };
}
export async function executeOrder(order: { symbol: string; side: 'buy' | 'sell'; quantity: number; orderId: string }, price: number) {
  const account = await findPracticeAccount();
  if (!account) return { error: 'Start your practice account before placing an order.' };
  const { error } = await supabaseAdmin.rpc('execute_practice_order', { p_account_id: account.id, p_order_id: order.orderId, p_symbol: order.symbol, p_side: order.side, p_quantity: order.quantity, p_price: price });
  if (error) {
    if (error.message.includes('Not enough simulated cash')) return { error: 'Not enough simulated cash.' };
    if (error.message.includes('Not enough units')) return { error: 'Not enough units to sell.' };
    if (error.message.includes('at least')) return { error: 'Order must be at least $0.01.' };
    return { error: 'The practice order could not be placed. Please try again.' };
  }
  return { error: null };
}
