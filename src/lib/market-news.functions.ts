import { createServerFn } from '@tanstack/react-start';
export const getMarketNews = createServerFn({method:'GET'}).handler(async()=>{
  const { loadMarketNews } = await import('./market-news.server');
  return loadMarketNews();
});
