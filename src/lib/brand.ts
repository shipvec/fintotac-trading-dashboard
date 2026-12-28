import socialImage from '@/assets/fintotac-social.png.asset.json';

export const socialImageUrl = `https://fintotac.com${socialImage.url}`;

export const socialImageMeta = [
  { property: 'og:image', content: socialImageUrl },
  { property: 'og:image:type', content: 'image/png' },
  { property: 'og:image:width', content: '1200' },
  { property: 'og:image:height', content: '630' },
  { property: 'og:image:alt', content: 'Fintotac logo' },
  { name: 'twitter:image', content: socialImageUrl },
  { name: 'twitter:image:alt', content: 'Fintotac logo' },
];
