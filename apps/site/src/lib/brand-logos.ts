/** Logo files offered on /brand/logos/, by logo version and background. */

export interface LogoAsset {
  id: string;
  format: 'SVG' | 'PNG';
  href: string;
  filename: string;
  sizePx?: number;
  descriptor?: string;
  recommended?: boolean;
}

export interface LogoFamily {
  id: string;
  name: string;
  themes: {
    id: string;
    name: string;
    surface: string;
    specimen: string;
    specimenClass: string;
    assets: LogoAsset[];
  }[];
}

export const logoFamilies: LogoFamily[] = [
  {
    id: 'mark',
    name: 'LVBT mark',
    themes: [
      {
        id: 'light',
        name: 'Light',
        surface: 'Use on off-white, white, and pale orange backgrounds.',
        specimen: '/brand/lvbt-logo.svg',
        specimenClass: 'bg-primary-soft text-on-primary-container',
        assets: [
          {
            id: 'svg',
            format: 'SVG',
            href: '/brand/lvbt-logo.svg',
            filename: 'lvbt-logo.svg',
            recommended: true,
          },
          {
            id: 'png-128',
            format: 'PNG',
            sizePx: 128,
            href: '/brand/lvbt-logo-128.png',
            filename: 'lvbt-logo-128.png',
          },
          {
            id: 'png-256',
            format: 'PNG',
            sizePx: 256,
            href: '/brand/lvbt-logo-256.png',
            filename: 'lvbt-logo-256.png',
          },
          {
            id: 'png-512',
            format: 'PNG',
            sizePx: 512,
            href: '/brand/lvbt-logo-512.png',
            filename: 'lvbt-logo-512.png',
          },
        ],
      },
      {
        id: 'dark',
        name: 'Dark',
        surface: 'Use on near-black, dark photos, and night-event graphics.',
        specimen: '/brand/lvbt-logo-dark.svg',
        specimenClass: 'bg-[var(--ink)]',
        assets: [
          {
            id: 'svg',
            format: 'SVG',
            descriptor: 'dark',
            href: '/brand/lvbt-logo-dark.svg',
            filename: 'lvbt-logo-dark.svg',
            recommended: true,
          },
          {
            id: 'png-128',
            format: 'PNG',
            descriptor: 'dark',
            sizePx: 128,
            href: '/brand/lvbt-logo-dark-128.png',
            filename: 'lvbt-logo-dark-128.png',
          },
          {
            id: 'png-256',
            format: 'PNG',
            descriptor: 'dark',
            sizePx: 256,
            href: '/brand/lvbt-logo-dark-256.png',
            filename: 'lvbt-logo-dark-256.png',
          },
          {
            id: 'png-512',
            format: 'PNG',
            descriptor: 'dark',
            sizePx: 512,
            href: '/brand/lvbt-logo-dark-512.png',
            filename: 'lvbt-logo-dark-512.png',
          },
        ],
      },
    ],
  },
  {
    id: 'wordmark',
    name: 'Wordmark',
    themes: [
      {
        id: 'light',
        name: 'Light',
        surface: 'Use on off-white, white, and pale orange backgrounds.',
        specimen: '/brand/lvbt-wordmark.svg',
        specimenClass: 'bg-[var(--paper)]',
        assets: [
          {
            id: 'svg',
            format: 'SVG',
            descriptor: 'wordmark',
            href: '/brand/lvbt-wordmark.svg',
            filename: 'lvbt-wordmark.svg',
            recommended: true,
          },
          {
            id: 'png-512',
            format: 'PNG',
            descriptor: 'wordmark',
            sizePx: 512,
            href: '/brand/lvbt-wordmark-512.png',
            filename: 'lvbt-wordmark-512.png',
          },
          {
            id: 'png-1024',
            format: 'PNG',
            descriptor: 'wordmark',
            sizePx: 1024,
            href: '/brand/lvbt-wordmark-1024.png',
            filename: 'lvbt-wordmark-1024.png',
          },
          {
            id: 'png-2048',
            format: 'PNG',
            descriptor: 'wordmark',
            sizePx: 2048,
            href: '/brand/lvbt-wordmark-2048.png',
            filename: 'lvbt-wordmark-2048.png',
          },
        ],
      },
      {
        id: 'dark',
        name: 'Dark',
        surface: 'Use on near-black, dark photos, and night-event graphics.',
        specimen: '/brand/lvbt-wordmark-dark.svg',
        specimenClass: 'bg-[var(--ink)]',
        assets: [
          {
            id: 'svg',
            format: 'SVG',
            descriptor: 'dark wordmark',
            href: '/brand/lvbt-wordmark-dark.svg',
            filename: 'lvbt-wordmark-dark.svg',
            recommended: true,
          },
          {
            id: 'png-512',
            format: 'PNG',
            descriptor: 'dark wordmark',
            sizePx: 512,
            href: '/brand/lvbt-wordmark-dark-512.png',
            filename: 'lvbt-wordmark-dark-512.png',
          },
          {
            id: 'png-1024',
            format: 'PNG',
            descriptor: 'dark wordmark',
            sizePx: 1024,
            href: '/brand/lvbt-wordmark-dark-1024.png',
            filename: 'lvbt-wordmark-dark-1024.png',
          },
          {
            id: 'png-2048',
            format: 'PNG',
            descriptor: 'dark wordmark',
            sizePx: 2048,
            href: '/brand/lvbt-wordmark-dark-2048.png',
            filename: 'lvbt-wordmark-dark-2048.png',
          },
        ],
      },
    ],
  },
];
