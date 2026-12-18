import { useEffect, useMemo, useRef, useState, type ChangeEvent, type SyntheticEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderTree,
  Image as ImageIcon,
  Images,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Maximize2,
  Menu,
  MessageSquare,
  Minimize2,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Server,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import AdminBlogManager from './AdminBlogManager';
import AdminCategoryManager from './AdminCategoryManager';
import AdminMediaLibraryTab from './AdminMediaLibraryTab';
import AdminOrderManager from './AdminOrderManager';
import AdminOverviewAnalytics from './AdminOverviewAnalytics';
import AdminProductMediaManager from './AdminProductMediaManager';
import AdminSystemTab from './AdminSystemTab';
import AdminVariantMatrixManager from './AdminVariantMatrixManager';
import {
  ADMIN_IMAGE_SPECS,
  inspectImageFileAgainstSpec,
  type ImageSlotKey,
} from '../../lib/admin/image-specs';
import type { FeatureFlags } from '../../lib/feature-flags';
import type {
  AdminDashboardStats,
  AdminOrder,
} from '../../lib/repositories/types';
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_SOCIAL_LINKS,
  type HomeSectionImagesSetting,
  type SocialLinksSetting,
  type StoreSiteSettings,
} from '../../lib/site-settings';
import type { Category, Product, Review, ShippingZoneId } from '../../lib/types';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'blog'
  | 'media'
  | 'orders'
  | 'reviews'
  | 'crm'
  | 'settings'
  | 'system';

interface AdminCrmPayload {
  coupons: Array<{
    id: string;
    code: string;
    discountType: 'percent' | 'fixed';
    discountValue: number;
    minOrderCents: number;
    usedCount: number;
    isActive: boolean;
  }>;
  newsletterSubscribers: Array<{
    id: string;
    email: string;
    source: string;
    createdAt: string;
  }>;
  backInStock: Array<{
    id: string;
    sku: string;
    email: string;
    createdAt: string;
  }>;
}

interface AdminProductSummary {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  categorySlug: string;
  status: 'active' | 'draft';
  isFeatured: boolean;
  primaryImage: string;
  imageCount: number;
  variantCount: number;
  minPriceUsdCents: number;
  outOfStockCount: number;
  lowStockVariants: number;
}

interface LowStockAlertItem {
  variantId: string;
  productId: string;
  productTitle: string;
  sku: string;
  optionLabel: string;
  stockQuantity: number;
}

interface AdminOverviewPayload {
  dataSource: string;
  stats: AdminDashboardStats;
  categories: Category[];
  products: AdminProductSummary[];
  lowStockAlerts?: LowStockAlertItem[];
  orders: AdminOrder[];
  reviews: Array<Review & { productTitle: string }>;
  settings: StoreSiteSettings;
}

const OVERVIEW_CACHE_KEY = 'phamilash_admin_overview_v3';
const PRODUCT_PAGE_SIZE = 25;

function normalizeSettings(raw: StoreSiteSettings): StoreSiteSettings {
  const hs = raw.homeSections;
  return {
    ...raw,
    socialLinks: {
      ...DEFAULT_SOCIAL_LINKS,
      ...(raw.socialLinks ?? {}),
    },
    homeSections: {
      wholesaleBannerUrl: hs?.wholesaleBannerUrl ?? DEFAULT_HOME_SECTIONS.wholesaleBannerUrl,
      newArrivalBannerUrl: hs?.newArrivalBannerUrl ?? DEFAULT_HOME_SECTIONS.newArrivalBannerUrl,
      ourStoryImageUrl: hs?.ourStoryImageUrl ?? DEFAULT_HOME_SECTIONS.ourStoryImageUrl,
      popularCollections: {
        ...DEFAULT_HOME_SECTIONS.popularCollections,
        ...(hs?.popularCollections ?? {}),
      },
      testimonialPortraits: [0, 1, 2, 3].map(
        (i) => hs?.testimonialPortraits?.[i] ?? DEFAULT_HOME_SECTIONS.testimonialPortraits[i] ?? '',
      ),
    },
  };
}

const FLAG_LABELS_VI: Record<keyof FeatureFlags, { title: string; desc: string }> = {
  enableCrossBrandBar: {
    title: 'Thanh thương hiệu trên cùng',
    desc: 'Hiện thanh "Shop our brands" phía trên Announcement Bar',
  },
  enableWelcomePopup: {
    title: 'Popup chào mừng giảm 10%',
    desc: 'Hiện hộp đăng ký nhận mã WELCOME10 sau 6 giây',
  },
  enableLoyaltyWidget: {
    title: 'Nút nổi Lash Cash (Tích điểm)',
    desc: 'Hiện nút thưởng điểm nổi ở góc dưới trái',
  },
  enableChatWidget: {
    title: 'Nút nổi Chat hỗ trợ',
    desc: 'Hiện bong bóng hỗ trợ nhanh ở góc dưới phải',
  },
  enableBnplBadge: {
    title: 'Dòng trả góp 0% (BNPL)',
    desc: 'Hiện thông báo chia 4 kỳ thanh toán PayPal / Sezzle',
  },
  enableLocalPickup: {
    title: 'Nhận hàng tại kho (Local Pickup)',
    desc: 'Hiện thông tin nhận trực tiếp tại kho trên trang sản phẩm',
  },
  enableTrainingMenu: {
    title: 'Mục menu TRAINING / Mapping',
    desc: 'Hiện mục Hướng dẫn nối mi trên thanh menu chính',
  },
  enableDigitalTryOn: {
    title: 'Mục DIGITAL LASH TRY-ON',
    desc: 'Tạm tắt — bật lại bất cứ lúc nào khi bạn muốn dùng',
  },
};

const ZONE_LABELS_VI: Record<ShippingZoneId, string> = {
  north_america: 'Bắc Mỹ (Mỹ & Canada)',
  australia: 'Úc & New Zealand',
  europe: 'Anh & Châu Âu',
  international: 'Quốc tế khác',
};

