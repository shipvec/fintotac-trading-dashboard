export type MarketNewsItem = { title: string; url: string; publishedAt: string; source: string };
function text(value: string) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,'').replace(/&(amp|lt|gt|quot|apos|#39|#x([0-9a-f]+)|#(\d+));/gi, (match: string, name: string, hex: string | undefined, dec: string | undefined) => { const entities: Record<string,string> = { amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",'#39':"'" }; const number = hex ? parseInt(hex,16) : dec ? parseInt(dec,10) : 0; return entities[name] ?? (number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : match); }).trim();
}
export function parseMarketNews(xml: string): MarketNewsItem[] {
  if (xml.length > 2000000) throw new Error('Feed too large');
  const items: MarketNewsItem[] = [];
  for (const match of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const body = match[1] ?? '';
    const field = (name: string) => text(body.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'))?.[1] ?? '');
    const title = field('title').slice(0,240);
    const url = field('link');
    const date = Date.parse(field('pubDate'));
    try { const link = new URL(url); if (!title || link.protocol !== 'https:' || !['www.coindesk.com','coindesk.com','cointelegraph.com','www.cointelegraph.com'].includes(link.hostname) || !Number.isFinite(date)) continue; items.push({title,url:link.href,publishedAt:new Date(date).toISOString(), source:link.hostname.includes('cointelegraph') ? 'Cointelegraph' : 'CoinDesk'}); } catch { continue; }
  }
  return items.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,6);
}
export async function loadMarketNews() {
  for (const url of ['https://cointelegraph.com/rss', 'https://www.coindesk.com/arc/outboundfeeds/rss/']) {
    try {
      const response = await fetch(url, {signal:AbortSignal.timeout(6000)});
      if (!response.ok) continue;
      const items = parseMarketNews(await response.text());
      if (items.length) return {items, fetchedAt:new Date().toISOString(), error:null};
    } catch { continue; }
  }
  return {items:[],fetchedAt:null,error:'News feed unavailable. No sample headlines are shown.'};
}
