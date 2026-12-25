import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
import { Button } from '@/components/ui/button';
import { lovable } from '@/integrations/lovable/index';
import { useAuthUser } from '@/hooks/use-auth';

// Sends a member who is (or has just become) signed in on to the dashboard.
export function useGoToDashboardWhenSignedIn() {
  const { data: user } = useAuthUser();
  const navigate = useNavigate();
  useEffect(() => { if (user) void navigate({ to: '/dashboard', replace: true }); }, [user, navigate]);
}
export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return <section className="auth-page"><div className="auth-card"><h1>{title}</h1><p className="auth-subtitle">{subtitle}</p>{children}{footer && <p className="auth-footer">{footer}</p>}</div></section>;
}
export function SocialButtons() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signIn = async (provider: 'google' | 'lovable') => {
    setError(''); setBusy(true);
    // Returns to the public login page, which forwards to the dashboard once the session exists.
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/login` });
    setBusy(false);
    if (result.error) setError('That sign-in didn’t complete. Please try again.');
  };
  return <div className="social-buttons">
    <Button type="button" variant="outline" className="social-button google-button" disabled={busy} onClick={() => void signIn('google')}>
      <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
      Continue with Google
    </Button>
    <Button type="button" variant="outline" className="social-button" disabled={busy} onClick={() => void signIn('lovable')}>
      <LovableMark/>
      Continue with Lovable
    </Button>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="auth-divider"><span>or use your email</span></div>
  </div>;
}
