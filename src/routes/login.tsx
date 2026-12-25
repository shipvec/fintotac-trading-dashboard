import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { SiteShell } from '@/components/site/site-shell';
import { AuthCard, SocialButtons, useGoToDashboardWhenSignedIn } from '@/components/site/auth-card';

export const Route = createFileRoute('/login')({
  head: () => ({ meta: [{ title: 'Log in — Fintotac' }, { name: 'description', content: 'Log in to Fintotac to open your trading dashboard and practice portfolio.' }, { property: 'og:title', content: 'Log in — Fintotac' }, { property: 'og:description', content: 'Log in to open your trading dashboard and practice portfolio.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: LoginPage,
});
function LoginPage() {
  useGoToDashboardWhenSignedIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true);
    const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (failure) setError(failure.message.toLowerCase().includes('confirm') ? 'Please confirm your email first. Check your inbox for the link.' : 'Wrong email or password.');
  };
  return <SiteShell><AuthCard title="Welcome back" subtitle="Log in to open your dashboard." footer={<>New to Fintotac? <Link to="/signup">Create an account</Link></>}>
    <SocialButtons/>
    <form className="site-form" onSubmit={e => void submit(e)}>
      <label htmlFor="login-email">Email</label>
      <input id="login-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/>
      <div className="label-row"><label htmlFor="login-password">Password</label><Link to="/forgot-password">Forgot password?</Link></div>
      <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}/>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="site-button wide" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
    </form>
  </AuthCard></SiteShell>;
}
