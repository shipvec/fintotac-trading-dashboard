import { getCookie, setResponseHeader } from '@tanstack/react-start/server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
const COOKIE = 'fintotac-practice-v1';
async function hashToken(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}
// A practice account belongs to one signed-in member. A guest account started in this
// browser before sign-in was required is handed to the member the first time they open it.
export async function findPracticeAccount(userId: string) {
  setResponseHeader('Cache-Control', 'private, no-store');
  const own = await supabaseAdmin.from('practice_accounts').select('id,cash').eq('user_id', userId).maybeSingle();
  if (own.error) throw new Error('Your practice account could not be loaded. Try again.');
  if (own.data) return own.data;
  const token = getCookie(COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const claimed = await supabaseAdmin.from('practice_accounts').update({ user_id: userId }).eq('session_hash', await hashToken(token)).is('user_id', null).select('id,cash').maybeSingle();
  if (claimed.error) throw new Error('Your practice account could not be loaded. Try again.');
  return claimed.data;
}
export async function createPracticeAccount(userId: string) {
  const current = await findPracticeAccount(userId);
  if (current) return;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  const { error } = await supabaseAdmin.from('practice_accounts').insert({ user_id: userId, session_hash: await hashToken(token) });
  // 23505: another request already started this member's account.
  if (error && error.code !== '23505') throw new Error('Your practice account could not be started. Try again.');
}
export async function loadPracticeAccount(userId: string) {
  const account = await findPracticeAccount(userId);
  if (!account) return null;
  const [holdings, orders] = await Promise.all([
    supabaseAdmin.from('practice_holdings').select('symbol,quantity').eq('practice_account_id', account.id).gt('quantity', 0).order('symbol'),
    supabaseAdmin.from('practice_orders').select('id,symbol,side,quantity,price,total,created_at').eq('practice_account_id', account.id).order('created_at', { ascending: false }).order('id').limit(10),
  ]);
  if (holdings.error || orders.error) throw new Error('Your practice portfolio could not be loaded. Try again.');
  const [transfers, recentOrders, notifications, unread] = await Promise.all([
    supabaseAdmin.from('practice_transfers').select('id,kind,amount,created_at').eq('practice_account_id', account.id).order('created_at', { ascending: false }).order('id').limit(20),
    supabaseAdmin.from('practice_orders').select('id,symbol,side,quantity,total,created_at').eq('practice_account_id', account.id).order('created_at', { ascending: false }).order('id').limit(20),
    supabaseAdmin.from('account_notifications').select('id,title,body,read_at,created_at').eq('practice_account_id', account.id).order('created_at', { ascending: false }).order('id').limit(20),
    supabaseAdmin.from('account_notifications').select('id', { count: 'exact', head: true }).eq('practice_account_id', account.id).is('read_at', null),
  ]);
  if (transfers.error || recentOrders.error || notifications.error || unread.error) throw new Error('Your account activity could not be loaded. Try again.');
  const transactions = [
    ...transfers.data.map(t => ({ id: t.id, type: t.kind as 'deposit' | 'withdrawal' | 'buy' | 'sell', detail: t.kind === 'deposit' ? 'Account funded' : 'Withdrawal', amount: Number(t.amount), createdAt: t.created_at })),
    ...recentOrders.data.map(o => ({ id: o.id, type: o.side as 'deposit' | 'withdrawal' | 'buy' | 'sell', detail: `${o.side === 'buy' ? 'Bought' : 'Sold'} ${Number(o.quantity)} ${o.symbol}`, amount: Number(o.total), createdAt: o.created_at })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20);
  return { cash: Number(account.cash), holdings: holdings.data.map(h => ({ symbol: h.symbol, quantity: Number(h.quantity) })), orders: orders.data.map(o => ({ ...o, quantity: Number(o.quantity), price: Number(o.price), total: Number(o.total) })), transactions, notifications: notifications.data.map(n => ({ id: n.id, title: n.title, body: n.body, unread: n.read_at === null, createdAt: n.created_at })), unreadNotifications: unread.count ?? 0 };
}
export async function transferFunds(userId: string, transfer: { kind: 'deposit' | 'withdrawal'; amount: number; transferId: string }) {
  const account = await findPracticeAccount(userId);
  if (!account) return { error: 'Start your account before moving funds.' };
  const { error } = await supabaseAdmin.rpc('execute_practice_transfer', { p_account_id: account.id, p_transfer_id: transfer.transferId, p_kind: transfer.kind, p_amount: transfer.amount });
  if (error) {
    if (error.message.includes('Not enough balance')) return { error: 'You can’t withdraw more than your balance.' };
    if (error.message.includes('below minimum')) return { error: 'The amount is below the minimum.' };
    if (error.message.includes('deposit limit')) return { error: 'The amount is above the limit for one top-up.' };
    if (error.message.includes('Balance limit')) return { error: 'That would take your balance over the account limit.' };
    return { error: 'The transfer could not be completed. Please try again.' };
  }
  return { error: null };
}
export async function markNotificationsRead(userId: string) {
  const account = await findPracticeAccount(userId);
  if (!account) return;
  const { error } = await supabaseAdmin.from('account_notifications').update({ read_at: new Date().toISOString() }).eq('practice_account_id', account.id).is('read_at', null);
  if (error) throw new Error('Notifications could not be updated. Try again.');
}
export async function listVendors() {
  setResponseHeader('Cache-Control', 'private, no-store');
  const { data, error } = await supabaseAdmin.from('p2p_vendors').select('id,name,payment_methods,min_amount,max_amount,contact').eq('is_active', true).order('name').order('id').limit(50);
  if (error) throw new Error('Vendors could not be loaded. Try again.');
  return data.map(v => ({ id: v.id, name: v.name, paymentMethods: v.payment_methods, minAmount: Number(v.min_amount), maxAmount: Number(v.max_amount), contact: v.contact }));
}
export async function executeOrder(userId: string, order: { symbol: string; side: 'buy' | 'sell'; quantity: number; orderId: string }, price: number) {
  const account = await findPracticeAccount(userId);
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
