import { useEffect, useRef } from 'react';
import brandMark from '@/assets/fintotac-symbol.png.asset.json';

// Native modal keeps keyboard focus out of the site during the brief reveal.
// Closed server markup fails open if JavaScript is unavailable.
export function SiteIntro() {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!element || preference.matches) return;
    element.showModal();
    document.documentElement.setAttribute('data-site-intro', 'active');
    const close = () => {
      element.close();
      document.documentElement.removeAttribute('data-site-intro');
    };
    const onPreference = () => { if (preference.matches) close(); };
    element.addEventListener('close', close);
    preference.addEventListener('change', onPreference);
    // Independent of assets, market requests and animation events.
    const fallback = window.setTimeout(close, 3200);
    return () => {
      window.clearTimeout(fallback);
      element.removeEventListener('close', close);
      preference.removeEventListener('change', onPreference);
      close();
    };
  }, []);

  return <dialog ref={dialog} className="site-intro" aria-label="Welcome to Fintotac"
    onAnimationEnd={(event) => {
      if (event.target === event.currentTarget && event.animationName === 'intro-depart') dialog.current?.close();
    }}>
    <div className="intro-halo" aria-hidden="true"/>
    <div className="intro-orbit intro-orbit-one" aria-hidden="true"/>
    <div className="intro-orbit intro-orbit-two" aria-hidden="true"/>
    <svg className="intro-market-line" viewBox="0 0 1000 300" fill="none" aria-hidden="true">
      <path d="M0 240H110L160 200L205 220L260 140L320 165L380 120L425 165L485 70L540 110L590 90L640 145L695 55L750 80L820 20L875 50L930 15H1000"/>
    </svg>
    <div className="intro-brand">
      <div className="intro-symbol"><img src={brandMark.url} width={144} height={144} fetchPriority="high" alt=""/></div>
      <p className="intro-wordmark">fintotac<span>.</span></p>
      <p className="intro-tagline">Your edge in the markets.</p>
      <div className="intro-rule" aria-hidden="true"><span/></div>
    </div>
    <span className="intro-caption" aria-hidden="true">A CLEARER PERSPECTIVE</span>
    <button type="button" className="intro-skip" onClick={() => dialog.current?.close()}>Skip intro <span aria-hidden="true">↗</span></button>
  </dialog>;
}