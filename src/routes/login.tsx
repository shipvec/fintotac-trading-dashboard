import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { SiteShell } from '@/components/site/site-shell';
import { AuthCard, SocialButtons, useGoToDashboardWhenSignedIn } from '@/components/site/auth-card';
import { socialImageMeta } from '@/lib/brand';

export const Route = createFileRoute('/login')({
  head: () => ({ meta: [{ title: 'Log in — Fintotac' }, { name: 'description', content: 'Log in to Fintotac to open your trading dashboard and account.' }, { property: 'og:title', content: 'Log in — Fintotac' }, { property: 'og:description', content: 'Log in to open your trading dashboard and account.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, ...socialImageMeta] }),
  component: LoginPage,
});
function LoginPage() {
  useGoToDashboardWhenSignedIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setNeedsConfirmation(false); setBusy(true);
    const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (failure) { const unconfirmed = failure.code === 'email_not_confirmed'; setNeedsConfirmation(unconfirmed); setError(unconfirmed ? 'This account was created before email confirmation was turned off. Use your original confirmation link, or try signing up again with the same email.' : 'Wrong email or password.'); }
  };
  return <SiteShell><AuthCard title="Welcome back" subtitle="Log in to open your dashboard." footer={<>New to Fintotac? <Link to="/signup">Create an account</Link></>}>
    <SocialButtons/>
    <form className="site-form" onSubmit={e => void submit(e)}>
      <label htmlFor="login-email">Email</label>
      <input id="login-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/>
      <div className="label-row"><label htmlFor="login-password">Password</label><Link to="/forgot-password">Forgot password?</Link></div>
      <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}/>
      {error && <p className="form-error" role="alert">{error}</p>}{needsConfirmation && <Link to="/signup" className="education-link">Return to sign up</Link>}
      <button className="site-button wide" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
    </form>
  </AuthCard></SiteShell>;
}
