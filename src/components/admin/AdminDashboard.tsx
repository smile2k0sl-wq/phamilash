import { useEffect, useMemo, useState, type ChangeEvent, type SyntheticEvent } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Save,
  Server,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import AdminSystemTab from './AdminSystemTab';
import type { FeatureFlags } from '../../lib/feature-flags';
import type {
  AdminDashboardStats,
  AdminOrder,
} from '../../lib/repositories/types';
import type { StoreSiteSettings } from '../../lib/site-settings';
import type { Category, Product, Review, ShippingZoneId } from '../../lib/types';

type AdminTab = 'overview' | 'products' | 'orders' | 'reviews' | 'crm' | 'settings' | 'system';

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

interface AdminOverviewPayload {
  dataSource: string;
  stats: AdminDashboardStats;
  categories: Category[];
  products: Product[];
  orders: AdminOrder[];
  reviews: Array<Review & { productTitle: string }>;
  settings: StoreSiteSettings;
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

const FULFILLMENT_LABELS_VI: Record<AdminOrder['fulfillmentStatus'], string> = {
  unfulfilled: 'Chưa xử lý',
  processing: 'Đang đóng gói',
  shipped: 'Đã gửi hàng',
  delivered: 'Đã giao thành công',
  cancelled: 'Đã hủy',
};

const PAYMENT_LABELS_VI: Record<AdminOrder['paymentStatus'], string> = {
  pending: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  failed: 'Thanh toán lỗi',
  refunded: 'Đã hoàn tiền',
};

const ZONE_LABELS_VI: Record<ShippingZoneId, string> = {
  north_america: 'Bắc Mỹ (Mỹ & Canada)',
  australia: 'Úc & New Zealand',
  europe: 'Anh & Châu Âu',
  international: 'Quốc tế khác',
};

function centsToUsdInput(cents: number | null | undefined): string {
  if (typeof cents !== 'number') return '';
  return (cents / 100).toFixed(2);
}

function usdInputToCents(val: string): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(0, Math.round(n * 100)) : 0;
}

