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
      { label: 'All Premade Volume Fans', href: '/collections/premade-volume-fans' },
      { label: 'Short Stem & Loose Fans', href: '/collections/premade-volume-fans?dimension=5D' },
      { label: 'Mega Volume 8D–14D', href: '/collections/premade-volume-fans?dimension=10D' },
      { label: 'Pro Fan Boxes (500–1000)', href: '/collections/premade-volume-fans?sort=best-selling' },
    ],
  },
  {
    heading: 'CLASSIC',
    href: '/collections/classic',
    links: [
      { label: 'All Classic Lash Trays', href: '/collections/classic' },
      { label: 'Flat & Ellipse Lashes', href: '/collections/flat-lashes' },
      { label: 'Bottom Lashes', href: '/collections/bottom-lashes' },
    ],
  },
  {
    heading: 'VOLUME',
    href: '/collections/volume',
    links: [
      { label: 'Handmade Volume Trays', href: '/collections/volume' },
      { label: 'Easy Fanning Lashes', href: '/collections/easy-fans' },
      { label: 'Bottom Lashes', href: '/collections/bottom-lashes' },
    ],
  },
  {
    heading: 'FLAT LASHES',
    href: '/collections/flat-lashes',
    links: [
      { label: 'Shop All Flat Lashes', href: '/collections/flat-lashes' },
    ],
  },
  {
    heading: 'EASY FANS',
    href: '/collections/easy-fans',
    links: [
      { label: 'Shop All Easy Fans', href: '/collections/easy-fans' },
    ],
  },
  {
    heading: 'BOTTOM LASHES',
    href: '/collections/bottom-lashes',
    links: [
      { label: 'Shop All Bottom Lashes', href: '/collections/bottom-lashes' },
    ],
  },
  {
    heading: 'KITS & TWEEZERS',
    href: '/collections/kits',
    links: [
      { label: 'Precision Tweezers', href: '/collections/tweezers' },
      { label: 'Studio Kits & Bundles', href: '/collections/kits' },
      { label: 'Dry Tools & Accessories', href: '/collections/accessories' },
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
  { label: 'PHAMI LASH STUDIO', href: '/' },
  { label: 'PHAMI LASH DIY', href: '/collections/diy' },
  { label: 'PHAMI LASH PRO WHOLESALE', href: '/pages/wholesale' },
];
