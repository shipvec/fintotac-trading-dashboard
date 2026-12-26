import { Users } from 'lucide-react';

export function VendorPicture({ url, name }: { url: string | null; name: string }) {
  if (!url) return <span className="vendor-picture-fallback" aria-hidden="true"><Users size={20}/></span>;
  return <img className="vendor-picture" src={url} alt={`${name} vendor`} width={48} height={48} loading="lazy"/>;
}
