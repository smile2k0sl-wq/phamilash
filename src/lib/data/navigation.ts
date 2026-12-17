import type { FeatureFlags } from '../feature-flags';

export interface MegaMenuColumn {
  heading: string;
  href: string;
  links: Array<{ label: string; href: string }>;
}

export interface TopNavItem {
  id: string;
  label: string;
  href: string;
  highlight?: boolean;
  hasMegaMenu?: boolean;
  flag?: keyof FeatureFlags;
}

export const LASHES_MEGA_MENU_COLUMNS: MegaMenuColumn[] = [
  {
    heading: 'PREMADE VOLUME FANS',
    href: '/collections/premade-volume-fans',
    links: [
      { label: 'Anime Collection', href: '/products/anime-wispy-spiked-lash-tray' },
      { label: 'Short Stem Matte Black', href: '/products/premade-volume-fans-short-stem-matte-black' },
      { label: 'Long Stem Matte Black', href: '/products/premade-volume-fans-long-stem-matte-black' },
      { label: 'Pointy Base Fans', href: '/products/premade-volume-fans-pointy-base-matte-black' },
      { label: 'Dark Brown Premade', href: '/products/premade-volume-fans-short-stem-dark-brown' },
      { label: 'Warm Mocha Premade', href: '/products/premade-volume-fans-short-stem-mocha' },
    ],
  },
  {
    heading: 'CLASSIC',
    href: '/collections/classic',
    links: [
      { label: 'Matte Black Classic', href: '/products/cashmere-classic-lashes-matte-black' },
      { label: 'Chocolate Brown Classic', href: '/products/cashmere-classic-lashes-chocolate-brown' },
      { label: 'Black Flat Lashes', href: '/collections/flat-lashes' },
      { label: 'Bottom Lashes', href: '/collections/bottom-lashes' },
    ],
  },
  {
    heading: 'VOLUME',
    href: '/collections/volume',
    links: [
      { label: 'Handmade Volume Trays', href: '/products/silk-handmade-volume-trays' },
      { label: 'Anime Wispy Spikes', href: '/products/anime-wispy-spiked-lash-tray' },
      { label: 'Easy Fanning Lashes', href: '/collections/easy-fans' },
      { label: 'Bottom Lashes', href: '/collections/bottom-lashes' },
    ],
  },
  {
    heading: 'FLAT LASHES',
    href: '/collections/flat-lashes',
    links: [
      { label: 'Ellipse Split-Tip Matte', href: '/products/ellipse-flat-matte-lashes' },
      { label: 'Shop All Flat Lashes', href: '/collections/flat-lashes' },
    ],
  },
  {
    heading: 'EASY FANS',
    href: '/collections/easy-fans',
    links: [
      { label: 'Bloom Auto-Fanning', href: '/products/bloom-easy-fanning-lashes' },
      { label: 'Shop All Easy Fans', href: '/collections/easy-fans' },
    ],
  },
  {
    heading: 'BOTTOM LASHES',
    href: '/collections/bottom-lashes',
    links: [
      { label: 'Ultra-Fine 5–7mm Tray', href: '/products/ultra-fine-bottom-lash-tray' },
      { label: 'Shop All Bottom Lashes', href: '/collections/bottom-lashes' },
    ],
  },
  {
    heading: 'KITS',
    href: '/collections/kits',
    links: [
      { label: 'Pro Studio Starter Kit', href: '/products/pro-lash-artist-starter-kit' },
      { label: 'All Lash Kits & Bundles', href: '/collections/kits' },
    ],
  },
  {
    heading: 'SALE',
    href: '/collections/sale',
    links: [
      { label: 'Bundle & Clearance Deals', href: '/collections/sale' },
    ],
  },
];

// 100% Export-Safe International Navigation (zero hazmat liquids/glues/batteries)
export const TOP_NAV_ITEMS: TopNavItem[] = [
  { id: 'sale', label: 'SALE', href: '/collections/sale', highlight: true },
  { id: 'lashes', label: 'LASHES', href: '/collections/all', hasMegaMenu: true },
  { id: 'premade-fans', label: 'PREMADE FANS', href: '/collections/premade-volume-fans' },
  { id: 'tweezers', label: 'TWEEZERS', href: '/collections/tweezers' },
  { id: 'accessories', label: 'DRY TOOLS & ACCESSORIES', href: '/collections/accessories' },
  { id: 'kits', label: 'STUDIO KITS', href: '/collections/kits' },
  { id: 'wholesale', label: 'WHOLESALE', href: '/pages/wholesale' },
  {
    id: 'training',
    label: 'LASH GUIDES',
    href: '/pages/lash-mapping-guide',
    flag: 'enableTrainingMenu',
  },
  {
    id: 'try-on',
    label: 'DIGITAL LASH TRY-ON',
    href: '/pages/digital-lash-try-on',
    flag: 'enableDigitalTryOn',
  },
];

export const CROSS_BRAND_LINKS = [
  { label: 'PHAMILASH STUDIO', href: '/' },
  { label: 'PHAMILASH DIY', href: '/collections/diy' },
  { label: 'PHAMILASH PRO WHOLESALE', href: '/pages/wholesale' },
];