export default function AdminDashboard() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navCollapsed, setNavCollapsed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('phamilash_admin_nav_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [productFocusMode, setProductFocusMode] = useState(false);

  const toggleNavCollapsed = () => {
    setNavCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('phamilash_admin_nav_collapsed', next ? '1' : '0');
      } catch {
        /* ignore storage quota */
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      toggleNavCollapsed();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [crm, setCrm] = useState<AdminCrmPayload | null>(null);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'fixed'>('percent');
  const [newCouponVal, setNewCouponVal] = useState('10');
  const [newCouponMinUsd, setNewCouponMinUsd] = useState('0');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadCrm = async () => {
    try {
      const res = await fetch('/api/admin/crm');
      if (res.ok) setCrm((await res.json()) as AdminCrmPayload);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadCrm();
  }, []);

  const exportCsv = (filename: string, rows: string[][]) => {
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Products tab state
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [productStatusFilter, setProductStatusFilter] = useState<
    'all' | 'active' | 'draft' | 'out_of_stock' | 'featured'
  >('all');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkProductCatId, setBulkProductCatId] = useState<string>('');
  const [selectedReviewIds, setSelectedReviewIds] = useState<string[]>([]);
  const [productPage, setProductPage] = useState(1);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [loadingProductId, setLoadingProductId] = useState<string | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const productDetailCacheRef = useRef<Map<string, Product>>(new Map());
  const prefetchInFlightRef = useRef<Set<string>>(new Set());
  const activeProductRequestRef = useRef<string | null>(null);

  // Site-wide Flash Sale / Bulk Discount Campaign state
  const [campaignScope, setCampaignScope] = useState<string>('all');
  const [campaignDiscountPct, setCampaignDiscountPct] = useState<number>(50);
  const [campaignMode, setCampaignMode] = useState<'flash_sale' | 'compare_at_only'>('flash_sale');
  const [campaignBusy, setCampaignBusy] = useState(false);

  // AI Studio & Automation state
  const [aiProductBusy, setAiProductBusy] = useState(false);
  const [aiBulkDraftBusy, setAiBulkDraftBusy] = useState(false);
  const [reviewReplyBusyId, setReviewReplyBusyId] = useState<string | null>(null);
  const [reviewReplies, setReviewReplies] = useState<
    Record<string, { reply: string; provider?: string }>
  >({});
  const [restockNotifyBusy, setRestockNotifyBusy] = useState(false);

  useEffect(() => {
    setProductPage(1);
  }, [productSearch, productCategoryFilter, productStatusFilter]);

  // Product form state
  const [pTitle, setPTitle] = useState('');
  const [pSlug, setPSlug] = useState('');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCatId, setPCatId] = useState('cat-premade-volume-fans');
  const [pStatus, setPStatus] = useState<'active' | 'draft'>('active');
  const [pFeatured, setPFeatured] = useState(false);
  const [pSiblingGroup, setPSiblingGroup] = useState('');
  const [pSiblingLabel, setPSiblingLabel] = useState('');
  const [pImages, setPImages] = useState<string[]>([]);
  const [pSeoTitle, setPSeoTitle] = useState('');
  const [pSeoDesc, setPSeoDesc] = useState('');

  // Settings draft + dirty tracking so background revalidation NEVER wipes unsaved edits
  const [settingsDraft, setSettingsDraft] = useState<StoreSiteSettings | null>(null);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const settingsDirtyRef = useRef(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingSlotKey, setUploadingSlotKey] = useState<string | null>(null);

  const editSettingsDraft = (
    next: StoreSiteSettings | ((prev: StoreSiteSettings) => StoreSiteSettings),
  ) => {
    settingsDirtyRef.current = true;
    setSettingsDirty(true);
    setSettingsDraft((prev) => {
      if (!prev) return prev;
      return typeof next === 'function' ? next(prev) : next;
    });
  };

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), type === 'error' ? 5000 : 3500);
  };

  const loadOverview = async (opts?: {
    silent?: boolean;
    forceSettingsSync?: boolean;
    fresh?: boolean;
  }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const endpoint = opts?.fresh ? '/api/admin/overview?fresh=1' : '/api/admin/overview';
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (!res.ok) {
        showToast(`Lỗi tải dữ liệu quản trị (HTTP ${res.status}).`, 'error');
        return;
      }
      const json = (await res.json()) as AdminOverviewPayload;
      setData(json);
      try {
        sessionStorage.setItem(OVERVIEW_CACHE_KEY, JSON.stringify(json));
      } catch {
        // ignore storage quota errors
      }
      if (!settingsDirtyRef.current || opts?.forceSettingsSync) {
        setSettingsDraft(normalizeSettings(json.settings));
        if (opts?.forceSettingsSync) {
          settingsDirtyRef.current = false;
          setSettingsDirty(false);
        }
      }
    } catch {
      showToast('Không thể kết nối máy chủ quản trị.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let hydratedFromCache = false;
    try {
      const raw = sessionStorage.getItem(OVERVIEW_CACHE_KEY);
      if (raw) {
        const cached = JSON.parse(raw) as AdminOverviewPayload;
        if (cached && cached.stats && Array.isArray(cached.products) && cached.settings) {
          setData(cached);
          setSettingsDraft(normalizeSettings(cached.settings));
          setLoading(false);
          hydratedFromCache = true;
        }
      }
    } catch {
      // ignore corrupted cache
    }
    void loadOverview({ silent: hydratedFromCache });
  }, []);

  const populateProductForm = (p: Product) => {
    setIsCreatingProduct(false);
    setEditingProduct(p);
    setPTitle(p.title);
    setPSlug(p.slug);
    setPSubtitle(p.subtitle);
    setPDesc(p.description);
    setPCatId(p.categoryId);
    setPStatus(p.status);
    setPFeatured(p.isFeatured);
    setPSiblingGroup(p.siblingGroupId ?? '');
    setPSiblingLabel(p.siblingLabel ?? '');
    setPImages(p.images);
    setPSeoTitle(p.seoMeta?.title ?? '');
    setPSeoDesc(p.seoMeta?.description ?? '');
  };

  const prefetchProductDetail = async (productId: string) => {
    if (productDetailCacheRef.current.has(productId) || prefetchInFlightRef.current.has(productId)) {
      return;
    }
    prefetchInFlightRef.current.add(productId);
    try {
      const res = await fetch(`/api/admin/products?id=${encodeURIComponent(productId)}`, {
        cache: 'no-store',
      });
      const json = (await res.json()) as { ok?: boolean; product?: Product };
      if (res.ok && json.ok && json.product) {
        productDetailCacheRef.current.set(productId, json.product);
      }
    } catch {
      // silent hover prefetch
    } finally {
      prefetchInFlightRef.current.delete(productId);
    }
  };

  const scrollToTopOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const fetchProductDetail = async (productId: string, opts?: { forceRefresh?: boolean }) => {
    activeProductRequestRef.current = productId;
    setIsCreatingProduct(false);
    scrollToTopOnMobile();
    const cached = productDetailCacheRef.current.get(productId);
    if (cached) {
      setLoadingProductId(null);
      populateProductForm(cached);
      try {
        const res = await fetch(`/api/admin/products?id=${encodeURIComponent(productId)}`, {
          cache: 'no-store',
        });
        const json = (await res.json()) as { ok?: boolean; product?: Product };
        if (res.ok && json.ok && json.product) {
          productDetailCacheRef.current.set(productId, json.product);
          if (
            activeProductRequestRef.current === productId &&
            (opts?.forceRefresh || JSON.stringify(cached) !== JSON.stringify(json.product))
          ) {
            populateProductForm(json.product);
          }
        }
      } catch {
        // silent background refresh
      }
      return;
    }

    setLoadingProductId(productId);
    try {
      const res = await fetch(`/api/admin/products?id=${encodeURIComponent(productId)}`, {
        cache: 'no-store',
      });
      const json = (await res.json()) as { ok?: boolean; product?: Product; error?: string };
      if (res.ok && json.ok && json.product) {
        productDetailCacheRef.current.set(productId, json.product);
        if (activeProductRequestRef.current === productId) {
          populateProductForm(json.product);
        }
      } else {
        showToast(json.error ?? `Không thể tải chi tiết sản phẩm (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi tải chi tiết sản phẩm.', 'error');
    } finally {
      if (activeProductRequestRef.current === productId) {
        setLoadingProductId(null);
      }
    }
  };

  const refreshActiveProductAndOverview = async (productId?: string) => {
    const targetId = productId ?? editingProduct?.id;
    await Promise.all([
      targetId ? fetchProductDetail(targetId, { forceRefresh: true }) : Promise.resolve(),
      loadOverview({ silent: true }),
    ]);
  };

  const openCreateProduct = () => {
    activeProductRequestRef.current = null;
    setEditingProduct(null);
    setLoadingProductId(null);
    setIsCreatingProduct(true);
    scrollToTopOnMobile();
    setPTitle('');
    setPSlug('');
    setPSubtitle('');
    setPDesc('');
    setPCatId(data?.categories[2]?.id ?? data?.categories[0]?.id ?? 'cat-premade-volume-fans');
    setPStatus('active');
    setPFeatured(false);
    setPSiblingGroup('');
    setPSiblingLabel('');
    setPImages([]);
    setPSeoTitle('');
    setPSeoDesc('');
  };

  const handleSaveProduct = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingProduct?.id,
          title: pTitle,
          slug:
            pSlug.trim() ||
            pTitle
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, ''),
          subtitle: pSubtitle,
          description: pDesc,
          categoryId: pCatId,
          status: pStatus,
          isFeatured: pFeatured,
          siblingGroupId: pSiblingGroup.trim() || null,
          siblingLabel: pSiblingLabel.trim() || null,
          images: pImages,
          seoMeta: {
            title: pSeoTitle.trim() || pTitle.trim(),
            description: pSeoDesc.trim() || pSubtitle.trim() || pDesc.trim().slice(0, 160),
          },
        }),
      });
      const json = (await res.json()) as { ok?: boolean; product?: Product; error?: string };
      if (res.ok && json.ok && json.product) {
        productDetailCacheRef.current.set(json.product.id, json.product);
        populateProductForm(json.product);
        showToast('Đã lưu sản phẩm vào cơ sở dữ liệu D1!');
        await Promise.all([
          fetchProductDetail(json.product.id, { forceRefresh: true }),
          loadOverview({ silent: true }),
        ]);
      } else {
        showToast(json.error ?? `Không thể lưu sản phẩm (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi lưu sản phẩm.', 'error');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa sản phẩm này cùng toàn bộ biến thể không?')) return;
    try {
      const res = await fetch(`/api/admin/products?id=${encodeURIComponent(productId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        productDetailCacheRef.current.delete(productId);
        activeProductRequestRef.current = null;
        setEditingProduct(null);
        setIsCreatingProduct(false);
        showToast('Đã xóa sản phẩm.');
        await loadOverview({ silent: true });
      } else {
        showToast(`Không thể xóa sản phẩm (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi xóa sản phẩm.', 'error');
    }
  };

  const handleHeroImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    heroIdx: number,
  ) => {
    const file = e.target.files?.[0];
    if (!file || !settingsDraft) return;
    try {
      const check = await inspectImageFileAgainstSpec(file, 'heroBanner');
      const form = new FormData();
      form.append('file', file);
      form.append('folder', 'banners');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
      const json = (await res.json()) as { ok?: boolean; url?: string; error?: string };
      if (res.ok && json.ok && json.url) {
        const uploadedUrl = json.url;
        editSettingsDraft((prev) => {
          const slides = [...prev.heroSlides];
          slides[heroIdx] = { ...slides[heroIdx], imageUrl: uploadedUrl };
          return { ...prev, heroSlides: slides };
        });
        showToast(
          check?.warningVi
            ? `Đã tải ảnh banner lên R2. ${check.warningVi}`
            : `Đã tải ảnh banner (${check ? `${check.width}×${check.height}px` : 'chuẩn'}) lên R2! Nhấn "Lưu toàn bộ cài đặt vào D1".`,
        );
      } else {
        showToast(json.error ?? `Tải ảnh thất bại (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi tải ảnh banner.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleHomeImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    slotKey: string,
    applyUrl: (prev: HomeSectionImagesSetting, url: string) => HomeSectionImagesSetting,
    specKey: ImageSlotKey = 'homeBanner',
  ) => {
    const file = e.target.files?.[0];
    if (!file || !settingsDraft) return;
    setUploadingSlotKey(slotKey);
    try {
      const check = await inspectImageFileAgainstSpec(file, specKey);
      const form = new FormData();
      form.append('file', file);
      form.append('folder', 'home');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
      const json = (await res.json()) as { ok?: boolean; url?: string; error?: string };
      if (res.ok && json.ok && json.url) {
        const uploadedUrl = json.url;
        editSettingsDraft((prev) => ({
          ...prev,
          homeSections: applyUrl(prev.homeSections ?? DEFAULT_HOME_SECTIONS, uploadedUrl),
        }));
        showToast(
          check?.warningVi
            ? `Đã tải ảnh lên R2. ${check.warningVi}`
            : `Đã tải ảnh Trang chủ (${check ? `${check.width}×${check.height}px` : 'chuẩn'}) lên R2! Nhấn "Lưu toàn bộ cài đặt vào D1".`,
        );
      } else {
        showToast(json.error ?? `Tải ảnh thất bại (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi tải ảnh Trang chủ.', 'error');
    } finally {
      setUploadingSlotKey(null);
      e.target.value = '';
    }
  };

  const handleBulkProductsCategory = async () => {
    if (!selectedProductIds.length || !bulkProductCatId) return;
    setBulkBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'products_category',
          ids: selectedProductIds,
          categoryId: bulkProductCatId,
        }),
      });
      if (res.ok) {
        productDetailCacheRef.current.clear();
        showToast(`Đã chuyển danh mục cho ${selectedProductIds.length} sản phẩm.`);
        setSelectedProductIds([]);
        setBulkProductCatId('');
        await loadOverview({ silent: true });
      } else {
        showToast('Không thể đổi danh mục hàng loạt.', 'error');
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkProductsFeatured = async (isFeatured: boolean) => {
    if (!selectedProductIds.length) return;
    setBulkBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'products_featured',
          ids: selectedProductIds,
          isFeatured,
        }),
      });
      if (res.ok) {
        productDetailCacheRef.current.clear();
        showToast(
          isFeatured
            ? `Đã bật Nổi bật cho ${selectedProductIds.length} sản phẩm.`
            : `Đã tắt Nổi bật cho ${selectedProductIds.length} sản phẩm.`,
        );
        setSelectedProductIds([]);
        await loadOverview({ silent: true });
      } else {
        showToast('Không thể cập nhật Nổi bật hàng loạt.', 'error');
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkReviews = async (action: 'approved' | 'pending' | 'delete', idsOverride?: string[]) => {
    const ids = idsOverride ?? selectedReviewIds;
    if (!ids.length) return;
    if (action === 'delete' && !window.confirm(`Xóa vĩnh viễn ${ids.length} đánh giá đã chọn?`)) {
      return;
    }
    setBulkBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          action === 'delete'
            ? { action: 'reviews_delete', ids }
            : { action: 'reviews_status', ids, status: action },
        ),
      });
      if (res.ok) {
        showToast(
          action === 'delete'
            ? `Đã xóa ${ids.length} đánh giá.`
            : action === 'approved'
              ? `Đã duyệt hiển thị ${ids.length} đánh giá.`
              : `Đã tạm ẩn ${ids.length} đánh giá.`,
        );
        setSelectedReviewIds([]);
        await loadOverview({ silent: true });
      } else {
        showToast('Thao tác hàng loạt đánh giá thất bại.', 'error');
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkProductsStatus = async (status: 'active' | 'draft') => {
    if (!selectedProductIds.length) return;
    setBulkBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'products_status', ids: selectedProductIds, status }),
      });
      if (res.ok) {
        showToast(
          `Đã chuyển ${selectedProductIds.length} sản phẩm sang "${status === 'active' ? 'Đang bán' : 'Bản nháp'}".`,
        );
        setSelectedProductIds([]);
        await loadOverview({ silent: true });
      } else {
        showToast(`Không thể cập nhật trạng thái hàng loạt (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi cập nhật hàng loạt.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkProductsDelete = async () => {
    if (!selectedProductIds.length) return;
    if (!window.confirm(`Xóa vĩnh viễn ${selectedProductIds.length} sản phẩm đã chọn?`)) return;
    setBulkBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'products_delete', ids: selectedProductIds }),
      });
      if (res.ok) {
        for (const id of selectedProductIds) {
          productDetailCacheRef.current.delete(id);
        }
        activeProductRequestRef.current = null;
        showToast(`Đã xóa ${selectedProductIds.length} sản phẩm.`);
        setSelectedProductIds([]);
        setEditingProduct(null);
        await loadOverview({ silent: true });
      } else {
        showToast(`Không thể xóa hàng loạt (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi xóa hàng loạt.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDuplicateProduct = async (productId: string) => {
    setBulkBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'product_duplicate', id: productId }),
      });
      const json = (await res.json()) as { ok?: boolean; id?: string; error?: string };
      if (res.ok && json.ok) {
        showToast('Đã nhân bản sản phẩm ở trạng thái Bản nháp!');
        await loadOverview({ silent: true });
      } else {
        showToast(json.error ?? `Không thể nhân bản sản phẩm (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi nhân bản sản phẩm.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleQuickUpdateVariant = async (
    variant: Product['variants'][number],
    priceUsdCents: number,
    compareAtPriceCents: number | null,
    stockQuantity: number,
    sapo?: { sapoVariantId?: string | null; sapoSku?: string | null },
  ) => {
    try {
      const res = await fetch('/api/admin/variants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...variant,
          priceUsdCents,
          compareAtPriceCents,
          stockQuantity,
          ...(sapo !== undefined
            ? {
                sapoVariantId: sapo.sapoVariantId ?? null,
                sapoSku: sapo.sapoSku ?? null,
              }
            : {}),
        }),
      });
      if (res.ok) {
        showToast(`Đã cập nhật SKU ${variant.sku}!`);
        await refreshActiveProductAndOverview(variant.productId);
      } else {
        showToast(`Không thể cập nhật SKU ${variant.sku} (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi cập nhật biến thể.', 'error');
    }
  };

  const handleDeleteVariant = async (variantId: string) => {
    try {
      const res = await fetch(`/api/admin/variants?id=${encodeURIComponent(variantId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast('Đã xóa biến thể.');
        await refreshActiveProductAndOverview();
      } else {
        showToast(`Không thể xóa biến thể (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi xóa biến thể.', 'error');
    }
  };

  const handleAdminLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    window.location.reload();
  };

  const formatAiProviderLabel = (provider?: string) => {
    if (provider === 'gemini') return 'Gemini 2.5 Flash';
    if (provider === 'cloudflare-workers-ai') return 'Cloudflare Workers AI';
    return provider ?? 'AI Studio';
  };

  const handleAiProductSeo = async () => {
    if (!pTitle.trim() && !pDesc.trim()) {
      showToast('Nhập ít nhất Tên sản phẩm hoặc Mô tả để AI dịch & viết SEO.', 'error');
      return;
    }
    setAiProductBusy(true);
    try {
      const categoryName = data?.categories.find((c) => c.id === pCatId)?.name ?? '';
      const res = await fetch('/api/admin/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'product_seo_copy',
          title: pTitle,
          categoryName,
          subtitle: pSubtitle,
          description: pDesc,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        provider?: string;
        title?: string;
        subtitle?: string;
        description?: string;
        seoTitle?: string;
        seoDescription?: string;
      };
      if (res.ok && json.ok !== false) {
        if (json.title) {
          setPTitle(json.title);
          if (!pSlug.trim()) {
            setPSlug(
              json.title
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, ''),
            );
          }
        }
        if (json.subtitle !== undefined) setPSubtitle(json.subtitle);
        if (json.description !== undefined) setPDesc(json.description);
        if (json.seoTitle !== undefined) setPSeoTitle(json.seoTitle);
        if (json.seoDescription !== undefined) setPSeoDesc(json.seoDescription);
        showToast(`Đã AI dịch & viết SEO (EN) bằng ${formatAiProviderLabel(json.provider)}!`);
      } else {
        showToast(json.error ?? `AI dịch & viết SEO thất bại (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi gọi AI dịch & viết SEO.', 'error');
    } finally {
      setAiProductBusy(false);
    }
  };

  const handleAiBulkDraftSeo = async () => {
    setAiBulkDraftBusy(true);
    try {
      const res = await fetch('/api/admin/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'bulk_draft_seo', limit: 5 }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        updated?: number;
        provider?: string;
        titles?: string[];
      };
      if (res.ok && json.ok !== false) {
        productDetailCacheRef.current.clear();
        const count = json.updated ?? 0;
        showToast(
          count > 0
            ? `Đã tối ưu AI SEO cho ${count} sản phẩm Bản nháp (${formatAiProviderLabel(json.provider)})!`
            : 'Không có sản phẩm Bản nháp nào cần tối ưu thêm.',
        );
        await loadOverview({ silent: true });
      } else {
        showToast(json.error ?? `AI SEO hàng loạt thất bại (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi chạy AI SEO cho Bản nháp.', 'error');
    } finally {
      setAiBulkDraftBusy(false);
    }
  };

  const handleAiReviewReply = async (rev: Review & { productTitle: string }) => {
    setReviewReplyBusyId(rev.id);
    try {
      const res = await fetch('/api/admin/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'review_reply',
          productTitle: rev.productTitle,
          authorName: rev.authorName,
          rating: rev.rating,
          reviewTitle: rev.title,
          reviewBody: rev.body,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        provider?: string;
        reply?: string;
      };
      if (res.ok && json.ok !== false && json.reply) {
        setReviewReplies((prev) => ({
          ...prev,
          [rev.id]: { reply: json.reply!, provider: json.provider },
        }));
        showToast(`Đã gợi ý câu trả lời (EN) bằng ${formatAiProviderLabel(json.provider)}!`);
      } else {
        showToast(json.error ?? `Không thể tạo gợi ý trả lời (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi gọi AI gợi ý trả lời.', 'error');
    } finally {
      setReviewReplyBusyId(null);
    }
  };

  const handleCopyReviewReply = async (replyText: string) => {
    try {
      await navigator.clipboard.writeText(replyText);
      showToast('Đã copy câu trả lời tiếng Anh!');
    } catch {
      showToast('Không thể copy tự động, hãy chọn và copy thủ công.', 'error');
    }
  };

  const handleTriggerRestockNotify = async () => {
    setRestockNotifyBusy(true);
    try {
      const res = await fetch('/api/admin/restock-notify', { method: 'POST' });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        matched?: number;
        sent?: number;
        dryRun?: boolean;
      };
      if (res.ok && json.ok !== false) {
        const matched = json.matched ?? 0;
        const sent = json.sent ?? 0;
        if (matched === 0) {
          showToast('Hiện chưa có khách chờ nào có SKU đã về hàng lại.');
        } else if (json.dryRun) {
          showToast(
            `Đã tìm thấy ${matched} khách chờ có hàng (chế độ xem trước — cấu hình Resend để gửi email thật).`,
          );
        } else {
          showToast(`Đã tìm thấy ${matched} khách chờ có hàng và gửi ${sent} email báo hàng về!`);
        }
        await loadCrm();
      } else {
        showToast(json.error ?? `Không thể gửi email báo hàng về (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi gửi email báo hàng về.', 'error');
    } finally {
      setRestockNotifyBusy(false);
    }
  };

  const handleReviewAction = async (
    reviewId: string,
    action: 'approved' | 'pending' | 'delete',
  ) => {
    try {
      let res: Response;
      if (action === 'delete') {
        res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(reviewId)}`, {
          method: 'DELETE',
        });
      } else {
        res = await fetch('/api/admin/reviews', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reviewId, status: action }),
        });
      }
      if (res.ok) {
        showToast(
          action === 'delete'
            ? 'Đã xóa đánh giá.'
            : action === 'approved'
              ? 'Đã duyệt hiển thị đánh giá lên web.'
              : 'Đã tạm ẩn đánh giá.',
        );
        await loadOverview({ silent: true });
      } else {
        showToast(`Thao tác đánh giá thất bại (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi cập nhật đánh giá.', 'error');
    }
  };

  const handleApplyCampaignDiscount = async () => {
    const pct = Math.min(80, Math.max(10, Math.round(Number(campaignDiscountPct) || 50)));
    setCampaignDiscountPct(pct);
    setCampaignBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'campaign_discount',
          scope: campaignScope,
          discountPercent: pct,
          mode: campaignMode,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        updated?: number;
        updatedVariants?: number;
        message?: string;
        error?: string;
      };
      if (res.ok && json.ok !== false) {
        productDetailCacheRef.current.clear();
        const count = json.updated ?? json.updatedVariants ?? 0;
        showToast(
          json.message ?? `Đã áp dụng chiến dịch giảm ${pct}% cho ${count} biến thể!`,
        );
        await loadOverview({ silent: true });
      } else {
        showToast(json.error ?? `Không thể áp dụng giảm giá hàng loạt (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi áp dụng chiến dịch giảm giá.', 'error');
    } finally {
      setCampaignBusy(false);
    }
  };

  const handleRestoreCampaignPrices = async () => {
    if (
      !window.confirm(
        'Bạn có chắc muốn khôi phục toàn bộ giá bán về mức trước khi chạy Flash Sale không?',
      )
    ) {
      return;
    }
    setCampaignBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'campaign_restore_prices' }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        restored?: number;
        updated?: number;
        message?: string;
        error?: string;
      };
      if (res.ok && json.ok !== false) {
        productDetailCacheRef.current.clear();
        const count = json.restored ?? json.updated ?? 0;
        showToast(json.message ?? `Đã khôi phục giá gốc trước Sale cho ${count} biến thể!`);
        await loadOverview({ silent: true });
      } else {
        showToast(json.error ?? `Không thể khôi phục giá trước Sale (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi khôi phục giá trước Sale.', 'error');
    } finally {
      setCampaignBusy(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!settingsDraft) return;
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settingsDraft),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        settings?: StoreSiteSettings;
        error?: string;
      };
      if (res.ok && json.ok) {
        settingsDirtyRef.current = false;
        setSettingsDirty(false);
        if (json.settings) {
          setSettingsDraft(normalizeSettings(json.settings));
        }
        showToast('Đã lưu toàn bộ cài đặt, ảnh Trang chủ & phí ship vào D1!');
        await loadOverview({ silent: true, forceSettingsSync: true });
      } else {
        showToast(json.error ?? `Không thể lưu cài đặt (HTTP ${res.status}).`, 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi lưu cài đặt.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredProducts = useMemo(() => {
    if (!data) return [];
    const q = productSearch.trim().toLowerCase();
    return data.products.filter((p) => {
      if (productCategoryFilter !== 'all' && p.categoryId !== productCategoryFilter) {
        return false;
      }
      if (productStatusFilter === 'active' && p.status !== 'active') return false;
      if (productStatusFilter === 'draft' && p.status !== 'draft') return false;
      if (productStatusFilter === 'featured' && !p.isFeatured) return false;
      if (productStatusFilter === 'out_of_stock' && p.outOfStockCount <= 0) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.categorySlug.toLowerCase().includes(q)
      );
    });
  }, [data, productSearch, productCategoryFilter, productStatusFilter]);

  const totalProductPages = Math.max(1, Math.ceil(filteredProducts.length / PRODUCT_PAGE_SIZE));
  const safeProductPage = Math.min(productPage, totalProductPages);
  const paginatedProducts = useMemo(
    () =>
      filteredProducts.slice(
        (safeProductPage - 1) * PRODUCT_PAGE_SIZE,
        safeProductPage * PRODUCT_PAGE_SIZE,
      ),
    [filteredProducts, safeProductPage],
  );

  const blogProducts = useMemo(
    () =>
      (data?.products ?? []).map(
        (p) =>
          ({
            id: p.id,
            slug: p.slug,
            title: p.title,
            images: p.primaryImage ? [p.primaryImage] : [],
          }) as unknown as Product,
      ),
    [data?.products],
  );

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] text-xs font-semibold tracking-[0.14em] uppercase">
        Đang tải dữ liệu quản trị Phamilash...
      </div>
    );
  }

  if (!data || !settingsDraft) return null;

  const adminTabs = [
    { id: 'overview', label: 'Tổng quan', Icon: LayoutDashboard, badge: null },
    { id: 'products', label: 'Sản phẩm', Icon: Package, badge: data.products.length },
    { id: 'categories', label: 'Danh mục', Icon: FolderTree, badge: data.categories.length },
    { id: 'blog', label: 'Bài viết & SEO-GEO', Icon: FileText, badge: null },
    { id: 'media', label: 'Thư viện Media R2', Icon: Images, badge: null },
    { id: 'orders', label: 'Đơn hàng', Icon: ShoppingBag, badge: data.orders.length },
    {
      id: 'reviews',
      label: 'Đánh giá',
      Icon: MessageSquare,
      badge: data.stats.pendingReviews > 0 ? `${data.stats.pendingReviews} mới` : null,
      highlight: data.stats.pendingReviews > 0,
    },
    { id: 'crm', label: 'Mã giảm giá & Khách', Icon: Tag, badge: crm?.coupons.length ?? 0 },
    { id: 'settings', label: 'Cài đặt & Thương hiệu', Icon: Settings, badge: null },
    { id: 'system', label: 'Hệ thống & Go-Live', Icon: Server, badge: null },
  ] as const;

  const activeTabMeta = adminTabs.find((t) => t.id === tab) ?? adminTabs[0];
  const hasOpenProductEditor = Boolean(editingProduct || isCreatingProduct || loadingProductId);

  const activeProductIndex = editingProduct
    ? filteredProducts.findIndex((p) => p.id === editingProduct.id)
    : -1;
  const navigateAdjacentProduct = (delta: -1 | 1) => {
    if (activeProductIndex < 0) return;
    const next = filteredProducts[activeProductIndex + delta];
    if (next) void fetchProductDetail(next.id);
  };

  return (
    <div className="min-h-screen bg-[#f6f6f7] pb-[max(2rem,env(safe-area-inset-bottom))] text-[#282828]">
      {/* Thanh tiêu đề Quản trị */}
      <header className="sticky top-0 z-30 border-b border-white/15 bg-[var(--color-chrome-bg)] text-white shadow-xs">
        <div className="flex h-14 w-full items-center justify-between gap-2 px-3 sm:h-15 sm:px-5 lg:px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              aria-label="Mở menu quản trị"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/25 text-white hover:border-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label={navCollapsed ? 'Mở rộng menu quản trị' : 'Thu gọn menu quản trị'}
              title={navCollapsed ? 'Mở rộng thanh điều hướng (phím [)' : 'Thu gọn thanh điều hướng (phím [)'}
              onClick={toggleNavCollapsed}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 text-white/85 transition hover:border-white/50 hover:bg-white/10 hover:text-white lg:inline-flex"
            >
              {navCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
            <img
              src="/brand/phami-lash-refined-blush-registered.svg"
              alt="Phami Lash"
              className="h-7 w-auto shrink-0 object-contain"
            />
            <span className="hidden truncate border-l border-white/20 pl-3 text-xs font-semibold tracking-[0.1em] text-white/90 uppercase sm:inline">
              {activeTabMeta.label}
            </span>
            <span className="hidden items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-emerald-300 uppercase whitespace-nowrap md:inline-flex">
              <ShieldCheck className="h-3 w-3 shrink-0" />
              {data.dataSource.toUpperCase()}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => void loadOverview({ fresh: true })}
              title="Tải lại dữ liệu"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/25 px-2.5 text-xs text-white/90 whitespace-nowrap hover:border-white hover:text-white sm:px-3"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Tải lại</span>
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-white px-2.5 text-xs font-semibold tracking-[0.06em] text-[#282828] uppercase whitespace-nowrap hover:opacity-90 sm:px-3.5"
            >
              Xem web
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={handleAdminLogout}
              title="Đăng xuất phiên quản trị"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/25 px-2.5 text-xs text-white/85 whitespace-nowrap hover:border-white hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Slide-Out Navigation Drawer (<lg) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu quản trị"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-[min(82vw,320px)] flex-col bg-white shadow-2xl">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/15 bg-[var(--color-chrome-bg)] px-4 text-white">
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src="/brand/phami-lash-refined-blush-registered.svg"
                  alt="Phami Lash"
                  className="h-7 w-auto shrink-0 object-contain"
                />
                <span className="truncate text-[11px] font-semibold tracking-[0.12em] uppercase text-white/90">
                  Admin {data.dataSource.toUpperCase()}
                </span>
              </div>
              <button
                type="button"
                aria-label="Đóng menu quản trị"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/25 text-white hover:border-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {adminTabs.map(({ id, label, Icon, badge }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setMobileMenuOpen(false);
                    scrollToTopOnMobile();
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold tracking-[0.02em] transition ${
                    tab === id
                      ? 'bg-[var(--color-brand-rose)] text-white shadow-xs'
                      : 'text-[#282828] hover:bg-[var(--color-surface-alt)]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge !== null && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        tab === id ? 'bg-white/20 text-white' : 'bg-[#f1f1f3] text-[#555]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* Thông báo lưu thành công / lỗi */}
      {toast && (
        <div
          data-testid="admin-toast"
          className={`fixed right-4 bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium text-white shadow-lg sm:left-auto sm:right-5 sm:bottom-5 ${
            toast.type === 'error' ? 'bg-red-700' : 'bg-[#1c1c1c]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-200" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      <div className="flex w-full flex-col gap-4 px-3 py-4 sm:gap-5 sm:px-5 sm:py-5 lg:flex-row lg:items-start lg:px-6 xl:px-8">
        {/* Menu bên trái (Mobile quick-scroll strip + Desktop collapsible icon rail) */}
        <aside
          className={`relative z-30 min-w-0 lg:sticky lg:top-[72px] lg:shrink-0 lg:transition-[width] lg:duration-200 ${
            navCollapsed ? 'lg:w-[76px]' : 'lg:w-[228px]'
          }`}
        >
          <nav className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
            {adminTabs.map(({ id, label, Icon, badge }) => (
              <button
                key={id}
                type="button"
                data-testid={`admin-tab-mobile-${id}`}
                onClick={() => setTab(id)}
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold tracking-[0.02em] whitespace-nowrap transition ${
                  tab === id
                    ? 'border-[var(--color-brand-rose)] bg-[var(--color-brand-rose)] text-white shadow-xs'
                    : 'border-[var(--color-border)] bg-white text-[#282828] hover:bg-[var(--color-surface-alt)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
                {badge !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      tab === id ? 'bg-white/20 text-white' : 'bg-[#f1f1f3] text-[#555]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <nav
            aria-label="Điều hướng quản trị"
            className={`hidden flex-col gap-1 rounded-2xl border border-[#e5e5e7] bg-white shadow-xs lg:flex ${
              navCollapsed ? 'items-center p-2' : 'p-2.5'
            }`}
          >
            {adminTabs.map(({ id, label, Icon, badge }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`admin-tab-${id}`}
                  aria-label={label}
                  onClick={() => setTab(id)}
                  className={`group relative flex items-center rounded-xl text-left text-xs font-semibold transition ${
                    navCollapsed
                      ? 'h-11 w-11 justify-center'
                      : 'w-full justify-between gap-2 px-3 py-2.5'
                  } ${
                    active
                      ? 'bg-[var(--color-brand-rose)] text-white shadow-xs'
                      : 'text-[#333] hover:bg-[#f4f1f3] hover:text-[#1c1c1c]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    {!navCollapsed && <span className="truncate">{label}</span>}
                  </span>
                  {!navCollapsed && badge !== null && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        active ? 'bg-white/20 text-white' : 'bg-[#f1eff0] text-[#555]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                  {navCollapsed && badge !== null && (
                    <span
                      className={`pointer-events-none absolute -top-1 -right-1.5 inline-flex h-[17px] min-w-[18px] items-center justify-center rounded-full px-1 text-[9px] leading-none font-bold tabular-nums shadow-xs ring-2 ${
                        active
                          ? 'bg-[#22201f] text-white ring-white'
                          : 'bg-[var(--color-brand-rose)] text-white ring-white'
                      }`}
                    >
                      {typeof badge === 'number'
                        ? badge > 999
                          ? '999+'
                          : badge
                        : String(badge).replace(/\s*mới$/i, '')}
                    </span>
                  )}
                  {navCollapsed && (
                    <span className="pointer-events-none invisible absolute left-full z-50 ml-3 flex items-center rounded-lg bg-[#1e1c1b] px-2.5 py-1.5 text-[11px] font-medium text-white opacity-0 shadow-xl ring-1 ring-white/10 whitespace-nowrap transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
                      <span className="absolute -left-1 h-2 w-2 rotate-45 bg-[#1e1c1b]" />
                      {label}
                      {badge !== null ? ` (${badge})` : ''}
                    </span>
                  )}
                </button>
              );
            })}

            <div className={`mt-1 border-t border-[#efefef] pt-2 ${navCollapsed ? '' : 'w-full'}`}>
              <button
                type="button"
                onClick={toggleNavCollapsed}
                title={navCollapsed ? 'Mở rộng menu (phím [)' : 'Thu gọn menu (phím [)'}
                className={`flex items-center rounded-xl text-[11px] font-medium text-[#666] transition hover:bg-[#f4f1f3] hover:text-[#1c1c1c] ${
                  navCollapsed
                    ? 'h-10 w-11 justify-center'
                    : 'w-full justify-between px-3 py-2'
                }`}
              >
                <span className="flex items-center gap-2">
                  {navCollapsed ? (
                    <PanelLeftOpen className="h-4 w-4 shrink-0" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4 shrink-0" />
                  )}
                  {!navCollapsed && <span>Thu gọn menu</span>}
                </span>
                {!navCollapsed && (
                  <kbd className="rounded border border-[#dcdcdc] bg-[#fafafa] px-1.5 py-0.5 font-mono text-[10px] text-[#777]">
                    [
                  </kbd>
                )}
              </button>
            </div>
          </nav>
        </aside>

        {/* Nội dung chính */}
        <main className="min-w-0 flex-1">
          {/* TAB 1: TỔNG QUAN (EXECUTIVE ANALYTICS DASHBOARD) */}
          {tab === 'overview' && (
            <AdminOverviewAnalytics
              stats={data.stats}
              orders={data.orders}
              categories={data.categories}
              lowStockAlerts={data.lowStockAlerts ?? []}
              totalProducts={data.products.length}
              couponsCount={crm?.coupons.length ?? 0}
              onNavigateTab={(nextTab) => setTab(nextTab)}
              onOpenProduct={(productId) => {
                setTab('products');
                void fetchProductDetail(productId);
              }}
              onCreateProduct={() => {
                setTab('products');
                openCreateProduct();
              }}
              onExportOrdersCsv={() =>
                exportCsv('phamilash-orders.csv', [
                  ['Ma don', 'Khach hang', 'Email', 'Trang thai TT', 'Trang thai giao', 'Tong USD', 'Ma van don', 'Ngay tao'],
                  ...data.orders.map((o) => [
                    o.orderNumber,
                    o.customerName,
                    o.customerEmail,
                    o.paymentStatus,
                    o.fulfillmentStatus,
                    (o.totalCents / 100).toFixed(2),
                    o.trackingNumber ?? '',
                    o.createdAt,
                  ]),
                ])
              }
              onRefresh={() => void loadOverview()}
            />
          )}

          {/* TAB 2: SẢN PHẨM & BIẾN THỂ (CHUẨN SHOPEE / TIKTOK SELLER CENTER) */}
          {tab === 'products' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-white px-4 py-3">
                <div className="text-xs font-semibold tracking-[0.06em] text-[#282828] uppercase">
                  Quản lý sản phẩm &amp; Biến thể ({data.products.length} SP)
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={aiBulkDraftBusy}
                    onClick={() => void handleAiBulkDraftSeo()}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-brand-rose)] px-3.5 text-xs font-semibold text-white whitespace-nowrap transition hover:opacity-90 disabled:opacity-50"
                  >
                    {aiBulkDraftBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {aiBulkDraftBusy ? 'Đang AI SEO Bản nháp...' : '✨ AI SEO cho Bản nháp'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('crm')}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-brand-rose)] bg-[var(--color-canvas-blush)] px-3.5 text-xs font-semibold text-[var(--color-brand-rose)] whitespace-nowrap transition hover:bg-[var(--color-brand-rose)] hover:text-white"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Giảm giá hàng loạt toàn site
                  </button>
                </div>
              </div>
              <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:gap-5">
                {/* Danh sách sản phẩm + Bộ lọc + Thao tác hàng loạt */}
                <div
                  className={`${
                    hasOpenProductEditor
                      ? productFocusMode
                        ? 'hidden'
                        : 'hidden lg:block'
                      : 'block'
                  } min-w-0 rounded-2xl border border-[#e5e5e7] bg-white p-3.5 shadow-xs lg:sticky lg:top-[72px] lg:w-[295px] lg:shrink-0 xl:w-[320px]`}
                >
                <div className="flex min-w-0 items-center gap-2">
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Tìm tên SP, đường dẫn hoặc mã SKU..."
                    className="h-10 min-w-0 w-full flex-1 rounded-lg border border-[var(--color-border-strong)] px-3 text-xs focus:border-[#282828] focus:outline-none"
                  />
                  <button
                    type="button"
                    data-testid="admin-new-product-btn"
                    onClick={openCreateProduct}
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-[var(--color-btn-primary-bg)] px-3 text-xs font-semibold tracking-[0.05em] text-white uppercase whitespace-nowrap hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm mới
                  </button>
                </div>

                {/* Lọc Danh mục & Tab Trạng thái nhanh */}
                <div className="mt-3 space-y-2">
                  <select
                    value={productCategoryFilter}
                    onChange={(e) => setProductCategoryFilter(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 pr-8 text-xs focus:border-[#282828] focus:outline-none"
                  >
                    <option value="all">Tất cả danh mục ({data.products.length})</option>
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['all', 'Tất cả'],
                        ['active', 'Đang bán'],
                        ['draft', 'Bản nháp'],
                        ['out_of_stock', 'Có SKU hết hàng'],
                        ['featured', 'Nổi bật'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setProductStatusFilter(key)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                          productStatusFilter === key
                            ? 'bg-[var(--color-brand-rose)] text-white'
                            : 'bg-[var(--color-surface-alt)] text-[#555] hover:bg-[#eaeaea]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Thanh thao tác hàng loạt khi tích chọn sản phẩm */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-3 py-2 text-[11px]">
                  <label className="flex cursor-pointer items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={
                        filteredProducts.length > 0 &&
                        filteredProducts.every((p) => selectedProductIds.includes(p.id))
                      }
                      onChange={(e) =>
                        setSelectedProductIds(
                          e.target.checked ? filteredProducts.map((p) => p.id) : [],
                        )
                      }
                      className="accent-[var(--color-brand-rose)]"
                    />
                    <span>
                      {selectedProductIds.length > 0
                        ? `Đã chọn ${selectedProductIds.length} SP`
                        : `Hiển thị ${filteredProducts.length} sản phẩm`}
                    </span>
                  </label>
                  {selectedProductIds.length > 0 && (
                    <div className="mt-1.5 flex w-full flex-col gap-1.5 border-t border-[var(--color-border)] pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={bulkBusy}
                          onClick={() => handleBulkProductsStatus('active')}
                          className="shrink-0 rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white uppercase whitespace-nowrap disabled:opacity-50"
                        >
                          Bật bán
                        </button>
                        <button
                          type="button"
                          disabled={bulkBusy}
                          onClick={() => handleBulkProductsStatus('draft')}
                          className="shrink-0 rounded-md bg-amber-600 px-2 py-1 text-[10px] font-semibold text-white uppercase whitespace-nowrap disabled:opacity-50"
                        >
                          Ẩn nháp
                        </button>
                        <button
                          type="button"
                          disabled={bulkBusy}
                          onClick={() => void handleBulkProductsFeatured(true)}
                          className="shrink-0 rounded-md bg-[var(--color-brand-rose)] px-2 py-1 text-[10px] font-semibold text-white uppercase whitespace-nowrap disabled:opacity-50"
                        >
                          ★ Nổi bật
                        </button>
                        <button
                          type="button"
                          disabled={bulkBusy}
                          onClick={handleBulkProductsDelete}
                          className="shrink-0 rounded-md bg-red-600 px-2 py-1 text-[10px] font-semibold text-white uppercase whitespace-nowrap disabled:opacity-50"
                        >
                          Xóa
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={bulkProductCatId}
                          onChange={(e) => setBulkProductCatId(e.target.value)}
                          className="h-7 min-w-0 flex-1 rounded-md border border-[var(--color-border-strong)] bg-white px-2 text-[11px]"
                        >
                          <option value="">Đổi danh mục hàng loạt...</option>
                          {data.categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={bulkBusy || !bulkProductCatId}
                          onClick={() => void handleBulkProductsCategory()}
                          className="h-7 shrink-0 rounded-md bg-[#1c1c1c] px-2.5 text-[10px] font-semibold text-white uppercase whitespace-nowrap disabled:opacity-40"
                        >
                          Chuyển
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-3 max-h-[680px] divide-y divide-[#dfdfdf] overflow-y-auto">
                  {paginatedProducts.map((p) => {
                    const checked = selectedProductIds.includes(p.id);
                    const isSelected =
                      loadingProductId === p.id ||
                      (!loadingProductId && editingProduct?.id === p.id);
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center gap-2.5 py-2.5 transition hover:bg-[#f5f5f5] ${
                          isSelected
                            ? 'rounded-lg bg-[var(--color-canvas-blush)]/60 px-2'
                            : 'px-1'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          aria-label={`Chọn ${p.title}`}
                          onChange={(e) =>
                            setSelectedProductIds((prev) =>
                              e.target.checked
                                ? [...prev, p.id]
                                : prev.filter((id) => id !== p.id),
                            )
                          }
                          className="shrink-0 accent-[var(--color-brand-rose)]"
                        />
                        <button
                          type="button"
                          onClick={() => void fetchProductDetail(p.id)}
                          onMouseEnter={() => void prefetchProductDetail(p.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--color-border)] bg-[#eaeaea] text-[#666]">
                            {p.primaryImage ? (
                              <img
                                src={p.primaryImage}
                                alt={p.title}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-4 w-4 opacity-40" />
                            )}
                            {p.imageCount > 1 && (
                              <span className="absolute right-0.5 bottom-0.5 rounded bg-black/70 px-1 text-[9px] font-semibold text-white">
                                {p.imageCount}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold">{p.title}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#666]">
                              <span className="font-semibold text-[#1c1c1c]">
                                ${(p.minPriceUsdCents / 100).toFixed(2)}
                              </span>
                              <span>·</span>
                              <span>{p.variantCount} SKU</span>
                              <span>·</span>
                              <span
                                className={
                                  p.status === 'active'
                                    ? 'font-medium text-[#2e9e7b]'
                                    : 'text-amber-700'
                                }
                              >
                                {p.status === 'active' ? 'Đang bán' : 'Nháp'}
                              </span>
                              {p.outOfStockCount > 0 && (
                                <span className="rounded bg-red-50 px-1 text-[10px] font-semibold text-red-600">
                                  {p.outOfStockCount} hết
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {filteredProducts.length > 0 && (
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3 text-xs">
                    <button
                      type="button"
                      disabled={safeProductPage <= 1}
                      onClick={() => setProductPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-8 items-center rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs font-medium text-[#282828] transition hover:border-[#282828] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ← Trước
                    </button>
                    <span className="font-medium text-[#555]">
                      Trang {safeProductPage} / {totalProductPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeProductPage >= totalProductPages}
                      onClick={() => setProductPage((p) => Math.min(totalProductPages, p + 1))}
                      className="inline-flex h-8 items-center rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs font-medium text-[#282828] transition hover:border-[#282828] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Sau →
                    </button>
                  </div>
                )}
              </div>

              {/* Trình chỉnh sửa sản phẩm, Kho ảnh kéo-thả & Ma trận biến thể */}
              <div
                className={`${
                  hasOpenProductEditor ? 'block' : 'hidden lg:block'
                } min-w-0 flex-1 rounded-2xl border border-[#e5e5e7] bg-white p-4 shadow-xs sm:p-6`}
              >
                {hasOpenProductEditor && (
                  <button
                    type="button"
                    onClick={() => {
                      activeProductRequestRef.current = null;
                      setEditingProduct(null);
                      setIsCreatingProduct(false);
                      setLoadingProductId(null);
                    }}
                    className="lg:hidden mb-4 inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)] px-3.5 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:bg-[#eaeaea]"
                  >
                    ← Quay lại danh sách sản phẩm
                  </button>
                )}
                {loadingProductId && !isCreatingProduct ? (
                  <div className="flex items-center justify-center gap-2 py-20 text-xs font-medium text-[#666]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--color-brand-rose)]" />
                    <span>Đang tải chi tiết sản phẩm &amp; biến thể...</span>
                  </div>
                ) : !editingProduct && !isCreatingProduct ? (
                  <div className="py-20 text-center text-xs text-[#666]">
                    Chọn 1 sản phẩm bên trái để quản lý ảnh bìa/kéo-thả thứ tự ảnh, chỉnh giá USD hàng loạt
                    và ma trận tồn kho — hoặc bấm <strong>+ Thêm mới</strong> để đăng sản phẩm mới.
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ececee] pb-3.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setProductFocusMode((v) => !v)}
                          title={
                            productFocusMode
                              ? 'Hiện lại danh sách sản phẩm bên trái'
                              : 'Ẩn danh sách sản phẩm để sửa toàn màn hình'
                          }
                          className={`hidden h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition lg:inline-flex ${
                            productFocusMode
                              ? 'border-[var(--color-brand-rose)] bg-[var(--color-canvas-blush)] text-[var(--color-brand-rose)]'
                              : 'border-[#d8d8dc] bg-white text-[#444] hover:border-[#282828] hover:text-[#1c1c1c]'
                          }`}
                        >
                          {productFocusMode ? (
                            <>
                              <Minimize2 className="h-3.5 w-3.5" /> Hiện DS SP
                            </>
                          ) : (
                            <>
                              <Maximize2 className="h-3.5 w-3.5" /> Mở rộng
                            </>
                          )}
                        </button>
                        {editingProduct && activeProductIndex >= 0 && (
                          <div className="hidden items-center gap-1 lg:inline-flex">
                            <button
                              type="button"
                              disabled={activeProductIndex <= 0}
                              onClick={() => navigateAdjacentProduct(-1)}
                              title="Sản phẩm trước"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#d8d8dc] bg-white text-[#444] hover:border-[#282828] disabled:opacity-35"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={activeProductIndex >= filteredProducts.length - 1}
                              onClick={() => navigateAdjacentProduct(1)}
                              title="Sản phẩm tiếp theo"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#d8d8dc] bg-white text-[#444] hover:border-[#282828] disabled:opacity-35"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                        <h2 className="min-w-0 truncate text-sm font-semibold tracking-[0.03em] text-[#1c1c1c]">
                          {isCreatingProduct
                            ? 'Tạo sản phẩm mới'
                            : editingProduct?.title}
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={aiProductBusy}
                          onClick={() => void handleAiProductSeo()}
                          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-brand-rose)] px-3 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
                        >
                          {aiProductBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {aiProductBusy ? 'Đang AI dịch...' : '✨ AI Dịch & Viết SEO (EN)'}
                        </button>
                        {editingProduct && (
                          <>
                            <a
                              href={`/products/${editingProduct.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--color-brand-rose)]/30 px-2.5 text-xs font-medium text-[var(--color-brand-rose)] whitespace-nowrap hover:bg-[var(--color-canvas-blush)]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" /> Xem trên web
                            </a>
                            <button
                              type="button"
                              disabled={bulkBusy}
                              onClick={() => handleDuplicateProduct(editingProduct.id)}
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--color-border-strong)] px-2.5 text-xs font-medium text-[#282828] whitespace-nowrap hover:border-[#282828] disabled:opacity-50"
                            >
                              <Copy className="h-3.5 w-3.5" /> Nhân bản
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(editingProduct.id)}
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-[#de2a2a] whitespace-nowrap hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Xóa
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <form onSubmit={handleSaveProduct} className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2 items-end">
                        <div className="sm:col-span-2">
                          <label className="text-[11px] font-semibold uppercase">
                            Tên sản phẩm (Hiển thị Tiếng Anh trên web) *
                          </label>
                          <input
                            type="text"
                            required
                            value={pTitle}
                            onChange={(e) => setPTitle(e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold uppercase">
                            Đường dẫn (URL Slug) *
                          </label>
                          <input
                            type="text"
                            required
                            value={pSlug}
                            onChange={(e) => setPSlug(e.target.value)}
                            placeholder="vi-du-premade-fans-black"
                            className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold uppercase">Danh mục chính</label>
                          <select
                            value={pCatId}
                            onChange={(e) => setPCatId(e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 pr-8 text-xs"
                          >
                            {data.categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold uppercase">Trạng thái</label>
                          <select
                            value={pStatus}
                            onChange={(e) => setPStatus(e.target.value as 'active' | 'draft')}
                            className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 pr-8 text-xs"
                          >
                            <option value="active">Đang bán (Hiện công khai)</option>
                            <option value="draft">Bản nháp (Ẩn khỏi web)</option>
                          </select>
                        </div>
                        <div className="flex items-end pb-2">
                          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                            <input
                              type="checkbox"
                              checked={pFeatured}
                              onChange={(e) => setPFeatured(e.target.checked)}
                              className="accent-[var(--color-brand-rose)]"
                            />
                            Hiển thị ở dải sản phẩm nổi bật Trang chủ
                          </label>
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold uppercase">
                            Mã nhóm anh em (Sibling Group ID)
                          </label>
                          <input
                            type="text"
                            value={pSiblingGroup}
                            onChange={(e) => setPSiblingGroup(e.target.value)}
                            placeholder="VD: sg-premade-volume-fans"
                            className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold uppercase">
                            Nhãn phân loại (Kiểu chân / Màu)
                          </label>
                          <input
                            type="text"
                            value={pSiblingLabel}
                            onChange={(e) => setPSiblingLabel(e.target.value)}
                            placeholder="VD: Short Stem / Dark Brown"
                            className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[11px] font-semibold uppercase">Phụ đề ngắn</label>
                          <input
                            type="text"
                            value={pSubtitle}
                            onChange={(e) => setPSubtitle(e.target.value)}
                            className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[11px] font-semibold uppercase">Mô tả chi tiết</label>
                          <textarea
                            rows={3}
                            value={pDesc}
                            onChange={(e) => setPDesc(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[var(--color-border-strong)] p-3 text-xs"
                          />
                        </div>
                      </div>

                      {/* Trình quản lý ảnh sản phẩm chuẩn Shopee / TikTok Shop */}
                      <AdminProductMediaManager
                        images={pImages}
                        onChange={setPImages}
                        onToast={showToast}
                        folder="products"
                      />

                      {/* Khung Tối ưu SEO sản phẩm (Kiểu RankMath / Yoast WordPress) */}
                      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)]/60 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-brand-rose)] uppercase">
                            Tối ưu SEO sản phẩm (Google Search Snippet)
                          </span>
                          <span className="text-[10px] text-[#666]">
                            Tiêu đề {(pSeoTitle || pTitle).length}/60 · Mô tả {(pSeoDesc || pSubtitle).length}/160
                          </span>
                        </div>
                        <div className="rounded-lg border border-[var(--color-border)] bg-white p-3">
                          <div className="truncate text-[11px] text-[#1a7f37]">
                            phamilash.com › products › {pSlug || 'product-slug'}
                          </div>
                          <div className="mt-0.5 truncate text-sm font-medium text-[#1a0dab]">
                            {(pSeoTitle || pTitle || 'Product Title').slice(0, 68)} | Phami Lash
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-xs text-[#4d5156]">
                            {(pSeoDesc || pSubtitle || pDesc || 'Professional lash extension supplies shipped worldwide.').slice(0, 165)}
                          </div>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="text-[11px] font-semibold uppercase">
                              Tiêu đề SEO (EN, 50–60 ký tự)
                            </label>
                            <input
                              type="text"
                              value={pSeoTitle}
                              onChange={(e) => setPSeoTitle(e.target.value)}
                              placeholder={pTitle || 'Để trống sẽ tự lấy theo Tên sản phẩm'}
                              className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 pr-8 text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold uppercase">
                              Mô tả Meta SEO (EN, 140–160 ký tự)
                            </label>
                            <input
                              type="text"
                              value={pSeoDesc}
                              onChange={(e) => setPSeoDesc(e.target.value)}
                              placeholder={pSubtitle || 'Tóm tắt lợi ích & thông số mi chuẩn tìm kiếm...'}
                              className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 pr-8 text-xs"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5e5e7] bg-white/95 px-4 py-2.5 shadow-md backdrop-blur">
                        <span className="text-xs text-[#555]">
                          {isCreatingProduct
                            ? 'Đang tạo sản phẩm mới'
                            : `Trạng thái: ${pStatus === 'active' ? 'Đang bán' : 'Bản nháp'} · ${pImages.length} ảnh`}
                        </span>
                        <button
                          type="submit"
                          data-testid="admin-save-product-btn"
                          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[var(--color-btn-primary-bg)] px-5 text-xs font-semibold tracking-[0.08em] text-white uppercase whitespace-nowrap hover:opacity-90"
                        >
                          <Save className="h-4 w-4" />
                          Lưu sản phẩm, SEO &amp; Thứ tự ảnh
                        </button>
                      </div>
                    </form>

                    {/* Bảng Biến thể, Áp dụng hàng loạt & Trình sinh ma trận SKU */}
                    {editingProduct && (
                      <div className="border-t border-[#dfdfdf] pt-6">
                        <AdminVariantMatrixManager
                          product={editingProduct}
                          onRefresh={refreshActiveProductAndOverview}
                          onToast={showToast}
                          onQuickSaveVariant={handleQuickUpdateVariant}
                          onDeleteVariant={handleDeleteVariant}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
              </div>
            </div>
          )}

          {/* TAB 2B: DANH MỤC SẢN PHẨM (KIỂU WORDPRESS CATEGORIES) */}
          {tab === 'categories' && (
            <AdminCategoryManager
              onRefreshOverview={() => loadOverview({ silent: true })}
              onToast={showToast}
            />
          )}

          {/* TAB 2C: BÀI VIẾT KIẾN THỨC & SEO-GEO (KIỂU WORDPRESS + RANKMATH) */}
          {tab === 'blog' && (
            <AdminBlogManager products={blogProducts} onToast={showToast} />
          )}

          {/* TAB 2D: THƯ VIỆN MEDIA R2 (KIỂU WORDPRESS MEDIA LIBRARY) */}
          {tab === 'media' && <AdminMediaLibraryTab onToast={showToast} />}

          {/* TAB 3: ĐƠN HÀNG (CHUẨN SÀN TMĐT + IN INVOICE XUẤT KHẨU + SAPO) */}
          {tab === 'orders' && (
            <AdminOrderManager
              orders={data.orders}
              onRefresh={() => loadOverview({ silent: true })}
              onToast={showToast}
            />
          )}

          {/* TAB 4: DUYỆT ĐÁNH GIÁ */}
          {tab === 'reviews' && (
            <div className="space-y-3">
              {/* Thanh chọn & thao tác hàng loạt đánh giá */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--color-border)] bg-white px-4 py-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#1c1c1c]">
                  <input
                    type="checkbox"
                    checked={
                      data.reviews.length > 0 &&
                      data.reviews.every((r) => selectedReviewIds.includes(r.id))
                    }
                    onChange={(e) =>
                      setSelectedReviewIds(
                        e.target.checked ? data.reviews.map((r) => r.id) : [],
                      )
                    }
                    className="h-4 w-4 accent-[var(--color-brand-rose)]"
                  />
                  <span>
                    {selectedReviewIds.length > 0
                      ? `Đã chọn ${selectedReviewIds.length}/${data.reviews.length} đánh giá`
                      : `Chọn tất cả (${data.reviews.length} đánh giá)`}
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  {data.stats.pendingReviews > 0 && selectedReviewIds.length === 0 && (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() =>
                        void handleBulkReviews(
                          'approved',
                          data.reviews.filter((r) => r.status !== 'approved').map((r) => r.id),
                        )
                      }
                      className="inline-flex h-9 shrink-0 items-center rounded-lg bg-[#2e9e7b] px-3.5 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
                    >
                      Duyệt nhanh tất cả chờ duyệt ({data.stats.pendingReviews})
                    </button>
                  )}
                  {selectedReviewIds.length > 0 && (
                    <>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkReviews('approved')}
                        className="inline-flex h-9 shrink-0 items-center rounded-lg bg-[#2e9e7b] px-3 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
                      >
                        Duyệt ({selectedReviewIds.length})
                      </button>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkReviews('pending')}
                        className="inline-flex h-9 shrink-0 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-50"
                      >
                        Tạm ẩn ({selectedReviewIds.length})
                      </button>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkReviews('delete')}
                        className="inline-flex h-9 shrink-0 items-center rounded-lg bg-red-600 px-3 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
                      >
                        Xóa ({selectedReviewIds.length})
                      </button>
                    </>
                  )}
                </div>
              </div>

              {data.reviews.map((rev) => {
                const suggested = reviewReplies[rev.id];
                const isGeneratingReply = reviewReplyBusyId === rev.id;
                const revChecked = selectedReviewIds.includes(rev.id);
                return (
                  <div
                    key={rev.id}
                    className={`space-y-3 rounded-xl border bg-white p-4 sm:p-5 text-xs transition ${
                      revChecked
                        ? 'border-[var(--color-brand-rose)] ring-2 ring-[var(--color-brand-rose)]/20'
                        : 'border-[var(--color-border)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex min-w-0 max-w-2xl flex-1 items-start gap-3">
                        <input
                          type="checkbox"
                          checked={revChecked}
                          aria-label={`Chọn đánh giá ${rev.title}`}
                          onChange={() =>
                            setSelectedReviewIds((prev) =>
                              prev.includes(rev.id)
                                ? prev.filter((id) => id !== rev.id)
                                : [...prev, rev.id],
                            )
                          }
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-brand-rose)]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                rev.status === 'approved'
                                  ? 'bg-emerald-50 text-[#2e9e7b]'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {rev.status === 'approved' ? 'Đã duyệt' : 'Chờ duyệt'}
                            </span>
                            <span className="font-semibold">{rev.productTitle}</span>
                            <span className="text-[#f6a429]">{'★'.repeat(rev.rating)}</span>
                          </div>
                          <div className="mt-2 font-semibold">
                            {rev.title} — <span className="font-normal text-[#666]">{rev.authorName}</span>
                          </div>
                          <p className="mt-1 text-[#666]">{rev.body}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isGeneratingReply}
                          onClick={() => void handleAiReviewReply(rev)}
                          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-brand-rose)] bg-[var(--color-canvas-blush)] px-3 text-[11px] font-semibold text-[var(--color-brand-rose)] whitespace-nowrap hover:bg-[var(--color-brand-rose)] hover:text-white disabled:opacity-50"
                        >
                          {isGeneratingReply ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {isGeneratingReply ? 'Đang gợi ý...' : '✨ AI Gợi ý trả lời (EN)'}
                        </button>
                        {rev.status !== 'approved' ? (
                          <button
                            type="button"
                            onClick={() => handleReviewAction(rev.id, 'approved')}
                            className="inline-flex h-8 shrink-0 items-center rounded-lg bg-[#2e9e7b] px-3 text-[11px] font-semibold text-white uppercase whitespace-nowrap"
                          >
                            Duyệt hiển thị
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReviewAction(rev.id, 'pending')}
                            className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[var(--color-border-strong)] px-3 text-[11px] font-semibold uppercase whitespace-nowrap"
                          >
                            Tạm ẩn
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleReviewAction(rev.id, 'delete')}
                          className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[#de2a2a] px-3 text-[11px] font-semibold text-[#de2a2a] uppercase whitespace-nowrap"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>

                    {suggested && (
                      <div className="rounded-lg border border-[var(--color-brand-rose)]/25 bg-[var(--color-canvas-blush)]/40 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-brand-rose)]">
                            <Sparkles className="h-3.5 w-3.5" />
                            Gợi ý trả lời tiếng Anh ({formatAiProviderLabel(suggested.provider)})
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyReviewReply(suggested.reply)}
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-brand-rose)] px-3 text-[11px] font-semibold text-white whitespace-nowrap hover:opacity-90"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Copy câu trả lời
                          </button>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#282828]">
                          {suggested.reply}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 5: CÀI ĐẶT, CỜ TÍNH NĂNG, PHÍ SHIP, BANNER & MÀU THƯƠNG HIỆU */}
          {tab === 'settings' && (
            <div className="space-y-6">
              {/* 1. Công tắc tính năng */}
              <section className="border border-[var(--color-border)] rounded-xl bg-white p-4 sm:p-6">
                <h2 className="text-xs font-semibold tracking-[0.08em] uppercase">
                  1. Công tắc Bật / Tắt tính năng (Feature Flags)
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(Object.keys(settingsDraft.featureFlags) as Array<keyof FeatureFlags>).map(
                    (key) => {
                      const on = settingsDraft.featureFlags[key];
                      const meta = FLAG_LABELS_VI[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          data-testid={`admin-flag-${key}`}
                          onClick={() =>
                            editSettingsDraft({
                              ...settingsDraft,
                              featureFlags: {
                                ...settingsDraft.featureFlags,
                                [key]: !on,
                              },
                            })
                          }
                          className={`flex flex-col justify-between border p-3.5 text-left text-xs transition ${
                            on
                              ? 'border-[#282828] bg-[#f5f5f5]'
                              : 'border-[#dfdfdf] bg-white text-[#666]'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="font-semibold text-[#282828]">{meta.title}</span>
                            <span
                              className={`shrink-0 px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                on ? 'bg-[#282828] text-white' : 'bg-[#dfdfdf] text-[#666]'
                              }`}
                            >
                              {on ? 'BẬT' : 'TẮT'}
                            </span>
                          </div>
                          <span className="mt-1.5 text-[11px] font-light text-[#666]">
                            {meta.desc}
                          </span>
                        </button>
                      );
                    },
                  )}
                </div>
              </section>

              {/* 2. Màu sắc & Nhận diện thương hiệu */}
              <section className="border border-[var(--color-border)] rounded-xl bg-white p-4 sm:p-6">
                <h2 className="text-xs font-semibold tracking-[0.08em] uppercase">
                  2. Nhận diện &amp; Bộ màu thương hiệu (Áp dụng ngay toàn web)
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase">Tên thương hiệu</label>
                    <input
                      type="text"
                      value={settingsDraft.brand.brandName}
                      onChange={(e) =>
                        editSettingsDraft({
                          ...settingsDraft,
                          brand: { ...settingsDraft.brand, brandName: e.target.value },
                        })
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase">
                      Chữ phụ thanh thông báo (EN)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.brand.announcementPrefix}
                      onChange={(e) =>
                        editSettingsDraft({
                          ...settingsDraft,
                          brand: { ...settingsDraft.brand, announcementPrefix: e.target.value },
                        })
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase">
                      Độ bo góc giao diện (px)
                    </label>
                    <select
                      value={settingsDraft.brand.borderRadiusPx}
                      onChange={(e) =>
                        editSettingsDraft({
                          ...settingsDraft,
                          brand: {
                            ...settingsDraft.brand,
                            borderRadiusPx: Number(e.target.value),
                          },
                        })
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 pr-8 text-xs"
                    >
                      <option value={0}>0px (Vuông sắc nét chuẩn mẫu)</option>
                      <option value={4}>4px (Bo nhẹ hiện đại)</option>
                      <option value={8}>8px (Bo mềm sang trọng)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase">
                      Màu nền Header &amp; Footer
                    </label>
                    <input
                      type="color"
                      value={settingsDraft.brand.chromeBg}
                      onChange={(e) =>
                        editSettingsDraft({
                          ...settingsDraft,
                          brand: { ...settingsDraft.brand, chromeBg: e.target.value },
                        })
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] p-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase">
                      Màu nút mua hàng chính
                    </label>
                    <input
                      type="color"
                      value={settingsDraft.brand.btnPrimaryBg}
                      onChange={(e) =>
                        editSettingsDraft({
                          ...settingsDraft,
                          brand: { ...settingsDraft.brand, btnPrimaryBg: e.target.value },
                        })
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] p-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase">
                      Màu nhãn giảm giá (Save %)
                    </label>
                    <input
                      type="color"
                      value={settingsDraft.brand.saleAccent}
                      onChange={(e) =>
                        editSettingsDraft({
                          ...settingsDraft,
                          brand: { ...settingsDraft.brand, saleAccent: e.target.value },
                        })
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] p-1"
                    />
                  </div>
                </div>
              </section>

              {/* 3. Khu vực giao hàng & Ngưỡng Freeship */}
              <section className="border border-[var(--color-border)] rounded-xl bg-white p-4 sm:p-6">
                <h2 className="text-xs font-semibold tracking-[0.08em] uppercase">
                  3. Khu vực vận chuyển &amp; Ngưỡng Freeship (Tính bằng USD)
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {(Object.keys(settingsDraft.shippingZones) as ShippingZoneId[]).map(
                    (zoneId) => {
                      const z = settingsDraft.shippingZones[zoneId];
                      return (
                        <div key={zoneId} className="border border-[#dfdfdf] bg-[#f5f5f5] p-4">
                          <div className="text-xs font-semibold uppercase">
                            {ZONE_LABELS_VI[zoneId]} ({z.name})
                          </div>
                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3 items-end">
                            <div>
                              <label className="block truncate text-[10px] text-[#666] uppercase">
                                Freeship từ ($)
                              </label>
                              <input
                                type="number"
                                step="1"
                                value={Math.round(z.freeShippingThresholdUsdCents / 100)}
                                onChange={(e) =>
                                  editSettingsDraft({
                                    ...settingsDraft,
                                    shippingZones: {
                                      ...settingsDraft.shippingZones,
                                      [zoneId]: {
                                        ...z,
                                        freeShippingThresholdUsdCents:
                                          Math.max(0, Number(e.target.value)) * 100,
                                      },
                                    },
                                  })
                                }
                                className="mt-1 h-9 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[#666] uppercase">
                                Ship thường ($)
                              </label>
                              <input
                                type="number"
                                step="1"
                                value={Math.round(z.standardRateUsdCents / 100)}
                                onChange={(e) =>
                                  editSettingsDraft({
                                    ...settingsDraft,
                                    shippingZones: {
                                      ...settingsDraft.shippingZones,
                                      [zoneId]: {
                                        ...z,
                                        standardRateUsdCents:
                                          Math.max(0, Number(e.target.value)) * 100,
                                      },
                                    },
                                  })
                                }
                                className="mt-1 h-9 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[#666] uppercase">
                                Ship nhanh ($)
                              </label>
                              <input
                                type="number"
                                step="1"
                                value={Math.round(z.expressRateUsdCents / 100)}
                                onChange={(e) =>
                                  editSettingsDraft({
                                    ...settingsDraft,
                                    shippingZones: {
                                      ...settingsDraft.shippingZones,
                                      [zoneId]: {
                                        ...z,
                                        expressRateUsdCents:
                                          Math.max(0, Number(e.target.value)) * 100,
                                      },
                                    },
                                  })
                                }
                                className="mt-1 h-9 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              </section>

              {/* 4. Banner Trang chủ (Có Preview ảnh + Thêm / Xóa / Đổi thứ tự) */}
              <section className="rounded-xl border border-[var(--color-border)] bg-white p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold tracking-[0.08em] uppercase">
                    4. Slide Banner Trang chủ ({settingsDraft.heroSlides.length} slide)
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      editSettingsDraft({
                        ...settingsDraft,
                        heroSlides: [
                          ...settingsDraft.heroSlides,
                          {
                            id: `slide-${Date.now()}`,
                            eyebrow: 'NEW STUDIO COLLECTION',
                            title: 'PHAMI LASH STUDIO ESSENTIALS',
                            subtitle: 'Direct factory pricing with worldwide DHL/FedEx shipping.',
                            ctaLabel: 'SHOP NOW',
                            ctaHref: '/collections/all',
                            imageUrl: '',
                          },
                        ],
                      })
                    }
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-brand-rose)] px-3 text-[11px] font-semibold text-[var(--color-brand-rose)] uppercase whitespace-nowrap hover:bg-[var(--color-brand-rose)] hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm Slide mới
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[#e6d5dc] bg-[#fdf7f9] px-3 py-2 text-[11px] text-[#5c3040]">
                  <span className="font-semibold">
                    Kích thước chuẩn: {ADMIN_IMAGE_SPECS.heroBanner.recommendedSize}
                  </span>
                  <span>· Tỷ lệ {ADMIN_IMAGE_SPECS.heroBanner.aspectRatioLabel}</span>
                  <span>· {ADMIN_IMAGE_SPECS.heroBanner.formatLabel} ({ADMIN_IMAGE_SPECS.heroBanner.maxSizeLabel})</span>
                </div>
                <div className="mt-4 space-y-4">
                  {settingsDraft.heroSlides.map((slide, idx) => (
                    <div
                      key={slide.id}
                      className="grid gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-4 sm:grid-cols-12"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-12">
                        <span className="text-xs font-semibold uppercase">
                          Slide số 0{idx + 1}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const next = [...settingsDraft.heroSlides];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              editSettingsDraft({ ...settingsDraft, heroSlides: next });
                            }}
                            title="Di chuyển lên"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border-strong)] bg-white disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === settingsDraft.heroSlides.length - 1}
                            onClick={() => {
                              const next = [...settingsDraft.heroSlides];
                              [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                              editSettingsDraft({ ...settingsDraft, heroSlides: next });
                            }}
                            title="Di chuyển xuống"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border-strong)] bg-white disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <label className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--color-btn-primary-bg)] px-3 text-[10px] font-semibold text-white uppercase whitespace-nowrap">
                            <Upload className="h-3 w-3" />
                            Tải ảnh Banner
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleHeroImageUpload(e, idx)}
                              className="hidden"
                            />
                          </label>
                          {settingsDraft.heroSlides.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                editSettingsDraft({
                                  ...settingsDraft,
                                  heroSlides: settingsDraft.heroSlides.filter((_, i) => i !== idx),
                                })
                              }
                              title="Xóa slide"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Preview ảnh Banner hiện có */}
                      <div className="sm:col-span-4">
                        <div className="relative flex aspect-[16/9] items-center justify-center overflow-hidden rounded-lg border border-[var(--color-border)] bg-[#22201f] text-[11px] text-white/60">
                          {slide.imageUrl ? (
                            <>
                              <img
                                src={slide.imageUrl}
                                alt={slide.title}
                                className="h-full w-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...settingsDraft.heroSlides];
                                  next[idx] = { ...slide, imageUrl: '' };
                                  editSettingsDraft({ ...settingsDraft, heroSlides: next });
                                }}
                                className="absolute top-1.5 right-1.5 rounded bg-black/75 px-2 py-0.5 text-[10px] text-white"
                              >
                                Gỡ ảnh
                              </button>
                            </>
                          ) : (
                            <span>Chưa có ảnh nền (dùng nền thương hiệu)</span>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-2.5 sm:col-span-8 sm:grid-cols-2">
                        <input
                          type="text"
                          value={slide.title}
                          onChange={(e) => {
                            const next = [...settingsDraft.heroSlides];
                            next[idx] = { ...slide, title: e.target.value };
                            editSettingsDraft({ ...settingsDraft, heroSlides: next });
                          }}
                          placeholder="Tiêu đề lớn (Tiếng Anh)"
                          className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs sm:col-span-2"
                        />
                        <input
                          type="text"
                          value={slide.subtitle}
                          onChange={(e) => {
                            const next = [...settingsDraft.heroSlides];
                            next[idx] = { ...slide, subtitle: e.target.value };
                            editSettingsDraft({ ...settingsDraft, heroSlides: next });
                          }}
                          placeholder="Mô tả ngắn dưới tiêu đề (Tiếng Anh)"
                          className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs sm:col-span-2"
                        />
                        <input
                          type="text"
                          value={slide.ctaLabel}
                          onChange={(e) => {
                            const next = [...settingsDraft.heroSlides];
                            next[idx] = { ...slide, ctaLabel: e.target.value };
                            editSettingsDraft({ ...settingsDraft, heroSlides: next });
                          }}
                          placeholder="Chữ trên nút bấm (CTA)"
                          className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs"
                        />
                        <input
                          type="text"
                          value={slide.ctaHref}
                          onChange={(e) => {
                            const next = [...settingsDraft.heroSlides];
                            next[idx] = { ...slide, ctaHref: e.target.value };
                            editSettingsDraft({ ...settingsDraft, heroSlides: next });
                          }}
                          placeholder="Đường dẫn (/collections/...)"
                          className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 font-mono text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 5. Liên kết Mạng Xã Hội */}
              <section className="rounded-xl border border-[var(--color-border)] bg-white p-4 sm:p-6">
                <h2 className="text-xs font-semibold tracking-[0.08em] uppercase">
                  5. Liên kết Mạng xã hội chính thức (Footer &amp; SEO)
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(
                    [
                      ['facebook', 'Facebook Page', 'https://facebook.com/...'],
                      ['tiktok', 'TikTok Shop / Kênh', 'https://www.tiktok.com/@...'],
                      ['instagram', 'Instagram', 'https://instagram.com/...'],
                      ['pinterest', 'Pinterest', 'https://pinterest.com/...'],
                      ['youtube', 'YouTube', 'https://youtube.com/@...'],
                      ['whatsapp', 'WhatsApp / Zalo CSKH', 'https://wa.me/84378702898'],
                    ] as Array<[keyof SocialLinksSetting, string, string]>
                  ).map(([key, label, placeholder]) => (
                    <div key={key}>
                      <label className="text-[11px] font-semibold uppercase">{label}</label>
                      <input
                        type="url"
                        value={settingsDraft.socialLinks?.[key] ?? ''}
                        onChange={(e) =>
                          editSettingsDraft({
                            ...settingsDraft,
                            socialLinks: {
                              ...DEFAULT_SOCIAL_LINKS,
                              ...(settingsDraft.socialLinks ?? {}),
                              [key]: e.target.value,
                            },
                          })
                        }
                        placeholder={placeholder}
                        className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </section>

              {/* 6. Ảnh tất cả các mục Trang chủ */}
              <section className="rounded-xl border border-[var(--color-border)] bg-white p-4 sm:p-6 space-y-6">
                <div>
                  <h2 className="text-xs font-semibold tracking-[0.08em] uppercase">
                    6. Ảnh tất cả các mục Trang chủ (Wholesale, New Arrival, Our Story, 4 Danh mục nổi bật &amp; 4 Ảnh chân dung đánh giá)
                  </h2>
                  <p className="mt-1 text-[11px] text-[#666]">
                    Tải ảnh trực tiếp lên kho R2 (thư mục <span className="font-mono">home</span>) cho từng mục trên Trang chủ, sau đó nhấn <strong>Lưu toàn bộ cài đặt vào D1</strong>.
                  </p>
                </div>

                {/* 6A. 3 Banner chính Trang chủ */}
                <div>
                  <h3 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-brand-rose)] uppercase">
                    Banner chính các mục (Section 5, 7 &amp; 10)
                  </h3>
                  <p className="mt-1 text-[11px] text-[#666]">
                    Kích thước chuẩn: <strong>{ADMIN_IMAGE_SPECS.homeBanner.recommendedSize}</strong> · Tỷ lệ {ADMIN_IMAGE_SPECS.homeBanner.aspectRatioLabel} · {ADMIN_IMAGE_SPECS.homeBanner.formatLabel} ({ADMIN_IMAGE_SPECS.homeBanner.maxSizeLabel})
                  </p>
                  <div className="mt-3 grid gap-4 sm:grid-cols-3">
                    {(
                      [
                        {
                          key: 'wholesaleBannerUrl',
                          label: 'Banner Hợp tác Salon / Wholesale (Section 5)',
                          url: settingsDraft.homeSections?.wholesaleBannerUrl ?? '',
                          apply: (hs: HomeSectionImagesSetting, url: string) => ({
                            ...hs,
                            wholesaleBannerUrl: url,
                          }),
                        },
                        {
                          key: 'newArrivalBannerUrl',
                          label: 'Banner New Arrival / Anime Wispy (Section 7)',
                          url: settingsDraft.homeSections?.newArrivalBannerUrl ?? '',
                          apply: (hs: HomeSectionImagesSetting, url: string) => ({
                            ...hs,
                            newArrivalBannerUrl: url,
                          }),
                        },
                        {
                          key: 'ourStoryImageUrl',
                          label: 'Ảnh Câu chuyện thương hiệu / Our Story (Section 10)',
                          url: settingsDraft.homeSections?.ourStoryImageUrl ?? '',
                          apply: (hs: HomeSectionImagesSetting, url: string) => ({
                            ...hs,
                            ourStoryImageUrl: url,
                          }),
                        },
                      ] as const
                    ).map((slot) => (
                      <div
                        key={slot.key}
                        className="flex flex-col gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5"
                      >
                        <div className="text-[11px] font-semibold text-[#282828]">{slot.label}</div>
                        <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-lg border border-[var(--color-border)] bg-white text-[11px] text-[#888]">
                          {slot.url ? (
                            <img
                              src={slot.url}
                              alt={slot.label}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span>Chưa có ảnh</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--color-btn-primary-bg)] px-2.5 text-[10px] font-semibold text-white uppercase hover:opacity-90">
                            {uploadingSlotKey === slot.key ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Upload className="h-3 w-3" />
                            )}
                            {uploadingSlotKey === slot.key ? 'Đang tải...' : 'Tải ảnh R2'}
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingSlotKey !== null}
                              onChange={(e) => handleHomeImageUpload(e, slot.key, slot.apply, 'homeBanner')}
                              className="hidden"
                            />
                          </label>
                          {slot.url && (
                            <button
                              type="button"
                              onClick={() =>
                                editSettingsDraft((prev) => ({
                                  ...prev,
                                  homeSections: slot.apply(
                                    prev.homeSections ?? DEFAULT_HOME_SECTIONS,
                                    '',
                                  ),
                                }))
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-[10px] font-semibold text-red-600 uppercase hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" /> Gỡ ảnh
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 6B. 4 Danh mục nổi bật (Popular Collections — Section 9) */}
                <div>
                  <h3 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-brand-rose)] uppercase">
                    4 Thẻ Danh mục Nổi bật (Popular Collections — Section 9)
                  </h3>
                  <p className="mt-1 text-[11px] text-[#666]">
                    Kích thước chuẩn: <strong>{ADMIN_IMAGE_SPECS.popularCollection.recommendedSize}</strong> · Tỷ lệ {ADMIN_IMAGE_SPECS.popularCollection.aspectRatioLabel} · {ADMIN_IMAGE_SPECS.popularCollection.formatLabel} ({ADMIN_IMAGE_SPECS.popularCollection.maxSizeLabel})
                  </p>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {(
                      [
                        ['premadeFansUrl', 'Premade Lash Fans'],
                        ['tweezersUrl', 'Our Top Tweezer Picks'],
                        ['classicUrl', 'Classic & Volume Trays'],
                        ['kitsUrl', 'Studio Kits & Essentials'],
                      ] as const
                    ).map(([colKey, colLabel]) => {
                      const url = settingsDraft.homeSections?.popularCollections?.[colKey] ?? '';
                      const slotKey = `col-${colKey}`;
                      const applyCol = (hs: HomeSectionImagesSetting, nextUrl: string) => ({
                        ...hs,
                        popularCollections: {
                          ...DEFAULT_HOME_SECTIONS.popularCollections,
                          ...(hs.popularCollections ?? {}),
                          [colKey]: nextUrl,
                        },
                      });
                      return (
                        <div
                          key={colKey}
                          className="flex flex-col gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5"
                        >
                          <div className="text-[11px] font-semibold text-[#282828]">{colLabel}</div>
                          <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border border-[var(--color-border)] bg-[#22201f] text-[11px] text-white/60">
                            {url ? (
                              <img
                                src={url}
                                alt={colLabel}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span>Nền tối mặc định</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--color-btn-primary-bg)] px-2.5 text-[10px] font-semibold text-white uppercase hover:opacity-90">
                              {uploadingSlotKey === slotKey ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Upload className="h-3 w-3" />
                              )}
                              {uploadingSlotKey === slotKey ? 'Đang tải...' : 'Tải ảnh R2'}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingSlotKey !== null}
                                onChange={(e) => handleHomeImageUpload(e, slotKey, applyCol, 'popularCollection')}
                                className="hidden"
                              />
                            </label>
                            {url && (
                              <button
                                type="button"
                                onClick={() =>
                                  editSettingsDraft((prev) => ({
                                    ...prev,
                                    homeSections: applyCol(
                                      prev.homeSections ?? DEFAULT_HOME_SECTIONS,
                                      '',
                                    ),
                                  }))
                                }
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2 text-[10px] font-semibold text-red-600 uppercase hover:bg-red-50"
                              >
                                <Trash2 className="h-3 w-3" /> Gỡ
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 6C. 4 Ảnh chân dung Đánh giá Khách hàng (Testimonials — Section 6) */}
                <div>
                  <h3 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-brand-rose)] uppercase">
                    4 Ảnh chân dung Nghệ nhân đánh giá (Testimonials — Section 6)
                  </h3>
                  <p className="mt-1 text-[11px] text-[#666]">
                    Kích thước chuẩn: <strong>{ADMIN_IMAGE_SPECS.testimonialPortrait.recommendedSize}</strong> · Tỷ lệ {ADMIN_IMAGE_SPECS.testimonialPortrait.aspectRatioLabel} · {ADMIN_IMAGE_SPECS.testimonialPortrait.formatLabel} ({ADMIN_IMAGE_SPECS.testimonialPortrait.maxSizeLabel})
                  </p>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      'Hannah Miller · Austin, TX',
                      'Chloe Robertson · Vancouver, BC',
                      'Sofia Kowalski · Melbourne, AU',
                      'Elena Davies · London, UK',
                    ].map((artistLabel, idx) => {
                      const url = settingsDraft.homeSections?.testimonialPortraits?.[idx] ?? '';
                      const slotKey = `testimonial-${idx}`;
                      const applyPortrait = (hs: HomeSectionImagesSetting, nextUrl: string) => {
                        const list = [0, 1, 2, 3].map(
                          (i) => hs.testimonialPortraits?.[i] ?? '',
                        );
                        list[idx] = nextUrl;
                        return { ...hs, testimonialPortraits: list };
                      };
                      return (
                        <div
                          key={artistLabel}
                          className="flex flex-col gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3.5"
                        >
                          <div className="truncate text-[11px] font-semibold text-[#282828]">
                            #{idx + 1} · {artistLabel}
                          </div>
                          <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-lg border border-[var(--color-border)] bg-white text-[11px] text-[#888]">
                            {url ? (
                              <img
                                src={url}
                                alt={artistLabel}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span>Chưa có ảnh chân dung</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--color-btn-primary-bg)] px-2.5 text-[10px] font-semibold text-white uppercase hover:opacity-90">
                              {uploadingSlotKey === slotKey ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Upload className="h-3 w-3" />
                              )}
                              {uploadingSlotKey === slotKey ? 'Đang tải...' : 'Tải ảnh R2'}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingSlotKey !== null}
                                onChange={(e) => handleHomeImageUpload(e, slotKey, applyPortrait, 'testimonialPortrait')}
                                className="hidden"
                              />
                            </label>
                            {url && (
                              <button
                                type="button"
                                onClick={() =>
                                  editSettingsDraft((prev) => ({
                                    ...prev,
                                    homeSections: applyPortrait(
                                      prev.homeSections ?? DEFAULT_HOME_SECTIONS,
                                      '',
                                    ),
                                  }))
                                }
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2 text-[10px] font-semibold text-red-600 uppercase hover:bg-red-50"
                              >
                                <Trash2 className="h-3 w-3" /> Gỡ
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="admin-save-settings-btn"
                  disabled={savingSettings}
                  onClick={handleSaveSettings}
                  className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] px-8 text-xs font-semibold tracking-[0.12em] text-white uppercase whitespace-nowrap hover:opacity-90 disabled:opacity-60"
                >
                  {savingSettings ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {savingSettings ? 'Đang lưu cài đặt...' : 'Lưu toàn bộ cài đặt vào D1'}
                </button>
                {settingsDirty && (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-semibold text-amber-800">
                    Có thay đổi chưa lưu — dữ liệu đang được giữ an toàn
                  </span>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: MÃ GIẢM GIÁ & KHÁCH HÀNG (CRM) */}
          {tab === 'crm' && (
            <div className="space-y-6">
              {/* Chiến dịch Flash Sale / Giảm giá hàng loạt toàn site */}
              <section className="rounded-xl border border-[var(--color-border)] bg-white p-4 sm:p-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-sm font-semibold tracking-[0.08em] uppercase">
                      <Zap className="h-4 w-4 text-[var(--color-brand-rose)]" />
                      Chiến dịch Flash Sale &amp; Giảm giá hàng loạt toàn site
                    </h2>
                    <p className="mt-1 text-xs text-[#666]">
                      Áp dụng giảm giá USD hàng loạt theo toàn bộ gian hàng hoặc từng danh mục — hỗ trợ tự lưu bản chụp giá gốc để khôi phục 1 bấm sau chương trình.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-12">
                  <div className="md:col-span-6">
                    <label className="text-[11px] font-semibold uppercase">Phạm vi áp dụng</label>
                    <select
                      value={campaignScope}
                      onChange={(e) => setCampaignScope(e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 pr-8 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
                    >
                      <option value="all">
                        Toàn bộ sản phẩm đang bán ({data.products.length} SP)
                      </option>
                      {data.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-6">
                    <label className="text-[11px] font-semibold uppercase">
                      Mức giảm giá (% · từ 10% đến 80%)
                    </label>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={10}
                        max={80}
                        value={campaignDiscountPct}
                        onChange={(e) => setCampaignDiscountPct(Number(e.target.value))}
                        className="h-10 w-24 rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs font-semibold focus:border-[var(--color-brand-rose)] focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {([20, 30, 40, 50] as const).map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setCampaignDiscountPct(pct)}
                            className={`h-10 rounded-lg border px-3 text-xs font-semibold transition ${
                              campaignDiscountPct === pct
                                ? 'border-[var(--color-brand-rose)] bg-[var(--color-brand-rose)] text-white'
                                : 'border-[var(--color-border-strong)] bg-white text-[#282828] hover:border-[var(--color-brand-rose)]'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                      campaignMode === 'flash_sale'
                        ? 'border-[var(--color-brand-rose)] bg-[var(--color-canvas-blush)]/40'
                        : 'border-[var(--color-border)] bg-white hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="campaignMode"
                      value="flash_sale"
                      checked={campaignMode === 'flash_sale'}
                      onChange={() => setCampaignMode('flash_sale')}
                      className="mt-0.5 accent-[var(--color-brand-rose)]"
                    />
                    <div>
                      <div className="font-semibold text-[#282828]">
                        Giảm giá bán thật {campaignDiscountPct}% (Flash Sale)
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#666]">
                        Tự lưu bản chụp giá gốc trước Sale để khôi phục 1 bấm sau khi hết chương trình.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-xs transition ${
                      campaignMode === 'compare_at_only'
                        ? 'border-[var(--color-brand-rose)] bg-[var(--color-canvas-blush)]/40'
                        : 'border-[var(--color-border)] bg-white hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="campaignMode"
                      value="compare_at_only"
                      checked={campaignMode === 'compare_at_only'}
                      onChange={() => setCampaignMode('compare_at_only')}
                      className="mt-0.5 accent-[var(--color-brand-rose)]"
                    />
                    <div>
                      <div className="font-semibold text-[#282828]">
                        Giữ giá bán &amp; điều chỉnh Giá gốc (Compare-At) để hiện nhãn SAVE {campaignDiscountPct}%
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#666]">
                        Không giảm giá thu thực tế — chỉ cập nhật giá niêm yết gạch ngang để hiển thị nhãn tiết kiệm.
                      </p>
                    </div>
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={campaignBusy}
                    onClick={() => void handleApplyCampaignDiscount()}
                    className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[var(--color-btn-primary-bg)] px-5 text-xs font-semibold text-white uppercase whitespace-nowrap hover:opacity-90 disabled:opacity-50"
                  >
                    {campaignBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Zap className="h-3.5 w-3.5" />
                    )}
                    Áp dụng giảm giá hàng loạt
                  </button>
                  <button
                    type="button"
                    disabled={campaignBusy}
                    onClick={() => void handleRestoreCampaignPrices()}
                    className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-border-strong)] bg-white px-4 text-xs font-semibold text-[#282828] uppercase whitespace-nowrap hover:border-[#282828] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Khôi phục giá trước Sale
                  </button>
                </div>
              </section>

              {/* Tạo & Quản lý Mã Giảm Giá */}
              <section className="rounded-2xl border border-[var(--color-border)] bg-white p-4 sm:p-6 shadow-xs">
                <h2 className="text-sm font-semibold tracking-[0.08em] uppercase">
                  Quản lý mã giảm giá (Coupon D1)
                </h2>
                <p className="mt-1 text-xs text-[#666]">
                  Tạo mã khuyến mãi mới hoặc bật/tắt mã hiện có — áp dụng ngay tại giỏ hàng &amp; thanh toán USD.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
                  <input
                    type="text"
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    placeholder="VD: SALON20"
                    className="h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 font-mono text-xs uppercase focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
                  <select
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'fixed')}
                    className="h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 pr-8 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
                  >
                    <option value="percent">Giảm theo %</option>
                    <option value="fixed">Giảm tiền USD ($)</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={newCouponVal}
                    onChange={(e) => setNewCouponVal(e.target.value)}
                    placeholder={newCouponType === 'percent' ? '% giảm (VD: 15)' : 'USD giảm (VD: 10)'}
                    className="h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newCouponMinUsd}
                    onChange={(e) => setNewCouponMinUsd(e.target.value)}
                    placeholder="Đơn tối thiểu ($)"
                    className="h-10 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      const val =
                        newCouponType === 'fixed'
                          ? Math.round(Number(newCouponVal) * 100)
                          : Math.round(Number(newCouponVal));
                      const res = await fetch('/api/admin/crm', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          code: newCouponCode,
                          discountType: newCouponType,
                          discountValue: val,
                          minOrderCents: Math.round(Number(newCouponMinUsd || 0) * 100),
                        }),
                      });
                      if (res.ok) {
                        setNewCouponCode('');
                        showToast('Đã tạo mã giảm giá mới vào D1.');
                        loadCrm();
                      } else {
                        showToast(`Không thể tạo mã giảm giá (HTTP ${res.status}).`, 'error');
                      }
                    }}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--color-btn-primary-bg)] px-5 text-xs font-semibold text-white uppercase whitespace-nowrap hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tạo mã giảm giá
                  </button>
                </div>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead className="border-b border-[var(--color-border)] text-[10px] text-[#666] uppercase">
                      <tr>
                        <th className="py-2 pr-3">Mã</th>
                        <th className="py-2 pr-3">Mức giảm</th>
                        <th className="py-2 pr-3">Đơn tối thiểu</th>
                        <th className="py-2 pr-3">Đã dùng</th>
                        <th className="py-2 pr-3">Trạng thái</th>
                        <th className="py-2 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]/70">
                      {(crm?.coupons ?? []).map((c) => (
                        <tr key={c.id}>
                          <td className="py-2.5 pr-3 font-mono font-semibold">{c.code}</td>
                          <td className="py-2.5 pr-3">
                            {c.discountType === 'percent'
                              ? `${c.discountValue}%`
                              : `$${(c.discountValue / 100).toFixed(2)} USD`}
                          </td>
                          <td className="py-2.5 pr-3">
                            ${(c.minOrderCents / 100).toFixed(2)} USD
                          </td>
                          <td className="py-2.5 pr-3">{c.usedCount} lượt</td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                                c.isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-neutral-200 text-neutral-600'
                              }`}
                            >
                              {c.isActive ? 'Đang chạy' : 'Tạm tắt'}
                            </span>
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch('/api/admin/crm', {
                                  method: 'PUT',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
                                });
                                if (res.ok) {
                                  showToast(`Đã ${c.isActive ? 'tắt' : 'bật'} mã ${c.code}.`);
                                  loadCrm();
                                } else {
                                  showToast(`Không thể cập nhật mã ${c.code} (HTTP ${res.status}).`, 'error');
                                }
                              }}
                              className="mr-3 text-xs font-medium text-[var(--color-brand-rose)] underline"
                            >
                              {c.isActive ? 'Tắt' : 'Bật'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch(`/api/admin/crm?id=${encodeURIComponent(c.id)}`, {
                                  method: 'DELETE',
                                });
                                if (res.ok) {
                                  showToast(`Đã xóa mã ${c.code}.`);
                                  loadCrm();
                                } else {
                                  showToast(`Không thể xóa mã ${c.code} (HTTP ${res.status}).`, 'error');
                                }
                              }}
                              className="text-xs text-[#de2a2a] underline"
                            >
                              Xóa
                            </button>
                          </td>
                        </tr>
                      ))}
                      {(crm?.coupons ?? []).length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-[#666]">
                            Chưa có mã giảm giá nào trong D1.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Danh sách Email đăng ký & Yêu cầu báo hàng về */}
              <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
                <section className="min-w-0 rounded-2xl border border-[var(--color-border)] bg-white p-4 sm:p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold tracking-[0.1em] uppercase">
                      Khách chờ báo hàng về ({crm?.backInStock.length ?? 0})
                    </h3>
                    <button
                      type="button"
                      disabled={restockNotifyBusy}
                      onClick={() => void handleTriggerRestockNotify()}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-brand-rose)] px-3 text-[11px] font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
                    >
                      {restockNotifyBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Mail className="h-3.5 w-3.5" />
                      )}
                      {restockNotifyBusy ? 'Đang gửi...' : 'Gửi email báo hàng về'}
                    </button>
                  </div>
                  <div className="mt-3 max-h-72 divide-y divide-[var(--color-border)]/70 overflow-y-auto text-xs">
                    {(crm?.backInStock ?? []).map((b) => (
                      <div key={b.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <div className="font-medium">{b.email}</div>
                          <div className="font-mono text-[10px] text-[#666]">SKU: {b.sku}</div>
                        </div>
                        <span className="text-[10px] text-[#666]">{b.createdAt.slice(0, 10)}</span>
                      </div>
                    ))}
                    {(crm?.backInStock ?? []).length === 0 && (
                      <p className="py-6 text-center text-[#666]">Chưa có yêu cầu nào.</p>
                    )}
                  </div>
                </section>

                <section className="min-w-0 rounded-2xl border border-[var(--color-border)] bg-white p-4 sm:p-6 shadow-xs">
                  <h3 className="text-xs font-semibold tracking-[0.1em] uppercase">
                    Khách đăng ký nhận tin Newsletter ({crm?.newsletterSubscribers.length ?? 0})
                  </h3>
                  <div className="mt-3 max-h-72 divide-y divide-[var(--color-border)]/70 overflow-y-auto text-xs">
                    {(crm?.newsletterSubscribers ?? []).map((n) => (
                      <div key={n.id} className="flex items-center justify-between py-2.5">
                        <span className="font-medium">{n.email}</span>
                        <span className="rounded-full bg-[var(--color-canvas-blush)] px-2 py-0.5 text-[10px] uppercase">
                          {n.source}
                        </span>
                      </div>
                    ))}
                    {(crm?.newsletterSubscribers ?? []).length === 0 && (
                      <p className="py-6 text-center text-[#666]">Chưa có email đăng ký.</p>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}
          {/* TAB 7: HỆ THỐNG, SAO LƯU & GO-LIVE */}
          {tab === 'system' && <AdminSystemTab onToast={showToast} />}
        </main>
      </div>
    </div>
  );
}
