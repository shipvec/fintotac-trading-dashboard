import { useRef, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Menu, X, ShieldCheck } from 'lucide-react';
import { useMember, useSignOut } from '@/hooks/use-auth';
import brandMark from '@/assets/fintotac-symbol.png.asset.json';
import { SiteMotion } from './site-motion';

function Brand() {
  return <Link to="/" className="site-brand" aria-label="Fintotac home"><img src={brandMark.url} alt="" width={36} height={36}/><span>fintotac<span className="brand-period">.</span></span></Link>;
}
export function SiteShell({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const { user, name, isPending } = useMember();
  const signOut = useSignOut();
  const close = () => setOpen(false);
  return <div className="site" ref={scope}>
    <SiteMotion scope={scope}/>
    <header className="site-header">
      <div className="site-header-inner">
        <Brand/>
        <nav className={`site-nav ${open ? 'open' : ''}`} aria-label="Main navigation">
          <Link to="/" onClick={close} activeOptions={{ exact: true }} activeProps={{ className: 'active' }}>Home</Link>
          <Link to="/about" onClick={close} activeProps={{ className: 'active' }}>About</Link>
          <Link to="/contact" onClick={close} activeProps={{ className: 'active' }}>Contact</Link>
          <div className="site-auth" data-testid="site-auth">
            {isPending ? null : user ? <>
              <span className="site-greeting">Hi, {name}</span>
              <Link to="/dashboard" onClick={close} className="site-button">Dashboard</Link>
              <button type="button" className="site-link-button" onClick={() => { close(); void signOut(); }}>Log out</button>
            </> : <>
              <Link to="/login" onClick={close} className="site-link-button">Log in</Link>
              <Link to="/signup" onClick={close} className="site-button">Sign up</Link>
            </>}
          </div>
        </nav>
        <button type="button" className="site-menu-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={22}/> : <Menu size={22}/>}</button>
      </div>
    </header>
    <main className="site-main">{children}</main>
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div><Brand/><p>A clearer view of the markets, and one place to trade them.</p></div>
        <nav aria-label="Footer navigation"><Link to="/">Home</Link><Link to="/about">About</Link><Link to="/contact">Contact</Link><Link to="/login">Log in</Link><Link to="/signup">Sign up</Link></nav>
      </div>
      <div className="site-footer-note"><span>© 2026 Fintotac</span><span><ShieldCheck size={14}/>Exchange quotes. Trading can result in losses. Not financial advice.</span></div>
    </footer>
  </div>;
}
