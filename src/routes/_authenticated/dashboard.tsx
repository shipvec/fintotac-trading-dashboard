import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AccountPanel, NotificationList, PaymentTestModeBanner, verificationQuery } from '@/components/trading/account-panel';
import { markNotificationsRead } from '@/lib/practice.functions';
import { practiceQuery } from '@/components/trading/practice-panel';
import { DirectionPanel } from '@/components/trading/direction-panel';
import { LayoutDashboard, ChartNoAxesCombined, Star, BookOpen, ArrowUpRight, ArrowDownRight, ChevronDown, ChevronRight, Search, Bell, SlidersHorizontal, Maximize2, CircleHelp, ArrowRight, Globe2, X, CandlestickChart, ChartLine, Menu, Activity, ShieldCheck, Landmark, Users } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { formatPrice, formatQuote } from '@/lib/markets';
import { marketQuotesQuery } from '@/lib/market-data';
import { useMarketFeed, MarketFeedStatus } from '@/components/trading/market-feed-status';
import type { Market } from '@/lib/markets';
import { MarketChart, Sparkline } from '@/components/trading/market-chart';
import { useMember, useSignOut } from '@/hooks/use-auth';
import brandMark from '@/assets/fintotac-symbol.png.asset.json';
import { socialImageMeta } from '@/lib/brand';

