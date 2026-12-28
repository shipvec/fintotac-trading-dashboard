import { useEffect, useRef, type RefObject } from 'react';
import { useLocation } from '@tanstack/react-router';

// Enhance already-visible server content; no loading gate or animation library.
export function SiteMotion({ scope }: { scope: RefObject<HTMLDivElement | null> }) {
  const progress = useRef<HTMLDivElement>(null);
  const pathname = useLocation({ select: (location) => location.pathname });

  useEffect(() => {
    const root = scope.current;
    if (!root) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const targets = new Set<HTMLElement>();
    let frame = 0;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute('data-reveal', 'visible');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });

    const scan = () => {
      if (preference.matches) return;
      root.querySelectorAll<HTMLElement>(
        '.site-section > .section-title, .site-section > .section-lead, .site-section > .section-kicker, .site-card, .contact-points > article, .site-footer-inner > div, .site-footer-inner > nav',
      ).forEach((element) => {
        if (targets.has(element)) return;
        targets.add(element);
        // Restored scroll positions and the first screen never get hidden.
        const rect = element.getBoundingClientRect();
        if (rect.top < window.innerHeight - 24) return;
        const siblings = Array.from(element.parentElement?.children ?? []);
        element.style.setProperty('--reveal-delay', `${Math.min(siblings.indexOf(element), 4) * 65}ms`);
        element.setAttribute('data-reveal', 'pending');
        observer.observe(element);
      });
    };
    const update = () => {
      frame = 0;
      const height = document.documentElement.scrollHeight - window.innerHeight;
      const value = height > 0 ? Math.min(1, Math.max(0, window.scrollY / height)) : 0;
      if (progress.current) progress.current.style.transform = `scaleX(${value})`;
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    const showAll = () => {
      if (preference.matches) {
        observer.disconnect();
        targets.forEach((target) => target.removeAttribute('data-reveal'));
      } else scan();
    };
    // News and other asynchronously rendered cards receive the same treatment.
    const additions = new MutationObserver(() => { scan(); schedule(); });
    additions.observe(root, { childList: true, subtree: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    preference.addEventListener('change', showAll);
    scan();
    update();
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      additions.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      preference.removeEventListener('change', showAll);
      targets.forEach((target) => { target.removeAttribute('data-reveal'); target.style.removeProperty('--reveal-delay'); });
    };
  }, [pathname, scope]);

  return <div ref={progress} className="site-scroll-progress" aria-hidden="true" data-testid="scroll-progress"/>;
}