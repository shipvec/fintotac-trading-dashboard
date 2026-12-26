import { z } from 'zod';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { memberSchema, transactionSchema, messageSchema } from './admin';
import type { adjustmentSchema } from './admin';
import type { verificationSchema } from './verification';

export async function loadAdminRecords(section: 'members' | 'transactions' | 'messages', page: number) {
  const { data, error } = await supabaseAdmin.rpc('admin_records', { p_section: section, p_page: page });
  if (error) throw new Error('Admin records could not load. Please try again.');
  const result = z.object({ total: z.number(), rows: z.array(z.unknown()) }).parse(data);
  return {
    total: result.total,
    members: section === 'members' ? z.array(memberSchema).parse(result.rows) : [],
    transactions: section === 'transactions' ? z.array(transactionSchema).parse(result.rows) : [],
    messages: section === 'messages' ? z.array(messageSchema).parse(result.rows) : [],
  };
}
export async function adjustBalance(adminId: string, input: z.infer<typeof adjustmentSchema>) {
  const { data, error } = await supabaseAdmin.rpc('adjust_member_balance', {
    p_account_id: input.accountId, p_admin_id: adminId, p_request_id: input.requestId,
    p_amount: input.amount, p_reason: input.reason,
  });
  if (error) return { error: error.message.includes('Not enough balance') ? 'You can’t remove more than the available balance.' : 'The adjustment could not be saved. Check the member and try again.' };
  return { error: null, applied: data };
}

export async function setVerification(adminId: string, input: z.infer<typeof verificationSchema>) {
  const { error } = await supabaseAdmin.rpc('set_member_verification', { p_user_id: input.userId, p_admin_id: adminId, p_status: input.status });
  if (error) return { error: 'The verification status could not be saved. Try again.' };
  return { error: null };
}
