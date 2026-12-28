import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { SiteShell } from '@/components/site/site-shell';
import { AuthCard } from '@/components/site/auth-card';
import { socialImageMeta } from '@/lib/brand';

export const Route = createFileRoute('/forgot-password')({
  head: () => ({ meta: [{ title: 'Reset your password — Fintotac' }, { name: 'description', content: 'Get a link to choose a new Fintotac password.' }, { name: 'robots', content: 'noindex' }, { property: 'og:title', content: 'Reset your password — Fintotac' }, { property: 'og:description', content: 'Get a link to choose a new Fintotac password.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, ...socialImageMeta] }),
  component: ForgotPasswordPage,
});
function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true);
    const { error: failure } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (failure) setError('We couldn’t send the link. Please try again in a moment.'); else setSent(true);
  };
  return <SiteShell><AuthCard title="Forgot your password?" subtitle={sent ? `If an account exists for ${email}, a reset link is on its way.` : 'Enter your email and we’ll send you a link to choose a new one.'} footer={<><Link to="/login">Back to log in</Link></>}>
    {!sent && <form className="site-form" onSubmit={e => void submit(e)}>
      <label htmlFor="forgot-email">Email</label>
      <input id="forgot-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="site-button wide" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
    </form>}
  </AuthCard></SiteShell>;
}
