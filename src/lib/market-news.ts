import { queryOptions } from '@tanstack/react-query';
import { getMarketNews } from './market-news.functions';
export const marketNewsQuery = queryOptions({queryKey:['market-news'],queryFn:()=>getMarketNews(),staleTime:300000,refetchInterval:300000,retry:1});
