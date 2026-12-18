import type { FeatureFlags } from './feature-flags';
import type { ShippingZoneConfig, ShippingZoneId } from './types';

export interface HeroSlideSetting {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  imageUrl?: string;
}

export interface BrandThemeSetting {
  brandName: string;
  announcementPrefix: string;
  chromeBg: string;
  announcementBg: string;
  btnPrimaryBg: string;
  saleAccent: string;
  borderRadiusPx: number;
}

export interface SocialLinksSetting {
  facebook: string;
  instagram: string;
  tiktok: string;
  pinterest: string;
  youtube: string;
  whatsapp: string;
}

export const DEFAULT_SOCIAL_LINKS: SocialLinksSetting = {
  facebook: 'https://facebook.com/tawalashes',
  instagram: '',
  tiktok: 'https://www.tiktok.com/@dungcunoimisaigon',
  pinterest: '',
  youtube: '',
  whatsapp: '',
};

export interface HomeSectionImagesSetting {
  wholesaleBannerUrl: string;
  newArrivalBannerUrl: string;
  ourStoryImageUrl: string;
  popularCollections: {
    premadeFansUrl: string;
    tweezersUrl: string;
    classicUrl: string;
    kitsUrl: string;
  };
  testimonialPortraits: string[];
}

export const DEFAULT_HOME_SECTIONS: HomeSectionImagesSetting = {
  wholesaleBannerUrl: '',
  newArrivalBannerUrl: '',
  ourStoryImageUrl: '',
  popularCollections: {
    premadeFansUrl: '',
    tweezersUrl: '',
    classicUrl: '',
    kitsUrl: '',
  },
  testimonialPortraits: ['', '', '', ''],
};

export interface StoreSiteSettings {
  featureFlags: FeatureFlags;
  brand: BrandThemeSetting;
  shippingZones: Record<ShippingZoneId, ShippingZoneConfig>;
  heroSlides: HeroSlideSetting[];
  socialLinks?: SocialLinksSetting;
  homeSections?: HomeSectionImagesSetting;
}

export const DEFAULT_BRAND_THEME: BrandThemeSetting = {
  brandName: 'PHAMI LASH',
  announcementPrefix: 'Worldwide Express Available',
  chromeBg: '#22201f',
  announcementBg: '#752b44',
  btnPrimaryBg: '#8f3855',
  saleAccent: '#8f3855',
  borderRadiusPx: 10,
};

export const DEFAULT_HERO_SLIDES: HeroSlideSetting[] = [
  {
    id: 'slide-premade',
    eyebrow: 'PRO STUDIO ESSENTIALS · WORLDWIDE EXPRESS',
    title: 'HEAT-BONDED PREMADE VOLUME FANS',
    subtitle:
      '1,000 featherlight loose fans per box in Short Stem, Long Stem & Pointy Base. Cut set times in half without sacrificing retention.',
    ctaLabel: 'SHOP PREMADE FANS',
    ctaHref: '/collections/premade-volume-fans',
    secondaryLabel: 'SHOP ALL SUPPLIES',
    secondaryHref: '/collections/all',
    imageUrl: '',
  },
  {
    id: 'slide-bnpl',
    eyebrow: 'NOW OFFERING INTEREST-FREE INSTALLMENTS & SALON TIERS',
    title: 'BUY NOW, PAY LATER · SAVE UP TO 15%',
    subtitle:
      'Stock your lash studio effortlessly. Unlock Buy 3+ Save 5%, Buy 6+ Save 10%, and Salon Pack 12+ Save 15% automatically in your cart.',
    ctaLabel: 'SHOP BEST SELLERS',
    ctaHref: '/collections/sale',
    secondaryLabel: 'WHOLESALE PROGRAM',
    secondaryHref: '/pages/wholesale',
    imageUrl: '',
  },
  {
    id: 'slide-mapping',
    eyebrow: 'FREE LASH ARTIST EDUCATION',
    title: 'MASTER ANIME & WISPY LASH MAPPING',
    subtitle:
      'Explore step-by-step curl mixing blueprints, stem selection charts, and diameter safety guides built for working lash artists.',
    ctaLabel: 'EXPLORE MAPPING GUIDES',
    ctaHref: '/pages/lash-mapping-guide',
    imageUrl: '',
  },
];
