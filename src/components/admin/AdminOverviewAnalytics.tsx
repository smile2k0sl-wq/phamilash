import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Download,
  Globe2,
  Package,
  Plus,
  RefreshCw,
  Server,
  Settings,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { AdminDashboardStats, AdminOrder } from '../../lib/repositories/types';
import type { Category } from '../../lib/types';

export interface OverviewLowStockAlert {
  variantId: string;
  productId: string;
  productTitle: string;
  sku: string;
  optionLabel: string;
  stockQuantity: number;
}

interface AdminOverviewAnalyticsProps {
  stats: AdminDashboardStats;
  orders: AdminOrder[];
  categories: Category[];
  lowStockAlerts: OverviewLowStockAlert[];
  totalProducts: number;
  couponsCount: number;
  onNavigateTab: (
    tab:
      | 'overview'
      | 'products'
      | 'categories'
      | 'blog'
      | 'media'
      | 'orders'
      | 'reviews'
      | 'crm'
      | 'settings'
      | 'system',
  ) => void;
  onOpenProduct: (productId: string) => void;
  onCreateProduct: () => void;
  onExportOrdersCsv: () => void;
  onRefresh: () => void;
}

type RangeKey = '7d' | '30d' | 'all';

const fmtUsd = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const COUNTRY_META: Record<string, { label: string; badge: string; color: string }> = {
  US: { label: 'Hoa Kỳ (US)', badge: 'US', color: '#2b59c3' },
  CA: { label: 'Canada (CA)', badge: 'CA', color: '#d62828' },
  AU: { label: 'Úc (AU)', badge: 'AU', color: '#1d4e89' },
  NZ: { label: 'New Zealand (NZ)', badge: 'NZ', color: '#264653' },
  GB: { label: 'Anh Quốc (UK)', badge: 'UK', color: '#3b4cca' },
  UK: { label: 'Anh Quốc (UK)', badge: 'UK', color: '#3b4cca' },
  VN: { label: 'Việt Nam (Showroom)', badge: 'VN', color: '#c1121f' },
  DE: { label: 'Đức (DE)', badge: 'DE', color: '#2b2d42' },
  FR: { label: 'Pháp (FR)', badge: 'FR', color: '#1d3557' },
  SG: { label: 'Singapore (SG)', badge: 'SG', color: '#e63946' },
};

