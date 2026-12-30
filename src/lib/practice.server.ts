import { getCookie, setResponseHeader } from '@tanstack/react-start/server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { toVerificationStatus } from './verification';
import { signVendorPictures } from './vendor-pictures.server';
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
  if (own.error) throw new Error('Your account could not be loaded. Try again.');
  if (own.data) return own.data;
  const token = getCookie(COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const claimed = await supabaseAdmin.from('practice_accounts').update({ user_id: userId }).eq('session_hash', await hashToken(token)).is('user_id', null).select('id,cash').maybeSingle();
  if (claimed.error) throw new Error('Your account could not be loaded. Try again.');
  return claimed.data;
}
export async function createPracticeAccount(userId: string) {
  const current = await findPracticeAccount(userId);
  if (current) return;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  const { error } = await supabaseAdmin.from('practice_accounts').insert({ user_id: userId, session_hash: await hashToken(token) });
  // 23505: another request already started this member's account.
  if (error && error.code !== '23505') throw new Error('Your account could not be opened. Try again.');
}
export async function loadPracticeAccount(userId: string) {
  const account = await findPracticeAccount(userId);
  if (!account) return null;
  const [holdings, orders] = await Promise.all([
    supabaseAdmin.from('practice_holdings').select('symbol,quantity').eq('practice_account_id', account.id).gt('quantity', 0).order('symbol'),
    supabaseAdmin.from('practice_orders').select('id,symbol,side,quantity,price,total,created_at').eq('practice_account_id', account.id).order('created_at', { ascending: false }).order('id').limit(10),
  ]);
  if (holdings.error || orders.error) throw new Error('Your portfolio could not be loaded. Try again.');
  const [pendingFunding, pendingWithdrawals] = await Promise.all([
    supabaseAdmin.from('funding_requests').select('id,amount,method,created_at').eq('practice_account_id', account.id).in('method', ['p2p', 'crypto']).eq('status', 'pending').order('created_at', { ascending: false }).limit(10),
    supabaseAdmin.from('withdrawal_requests').select('id,amount,created_at').eq('practice_account_id', account.id).eq('status', 'pending').order('created_at', { ascending: false }).limit(10),
  ]);
  if (pendingFunding.error || pendingWithdrawals.error) throw new Error('Your account activity could not be loaded. Try again.');
  const pending = [
    ...pendingFunding.data.map(f => ({ id: f.id, kind: 'funding' as 'funding' | 'withdrawal', method: f.method, amount: Number(f.amount), createdAt: f.created_at })),
    ...pendingWithdrawals.data.map(w => ({ id: w.id, kind: 'withdrawal' as 'funding' | 'withdrawal', method: '', amount: Number(w.amount), createdAt: w.created_at })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const [transfers, recentOrders, notifications, unread] = await Promise.all([
    supabaseAdmin.from('practice_transfers').select('id,kind,amount,detail,created_at').eq('practice_account_id', account.id).order('created_at', { ascending: false }).order('id').limit(20),
    supabaseAdmin.from('practice_orders').select('id,symbol,side,quantity,total,created_at').eq('practice_account_id', account.id).order('created_at', { ascending: false }).order('id').limit(20),
    supabaseAdmin.from('account_notifications').select('id,title,body,read_at,created_at').eq('practice_account_id', account.id).order('created_at', { ascending: false }).order('id').limit(20),
    supabaseAdmin.from('account_notifications').select('id', { count: 'exact', head: true }).eq('practice_account_id', account.id).is('read_at', null),
  ]);
  if (transfers.error || recentOrders.error || notifications.error || unread.error) throw new Error('Your account activity could not be loaded. Try again.');
  const directionTrades = await supabaseAdmin.from('direction_trades').select('id,symbol,direction,stake,payout,status,opened_at,settled_at,payout_approved_at').eq('practice_account_id', account.id).order('opened_at', { ascending: false }).order('id').limit(20);
  if (directionTrades.error) throw new Error('Your account activity could not be loaded. Try again.');
  // Each High/Low row is one change to the available balance: the stake leaving, a stake coming back, or approved winnings.
  const directionMoves = directionTrades.data.flatMap(d => {
    const name = `${d.symbol} ${d.direction === 'high' ? 'High' : 'Low'}`;
    const back = d.status === 'won' ? d.payout_approved_at : d.status === 'refunded' || d.status === 'rejected' ? d.settled_at : null;
    return [
      { id: `${d.id}-stake`, type: 'buy' as 'deposit' | 'withdrawal' | 'buy' | 'sell', detail: `High/Low trade: ${name}`, amount: Number(d.stake), createdAt: d.opened_at },
      ...(back ? [{ id: `${d.id}-back`, type: 'deposit' as 'deposit' | 'withdrawal' | 'buy' | 'sell', detail: d.status === 'won' ? `High/Low winnings: ${name}` : `High/Low stake returned: ${name}`, amount: Number(d.payout), createdAt: back }] : []),
    ];
  });
  const transactions = [
    ...transfers.data.map(t => ({ id: t.id, type: t.kind as 'deposit' | 'withdrawal' | 'buy' | 'sell', detail: t.detail ?? (t.kind === 'deposit' ? 'Account funded' : 'Withdrawal'), amount: Number(t.amount), createdAt: t.created_at })),
    ...recentOrders.data.map(o => ({ id: o.id, type: o.side as 'deposit' | 'withdrawal' | 'buy' | 'sell', detail: `${o.side === 'buy' ? 'Bought' : 'Sold'} ${Number(o.quantity)} ${o.symbol}`, amount: Number(o.total), createdAt: o.created_at })),
    ...directionMoves,
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20);
  return { fundingLimits: await loadFundingLimits(), cash: Number(account.cash), holdings: holdings.data.map(h => ({ symbol: h.symbol, quantity: Number(h.quantity) })), orders: orders.data.map(o => ({ ...o, quantity: Number(o.quantity), price: Number(o.price), total: Number(o.total) })), transactions, pending, notifications: notifications.data.map(n => ({ id: n.id, title: n.title, body: n.body, unread: n.read_at === null, createdAt: n.created_at })), unreadNotifications: unread.count ?? 0 };
}
export async function markNotificationsRead(userId: string) {
  const account = await findPracticeAccount(userId);
  if (!account) return;
  const { error } = await supabaseAdmin.from('account_notifications').update({ read_at: new Date().toISOString() }).eq('practice_account_id', account.id).is('read_at', null);
  if (error) throw new Error('Notifications could not be updated. Try again.');
}
export async function listVendors() {
  setResponseHeader('Cache-Control', 'private, no-store');
  const { data, error } = await supabaseAdmin.from('p2p_vendors').select('id,name,payment_methods,min_amount,max_amount,contact,picture_path').eq('is_active', true).order('name').order('id').limit(50);
  if (error) throw new Error('Vendors could not be loaded. Try again.');
  const pictured = await signVendorPictures(data);
  return pictured.map(v => ({ id: v.id, name: v.name, paymentMethods: v.payment_methods, minAmount: Number(v.min_amount), maxAmount: Number(v.max_amount), contact: v.contact, pictureUrl: v.pictureUrl }));
}
export async function executeOrder(userId: string, order: { symbol: string; side: 'buy' | 'sell'; quantity: number; orderId: string }, price: number) {
  const account = await findPracticeAccount(userId);
  if (!account) return { error: 'Open your account before placing an order.' };
  const { error } = await supabaseAdmin.rpc('execute_practice_order', { p_account_id: account.id, p_order_id: order.orderId, p_symbol: order.symbol, p_side: order.side, p_quantity: order.quantity, p_price: price });
  if (error) {
    if (error.message.includes('Not enough simulated cash')) return { error: 'Not enough balance.' };
    if (error.message.includes('Not enough units')) return { error: 'Not enough units to sell.' };
    if (error.message.includes('at least')) return { error: 'Order must be at least $0.01.' };
    return { error: 'The order could not be placed. Please try again.' };
  }
  return { error: null };
}
export async function loadVerification(userId: string) {
  setResponseHeader('Cache-Control', 'private, no-store');
  const { data, error } = await supabaseAdmin.from('member_verifications').select('status').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Your verification status could not be loaded. Try again.');
  return { status: toVerificationStatus(data?.status) };
}
// The admin-set smallest and largest amount for one deposit.
export async function loadFundingLimits() {
  const { data, error } = await supabaseAdmin.from('funding_settings').select('min_amount,max_amount').eq('id', true).single();
  if (error) throw new Error('The funding limits could not be loaded. Try again.');
  return { min: Number(data.min_amount), max: Number(data.max_amount) };
}