type SearchState = { asset?: string; period?: string; category?: string; q?: string; chart?: string; funded?: string };
export const Route = createFileRoute('/_authenticated/dashboard')({
  validateSearch: (s: Record<string, unknown>): SearchState => ({ ...(typeof s['asset'] === 'string' ? { asset: s['asset'] } : {}), ...(typeof s['period'] === 'string' ? { period: s['period'] } : {}), ...(typeof s['category'] === 'string' ? { category: s['category'] } : {}), ...(typeof s['q'] === 'string' ? { q: s['q'] } : {}), ...(typeof s['chart'] === 'string' ? { chart: s['chart'] } : {}), ...(typeof s['funded'] === 'string' ? { funded: s['funded'] } : {}) }),
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(practiceQuery), context.queryClient.ensureQueryData(verificationQuery), context.queryClient.ensureQueryData(marketQuotesQuery)]); },
  head: () => ({ meta: [{ title: 'Dashboard — Fintotac' }, { name: 'description', content: 'Your Fintotac dashboard: interactive charts, your watchlist, and funding, withdrawals and trading.' }, { name: 'robots', content: 'noindex' }, { property: 'og:title', content: 'Dashboard — Fintotac' }, { property: 'og:description', content: 'Interactive charts, your watchlist, your account and trading.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, ...socialImageMeta] }),
  errorComponent: ({ reset }) => <div className="empty-state"><h1>Your workspace couldn’t load</h1><p>Check your connection and try again.</p><button onClick={reset}>Try again</button></div>,
  notFoundComponent: () => <div className="empty-state"><h1>Market page not found</h1><Link to="/dashboard">Return to overview</Link></div>,
  component: Dashboard,
});
function Coin({ market, small = false }: { market: Market; small?: boolean }) { return <span className={`coin ${market.color} ${small ? 'small' : ''}`}>{market.glyph}</span>; }
function Change({ value }: { value: number }) { if (!Number.isFinite(value)) return <span>—</span>; return <span className={`change ${value >= 0 ? 'positive' : 'negative'}`}>{value >= 0 ? <ArrowUpRight size={13}/> : <ArrowDownRight size={13}/>} {Math.abs(value).toFixed(2)}%</span>; }
function Dashboard() {
  const { markets } = useMarketFeed();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const market = markets.find(m => m.symbol === search.asset) ?? markets[0]!;
  const period = ['15m', '1H', '4H', '1D', '1W'].includes(search.period ?? '') ? search.period! : '1H';
  const category = ['All assets', 'Crypto', 'Forex'].includes(search.category ?? '') ? search.category! : 'All assets';
  const chartStyle = search.chart === 'candles' ? 'candles' : 'line';
  const [dialog, setDialog] = useState<'learn' | 'notifications' | 'chart' | 'help' | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const { name } = useMember();
  const signOut = useSignOut();
  const queryClient = useQueryClient();
  const { data: account } = useSuspenseQuery(practiceQuery);
  const unread = account?.unreadNotifications ?? 0;
  const markRead = useServerFn(markNotificationsRead);
  const markReadMutation = useMutation({ mutationFn: markRead, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['practice-account'] }) });
  const openNotifications = () => { setDialog('notifications'); setMobileNav(false); if (unread > 0) markReadMutation.mutate({}); };
  const initials = name.split(/\s+/).map(part => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'FT';
  const update = (values: Partial<SearchState>) => void navigate({ to: '/dashboard', search: prev => ({ ...prev, ...values }), replace: true, resetScroll: false });
  const filtered = markets.filter(m => (category === 'All assets' || m.category === category) && `${m.symbol} ${m.name}`.toLowerCase().includes((search.q ?? '').toLowerCase()));
  const scrollTo = (id: string) => { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); setMobileNav(false); };
  return <div className="app-layout">
    {mobileNav && <button className="nav-backdrop" aria-label="Close navigation" onClick={() => setMobileNav(false)}/>}
    <aside className={`sidebar ${mobileNav ? 'mobile-open' : ''}`}>
      <Link to="/" className="brand" aria-label="Fintotac home"><img src={brandMark.url} alt="" width={32} height={32}/><span>fintotac<span className="brand-period">.</span></span></Link>
      <div className="sidebar-section-label">WORKSPACE</div>
      <nav aria-label="Main navigation">
        <Link to="/dashboard" search={search} className="nav-item active"><LayoutDashboard size={19}/>Overview<span className="active-dot"/></Link>
        <button className="nav-item" onClick={() => scrollTo('account')}><Landmark size={19}/>Account</button>
        <Link to="/p2p-funding" className="nav-item"><Users size={19}/>P2P funding</Link>
        <button className="nav-item" onClick={() => scrollTo('markets')}><ChartNoAxesCombined size={19}/>Markets</button>
        <button className="nav-item" onClick={() => scrollTo('watchlist')}><Star size={19}/>Watchlist<span className="nav-count">4</span></button>
        <button className="nav-item" onClick={() => scrollTo('high-low')}><ArrowUpRight size={19}/>High / Low</button>
        <button className="nav-item" onClick={() => setDialog('learn')}><BookOpen size={19}/>Learning hub<ArrowUpRight size={14} className="nav-tail"/></button>
      </nav>
      <div className="sidebar-bottom"><div className="sidebar-tip"><div className="tip-icon"><Activity size={21}/></div><h3>A little clarity.<br/>A bigger edge.</h3><p>Get to know the markets,<br/>one chart at a time.</p><button onClick={() => setDialog('learn')}>Explore the basics <ArrowRight size={14}/></button></div><button className="nav-item help" onClick={() => setDialog('help')}><CircleHelp size={18}/>Help & resources<ArrowUpRight size={14} className="nav-tail"/></button><div className="sidebar-version"><span className="status-dot"/>Market explorer<span>v1.0</span></div></div>
    </aside>
    <div className="main-area">
      <PaymentTestModeBanner/>
      <header className="topbar"><div className="breadcrumb"><button className="mobile-toggle" aria-label={mobileNav ? 'Close navigation menu' : 'Open navigation'} aria-expanded={mobileNav} onClick={() => setMobileNav(!mobileNav)}>{mobileNav ? <X size={20}/> : <Menu size={20}/>}</button><span>Workspace</span><ChevronRight size={13}/><b>Overview</b></div><div className="topbar-actions"><label className="global-search"><Search size={16}/><input aria-label="Search markets" placeholder="Search markets..." value={search.q ?? ''} onChange={e => update({ q: e.target.value })}/><kbd>⌘ K</kbd></label><button className="notification-button" aria-label="Notifications" onClick={openNotifications}><Bell size={19}/>{unread > 0 && <i/>}</button><div className="header-divider"/><DropdownMenu><DropdownMenuTrigger asChild><button className="profile-button"><span className="avatar">{initials}</span><span>{name}<small>Trading account</small></span><ChevronDown size={14}/></button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => setDialog('help')}>About Fintotac</DropdownMenuItem><DropdownMenuItem onSelect={() => setDialog('learn')}>Learning resources</DropdownMenuItem><DropdownMenuItem asChild><Link to="/admin">Admin</Link></DropdownMenuItem><DropdownMenuItem asChild><Link to="/">Fintotac home</Link></DropdownMenuItem><DropdownMenuItem onSelect={() => void signOut()}>Log out</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div></header>
      <main>
        <section className="welcome"><div><div className="eyebrow"><span/>WELCOME BACK, {name.toUpperCase()}</div><h1>Your edge in the markets<span>.</span></h1><p>A clearer view of what’s moving. All in one place.</p></div><button className="primary-button" onClick={() => scrollTo('markets')}>Explore markets<ArrowUpRight size={17}/></button></section>
        <MarketFeedStatus/>
        <AccountPanel onOpenNotifications={openNotifications} justFunded={Boolean(search.funded)}/>
        <section className="summary-grid" aria-label="Market summary">
          <div className="summary-card"><div className="summary-label">Price source<Globe2 size={16}/></div><div className="summary-value">Kraken</div><div className="summary-bottom">Exchange-specific USD quotes</div></div>
          <div className="summary-card"><div className="summary-label">Available quotes<ChartNoAxesCombined size={16}/></div><div className="summary-value">{markets.filter(m => m.available).length}<span> / {markets.length}</span></div><div className="summary-bottom">Crypto and forex markets</div></div>
          <div className="summary-card"><div className="summary-label">Update interval<Activity size={16}/></div><div className="summary-value">15<span>seconds</span></div><div className="summary-bottom">Daily change measured from midnight UTC</div></div>
        </section>
        <div className="chart-watch-grid">
          <section className={`panel chart-panel ${chartStyle === 'line' ? 'line-chart-panel' : ''}`} aria-label="Market chart" id="top-chart"><div className="panel-heading"><div className="asset-heading"><Coin market={market}/><div><DropdownMenu><DropdownMenuTrigger asChild><button className="asset-picker">{market.name}<span>{market.symbol}/USD</span><ChevronDown size={14}/></button></DropdownMenuTrigger><DropdownMenuContent align="start">{markets.map(m => <DropdownMenuItem key={m.symbol} onSelect={() => update({ asset: m.symbol })}>{m.name} · {m.symbol}/USD</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu><span className="asset-subtitle">{market.category === 'Forex' ? 'Foreign exchange' : 'Cryptocurrency'}</span></div></div><button className="icon-button" aria-label="Expand chart" onClick={() => setDialog('chart')}><Maximize2 size={16}/></button></div>
            <div className="chart-price"><strong>${formatQuote(market.price)}</strong><Change value={market.available ? market.change : NaN}/><span>Today (UTC)</span></div><div className="price-details"><span>24h high <b>${formatQuote(market.high)}</b></span><span>24h low <b>${formatQuote(market.low)}</b></span><span>24h vol <b>{market.volume}</b></span></div>
            <div className="chart-toolbar"><div className="period-buttons">{['15m', '1H', '4H', '1D', '1W'].map(p => <button key={p} aria-pressed={period === p} className={period === p ? 'selected' : ''} onClick={() => update({ period: p })}>{p}</button>)}</div><div className="chart-tools"><button className={chartStyle === 'line' ? 'selected' : ''} aria-label="Line chart" aria-pressed={chartStyle === 'line'} onClick={() => update({ chart: 'line' })}><ChartLine size={17}/></button><button className={chartStyle === 'candles' ? 'selected' : ''} aria-label="Candlestick chart" aria-pressed={chartStyle === 'candles'} onClick={() => update({ chart: 'candles' })}><CandlestickChart size={17}/></button><span/><DropdownMenu><DropdownMenuTrigger asChild><button aria-label="Chart settings"><SlidersHorizontal size={16}/></button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => update({ chart: chartStyle === 'line' ? 'candles' : 'line' })}>Switch to {chartStyle === 'line' ? 'candlesticks' : 'line chart'}</DropdownMenuItem><DropdownMenuItem onSelect={() => update({ period: '1H', chart: 'line' })}>Reset chart settings</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div></div>
            <MarketChart market={market} period={period} style={chartStyle}/>
          </section>
          <aside className="panel watchlist-panel" id="watchlist"><div className="panel-heading"><h2><Star size={17}/>Your watchlist</h2><span className="count-badge">4</span></div><p className="panel-subtitle">Your favorites, at a glance.</p><div className="watchlist-labels"><span>Asset</span><span>Price / 24h</span></div><div className="watchlist-rows">{markets.slice(0, 4).map(m => <button key={m.symbol} aria-label={`View ${m.name} chart`} className={`watchlist-row ${m.symbol === market.symbol ? 'current' : ''}`} onClick={() => update({ asset: m.symbol })}><Coin market={m} small/><div className="watch-asset"><b>{m.symbol}</b><span>{m.name}</span></div><div className="watch-price"><b>${formatQuote(m.price)}</b><Change value={m.available ? m.change : NaN}/></div></button>)}</div><button className="watchlist-all" onClick={() => scrollTo('markets')}>Discover more assets<ArrowRight size={15}/></button><div className="watchlist-insight"><div className="insight-icon"><ChartNoAxesCombined size={18}/></div><div><b>Stay curious. Stay informed.</b><p>Big moves start with a little insight.</p><button onClick={() => setDialog('learn')}>Build your market knowledge <ArrowUpRight size={13}/></button></div></div></aside>
        </div>
        <DirectionPanel markets={markets} market={market} selectMarket={symbol => update({ asset: symbol })}/>
        <section className="panel market-panel" id="markets"><div className="market-panel-title"><div><h2>Market overview<span className="count-badge">{markets.length} assets</span></h2><p>Discover your next opportunity.</p></div><span className="sample-caption"><span className="status-dot"/>Kraken · every 15 seconds</span></div><div className="market-filter-bar"><div className="category-tabs" role="group" aria-label="Asset category">{['All assets', 'Crypto', 'Forex'].map(c => <button key={c} className={category === c ? 'selected' : ''} aria-pressed={category === c} onClick={() => update({ category: c })}>{c}</button>)}</div><label className="table-search"><Search size={15}/><input aria-label="Filter assets" value={search.q ?? ''} onChange={e => update({ q: e.target.value })} placeholder="Search assets..."/>{search.q && <button aria-label="Clear asset search" onClick={() => update({ q: '' })}><X size={14}/></button>}</label></div><div className="table-scroll"><table><thead><tr><th className="rank-column">#</th><th>Asset</th><th>Price</th><th>Today (UTC)</th><th className="extra-column">Market cap</th><th className="extra-column">Volume (24h)</th><th>History</th><th/></tr></thead><tbody>{filtered.map((m, i) => <tr key={m.symbol} className={m.symbol === market.symbol ? 'selected-row' : ''}><td className="rank-column">{i + 1}</td><td><button className="table-asset" onClick={() => update({ asset: m.symbol })} aria-label={`Select ${m.name}`}><Coin market={m} small/><b>{m.name}<span>{m.symbol}</span></b></button></td><td className="table-price">${formatQuote(m.price)}</td><td><Change value={m.available ? m.change : NaN}/></td><td className="extra-column">{m.cap}</td><td className="extra-column">{m.volume}</td><td><Sparkline positive={m.change >= 0} seed={i}/></td><td><button className="row-arrow" aria-label={`Open ${m.name} chart`} onClick={() => { update({ asset: m.symbol }); scrollTo('top-chart'); }}><ArrowUpRight size={16}/></button></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="empty-state"><Search size={24}/><h3>No assets found</h3><p>Try another name or choose a different category.</p><button onClick={() => update({ q: '', category: 'All assets' })}>Clear filters</button></div>}</div><div className="table-footer"><span>Showing {filtered.length} of {markets.length} assets</span><span>All prices in USD<CircleHelp size={12}/></span></div></section>
        <footer className="page-footer"><span>© 2026 Fintotac. A clearer perspective.</span><span><ShieldCheck size={13}/>Exchange quotes. Orders are filled by Fintotac, not on an exchange. Not financial advice.</span></footer>
      </main>
    </div>
    <Dialog open={dialog !== null} onOpenChange={open => !open && setDialog(null)}><DialogContent className={dialog === 'chart' ? 'expanded-chart' : 'resource-dialog'}><DialogTitle>{dialog === 'chart' ? `${market.name} · ${period} chart` : dialog === 'learn' ? 'Your journey starts with understanding.' : dialog === 'notifications' ? 'Notifications' : 'Welcome to Fintotac'}</DialogTitle><DialogDescription>{dialog === 'chart' ? 'TradingView chart. Times in UTC. Use TradingView’s controls to zoom and explore.' : dialog === 'notifications' ? 'Updates about funding, withdrawals and orders on your account.' : dialog === 'learn' ? 'A few essentials to help you find your feet in the markets.' : 'Fintotac shows Kraken quotes, refreshed every 15 seconds. Fund your account with crypto or through a P2P vendor, then place High/Low trades from your balance. Fintotac declares each result and sets the profit on a win. Withdrawals are paid out after review.'}</DialogDescription>{dialog === 'chart' ? <MarketChart market={market} period={period} style={chartStyle}/> : dialog === 'learn' ? <div className="learning-cards"><article><CandlestickChart size={23}/><h3>Read the story behind a candle</h3><p>Each candle shows the opening, closing, highest, and lowest prices for a period. Green means price rose; red means it fell.</p></article><article><ChartNoAxesCombined size={23}/><h3>Look at the bigger picture</h3><p>Switch between timeframes to explore short-term movement and longer-term trends. Past performance doesn’t predict future results.</p></article><article><ShieldCheck size={23}/><h3>Know your risk</h3><p>Markets can move quickly. Learn before investing, diversify thoughtfully, and never risk more than you can afford to lose.</p></article></div> : dialog === 'help' ? <div className="help-content"><h3>Make the dashboard yours</h3><p>Select an asset from the watchlist, chart menu, or market table. Change timeframes, switch chart styles, and use TradingView’s controls to explore.</p><p>Use the market categories and search to find an asset. Your chart and filters stay in the page link.</p></div> : <NotificationList/>}</DialogContent></Dialog>
  </div>;
}
