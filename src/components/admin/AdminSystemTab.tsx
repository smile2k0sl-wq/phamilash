import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  MaintenanceCleanupResult,
  MaintenanceHealthReport,
} from '../../lib/maintenance/cleanup';

interface AdminSystemTabProps {
  onToast: (message: string) => void;
}

export default function AdminSystemTab({ onToast }: AdminSystemTabProps) {
  const [health, setHealth] = useState<MaintenanceHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [lastCleanup, setLastCleanup] = useState<MaintenanceCleanupResult | null>(null);

  const loadHealth = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/maintenance');
      if (res.ok) {
        const json = (await res.json()) as { ok?: boolean; health?: MaintenanceHealthReport };
        if (json.health) setHealth(json.health);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
  }, []);

  const handleCleanup = async () => {
    if (
      !window.confirm(
        'Dọn các đơn hàng chờ thanh toán (pending) bỏ ngang quá 30 ngày và đăng ký báo hàng đã gửi quá 90 ngày? Đơn đã thanh toán sẽ KHÔNG bao giờ bị xóa.',
      )
    ) {
      return;
    }
    setCleaning(true);
    try {
      const res = await fetch('/api/admin/maintenance', { method: 'POST' });
      const json = (await res.json()) as {
        ok?: boolean;
        cleanup?: MaintenanceCleanupResult;
        health?: MaintenanceHealthReport;
      };
      if (res.ok && json.ok) {
        if (json.cleanup) setLastCleanup(json.cleanup);
        if (json.health) setHealth(json.health);
        onToast(
          `Đã dọn sạch ${json.cleanup?.prunedPendingOrders ?? 0} đơn bỏ ngang & ${json.cleanup?.prunedBackInStock ?? 0} dòng báo hàng cũ.`,
        );
      } else {
        onToast('Không thể chạy dọn rác D1 lúc này.');
      }
    } finally {
      setCleaning(false);
    }
  };

  if (loading && !health) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-white p-8 text-center text-xs text-[#666]">
        Đang kiểm tra trạng thái hệ thống Cloudflare D1 &amp; các cổng kết nối...
      </div>
    );
  }

  const integrations = health?.integrations;
  const counts = health?.counts;

  const readinessItems = [
    {
      label: 'Tên miền chính thức (Custom Domain)',
      ready: Boolean(integrations?.customDomainConfigured),
      detail: integrations?.customDomainConfigured
        ? integrations.siteUrl
        : `Đang chạy bản xem trước (${integrations?.siteUrl ?? 'workers.dev'})`,
      secretHint: 'Gắn domain phamilash.com trong Cloudflare Workers + cập nhật PUBLIC_SITE_URL',
    },
    {
      label: 'Cổng thanh toán PayPal (USD + Pay in 4)',
      ready: Boolean(integrations?.paypalConfigured && integrations?.paypalMode === 'live'),
      detail: integrations?.paypalConfigured
        ? integrations.paypalMode === 'live'
          ? 'Đã bật chế độ LIVE thu tiền thật'
          : 'Đang ở chế độ SANDBOX (Thử nghiệm)'
        : 'Chưa nạp khóa PayPal',
      secretHint: 'PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID, PAYPAL_ENV=live',
    },
    {
      label: 'Cổng thanh toán Stripe (Thẻ quốc tế / Apple Pay)',
      ready: Boolean(integrations?.stripeConfigured),
      detail: integrations?.stripeConfigured ? 'Đã nạp Stripe Secret Key' : 'Chưa nạp khóa Stripe',
      secretHint: 'STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET',
    },
    {
      label: 'Gửi email hóa đơn tự động (Resend)',
      ready: Boolean(integrations?.resendConfigured),
      detail: integrations?.resendConfigured ? 'Sẵn sàng gửi email xác nhận đơn' : 'Chưa nạp Resend API Key',
      secretHint: 'RESEND_API_KEY, RESEND_FROM_EMAIL',
    },
    {
      label: 'Chống spam bot (Cloudflare Turnstile)',
      ready: Boolean(integrations?.turnstileConfigured),
      detail: integrations?.turnstileConfigured
        ? 'Đang bảo vệ form Newsletter / Review / Báo hàng'
        : 'Đang dùng lớp bảo vệ Honeypot cơ bản',
      secretHint: 'PUBLIC_TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY',
    },
    {
      label: 'Đo lường Google (GTM / GA4)',
      ready: Boolean(integrations?.gtmConfigured || integrations?.ga4Configured),
      detail:
        integrations?.gtmConfigured || integrations?.ga4Configured
          ? 'Đã gắn mã đo lường (chỉ kích hoạt khi khách đồng ý Cookie)'
          : 'Chưa nạp mã GTM / GA4',
      secretHint: 'PUBLIC_GTM_ID, PUBLIC_GA4_ID',
    },
    {
      label: 'Quảng cáo Meta Pixel + Conversions API (CAPI)',
      ready: Boolean(integrations?.metaCapiConfigured),
      detail: integrations?.metaCapiConfigured
        ? 'Đã bật chống trùng lặp event_id giữa trình duyệt & máy chủ'
        : 'Chưa nạp Meta Pixel / CAPI Token',
      secretHint: 'PUBLIC_META_PIXEL_ID, META_CAPI_ACCESS_TOKEN',
    },
    {
      label: 'Quảng cáo TikTok Pixel + Events API',
      ready: Boolean(integrations?.tiktokApiConfigured),
      detail: integrations?.tiktokApiConfigured
        ? 'Đã bật gửi sự kiện server-side chống trùng event_id'
        : 'Chưa nạp TikTok Pixel / Events Token',
      secretHint: 'PUBLIC_TIKTOK_PIXEL_ID, TIKTOK_EVENTS_ACCESS_TOKEN',
    },
    {
      label: 'Đồng bộ kho & đơn hàng Sapo POS (Phase 6)',
      ready: Boolean(integrations?.sapoConfigured),
      detail: integrations?.sapoConfigured
        ? 'Adapter Sapo đã nhận đủ thông tin kết nối'
        : 'Tùy chọn sau Go-Live — hiện chạy chế độ an toàn chưa kết nối',
      secretHint: 'SAPO_STORE_DOMAIN, SAPO_API_KEY, SAPO_API_SECRET',
    },
  ];

  const readyCount = readinessItems.filter((item) => item.ready).length;

  return (
    <div className="space-y-6" data-testid="admin-system-tab">
      {/* Header Actions: D1 Backup & Cleanup */}
      <div className="rounded-xl border border-[var(--color-border)] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.1em] text-[var(--color-brand-rose)] uppercase">
              <Database className="h-4 w-4" />
              <span>Bảo trì &amp; Sao lưu Cloudflare D1 (Gói Free 5 GB)</span>
            </div>
            <p className="mt-1 text-xs text-[#666]">
              Nguồn dữ liệu hiện tại:{' '}
              <strong className="text-[#1c1c1c] uppercase">{health?.storageMode ?? 'd1'}</strong> ·
              Dọn định kỳ đơn nháp bỏ ngang để giữ cơ sở dữ liệu siêu nhẹ miễn phí lâu dài.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadHealth}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] hover:border-[#1c1c1c]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
            <a
              href="/api/admin/backup"
              download
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--color-ink)] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] hover:bg-[#1c1c1c] hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Tải bản sao lưu D1 (.json)
            </a>
            <button
              type="button"
              onClick={handleCleanup}
              disabled={cleaning}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--color-brand-rose)] px-4 text-xs font-semibold text-white hover:bg-[var(--color-brand-rose-hover)] disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {cleaning ? 'Đang dọn rác...' : 'Dọn rác D1 ngay'}
            </button>
          </div>
        </div>

        {/* Row Counts Grid */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Sản phẩm (Products)', value: counts?.products ?? 0 },
            { label: 'Biến thể SKU (Variants)', value: counts?.variants ?? 0 },
            { label: 'Tổng đơn hàng (Orders)', value: counts?.orders ?? 0 },
            {
              label: 'Đơn bỏ ngang >30 ngày (Cần dọn)',
              value: counts?.stalePendingOrders ?? 0,
              highlight: (counts?.stalePendingOrders ?? 0) > 0,
            },
            { label: 'Đánh giá khách hàng', value: counts?.reviews ?? 0 },
            { label: 'Email đăng ký Newsletter', value: counts?.newsletterSubscribers ?? 0 },
            { label: 'Khách chờ hàng về lại', value: counts?.backInStockSubscriptions ?? 0 },
            {
              label: 'Hạng mục Go-Live sẵn sàng',
              value: `${readyCount}/${readinessItems.length}`,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-xl border p-4 ${
                stat.highlight
                  ? 'border-amber-300 bg-amber-50/60'
                  : 'border-[var(--color-border)] bg-[var(--color-surface-alt)]/50'
              }`}
            >
              <div className="text-[11px] font-medium text-[#666]">{stat.label}</div>
              <div className="mt-1 text-2xl font-semibold text-[#1c1c1c]">{stat.value}</div>
            </div>
          ))}
        </div>

        {lastCleanup && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            Lần dọn gần nhất ({new Date(lastCleanup.ranAt).toLocaleString('vi-VN')}): Đã xóa{' '}
            <strong>{lastCleanup.prunedPendingOrders}</strong> đơn nháp bỏ ngang và{' '}
            <strong>{lastCleanup.prunedBackInStock}</strong> dòng thông báo hàng cũ.
          </div>
        )}
      </div>

      {/* Go-Live & Phase 6 Integration Readiness */}
      <div className="rounded-xl border border-[var(--color-border)] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.1em] text-[#1c1c1c] uppercase">
              <ShieldCheck className="h-4 w-4 text-[var(--color-brand-rose)]" />
              <span>Kiểm tra Sẵn sàng Go-Live &amp; Tích hợp Phase 6</span>
            </div>
            <p className="mt-1 text-xs text-[#666]">
              Trạng thái đọc trực tiếp từ biến môi trường Cloudflare Worker (không hiển thị giá trị khóa bí mật).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-canvas-blush)] px-3 py-1 text-[11px] font-semibold text-[var(--color-brand-rose)]">
            <Sparkles className="h-3.5 w-3.5" />
            {readyCount}/{readinessItems.length} hạng mục đã bật
          </span>
        </div>

        <div className="mt-4 divide-y divide-[var(--color-border)]">
          {readinessItems.map((item) => (
            <div
              key={item.label}
              className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1c1c]">
                  {item.ready ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
                  )}
                  <span>{item.label}</span>
                </div>
                <p className="mt-0.5 pl-6 text-[11px] text-[#666]">{item.detail}</p>
                {!item.ready && (
                  <p className="mt-0.5 pl-6 font-mono text-[10px] text-[#888]">
                    Biến cấu hình: {item.secretHint}
                  </p>
                )}
              </div>
              <span
                className={`ml-6 inline-flex w-fit shrink-0 items-center rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase sm:ml-0 ${
                  item.ready
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                }`}
              >
                {item.ready ? 'Đã sẵn sàng' : 'Chờ cấu hình'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
