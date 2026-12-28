import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight, CandlestickChart, Eye, GraduationCap, ShieldCheck, Wallet, X, Check } from 'lucide-react';
import { SiteShell } from '@/components/site/site-shell';
import { socialImageMeta } from '@/lib/brand';

export const Route = createFileRoute('/about')({
  head: () => ({ meta: [{ title: 'About — Fintotac' }, { name: 'description', content: 'Fintotac is a place to explore market charts, learn how trading works, and buy and sell from a funded account.' }, { property: 'og:title', content: 'About — Fintotac' }, { property: 'og:description', content: 'Explore market charts, learn how trading works, and trade from a funded account.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, ...socialImageMeta] }),
  component: AboutPage,
});
function AboutPage() {
  return <SiteShell>
    <section className="page-hero"><div className="site-eyebrow"><span/>ABOUT FINTOTAC</div><h1>Understand the markets before you trade them<span>.</span></h1><p>Fintotac is a place to explore market charts, learn how trading works, and buy and sell from your own funded account.</p></section>
    <section className="site-section about-story">
      <div><h2>Why Fintotac exists</h2><p>Trading looks simple until real money is on the line. Charts feel like noise, and one rushed decision can be expensive.</p><p>Fintotac gives you room to get comfortable first: read charts at your own pace, follow the assets you care about, and trade only when you are ready, with money you can afford to lose.</p></div>
      <div className="site-card about-facts">
        <h3>What Fintotac is</h3>
        <ul><li><Check size={16}/>Exchange charts for crypto and forex; stock data awaits connection</li><li><Check size={16}/>An account you fund through a P2P vendor</li><li><Check size={16}/>A portfolio and order history saved to your account</li></ul>
        <h3>What it isn’t</h3>
        <ul className="not"><li><X size={16}/>An exchange — orders are filled by Fintotac at the quoted price, not sent to a market</li><li><X size={16}/>Tick-by-tick trading — exchange quotes refresh every 15 seconds</li><li><X size={16}/>Financial advice</li></ul>
      </div>
    </section>
    <section className="site-section"><h2 className="section-title">What we care about</h2>
      <div className="feature-grid">
        <article className="site-card"><Eye size={24}/><h3>Clarity</h3><p>One clean dashboard instead of a wall of numbers.</p></article>
        <article className="site-card"><GraduationCap size={24}/><h3>Learning by doing</h3><p>Place practice orders and watch your portfolio respond.</p></article>
        <article className="site-card"><ShieldCheck size={24}/><h3>Honesty</h3><p>Price sources, unavailable data and simulated money are clearly labeled.</p></article>
        <article className="site-card"><CandlestickChart size={24}/><h3>Good tools</h3><p>Candlestick and line charts, timeframes and zoom.</p></article>
      </div>
    </section>
    <section className="site-section"><div className="cta-band"><div><Wallet size={26}/><h2>Open your Fintotac account</h2><p>Sign up, fund your account and place your first order. Trading can result in losses.</p></div><Link to="/signup" className="site-button large">Create your account<ArrowRight size={18}/></Link></div></section>
  </SiteShell>;
}