export default function AdminDashboard() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [crm, setCrm] = useState<AdminCrmPayload | null>(null);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'fixed'>('percent');
  const [newCouponVal, setNewCouponVal] = useState('10');
  const [newCouponMinUsd, setNewCouponMinUsd] = useState('0');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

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
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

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
  const [uploading, setUploading] = useState(false);

  // Add variant quick form
  const [vSku, setVSku] = useState('');
  const [vDim, setVDim] = useState('5D');
  const [vCurl, setVCurl] = useState('CC');
  const [vLength, setVLength] = useState('12mm');
  const [vPriceUsd, setVPriceUsd] = useState('42.00');
  const [vCompareUsd, setVCompareUsd] = useState('');
  const [vStock, setVStock] = useState('25');

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState<StoreSiteSettings | null>(null);

  // Order edits map
  const [orderEdits, setOrderEdits] = useState<
    Record<string, { status: AdminOrder['fulfillmentStatus']; tracking: string }>
  >({});

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) {
        const json = (await res.json()) as AdminOverviewPayload;
        setData(json);
        setSettingsDraft(json.settings);
        const edits: Record<
          string,
          { status: AdminOrder['fulfillmentStatus']; tracking: string }
        > = {};
        for (const o of json.orders) {
          edits[o.id] = {
            status: o.fulfillmentStatus,
            tracking: o.trackingNumber ?? '',
          };
        }
        setOrderEdits(edits);

        if (editingProduct) {
          const refreshed = json.products.find((p) => p.id === editingProduct.id);
          if (refreshed) setEditingProduct(refreshed);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const openEditProduct = (p: Product) => {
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
  };

  const openCreateProduct = () => {
    setEditingProduct(null);
    setIsCreatingProduct(true);
    setPTitle('');
    setPSlug('');
    setPSubtitle('');
    setPDesc('');
    setPCatId(data?.categories[2]?.id ?? 'cat-premade-volume-fans');
    setPStatus('active');
    setPFeatured(false);
    setPSiblingGroup('');
    setPSiblingLabel('');
    setPImages([]);
  };

  const handleSaveProduct = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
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
      }),
    });
    const json = (await res.json()) as { ok?: boolean; product?: Product; error?: string };
    if (res.ok && json.ok && json.product) {
      showToast('Đã lưu sản phẩm vào cơ sở dữ liệu D1!');
      await loadOverview();
      openEditProduct(json.product);
    } else {
      showToast(json.error ?? 'Không thể lưu sản phẩm.');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa sản phẩm này cùng toàn bộ biến thể không?')) return;
    const res = await fetch(`/api/admin/products?id=${encodeURIComponent(productId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setEditingProduct(null);
      setIsCreatingProduct(false);
      showToast('Đã xóa sản phẩm.');
      await loadOverview();
    }
  };

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    target: 'product' | { heroIdx: number },
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('folder', target === 'product' ? 'products' : 'banners');
      const res = await fetch('/api/admin/upload', { method: 'POST', body: form });
      const json = (await res.json()) as { ok?: boolean; url?: string; error?: string };
      if (res.ok && json.ok && json.url) {
        if (target === 'product') {
          setPImages((prev) => [...prev, json.url!]);
          showToast('Đã tải ảnh lên kho R2! Nhấn "Lưu sản phẩm" để gắn vào web.');
        } else if (settingsDraft) {
          const slides = [...settingsDraft.heroSlides];
          slides[target.heroIdx] = {
            ...slides[target.heroIdx],
            imageUrl: json.url,
          };
          setSettingsDraft({ ...settingsDraft, heroSlides: slides });
          showToast('Đã tải ảnh banner lên R2! Nhấn "Lưu toàn bộ cài đặt".');
        }
      } else {
        showToast(json.error ?? 'Tải ảnh thất bại.');
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleQuickUpdateVariant = async (
    variant: Product['variants'][number],
    priceUsdCents: number,
    compareAtPriceCents: number | null,
    stockQuantity: number,
  ) => {
    const res = await fetch('/api/admin/variants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...variant,
        priceUsdCents,
        compareAtPriceCents,
        stockQuantity,
      }),
    });
    if (res.ok) {
      showToast(`Đã cập nhật SKU ${variant.sku}!`);
      await loadOverview();
    }
  };

  const handleAddVariant = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingProduct) return;
    const res = await fetch('/api/admin/variants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: editingProduct.id,
        sku: vSku,
        dimension: vDim || null,
        curl: vCurl || null,
        length: vLength || null,
        priceUsdCents: usdInputToCents(vPriceUsd),
        compareAtPriceCents: vCompareUsd ? usdInputToCents(vCompareUsd) : null,
        stockQuantity: Number(vStock) || 0,
      }),
    });
    if (res.ok) {
      setVSku('');
      showToast('Đã thêm biến thể mới!');
      await loadOverview();
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error ?? 'Không thể thêm biến thể (kiểm tra trùng mã SKU).');
    }
  };

  const handleDeleteVariant = async (variantId: string) => {
    const res = await fetch(`/api/admin/variants?id=${encodeURIComponent(variantId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      showToast('Đã xóa biến thể.');
      await loadOverview();
    }
  };

  const handleSaveOrder = async (orderId: string) => {
    const edit = orderEdits[orderId];
    if (!edit) return;
    const res = await fetch('/api/admin/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId,
        fulfillmentStatus: edit.status,
        trackingNumber: edit.tracking.trim() || null,
      }),
    });
    if (res.ok) {
      showToast('Đã cập nhật trạng thái đơn & mã vận đơn!');
      await loadOverview();
    }
  };

  const handleReviewAction = async (
    reviewId: string,
    action: 'approved' | 'pending' | 'delete',
  ) => {
    if (action === 'delete') {
      await fetch(`/api/admin/reviews?id=${encodeURIComponent(reviewId)}`, {
        method: 'DELETE',
      });
      showToast('Đã xóa đánh giá.');
    } else {
      await fetch('/api/admin/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewId, status: action }),
      });
      showToast(
        action === 'approved'
          ? 'Đã duyệt hiển thị đánh giá lên web.'
          : 'Đã tạm ẩn đánh giá.',
      );
    }
    await loadOverview();
  };

  const handleSaveSettings = async () => {
    if (!settingsDraft) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settingsDraft),
    });
    if (res.ok) {
      showToast('Đã lưu toàn bộ cài đặt, màu thương hiệu & phí ship vào D1!');
      await loadOverview();
    }
  };

  const filteredProducts = useMemo(() => {
    if (!data) return [];
    const q = productSearch.trim().toLowerCase();
    if (!q) return data.products;
    return data.products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.categorySlug.toLowerCase().includes(q),
    );
  }, [data, productSearch]);

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] text-xs font-semibold tracking-[0.14em] uppercase">
        Đang tải dữ liệu quản trị Phamilash...
      </div>
    );
  }

  if (!data || !settingsDraft) return null;

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-[#282828]">
      {/* Thanh tiêu đề Quản trị */}
      <header className="sticky top-0 z-30 border-b border-white/15 bg-[var(--color-chrome-bg)] text-white">
        <div className="flex h-16 w-full items-center justify-between px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <img
              src="/brand/phami-lash-refined-blush-registered.svg"
              alt="Phami Lash"
              className="h-8 w-auto object-contain"
            />
            <span className="hidden border-l border-white/20 pl-3 text-xs font-semibold tracking-[0.14em] text-white/85 uppercase sm:inline">
              QUẢN TRỊ {settingsDraft.brand.brandName}
            </span>
            <span className="inline-flex items-center gap-1 border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-emerald-300 uppercase">
              <ShieldCheck className="h-3 w-3" />
              Cơ sở dữ liệu {data.dataSource.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 border border-white/25 px-3 py-1.5 text-xs text-white/90 hover:border-white hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tải lại
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-white px-3.5 py-1.5 text-xs font-semibold tracking-[0.08em] text-[#282828] uppercase hover:opacity-90"
            >
              Xem trang bán hàng
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Thông báo lưu thành công */}
      {toast && (
        <div
          data-testid="admin-toast"
          className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl bg-[#1c1c1c] px-4 py-3 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid w-full gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:px-10">
        {/* Menu bên trái */}
        <aside className="lg:col-span-2">
          <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-white p-2 shadow-xs lg:sticky lg:top-20 lg:flex-col">
            {(
              [
                ['overview', 'Tổng quan', LayoutDashboard],
                ['products', `Sản phẩm (${data.products.length})`, Package],
                ['orders', `Đơn hàng (${data.orders.length})`, ShoppingBag],
                ['reviews', `Đánh giá (${data.stats.pendingReviews} mới)`, MessageSquare],
                ['crm', `Mã giảm giá & Khách (${crm?.coupons.length ?? 0})`, Tag],
                ['settings', 'Cài đặt & Thương hiệu', Settings],
                ['system', 'Hệ thống & Go-Live', Server],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                data-testid={`admin-tab-${id}`}
                onClick={() => setTab(id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold tracking-[0.03em] whitespace-nowrap transition ${
                  tab === id
                    ? 'bg-[var(--color-brand-rose)] text-white shadow-xs'
                    : 'text-[#282828] hover:bg-[var(--color-surface-alt)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </aside>

        {/* Nội dung chính */}
        <main className="lg:col-span-10">
          {/* TAB 1: TỔNG QUAN */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="border border-[var(--color-border)] rounded-xl bg-white p-5">
                  <div className="text-[11px] font-semibold tracking-[0.08em] text-[#666] uppercase">
                    Sản phẩm đang bán / Nháp
                  </div>
                  <div className="mt-2 text-3xl font-semibold">
                    {data.stats.activeProducts}{' '}
                    <span className="text-sm font-light text-[#666]">
                      / {data.stats.draftProducts} nháp
                    </span>
                  </div>
                </div>
                <div className="border border-[var(--color-border)] rounded-xl bg-white p-5">
                  <div className="text-[11px] font-semibold tracking-[0.08em] text-[#666] uppercase">
                    Tổng biến thể (SKU) / Hết hàng
                  </div>
                  <div className="mt-2 text-3xl font-semibold">
                    {data.stats.totalVariants}{' '}
                    <span className="text-sm font-semibold text-[#de2a2a]">
                      ({data.stats.outOfStockVariants} hết hàng)
                    </span>
                  </div>
                </div>
                <div className="border border-[var(--color-border)] rounded-xl bg-white p-5">
                  <div className="text-[11px] font-semibold tracking-[0.08em] text-[#666] uppercase">
                    Đơn hàng / Doanh thu USD
                  </div>
                  <div className="mt-2 text-3xl font-semibold">
                    {data.stats.totalOrders}{' '}
                    <span className="text-sm font-semibold text-[#2e9e7b]">
                      ${(data.stats.revenueUsdCents / 100).toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="border border-[var(--color-border)] rounded-xl bg-white p-5">
                  <div className="text-[11px] font-semibold tracking-[0.08em] text-[#666] uppercase">
                    Đánh giá chờ duyệt / Đăng ký email
                  </div>
                  <div className="mt-2 text-3xl font-semibold">
                    {data.stats.pendingReviews}{' '}
                    <span className="text-sm font-light text-[#666]">
                      / {data.stats.newsletterSubscribers + data.stats.backInStockSubscribers} email
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 xl:grid-cols-12">
                {/* Biểu đồ phân bổ trạng thái đơn hàng & cổng thanh toán (Medusa-style Pro Analytics) */}
                <div className="rounded-xl border border-[var(--color-border)] bg-white p-6 xl:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                    <div>
                      <h2 className="text-sm font-semibold tracking-[0.06em] uppercase">
                        Phân tích đơn hàng &amp; Doanh thu USD
                      </h2>
                      <p className="mt-0.5 text-[11px] text-[#666]">
                        Thống kê trực tiếp từ cơ sở dữ liệu Cloudflare D1
                      </p>
                    </div>
                    <span className="rounded-full bg-[var(--color-canvas-blush)] px-3 py-1 text-[10px] font-semibold text-[var(--color-brand-rose)] uppercase">
                      AOV: $
                      {data.orders.length > 0
                        ? (data.stats.revenueUsdCents / 100 / Math.max(1, data.orders.filter((o) => o.paymentStatus === 'paid').length)).toFixed(2)
                        : '0.00'}{' '}
                      USD
                    </span>
                  </div>

                  {/* Thanh tỷ lệ trạng thái xử lý đơn */}
                  <div className="mt-5 space-y-3">
                    {(
                      [
                        ['unfulfilled', 'Chờ xử lý', 'bg-amber-500'],
                        ['processing', 'Đang đóng gói', 'bg-sky-500'],
                        ['shipped', 'Đã gửi hàng (DHL/FedEx)', 'bg-indigo-500'],
                        ['delivered', 'Giao thành công', 'bg-emerald-500'],
                      ] as const
                    ).map(([statusKey, label, barColor]) => {
                      const count = data.orders.filter(
                        (o) => o.fulfillmentStatus === statusKey,
                      ).length;
                      const pct =
                        data.orders.length > 0
                          ? Math.round((count / data.orders.length) * 100)
                          : 0;
                      return (
                        <div key={statusKey} className="text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-[#222]">{label}</span>
                            <span className="font-mono text-[11px] text-[#666]">
                              {count} đơn ({pct}%)
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#f1e9ec]">
                            <div
                              className={`h-full rounded-full ${barColor} transition-all duration-500`}
                              style={{ width: `${Math.max(pct, count > 0 ? 6 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tóm tắt kênh thanh toán */}
                  <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[var(--color-border)] pt-4 text-center text-xs">
                    {(['paypal', 'stripe', 'mock'] as const).map((prov) => {
                      const provOrders = data.orders.filter((o) => o.paymentProvider === prov);
                      const provRev = provOrders
                        .filter((o) => o.paymentStatus === 'paid')
                        .reduce((s, o) => s + o.totalCents, 0);
                      return (
                        <div
                          key={prov}
                          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] p-3"
                        >
                          <div className="text-[10px] font-semibold text-[#666] uppercase">
                            {prov === 'mock' ? 'Sandbox Test' : prov}
                          </div>
                          <div className="mt-1 text-sm font-semibold text-[#222]">
                            ${(provRev / 100).toFixed(2)}
                          </div>
                          <div className="text-[10px] text-[#666]">{provOrders.length} đơn</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Cảnh báo tồn kho sắp hết / hết hàng */}
                <div className="rounded-xl border border-[var(--color-border)] bg-white p-6 xl:col-span-5">
                  <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
                    <h2 className="text-sm font-semibold tracking-[0.06em] uppercase">
                      Cảnh báo tồn kho (OOS / Sắp hết)
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('products')}
                      className="text-xs font-semibold text-[var(--color-brand-rose)] underline"
                    >
                      Nhập kho →
                    </button>
                  </div>
                  <div className="mt-3 max-h-64 divide-y divide-[var(--color-border)]/70 overflow-y-auto text-xs thin-scrollbar">
                    {data.products
                      .flatMap((p) =>
                        p.variants
                          .filter((v) => v.stockQuantity <= 5)
                          .map((v) => ({ product: p, variant: v })),
                      )
                      .slice(0, 12)
                      .map(({ product, variant }) => (
                        <div
                          key={variant.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#222]">{product.title}</div>
                            <div className="font-mono text-[10px] text-[#666]">
                              {variant.sku} · {variant.optionLabel}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              variant.stockQuantity === 0
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {variant.stockQuantity === 0
                              ? 'Hết hàng'
                              : `Còn ${variant.stockQuantity}`}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-white p-6">
                <h2 className="text-sm font-semibold tracking-[0.08em] uppercase">
                  Thao tác nhanh (Không cần đụng code)
                </h2>
                <p className="mt-1 text-xs text-[#666]">
                  Mọi thay đổi được lưu thẳng vào Cloudflare D1 &amp; kho ảnh R2 và hiển thị ngay trên trang bán hàng tiếng Anh.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('products');
                      openCreateProduct();
                    }}
                    className="inline-flex h-10 items-center gap-2 bg-[var(--color-btn-primary-bg)] px-5 text-xs font-semibold tracking-[0.08em] text-white uppercase"
                  >
                    <Plus className="h-4 w-4" /> Thêm sản phẩm mới
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('settings')}
                    className="inline-flex h-10 items-center gap-2 border border-[#282828] px-5 text-xs font-semibold tracking-[0.08em] uppercase hover:bg-[#282828] hover:text-white"
                  >
                    <Settings className="h-4 w-4" /> Đổi màu Brand, Cờ tính năng &amp; Phí ship
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--color-border-strong)] px-5 text-xs font-semibold tracking-[0.06em] uppercase hover:border-[#282828]"
                  >
                    Quản lý đơn hàng &amp; Mã vận đơn
                  </button>
                  <button
                    type="button"
                    onClick={() =>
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
                    className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--color-brand-rose)] bg-[var(--color-canvas-blush)] px-5 text-xs font-semibold tracking-[0.06em] text-[var(--color-brand-rose)] uppercase hover:bg-[var(--color-brand-rose)] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> Xuất Excel/CSV Đơn hàng
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SẢN PHẨM & BIẾN THỂ */}
          {tab === 'products' && (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Danh sách sản phẩm */}
              <div className="border border-[var(--color-border)] rounded-xl bg-white p-4 lg:col-span-5">
                <div className="flex items-center gap-2">
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Tìm tên sản phẩm, đường dẫn..."
                    className="h-10 flex-1 rounded-lg border border-[var(--color-border-strong)] px-3 text-xs focus:border-[#282828] focus:outline-none"
                  />
                  <button
                    type="button"
                    data-testid="admin-new-product-btn"
                    onClick={openCreateProduct}
                    className="inline-flex h-10 items-center gap-1 bg-[var(--color-btn-primary-bg)] px-3.5 text-xs font-semibold tracking-[0.06em] text-white uppercase"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm mới
                  </button>
                </div>

                <div className="mt-4 max-h-[680px] divide-y divide-[#dfdfdf] overflow-y-auto">
                  {filteredProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => openEditProduct(p)}
                      className={`flex w-full items-center gap-3 py-3 text-left transition hover:bg-[#f5f5f5] ${
                        editingProduct?.id === p.id ? 'bg-[#f5f5f5] px-2' : 'px-1'
                      }`}
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center bg-[#eaeaea] text-[#666]">
                        {p.images[0] ? (
                          <img
                            src={p.images[0]}
                            alt={p.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-4 w-4 opacity-40" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold">{p.title}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#666]">
                          <span>{p.variants.length} biến thể</span>
                          <span>·</span>
                          <span
                            className={
                              p.status === 'active'
                                ? 'font-medium text-[#2e9e7b]'
                                : 'text-amber-700'
                            }
                          >
                            {p.status === 'active' ? 'Đang bán' : 'Bản nháp'}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Trình chỉnh sửa sản phẩm & biến thể */}
              <div className="border border-[var(--color-border)] rounded-xl bg-white p-6 lg:col-span-7">
                {!editingProduct && !isCreatingProduct ? (
                  <div className="py-20 text-center text-xs text-[#666]">
                    Chọn 1 sản phẩm bên trái để sửa giá USD, tồn kho và tải ảnh thật lên R2 — hoặc
                    bấm <strong>+ Thêm mới</strong> để tạo sản phẩm mới.
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between border-b border-[#dfdfdf] pb-3">
                      <h2 className="text-sm font-semibold tracking-[0.06em] uppercase">
                        {isCreatingProduct
                          ? 'Tạo sản phẩm mới'
                          : `Chỉnh sửa: ${editingProduct?.title}`}
                      </h2>
                      {editingProduct && (
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(editingProduct.id)}
                          className="inline-flex items-center gap-1 text-xs text-[#de2a2a] hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Xóa sản phẩm
                        </button>
                      )}
                    </div>

                    <form onSubmit={handleSaveProduct} className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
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
                            className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs"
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
                            className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs"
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
                              className="accent-[#282828]"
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

                      {/* Tải ảnh sản phẩm lên kho Cloudflare R2 */}
                      <div className="border border-[#dfdfdf] bg-[#f5f5f5] p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold tracking-[0.06em] uppercase">
                            Hình ảnh sản phẩm (Lưu trên Cloudflare R2)
                          </span>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 bg-[var(--color-btn-primary-bg)] px-3 py-1.5 text-[11px] font-semibold text-white uppercase">
                            <Upload className="h-3.5 w-3.5" />
                            {uploading ? 'Đang tải lên...' : 'Tải ảnh từ máy'}
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploading}
                              onChange={(e) => handleImageUpload(e, 'product')}
                              className="hidden"
                            />
                          </label>
                        </div>
                        {pImages.length === 0 ? (
                          <p className="mt-2 text-xs text-[#666]">
                            Chưa có ảnh — website sẽ hiển thị khung trống sạch chờ bạn tải ảnh thật lên.
                          </p>
                        ) : (
                          <div className="mt-3 flex flex-wrap gap-3">
                            {pImages.map((url, i) => (
                              <div
                                key={`${url}-${i}`}
                                className="relative h-20 w-20 rounded-lg border border-[var(--color-border-strong)] bg-white"
                              >
                                <img src={url} alt="" className="h-full w-full object-cover" />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPImages((prev) => prev.filter((_, idx) => idx !== i))
                                  }
                                  className="absolute top-0.5 right-0.5 bg-black/75 px-1 text-[10px] text-white"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        data-testid="admin-save-product-btn"
                        className="inline-flex h-11 items-center gap-2 bg-[var(--color-btn-primary-bg)] px-6 text-xs font-semibold tracking-[0.1em] text-white uppercase hover:opacity-90"
                      >
                        <Save className="h-4 w-4" />
                        Lưu sản phẩm
                      </button>
                    </form>

                    {/* Bảng Biến thể, Giá USD & Tồn kho */}
                    {editingProduct && (
                      <div className="border-t border-[#dfdfdf] pt-6">
                        <h3 className="text-xs font-semibold tracking-[0.08em] uppercase">
                          Danh sách Biến thể, Giá gốc USD &amp; Tồn kho ({editingProduct.variants.length})
                        </h3>

                        <div className="mt-3 max-h-72 overflow-y-auto border border-[#dfdfdf]">
                          <table className="w-full text-left text-xs">
                            <thead className="sticky top-0 border-b border-[#dfdfdf] bg-[#f5f5f5]">
                              <tr>
                                <th className="px-2.5 py-2">Mã SKU / Biến thể</th>
                                <th className="px-2 py-2">Giá bán ($)</th>
                                <th className="px-2 py-2">Giá gốc ($)</th>
                                <th className="px-2 py-2">Tồn kho</th>
                                <th className="px-2 py-2 text-right">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#dfdfdf]">
                              {editingProduct.variants.slice(0, 30).map((v) => (
                                <VariantRowEditor
                                  key={v.id}
                                  variant={v}
                                  onSave={handleQuickUpdateVariant}
                                  onDelete={handleDeleteVariant}
                                />
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {editingProduct.variants.length > 30 && (
                          <p className="mt-1 text-[11px] text-[#666]">
                            Đang hiển thị 30 / {editingProduct.variants.length} biến thể đầu tiên.
                          </p>
                        )}

                        {/* Thêm nhanh biến thể */}
                        <form
                          onSubmit={handleAddVariant}
                          className="mt-4 grid gap-2 border border-[#dfdfdf] bg-[#f5f5f5] p-3 sm:grid-cols-6"
                        >
                          <input
                            type="text"
                            required
                            value={vSku}
                            onChange={(e) => setVSku(e.target.value)}
                            placeholder="Mã SKU mới *"
                            className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-2 font-mono text-xs sm:col-span-2"
                          />
                          <input
                            type="text"
                            value={vDim}
                            onChange={(e) => setVDim(e.target.value)}
                            placeholder="Loại (5D)"
                            className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                          />
                          <input
                            type="text"
                            value={vCurl}
                            onChange={(e) => setVCurl(e.target.value)}
                            placeholder="Độ cong (D)"
                            className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                          />
                          <input
                            type="text"
                            value={vLength}
                            onChange={(e) => setVLength(e.target.value)}
                            placeholder="Độ dài (12mm)"
                            className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                          />
                          <input
                            type="number"
                            step="0.01"
                            value={vPriceUsd}
                            onChange={(e) => setVPriceUsd(e.target.value)}
                            placeholder="Giá USD"
                            className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                          />
                          <input
                            type="number"
                            step="0.01"
                            value={vCompareUsd}
                            onChange={(e) => setVCompareUsd(e.target.value)}
                            placeholder="Giá gốc $"
                            className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                          />
                          <input
                            type="number"
                            value={vStock}
                            onChange={(e) => setVStock(e.target.value)}
                            placeholder="Tồn kho"
                            className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                          />
                          <button
                            type="submit"
                            className="h-9 bg-[var(--color-btn-primary-bg)] px-3 text-[11px] font-semibold tracking-[0.06em] text-white uppercase sm:col-span-2"
                          >
                            + Thêm biến thể
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: ĐƠN HÀNG */}
          {tab === 'orders' && (
            <div className="space-y-4">
              {data.orders.length === 0 ? (
                <div className="border border-[var(--color-border)] rounded-xl bg-white p-10 text-center text-xs text-[#666]">
                  Chưa có đơn hàng nào. Hãy thử đặt 1 đơn trên trang /checkout để xem đơn lưu trực tiếp vào D1!
                </div>
              ) : (
                data.orders.map((order) => {
                  const edit = orderEdits[order.id] ?? {
                    status: order.fulfillmentStatus,
                    tracking: order.trackingNumber ?? '',
                  };
                  return (
                    <div
                      key={order.id}
                      className="border border-[var(--color-border)] rounded-xl bg-white p-5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dfdfdf] pb-3">
                        <div>
                          <span className="font-mono text-sm font-semibold">
                            {order.orderNumber}
                          </span>
                          <span className="ml-2 text-[#666]">
                            {order.customerName} ({order.customerEmail})
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="bg-emerald-50 px-2 py-0.5 font-semibold text-[#2e9e7b]">
                            {PAYMENT_LABELS_VI[order.paymentStatus]} · $
                            {(order.totalCents / 100).toFixed(2)} USD
                          </span>
                          <span className="text-[#666]">{order.createdAt.slice(0, 10)}</span>
                        </div>
                      </div>

                      <div className="mt-3 grid gap-4 md:grid-cols-12">
                        <div className="space-y-1 md:col-span-7">
                          {order.items.map((item) => (
                            <div key={item.id} className="flex justify-between">
                              <span>
                                <strong>{item.quantity}×</strong> {item.titleSnapshot} (
                                {item.variantSnapshot})
                              </span>
                              <span>
                                ${((item.unitPriceCents * item.quantity) / 100).toFixed(2)}
                              </span>
                            </div>
                          ))}
                          {order.orderNote && (
                            <p className="mt-2 bg-[#f5f5f5] p-2 text-[11px]">
                              <strong>Ghi chú khách hàng:</strong> {order.orderNote}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 md:col-span-5">
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={edit.status}
                              onChange={(e) =>
                                setOrderEdits((prev) => ({
                                  ...prev,
                                  [order.id]: {
                                    ...edit,
                                    status: e.target.value as AdminOrder['fulfillmentStatus'],
                                  },
                                }))
                              }
                              className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs"
                            >
                              {(
                                Object.keys(
                                  FULFILLMENT_LABELS_VI,
                                ) as Array<AdminOrder['fulfillmentStatus']>
                              ).map((st) => (
                                <option key={st} value={st}>
                                  {FULFILLMENT_LABELS_VI[st]}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={edit.tracking}
                              onChange={(e) =>
                                setOrderEdits((prev) => ({
                                  ...prev,
                                  [order.id]: { ...edit, tracking: e.target.value },
                                }))
                              }
                              placeholder="Mã vận đơn (DHL/FedEx...)"
                              className="h-9 rounded-lg border border-[var(--color-border-strong)] px-2 font-mono text-xs"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSaveOrder(order.id)}
                            className="h-9 bg-[var(--color-btn-primary-bg)] text-[11px] font-semibold tracking-[0.08em] text-white uppercase hover:opacity-90"
                          >
                            Lưu trạng thái &amp; vận đơn
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 4: DUYỆT ĐÁNH GIÁ */}
          {tab === 'reviews' && (
            <div className="space-y-3">
              {data.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-wrap items-start justify-between gap-4 border border-[var(--color-border)] rounded-xl bg-white p-5 text-xs"
                >
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold uppercase ${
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

                  <div className="flex items-center gap-2">
                    {rev.status !== 'approved' ? (
                      <button
                        type="button"
                        onClick={() => handleReviewAction(rev.id, 'approved')}
                        className="h-8 bg-[#2e9e7b] px-3 text-[11px] font-semibold text-white uppercase"
                      >
                        Duyệt hiển thị
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReviewAction(rev.id, 'pending')}
                        className="h-8 rounded-lg border border-[var(--color-border-strong)] px-3 text-[11px] font-semibold uppercase"
                      >
                        Tạm ẩn
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleReviewAction(rev.id, 'delete')}
                      className="h-8 border border-[#de2a2a] px-3 text-[11px] font-semibold text-[#de2a2a] uppercase"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 5: CÀI ĐẶT, CỜ TÍNH NĂNG, PHÍ SHIP, BANNER & MÀU THƯƠNG HIỆU */}
          {tab === 'settings' && (
            <div className="space-y-6">
              {/* 1. Công tắc tính năng */}
              <section className="border border-[var(--color-border)] rounded-xl bg-white p-6">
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
                            setSettingsDraft({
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
              <section className="border border-[var(--color-border)] rounded-xl bg-white p-6">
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
                        setSettingsDraft({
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
                        setSettingsDraft({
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
                        setSettingsDraft({
                          ...settingsDraft,
                          brand: {
                            ...settingsDraft.brand,
                            borderRadiusPx: Number(e.target.value),
                          },
                        })
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs"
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
                        setSettingsDraft({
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
                        setSettingsDraft({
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
                        setSettingsDraft({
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
              <section className="border border-[var(--color-border)] rounded-xl bg-white p-6">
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
                          <div className="mt-3 grid grid-cols-3 gap-2">
                            <div>
                              <label className="text-[10px] text-[#666] uppercase">
                                Freeship từ ($)
                              </label>
                              <input
                                type="number"
                                step="1"
                                value={Math.round(z.freeShippingThresholdUsdCents / 100)}
                                onChange={(e) =>
                                  setSettingsDraft({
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
                                  setSettingsDraft({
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
                                  setSettingsDraft({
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

              {/* 4. Banner Trang chủ */}
              <section className="border border-[var(--color-border)] rounded-xl bg-white p-6">
                <h2 className="text-xs font-semibold tracking-[0.08em] uppercase">
                  4. Slide Banner Trang chủ (Tiếng Anh hiển thị cho khách)
                </h2>
                <div className="mt-4 space-y-4">
                  {settingsDraft.heroSlides.map((slide, idx) => (
                    <div
                      key={slide.id}
                      className="grid gap-3 border border-[#dfdfdf] bg-[#f5f5f5] p-4 sm:grid-cols-2"
                    >
                      <div className="flex items-center justify-between sm:col-span-2">
                        <span className="text-xs font-semibold uppercase">
                          Slide số 0{idx + 1}
                        </span>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 bg-[var(--color-btn-primary-bg)] px-3 py-1 text-[10px] font-semibold text-white uppercase">
                          <Upload className="h-3 w-3" />
                          Tải ảnh Banner lên R2
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleImageUpload(e, { heroIdx: idx })}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <input
                        type="text"
                        value={slide.title}
                        onChange={(e) => {
                          const next = [...settingsDraft.heroSlides];
                          next[idx] = { ...slide, title: e.target.value };
                          setSettingsDraft({ ...settingsDraft, heroSlides: next });
                        }}
                        placeholder="Tiêu đề lớn (Tiếng Anh)"
                        className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs sm:col-span-2"
                      />
                      <input
                        type="text"
                        value={slide.ctaLabel}
                        onChange={(e) => {
                          const next = [...settingsDraft.heroSlides];
                          next[idx] = { ...slide, ctaLabel: e.target.value };
                          setSettingsDraft({ ...settingsDraft, heroSlides: next });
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
                          setSettingsDraft({ ...settingsDraft, heroSlides: next });
                        }}
                        placeholder="Đường dẫn (/collections/...)"
                        className="h-9 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 font-mono text-xs"
                      />
                    </div>
                  ))}
                </div>
              </section>

              <button
                type="button"
                data-testid="admin-save-settings-btn"
                onClick={handleSaveSettings}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] px-8 text-xs font-semibold tracking-[0.12em] text-white uppercase hover:opacity-90"
              >
                <Save className="h-4 w-4" />
                Lưu toàn bộ cài đặt vào D1
              </button>
            </div>
          )}

          {/* TAB 6: MÃ GIẢM GIÁ & KHÁCH HÀNG (CRM) */}
          {tab === 'crm' && (
            <div className="space-y-6">
              {/* Tạo & Quản lý Mã Giảm Giá */}
              <section className="rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-xs">
                <h2 className="text-sm font-semibold tracking-[0.08em] uppercase">
                  Quản lý mã giảm giá (Coupon D1)
                </h2>
                <p className="mt-1 text-xs text-[#666]">
                  Tạo mã khuyến mãi mới hoặc bật/tắt mã hiện có — áp dụng ngay tại giỏ hàng &amp; thanh toán USD.
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-5">
                  <input
                    type="text"
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    placeholder="VD: SALON20"
                    className="h-10 rounded-lg border border-[var(--color-border-strong)] px-3.5 font-mono text-xs uppercase focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
                  <select
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'fixed')}
                    className="h-10 rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 pr-8 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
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
                    className="h-10 rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newCouponMinUsd}
                    onChange={(e) => setNewCouponMinUsd(e.target.value)}
                    placeholder="Đơn tối thiểu ($)"
                    className="h-10 rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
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
                      }
                    }}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[var(--color-btn-primary-bg)] px-4 text-xs font-semibold text-white uppercase hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" /> Tạo mã
                  </button>
                </div>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full text-left text-xs">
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
                                await fetch('/api/admin/crm', {
                                  method: 'PUT',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
                                });
                                showToast(`Đã ${c.isActive ? 'tắt' : 'bật'} mã ${c.code}.`);
                                loadCrm();
                              }}
                              className="mr-3 text-xs font-medium text-[var(--color-brand-rose)] underline"
                            >
                              {c.isActive ? 'Tắt' : 'Bật'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch(`/api/admin/crm?id=${encodeURIComponent(c.id)}`, {
                                  method: 'DELETE',
                                });
                                showToast(`Đã xóa mã ${c.code}.`);
                                loadCrm();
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
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-xs">
                  <h3 className="text-xs font-semibold tracking-[0.1em] uppercase">
                    Khách chờ báo hàng về ({crm?.backInStock.length ?? 0})
                  </h3>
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

                <section className="rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-xs">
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

function VariantRowEditor({
  variant,
  onSave,
  onDelete,
}: {
  variant: Product['variants'][number];
  onSave: (
    v: Product['variants'][number],
    priceUsdCents: number,
    compareAtPriceCents: number | null,
    stockQuantity: number,
  ) => void;
  onDelete: (id: string) => void;
}) {
  const [price, setPrice] = useState(centsToUsdInput(variant.priceUsdCents));
  const [compare, setCompare] = useState(centsToUsdInput(variant.compareAtPriceCents));
  const [stock, setStock] = useState(String(variant.stockQuantity));

  return (
    <tr className="bg-white">
      <td className="px-2.5 py-2">
        <div className="font-mono font-semibold">{variant.sku}</div>
        <div className="text-[10px] text-[#666]">{variant.optionLabel}</div>
      </td>
      <td className="px-2 py-2">
        <input
          type="number"
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="h-8 w-20 rounded-lg border border-[var(--color-border-strong)] px-1.5 text-xs"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="number"
          step="0.01"
          value={compare}
          onChange={(e) => setCompare(e.target.value)}
          placeholder="—"
          className="h-8 w-20 rounded-lg border border-[var(--color-border-strong)] px-1.5 text-xs"
        />
      </td>
      <td className="px-2 py-2">
        <input
          type="number"
          value={stock}
          onChange={(e) => setStock(e.target.value)}
          className="h-8 w-16 rounded-lg border border-[var(--color-border-strong)] px-1.5 text-xs"
        />
      </td>
      <td className="px-2 py-2 text-right whitespace-nowrap">
        <button
          type="button"
          onClick={() =>
            onSave(
              variant,
              usdInputToCents(price),
              compare ? usdInputToCents(compare) : null,
              Number(stock) || 0,
            )
          }
          className="mr-1.5 rounded-lg bg-[#282828] px-2.5 py-1 text-[10px] font-semibold text-white uppercase"
        >
          Lưu
        </button>
        <button
          type="button"
          onClick={() => onDelete(variant.id)}
          className="text-[10px] text-[#de2a2a] underline"
        >
          Xóa
        </button>
      </td>
    </tr>
  );
}
