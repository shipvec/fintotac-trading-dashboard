import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight, CandlestickChart, ShieldCheck, Star, Wallet, BookOpen, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { TradingTools } from '@/components/site/trading-tools';
import { MarketNews } from '@/components/site/market-news';
import { marketNewsQuery } from '@/lib/market-news';
import { TradingEducation } from '@/components/site/trading-education';
import { SiteShell } from '@/components/site/site-shell';
import { MarketChart } from '@/components/trading/market-chart';
import { formatPrice, formatQuote } from '@/lib/markets';
import { marketQuotesQuery, marketCandlesQuery } from '@/lib/market-data';
import { useMarketFeed, MarketFeedStatus } from '@/components/trading/market-feed-status';
import { useAuthUser } from '@/hooks/use-auth';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'Fintotac — Your edge in the markets' }, { name: 'description', content: 'Explore exchange market charts, learn trading fundamentals and risk management, and trade from a funded account.' }, { property: 'og:title', content: 'Fintotac — Your edge in the markets' }, { property: 'og:description', content: 'Explore interactive market charts, learn trading fundamentals and trade from a funded account.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(marketQuotesQuery), context.queryClient.ensureQueryData(marketCandlesQuery('BTC', '1H')), context.queryClient.ensureQueryData(marketNewsQuery)]); },
  errorComponent: ({ reset }) => <div className="empty-state"><p>The page couldn’t load.</p><button onClick={reset}>Try again</button></div>,
  notFoundComponent: () => <p>Page not found</p>,
  component: HomePage,
});
function HomePage() {
  const { data: user } = useAuthUser();
  const { markets } = useMarketFeed();
  const bitcoin = markets[0]!;
  return <SiteShell>
    <section className="home-hero">
      <div className="home-hero-copy">
        <div className="site-eyebrow"><span/>CHARTS · WATCHLIST · PRACTICE TRADING</div>
        <h1>Your edge in the markets<span>.</span></h1>
        <p>See what’s moving on clear, interactive charts, then practice buying and selling with $100,000 in simulated money.</p>
        <div className="home-hero-actions">
          {user ? <Link to="/dashboard" className="site-button large">Open your dashboard<ArrowRight size={18}/></Link> : <><Link to="/signup" className="site-button large">Create free account<ArrowRight size={18}/></Link><Link to="/login" className="site-button large ghost">Log in</Link></>}
        </div>
        <div className="home-hero-note"><ShieldCheck size={15}/>{'\n'}</div>
      </div>
      <div className="panel home-hero-chart" aria-label="Bitcoin exchange chart">
        <div className="home-chart-head"><div><b>{bitcoin.name}</b><span>{bitcoin.symbol}/USD</span></div><div><strong>${formatQuote(bitcoin.price)}</strong><span className="preview-badge">{bitcoin.available ? 'KRAKEN · USD' : 'PRICE UNAVAILABLE'}</span></div></div>
        <MarketFeedStatus/>
        <MarketChart market={bitcoin} period="1H" style="candles"/>
      </div>
    </section>
    <section className="site-section"><h2 className="section-title">Everything you need to find your feet</h2><p className="section-lead">One dashboard for watching markets and building confidence.</p>
      <div className="feature-grid">
        <article className="site-card"><CandlestickChart size={24}/><h3>Interactive charts</h3><p>Candlesticks or lines, five timeframes, zoom and drag.</p></article>
        <article className="site-card"><Wallet size={24}/><h3>Trading</h3><p>Fund your account, then buy and sell. Your portfolio is saved to your account.</p></article>
        <article className="site-card"><Star size={24}/><h3>Watchlist</h3><p>Keep the assets you follow one click away.</p></article>
        <article className="site-card"><BookOpen size={24}/><h3>Learning hub</h3><p>Short guides to candles, timeframes and risk.</p></article>
      </div>
    </section>
    <section className="site-section"><h2 className="section-title">Markets you can explore</h2><p className="section-lead">Crypto and forex exchange quotes refreshed every 15 seconds. Stock prices are unavailable until a stock-data provider is connected.</p>
      <div className="market-strip">{markets.map((m) => <div key={m.symbol} className="site-card market-tile"><div><span className={`coin small ${m.color}`}>{m.glyph}</span><div><b>{m.symbol}</b><span>{m.name}</span></div></div><div><b>${formatQuote(m.price)}</b><span className={`change ${m.change >= 0 ? 'positive' : 'negative'}`}>{m.change >= 0 ? <ArrowUpRight size={13}/> : <ArrowDownRight size={13}/>}{m.available ? `${Math.abs(m.change).toFixed(2)}% today (UTC)` : 'Unavailable'}</span></div></div>)}</div>
    </section>
    <section className="site-section"><h2 className="section-title">Start in three steps</h2>
      <ol className="steps"><li className="site-card"><span>1</span><h3>Create your account</h3><p>Sign up with your name and email, or continue with Google.</p></li><li className="site-card"><span>2</span><h3>Pick a market</h3><p>Open a chart and get a feel for how the price moves.</p></li><li className="site-card"><span>3</span><h3>Fund and place an order</h3><p>Fund your account, buy or sell, and track your portfolio.</p></li></ol>
    </section>
    <MarketNews/>
    <TradingEducation/>
    <TradingTools/>
    <section className="site-section"><div className="cta-band"><div><Wallet size={26}/><h2>Ready to trade?</h2><p>Open your account and fund it when you are ready. Trading can result in losses.</p></div>{user ? <Link to="/dashboard" className="site-button large">Open your dashboard<ArrowRight size={18}/></Link> : <Link to="/signup" className="site-button large">Sign up free<ArrowRight size={18}/></Link>}</div></section>
  </SiteShell>;
}