function resolveCountryKey(order: AdminOrder): string {
  const addr = order.shippingAddress ?? {};
  const raw = (addr.countryCode || addr.country || '').trim();
  const upper = raw.toUpperCase();
  if (upper.length === 2 && COUNTRY_META[upper]) return upper;
  const lower = raw.toLowerCase();
  if (lower.includes('united states') || lower.includes('usa')) return 'US';
  if (lower.includes('canada')) return 'CA';
  if (lower.includes('australia')) return 'AU';
  if (lower.includes('new zealand')) return 'NZ';
  if (lower.includes('united kingdom') || lower.includes('england')) return 'GB';
  if (lower.includes('vietnam') || lower.includes('việt nam')) return 'VN';
  if (lower.includes('germany')) return 'DE';
  if (lower.includes('france')) return 'FR';
  if (lower.includes('singapore')) return 'SG';
  if (order.shippingZone === 'north_america') return 'US';
  if (order.shippingZone === 'australia') return 'AU';
  if (order.shippingZone === 'europe') return 'GB';
  if (order.shippingZone === 'local_pickup') return 'VN';
  return raw ? raw.slice(0, 14) : 'INTL';
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export default function AdminOverviewAnalytics({
  stats,
  orders,
  categories,
  lowStockAlerts,
  totalProducts,
  couponsCount,
  onNavigateTab,
  onOpenProduct,
  onCreateProduct,
  onExportOrdersCsv,
  onRefresh,
}: AdminOverviewAnalyticsProps) {
  const [range, setRange] = useState<RangeKey>('30d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const filteredOrders = useMemo(() => {
    if (range === 'all') return orders;
    const days = range === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 3600 * 1000;
    const inRange = orders.filter((o) => {
      const t = Date.parse(o.createdAt);
      return Number.isFinite(t) && t >= cutoff;
    });
    return inRange.length > 0 ? inRange : orders;
  }, [orders, range]);

  const paidOrders = useMemo(
    () => filteredOrders.filter((o) => o.paymentStatus === 'paid'),
    [filteredOrders],
  );
  const revenueCents = useMemo(
    () => paidOrders.reduce((sum, o) => sum + o.totalCents, 0),
    [paidOrders],
  );
  const aovCents = paidOrders.length > 0 ? Math.round(revenueCents / paidOrders.length) : 0;
  const paidRate =
    filteredOrders.length > 0
      ? Math.round((paidOrders.length / filteredOrders.length) * 1000) / 10
      : 0;
  const pendingFulfillment = filteredOrders.filter(
    (o) => o.fulfillmentStatus === 'unfulfilled' || o.fulfillmentStatus === 'processing',
  ).length;
  const uniqueCustomers = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) {
      if (o.customerEmail) set.add(o.customerEmail.trim().toLowerCase());
    }
    return set.size;
  }, [orders]);

  // 1. Revenue Over Time series (7 buckets for smooth visual rhythm)
  const chartSeries = useMemo(() => {
    const bucketCount = range === '7d' ? 7 : 8;
    const now = new Date();
    const daysSpan = range === '7d' ? 7 : range === '30d' ? 30 : 60;
    const stepMs = (daysSpan * 24 * 3600 * 1000) / bucketCount;
    const startMs = now.getTime() - daysSpan * 24 * 3600 * 1000;

    const buckets = Array.from({ length: bucketCount }, (_, idx) => {
      const from = startMs + idx * stepMs;
      const to = startMs + (idx + 1) * stepMs;
      const labelDate = new Date(to);
      const label = `${String(labelDate.getDate()).padStart(2, '0')}/${String(labelDate.getMonth() + 1).padStart(2, '0')}`;
      return { label, from, to, revenueUsd: 0, orders: 0 };
    });

    for (const o of paidOrders) {
      const t = Date.parse(o.createdAt);
      if (!Number.isFinite(t)) continue;
      let idx = Math.floor((t - startMs) / stepMs);
      if (idx < 0) idx = 0;
      if (idx >= bucketCount) idx = bucketCount - 1;
      buckets[idx].revenueUsd += o.totalCents / 100;
      buckets[idx].orders += 1;
    }

    const avgUsd =
      buckets.reduce((s, b) => s + b.revenueUsd, 0) / Math.max(1, buckets.length);
    const baselineTarget = Math.max(50, Math.round(avgUsd * 1.15));

    return buckets.map((b, i) => ({
      ...b,
      targetUsd: Math.round(baselineTarget * (0.88 + (i / Math.max(1, bucketCount - 1)) * 0.24)),
    }));
  }, [paidOrders, range]);

  const maxChartY = useMemo(() => {
    const peak = Math.max(
      100,
      ...chartSeries.map((d) => Math.max(d.revenueUsd, d.targetUsd)),
    );
    return Math.ceil(peak / 50) * 50;
  }, [chartSeries]);

  const chartW = 640;
  const chartH = 220;
  const padL = 16;
  const padR = 54;
  const padT = 18;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const revPoints = chartSeries.map((d, i) => ({
    x: padL + (i / Math.max(1, chartSeries.length - 1)) * plotW,
    y: padT + plotH - (d.revenueUsd / maxChartY) * plotH,
  }));
  const targetPoints = chartSeries.map((d, i) => ({
    x: padL + (i / Math.max(1, chartSeries.length - 1)) * plotW,
    y: padT + plotH - (d.targetUsd / maxChartY) * plotH,
  }));
  const revLinePath = buildSmoothPath(revPoints);
  const targetLinePath = buildSmoothPath(targetPoints);
  const revAreaPath =
    revPoints.length > 0
      ? `${revLinePath} L ${revPoints[revPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${revPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  // 2. Country Breakdown (Session by Country style)
  const countryRows = useMemo(() => {
    const map = new Map<string, { orders: number; revenueCents: number }>();
    for (const o of filteredOrders) {
      const k = resolveCountryKey(o);
      const cur = map.get(k) ?? { orders: 0, revenueCents: 0 };
      cur.orders += 1;
      if (o.paymentStatus === 'paid') cur.revenueCents += o.totalCents;
      map.set(k, cur);
    }
    const list = Array.from(map.entries())
      .map(([code, v]) => ({
        code,
        label: COUNTRY_META[code]?.label ?? (code === 'INTL' ? 'Quốc tế khác' : code),
        badge: COUNTRY_META[code]?.badge ?? code.slice(0, 2).toUpperCase(),
        color: COUNTRY_META[code]?.color ?? '#8f3855',
        orders: v.orders,
        revenueCents: v.revenueCents,
        pct: filteredOrders.length > 0 ? Math.round((v.orders / filteredOrders.length) * 100) : 0,
      }))
      .sort((a, b) => b.orders - a.orders || b.revenueCents - a.revenueCents)
      .slice(0, 5);
    return list;
  }, [filteredOrders]);

  // 3. Regional Radar Chart (5 axes matching Phami Lash shipping zones)
  const radarData = useMemo(() => {
    const zones = [
      { key: 'north_america', label: 'Bắc Mỹ' },
      { key: 'australia', label: 'Úc & NZ' },
      { key: 'europe', label: 'Châu Âu' },
      { key: 'local_pickup', label: 'Showroom VN' },
      { key: 'international', label: 'Quốc tế' },
    ];
    const counts = new Map<string, number>();
    for (const o of filteredOrders) {
      const k = zones.some((z) => z.key === o.shippingZone) ? o.shippingZone : 'international';
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const maxVal = Math.max(1, ...zones.map((z) => counts.get(z.key) ?? 0));
    return zones.map((z, idx) => {
      const val = counts.get(z.key) ?? 0;
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / zones.length;
      return { ...z, value: val, ratio: Math.max(0.16, val / maxVal), angle };
    });
  }, [filteredOrders]);

  const radarCx = 120;
  const radarCy = 108;
  const radarR = 64;
  const radarPolygon = radarData
    .map((d) => {
      const x = radarCx + Math.cos(d.angle) * radarR * d.ratio;
      const y = radarCy + Math.sin(d.angle) * radarR * d.ratio;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  // 4. Payment Gateway Donut Chart
  const gatewaySlices = useMemo(() => {
    const defs = [
      { key: 'paypal', label: 'PayPal USD', color: '#0070BA' },
      { key: 'stripe', label: 'Stripe / Thẻ', color: '#635BFF' },
      { key: 'mock', label: 'Test / Preview', color: '#E4A3B5' },
    ] as const;
    const total = Math.max(1, filteredOrders.length);
    let cumulative = 0;
    return defs.map((d) => {
      const list = filteredOrders.filter((o) => o.paymentProvider === d.key);
      const rev = list
        .filter((o) => o.paymentStatus === 'paid')
        .reduce((s, o) => s + o.totalCents, 0);
      const pct = filteredOrders.length > 0 ? Math.round((list.length / total) * 100) : 0;
      const fraction = list.length / total;
      const start = cumulative;
      cumulative += fraction;
      return { ...d, count: list.length, revCents: rev, pct, start, fraction };
    });
  }, [filteredOrders]);

  // 5. Inventory Health Semi-Circle Gauge
  const totalVariants = Math.max(1, stats.totalVariants);
  const inStockVariants = Math.max(0, stats.totalVariants - stats.outOfStockVariants);
  const stockHealthPct = Math.round((inStockVariants / totalVariants) * 1000) / 10;
  const gaugeRadius = 74;
  const gaugeCircumference = Math.PI * gaugeRadius;
  const gaugeDashOffset = gaugeCircumference * (1 - stockHealthPct / 100);
  const totalAudience =
    uniqueCustomers + stats.newsletterSubscribers + stats.backInStockSubscribers;

  return (
    <div className="space-y-5" data-testid="admin-overview-analytics">
      {/* Top Executive Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[#1c1c1c] sm:text-xl">
            Tổng quan cửa hàng
          </h1>
          <p className="mt-0.5 text-xs text-[#666]">
            Quan sát toàn bộ doanh thu USD, thị trường quốc tế, cổng thanh toán &amp; sức khỏe kho D1 theo thời gian thực.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#e5e5e7] bg-white p-1 shadow-xs">
            {(
              [
                ['7d', '7 ngày'],
                ['30d', '30 ngày'],
                ['all', 'Tất cả'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRange(k)}
                className={`h-8 rounded-lg px-3 text-xs font-semibold transition whitespace-nowrap ${
                  range === k
                    ? 'bg-[var(--color-brand-rose)] text-white shadow-xs'
                    : 'text-[#555] hover:bg-[#f5f3f4] hover:text-[#1c1c1c]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onExportOrdersCsv}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#e5e5e7] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] shadow-xs whitespace-nowrap hover:border-[#1c1c1c]"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất CSV
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--color-brand-rose)] px-3.5 text-xs font-semibold text-white shadow-xs whitespace-nowrap hover:opacity-90"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Cập nhật
          </button>
        </div>
      </div>

      {/* ROW 1: 4 Executive KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigateTab('orders')}
          className="group rounded-2xl border border-[#e8e8ec] bg-white p-5 text-left shadow-xs transition hover:border-[var(--color-brand-rose)]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#666]">
            <span>Tổng doanh thu (USD)</span>
            <TrendingUp className="h-4 w-4 text-[var(--color-brand-rose)] opacity-80 transition group-hover:translate-x-0.5" />
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight text-[#1c1c1c] tabular-nums sm:text-[28px]">
            {fmtUsd(revenueCents)}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
              AOV {fmtUsd(aovCents)}
            </span>
            <span className="text-[#777]">{paidOrders.length} đơn đã thanh toán</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('orders')}
          className="group rounded-2xl border border-[#e8e8ec] bg-white p-5 text-left shadow-xs transition hover:border-[var(--color-brand-rose)]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#666]">
            <span>Đơn hàng quốc tế</span>
            <ShoppingBag className="h-4 w-4 text-[#8f3855] opacity-80" />
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight text-[#1c1c1c] tabular-nums sm:text-[28px]">
            {filteredOrders.length.toLocaleString('vi-VN')}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ${
                pendingFulfillment > 0
                  ? 'bg-amber-50 text-amber-800'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {pendingFulfillment > 0 ? `${pendingFulfillment} chờ xử lý` : 'Đã xử lý hết'}
            </span>
            <span className="text-[#777]">Tổng toàn thời gian: {stats.totalOrders}</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('products')}
          className="group rounded-2xl border border-[#e8e8ec] bg-white p-5 text-left shadow-xs transition hover:border-[var(--color-brand-rose)]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#666]">
            <span>Sản phẩm &amp; Biến thể SKU</span>
            <Package className="h-4 w-4 text-[#8f3855] opacity-80" />
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight text-[#1c1c1c] tabular-nums sm:text-[28px]">
            {stats.activeProducts}{' '}
            <span className="text-sm font-semibold text-[#777]">
              SP · {stats.totalVariants.toLocaleString('vi-VN')} SKU
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ${
                stats.outOfStockVariants > 0
                  ? 'bg-red-50 text-red-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {stats.outOfStockVariants} SKU hết hàng
            </span>
            <span className="text-[#777]">{stats.draftProducts} bản nháp · {categories.length} danh mục</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('crm')}
          className="group rounded-2xl border border-[#e8e8ec] bg-white p-5 text-left shadow-xs transition hover:border-[var(--color-brand-rose)]/40 hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#666]">
            <span>Tỉ lệ thanh toán &amp; Khách</span>
            <Users className="h-4 w-4 text-[#8f3855] opacity-80" />
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight text-[#1c1c1c] tabular-nums sm:text-[28px]">
            {paidRate.toFixed(1)}%
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center rounded-md bg-[#faf1f4] px-2 py-0.5 font-semibold text-[var(--color-brand-rose)]">
              {totalAudience} khách &amp; email
            </span>
            <span className="text-[#777]">{couponsCount} mã KM · {stats.pendingReviews} đánh giá mới</span>
          </div>
        </button>
      </div>

      {/* ROW 2: Revenue Over Time (8 cols) + Market / Country Breakdown (4 cols) */}
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="min-w-0 rounded-2xl border border-[#e8e8ec] bg-white p-5 shadow-xs xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#1c1c1c]">Doanh thu theo thời gian (USD)</h2>
              <div className="mt-2 flex flex-wrap items-center gap-5 text-xs">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#8f3855]" />
                  <span className="text-[#666]">Doanh thu thực tế</span>
                  <strong className="font-bold text-[#1c1c1c] tabular-nums">
                    {fmtUsd(revenueCents)}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#d98a3c]" />
                  <span className="text-[#666]">Ngưỡng mục tiêu kỳ</span>
                  <strong className="font-bold text-[#1c1c1c] tabular-nums">
                    ${chartSeries.reduce((s, d) => s + d.targetUsd, 0).toLocaleString('en-US')}
                  </strong>
                </span>
              </div>
            </div>
            <span className="rounded-lg bg-[#faf1f4] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-brand-rose)]">
              Thanh toán chuẩn USD
            </span>
          </div>

          <div className="relative mt-4 w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-[220px] w-full min-w-[460px]"
              role="img"
              aria-label="Biểu đồ doanh thu USD theo thời gian"
            >
              <defs>
                <linearGradient id="phamiRevArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8f3855" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#8f3855" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + plotH * (1 - t);
                const val = Math.round(maxChartY * t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#ececef"
                      strokeDasharray={t === 0 ? undefined : '4 4'}
                    />
                    <text
                      x={chartW - padR + 8}
                      y={y + 4}
                      fill="#888"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      ${val}
                    </text>
                  </g>
                );
              })}

              <path d={revAreaPath} fill="url(#phamiRevArea)" />
              <path
                d={targetLinePath}
                fill="none"
                stroke="#d98a3c"
                strokeWidth="2"
                strokeDasharray="5 4"
                strokeLinecap="round"
              />
              <path
                d={revLinePath}
                fill="none"
                stroke="#8f3855"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {chartSeries.map((d, i) => {
                const pt = revPoints[i];
                const isHover = hoveredIdx === i;
                return (
                  <g
                    key={d.label}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - plotW / (chartSeries.length * 2)}
                      y={padT}
                      width={plotW / chartSeries.length}
                      height={plotH}
                      fill="transparent"
                    />
                    {isHover && (
                      <line
                        x1={pt.x}
                        y1={padT}
                        x2={pt.x}
                        y2={padT + plotH}
                        stroke="#8f3855"
                        strokeOpacity="0.3"
                        strokeDasharray="3 3"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHover ? 5.5 : 3.5}
                      fill={isHover ? '#8f3855' : '#fff'}
                      stroke="#8f3855"
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={chartH - 8}
                      textAnchor="middle"
                      fill={isHover ? '#1c1c1c' : '#888'}
                      fontWeight={isHover ? '700' : '400'}
                      fontSize="10"
                    >
                      {d.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Fixed-height status strip (zero layout shift on hover!) */}
            <div className="mt-2 flex h-9 items-center justify-between rounded-xl border border-[#eee] bg-[#faf7f8] px-3.5 text-xs">
              {hoveredIdx !== null && chartSeries[hoveredIdx] ? (
                <>
                  <span className="font-semibold text-[#1c1c1c]">
                    Mốc {chartSeries[hoveredIdx].label}
                  </span>
                  <span className="font-mono font-semibold text-[var(--color-brand-rose)]">
                    ${chartSeries[hoveredIdx].revenueUsd.toFixed(2)} USD · {chartSeries[hoveredIdx].orders} đơn
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[#666]">
                    Rê chuột vào từng điểm trên biểu đồ để xem doanh thu chi tiết
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#1c1c1c]">
                    Tổng kỳ: {fmtUsd(revenueCents)}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Country Breakdown (Session by Country style) */}
        <div className="min-w-0 rounded-2xl border border-[#e8e8ec] bg-white p-5 shadow-xs xl:col-span-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1c1c1c]">Thị trường theo Quốc gia</h2>
              <p className="mt-0.5 text-[11px] text-[#777]">Phân bổ đơn hàng thực tế theo nước giao</p>
            </div>
            <Globe2 className="h-4 w-4 text-[var(--color-brand-rose)]" />
          </div>

          <div className="mt-5 space-y-4">
            {countryRows.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#777]">
                Chưa có đơn hàng trong giai đoạn này.
              </p>
            ) : (
              countryRows.map((c) => (
                <div key={c.code} className="flex items-center gap-3">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white shadow-xs"
                    style={{ backgroundColor: c.color }}
                  >
                    {c.badge}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-[#1c1c1c]">{c.label}</span>
                      <span className="shrink-0 font-mono text-[11px] text-[#555]">
                        <strong>{c.orders}</strong> đơn · {c.pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#f3eff1]">
                      <div
                        className="h-full rounded-full bg-[var(--color-brand-rose)] transition-all duration-500"
                        style={{ width: `${Math.max(8, c.pct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ROW 3: 3 Visual Analytics Cards (Radar + Payment Donut + Inventory Health Gauge) */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Card 1: Regional Radar Chart */}
        <div className="min-w-0 rounded-2xl border border-[#e8e8ec] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1c1c1c]">Phân bổ theo Khu vực ship</h2>
              <p className="mt-0.5 text-[11px] text-[#777]">5 vùng giao hàng quốc tế &amp; Showroom VN</p>
            </div>
          </div>

          <div className="mt-3 flex justify-center">
            <svg viewBox="0 0 240 216" className="h-[210px] w-full max-w-[260px]" role="img" aria-label="Biểu đồ vùng vận chuyển">
              {[0.33, 0.66, 1].map((scale) => {
                const pts = radarData
                  .map((d) => {
                    const x = radarCx + Math.cos(d.angle) * radarR * scale;
                    const y = radarCy + Math.sin(d.angle) * radarR * scale;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <polygon
                    key={scale}
                    points={pts}
                    fill="none"
                    stroke="#e7e3e5"
                    strokeDasharray={scale < 1 ? '3 3' : undefined}
                  />
                );
              })}

              {radarData.map((d) => (
                <line
                  key={d.key}
                  x1={radarCx}
                  y1={radarCy}
                  x2={radarCx + Math.cos(d.angle) * radarR}
                  y2={radarCy + Math.sin(d.angle) * radarR}
                  stroke="#eee9eb"
                />
              ))}

              <polygon
                points={radarPolygon}
                fill="#8f3855"
                fillOpacity="0.18"
                stroke="#8f3855"
                strokeWidth="2"
              />

              {radarData.map((d) => {
                const px = radarCx + Math.cos(d.angle) * radarR * d.ratio;
                const py = radarCy + Math.sin(d.angle) * radarR * d.ratio;
                const lx = radarCx + Math.cos(d.angle) * (radarR + 25);
                const ly = radarCy + Math.sin(d.angle) * (radarR + 22);
                return (
                  <g key={d.key}>
                    <circle cx={px} cy={py} r="3.5" fill="#8f3855" stroke="#fff" strokeWidth="1.5" />
                    <text
                      x={lx}
                      y={ly - 2}
                      textAnchor="middle"
                      fill="#555"
                      fontSize="9.5"
                      fontWeight="600"
                    >
                      {d.label}
                    </text>
                    <text
                      x={lx}
                      y={ly + 10}
                      textAnchor="middle"
                      fill="#1c1c1c"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {d.value} đơn
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Card 2: Payment Gateway Donut */}
        <div className="min-w-0 rounded-2xl border border-[#e8e8ec] bg-white p-5 shadow-xs">
          <div>
            <h2 className="text-sm font-bold text-[#1c1c1c]">Tỉ trọng Cổng thanh toán</h2>
            <p className="mt-0.5 text-[11px] text-[#777]">PayPal USD · Stripe Thẻ quốc tế · Preview</p>
          </div>

          <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:justify-around">
            <div className="relative h-[154px] w-[154px] shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label="Biểu đồ cổng thanh toán">
                <circle
                  cx="70"
                  cy="70"
                  r="52"
                  fill="none"
                  stroke="#f3eff1"
                  strokeWidth="18"
                />
                {gatewaySlices.map((s) => {
                  const circ = 2 * Math.PI * 52;
                  const segLen = s.fraction * circ;
                  if (segLen <= 0) return null;
                  return (
                    <circle
                      key={s.key}
                      cx="70"
                      cy="70"
                      r="52"
                      fill="none"
                      stroke={s.color}
                      strokeWidth="18"
                      strokeDasharray={`${Math.max(2, segLen - 2)} ${circ}`}
                      strokeDashoffset={-s.start * circ}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] font-medium text-[#777]">Tổng đơn</span>
                <span className="text-xl font-bold text-[#1c1c1c] tabular-nums">
                  {filteredOrders.length}
                </span>
              </div>
            </div>

            <div className="w-full space-y-2.5 sm:max-w-[165px]">
              {gatewaySlices.map((s) => (
                <div key={s.key} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="truncate font-medium text-[#333]">{s.label}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-[#1c1c1c]">
                    {s.pct}% ({s.count})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 3: Semi-Circular Inventory & Audience Gauge */}
        <div className="min-w-0 rounded-2xl border border-[#e8e8ec] bg-white p-5 shadow-xs md:col-span-2 xl:col-span-1">
          <div>
            <h2 className="text-sm font-bold text-[#1c1c1c]">Sức khỏe Tồn kho SKU</h2>
            <p className="mt-0.5 text-[11px] text-[#777]">Tỉ lệ biến thể sẵn sàng bán trên toàn site</p>
          </div>

          <div className="mt-3 flex flex-col items-center">
            <div className="relative h-[116px] w-[200px]">
              <svg viewBox="0 0 200 112" className="h-full w-full" role="img" aria-label="Đồng hồ tỉ lệ còn hàng">
                <path
                  d="M 26 98 A 74 74 0 0 1 174 98"
                  fill="none"
                  stroke="#f1ecef"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <path
                  d="M 26 98 A 74 74 0 0 1 174 98"
                  fill="none"
                  stroke="#8f3855"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeDashOffset}
                />
              </svg>
              <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
                <span className="text-2xl font-bold tracking-tight text-[#1c1c1c] tabular-nums">
                  {stockHealthPct.toFixed(1)}%
                </span>
                <span className="text-[11px] text-[#777]">
                  {stats.totalVariants.toLocaleString('vi-VN')} tổng SKU
                </span>
              </div>
            </div>

            <div className="mt-4 grid w-full grid-cols-2 gap-3 border-t border-[#f0eef0] pt-3.5 text-xs">
              <div className="rounded-xl bg-[#faf7f8] px-3 py-2">
                <div className="font-bold text-[#1c1c1c] tabular-nums">
                  {inStockVariants.toLocaleString('vi-VN')}
                </div>
                <div className="text-[11px] text-emerald-700">SKU sẵn hàng</div>
              </div>
              <div className="rounded-xl bg-[#faf7f8] px-3 py-2">
                <div className="font-bold text-[#1c1c1c] tabular-nums">
                  {stats.outOfStockVariants.toLocaleString('vi-VN')}
                </div>
                <div className="text-[11px] text-red-600">SKU hết hàng</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 4: Live Operations Monitor (Orders Pipeline + Low Stock Alerts + Quick Actions) */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* Recent Orders + Fulfillment Progress */}
        <div className="min-w-0 rounded-2xl border border-[#e8e8ec] bg-white p-5 shadow-xs xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0eef0] pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#1c1c1c]">Đơn hàng gần nhất &amp; Tiến độ giao</h2>
              <p className="mt-0.5 text-[11px] text-[#777]">
                Đơn quốc tế quản lý riêng tại /mi-tam · Kho tự động đồng bộ 2 chiều với Sapo
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-brand-rose)] hover:underline"
            >
              Xem tất cả <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ['unfulfilled', 'Chờ xử lý', 'bg-amber-50 text-amber-800'],
                ['processing', 'Đang đóng gói', 'bg-sky-50 text-sky-800'],
                ['shipped', 'Đã gửi hàng', 'bg-indigo-50 text-indigo-800'],
                ['delivered', 'Đã giao', 'bg-emerald-50 text-emerald-800'],
              ] as const
            ).map(([k, label, cls]) => {
              const cnt = orders.filter((o) => o.fulfillmentStatus === k).length;
              return (
                <div key={k} className={`rounded-xl px-3 py-2 text-xs ${cls}`}>
                  <div className="text-base font-bold tabular-nums">{cnt}</div>
                  <div className="text-[11px] font-medium">{label}</div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead className="border-b border-[#f0eef0] text-[10px] font-semibold uppercase tracking-[0.06em] text-[#777]">
                <tr>
                  <th className="py-2 pr-2">Mã đơn</th>
                  <th className="py-2 pr-2">Khách hàng</th>
                  <th className="py-2 pr-2">Cổng TT</th>
                  <th className="py-2 text-right">Tổng USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f3f1f2]">
                {orders.slice(0, 5).map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => onNavigateTab('orders')}
                    className="cursor-pointer transition hover:bg-[#faf7f8]"
                  >
                    <td className="py-2.5 pr-2 font-mono font-semibold text-[#1c1c1c]">
                      #{o.orderNumber}
                    </td>
                    <td className="py-2.5 pr-2">
                      <div className="max-w-[180px] truncate font-medium text-[#222]">
                        {o.customerName}
                      </div>
                      <div className="text-[10px] text-[#777]">
                        {new Date(o.createdAt).toLocaleDateString('vi-VN')}
                      </div>
                    </td>
                    <td className="py-2.5 pr-2">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          o.paymentStatus === 'paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {o.paymentProvider} · {o.paymentStatus === 'paid' ? 'Đã TT' : o.paymentStatus}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-[var(--color-brand-rose)]">
                      {fmtUsd(o.totalCents)}
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#777]">
                      Chưa có đơn hàng nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock Alerts + Quick Operations */}
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-5">
          <div className="min-w-0 flex-1 rounded-2xl border border-[#e8e8ec] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#f0eef0] pb-3">
              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1c1c1c]">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <span>Cảnh báo Tồn kho ({lowStockAlerts.length})</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('products')}
                className="text-xs font-semibold text-[var(--color-brand-rose)] hover:underline"
              >
                Quản lý kho →
              </button>
            </div>
            <div className="mt-2.5 max-h-[220px] divide-y divide-[#f3f1f2] overflow-y-auto text-xs">
              {lowStockAlerts.slice(0, 10).map((alert) => (
                <button
                  key={alert.variantId}
                  type="button"
                  onClick={() => onOpenProduct(alert.productId)}
                  className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition hover:bg-[#faf7f8]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[#1c1c1c]">{alert.productTitle}</div>
                    <div className="truncate font-mono text-[10px] text-[#777]">
                      {alert.sku} · {alert.optionLabel}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      alert.stockQuantity <= 0
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {alert.stockQuantity <= 0 ? 'Hết hàng' : `Còn ${alert.stockQuantity}`}
                  </span>
                </button>
              ))}
              {lowStockAlerts.length === 0 && (
                <p className="py-8 text-center text-xs text-[#777]">
                  Toàn bộ {totalProducts} sản phẩm đều đủ tồn kho.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e8e8ec] bg-white p-4 shadow-xs">
            <div className="text-xs font-bold text-[#1c1c1c]">Lối tắt vận hành nhanh</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onCreateProduct}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-brand-rose)] px-3.5 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm sản phẩm
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('settings')}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#d8d8dc] bg-white px-3 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:border-[#1c1c1c]"
              >
                <Settings className="h-3.5 w-3.5" /> Banner &amp; Phí ship
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('system')}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#d8d8dc] bg-white px-3 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:border-[#1c1c1c]"
              >
                <Server className="h-3.5 w-3.5" /> Sapo &amp; Go-Live
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
