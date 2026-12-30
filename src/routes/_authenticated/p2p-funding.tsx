import { createFileRoute, Link } from '@tanstack/react-router';
import { P2pFundingPage, vendorsQuery } from '@/components/trading/p2p-funding';
import { practiceQuery } from '@/components/trading/practice-panel';
import { chatUnreadQuery } from '@/components/trading/vendor-chat';
import { socialImageMeta } from '@/lib/brand';

export const Route = createFileRoute('/_authenticated/p2p-funding')({
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(practiceQuery), context.queryClient.ensureQueryData(vendorsQuery), context.queryClient.ensureQueryData(chatUnreadQuery)]); },
  head: () => ({ meta: [{ title: 'P2P Funding — Fintotac' }, { name: 'description', content: 'Choose a Fintotac P2P vendor, send your payment reference and chat with the vendor.' }, { name: 'robots', content: 'noindex' }, { property: 'og:title', content: 'P2P Funding — Fintotac' }, { property: 'og:description', content: 'Choose a P2P vendor and send your payment reference for confirmation.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, ...socialImageMeta] }),
  errorComponent: ({ reset }) => <div className="empty-state"><h1>P2P funding couldn’t load</h1><p>Check your connection and try again.</p><button onClick={reset}>Try again</button></div>,
  notFoundComponent: () => <div className="empty-state"><h1>Page not found</h1><Link to="/dashboard">Back to dashboard</Link></div>,
  component: P2pFundingPage,
});
