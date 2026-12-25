import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { SiteShell } from '@/components/site/site-shell';
import { AuthCard, SocialButtons, useGoToDashboardWhenSignedIn } from '@/components/site/auth-card';

export const Route = createFileRoute('/signup')({
  head: () => ({ meta: [{ title: 'Sign up — Fintotac' }, { name: 'description', content: 'Create your free Fintotac account and start practicing with $100,000 in simulated money.' }, { property: 'og:title', content: 'Sign up — Fintotac' }, { property: 'og:description', content: 'Create your free account and practice trading with simulated money.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: SignupPage,
});
function SignupPage() {
  useGoToDashboardWhenSignedIn();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (!name.trim()) { setError('Enter your name.'); return; }
    if (password.length < 8) { setError('Use a password with at least 8 characters.'); return; }
    setBusy(true);
    const { data, error: failure } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/login`, data: { display_name: name.trim().slice(0, 80) } } });
    setBusy(false);
    if (failure) { setError(failure.message || 'We couldn’t create your account. Please try again.'); return; }
    // With email confirmation on, there is no session until the link in the email is clicked.
    if (!data.session) setSent(true);
  };
  if (sent) return <SiteShell><AuthCard title="Check your email" subtitle={`We sent a confirmation link to ${email}. Open it to finish creating your account.`} footer={<>Already confirmed? <Link to="/login">Log in</Link></>}><div className="auth-sent"><MailCheck size={34}/></div></AuthCard></SiteShell>;
  return <SiteShell><AuthCard title="Create your account" subtitle="Practice trading with $100,000 in simulated money." footer={<>Already have an account? <Link to="/login">Log in</Link></>}>
    <SocialButtons/>
    <form className="site-form" onSubmit={e => void submit(e)}>
      <label htmlFor="signup-name">Name</label>
      <input id="signup-name" autoComplete="name" required maxLength={80} value={name} onChange={e => setName(e.target.value)}/>
      <label htmlFor="signup-email">Email</label>
      <input id="signup-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/>
      <label htmlFor="signup-password">Password</label>
      <input id="signup-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)}/>
      <p className="form-hint">At least 8 characters.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="site-button wide" disabled={busy}>{busy ? 'Creating account…' : 'Sign up'}</button>
    </form>
  </AuthCard></SiteShell>;
}
