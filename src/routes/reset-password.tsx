import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { SiteShell } from '@/components/site/site-shell';
import { AuthCard } from '@/components/site/auth-card';
import { socialImageMeta } from '@/lib/brand';

export const Route = createFileRoute('/reset-password')({
  head: () => ({ meta: [{ title: 'Choose a new password — Fintotac' }, { name: 'description', content: 'Choose a new password for your Fintotac account.' }, { name: 'robots', content: 'noindex' }, { property: 'og:title', content: 'Choose a new password — Fintotac' }, { property: 'og:description', content: 'Choose a new password for your Fintotac account.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, ...socialImageMeta] }),
  component: ResetPasswordPage,
});
function ResetPasswordPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<'checking' | 'ready' | 'invalid'>('checking');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // The emailed link carries type=recovery and opens a short recovery session.
    const fromLink = window.location.hash.includes('type=recovery');
    void supabase.auth.getSession().then(({ data }) => setState(fromLink || data.session ? 'ready' : 'invalid'));
  }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (password.length < 8) { setError('Use a password with at least 8 characters.'); return; }
    setBusy(true);
    const { error: failure } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failure) { setError(failure.message || 'We couldn’t update your password. Please try again.'); return; }
    await navigate({ to: '/dashboard', replace: true });
  };
  return <SiteShell><AuthCard title="Choose a new password" subtitle={state === 'invalid' ? 'This reset link is invalid or has expired.' : 'Enter the new password for your account.'} footer={state === 'invalid' ? <Link to="/forgot-password">Request a new link</Link> : <Link to="/login">Back to log in</Link>}>
    {state === 'ready' && <form className="site-form" onSubmit={e => void submit(e)}>
      <label htmlFor="reset-password">New password</label>
      <input id="reset-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)}/>
      <p className="form-hint">At least 8 characters.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="site-button wide" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
    </form>}
  </AuthCard></SiteShell>;
}
