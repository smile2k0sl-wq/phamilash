import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  Link2,
  LogOut,
  RefreshCw,
  Upload,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  MaintenanceCleanupResult,
  MaintenanceHealthReport,
} from '../../lib/maintenance/cleanup';

interface CsvImportResult {
  ok?: boolean;
  updated?: number;
  skipped?: number;
  errors?: Array<string | { row?: number; line?: number; message?: string; error?: string }>;
  error?: string;
}

interface AdminSystemTabProps {
  onToast: (message: string) => void;
}

export default function AdminSystemTab({ onToast }: AdminSystemTabProps) {
  const [health, setHealth] = useState<MaintenanceHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [lastCleanup, setLastCleanup] = useState<MaintenanceCleanupResult | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);
  const [csvResult, setCsvResult] = useState<CsvImportResult | null>(null);
  const [sapoTesting, setSapoTesting] = useState(false);
  const [sapoPulling, setSapoPulling] = useState(false);
  const [sapoRegisteringWh, setSapoRegisteringWh] = useState(false);
  const [sapoStatusMsg, setSapoStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [privacyEmail, setPrivacyEmail] = useState('');
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [privacyMsg, setPrivacyMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handlePrivacyExport = async () => {
    const clean = privacyEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      onToast('Nhập email khách hàng hợp lệ để xuất dữ liệu.');
      return;
    }
    setPrivacyBusy(true);
    setPrivacyMsg(null);
    try {
      const res = await fetch(`/api/admin/privacy?email=${encodeURIComponent(clean)}`);
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || data.ok === false) {
        const msg = data.error ?? 'Không xuất được dữ liệu khách hàng.';
        setPrivacyMsg({ ok: false, text: msg });
        onToast(msg);
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dsar-export-${clean.replace(/[^a-z0-9]/gi, '_')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      const msg = `Đã tải tệp xuất dữ liệu cá nhân cho ${clean}.`;
      setPrivacyMsg({ ok: true, text: msg });
      onToast(msg);
    } catch {
      onToast('Lỗi mạng khi xuất dữ liệu khách hàng.');
    } finally {
      setPrivacyBusy(false);
    }
  };

  const handlePrivacyAnonymize = async () => {
    const clean = privacyEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      onToast('Nhập email khách hàng hợp lệ để ẩn danh PII.');
      return;
    }
    if (
      !window.confirm(
        `Ẩn danh toàn bộ thông tin cá nhân (tên, email, địa chỉ) của ${clean} trên đơn hàng cũ và xóa khỏi danh sách nhận email? Số tiền kế toán USD của đơn hàng vẫn được giữ nguyên để đối soát.`,
      )
    ) {
      return;
    }
    setPrivacyBusy(true);
    setPrivacyMsg(null);
    try {
      const res = await fetch('/api/admin/privacy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'anonymize', email: clean }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      const msg =
        data.message ?? data.error ?? (res.ok ? 'Đã ẩn danh dữ liệu cá nhân.' : 'Ẩn danh thất bại.');
      setPrivacyMsg({ ok: Boolean(res.ok && data.ok), text: msg });
      onToast(msg);
    } catch {
      onToast('Lỗi mạng khi ẩn danh dữ liệu khách hàng.');
    } finally {
      setPrivacyBusy(false);
    }
  };

  const handleSapoRegisterWebhooks = async () => {
    setSapoRegisteringWh(true);
    setSapoStatusMsg(null);
    try {
      const res = await fetch('/api/admin/sapo-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register_webhooks' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      const msg =
        data.message ??
        data.error ??
        (res.ok ? 'Đã đăng ký Webhook tự động lên Sapo.' : 'Đăng ký Webhook thất bại.');
      setSapoStatusMsg({ ok: Boolean(res.ok && data.ok), text: msg });
      onToast(msg);
    } catch {
      const msg = 'Lỗi mạng khi đăng ký Webhook lên Sapo.';
      setSapoStatusMsg({ ok: false, text: msg });
      onToast(msg);
    } finally {
      setSapoRegisteringWh(false);
    }
  };

  const handleSapoTest = async () => {
    setSapoTesting(true);
    setSapoStatusMsg(null);
    try {
      const res = await fetch('/api/admin/sapo-sync');
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        locations?: Array<{ id: number; name: string }>;
      };
      const locInfo =
        data.locations && data.locations.length > 0
          ? ` · Chi nhánh: ${data.locations.map((l) => l.name).join(', ')}`
          : '';
      const msg = `${data.message ?? (res.ok ? 'Kết nối Sapo thành công.' : 'Không kết nối được Sapo.')}${locInfo}`;
      setSapoStatusMsg({ ok: Boolean(res.ok && data.ok), text: msg });
      onToast(msg);
    } catch {
      const msg = 'Lỗi mạng khi kiểm tra kết nối Sapo.';
      setSapoStatusMsg({ ok: false, text: msg });
      onToast(msg);
    } finally {
      setSapoTesting(false);
    }
  };

  const handleSapoPullInventory = async () => {
    if (
      !window.confirm(
        'Kéo tồn kho mới nhất của toàn bộ 3.215 SKU từ Sapo về web? Hệ thống CHỈ cập nhật số tồn kho, giữ nguyên 100% Tên EN, Giá USD, Ảnh và Mô tả SEO.',
      )
    ) {
      return;
    }
    setSapoPulling(true);
    setSapoStatusMsg(null);
    try {
      const res = await fetch('/api/admin/sapo-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'pull_inventory' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      const msg = data.message ?? data.error ?? (res.ok ? 'Đã đồng bộ tồn kho từ Sapo.' : 'Đồng bộ thất bại.');
      setSapoStatusMsg({ ok: Boolean(res.ok && data.ok), text: msg });
      onToast(msg);
    } catch {
      const msg = 'Lỗi mạng khi đồng bộ tồn kho từ Sapo.';
      setSapoStatusMsg({ ok: false, text: msg });
      onToast(msg);
    } finally {
      setSapoPulling(false);
    }
  };

  const handleCsvUpload = async (file: File | undefined) => {
    if (!file) return;
    setCsvBusy(true);
    setCsvResult(null);
    try {
      const csvText = await file.text();
      const res = await fetch('/api/admin/pricing-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvText }),
      });
      const json = (await res.json().catch(() => ({}))) as CsvImportResult;
      if (res.ok && json.ok !== false) {
        setCsvResult(json);
        onToast(
          `Đã cập nhật ${json.updated ?? 0} SKU, bỏ qua ${json.skipped ?? 0} dòng.`,
        );
      } else {
        setCsvResult({ ...json, ok: false });
        onToast(json.error ?? 'Không thể nhập file CSV.');
      }
    } catch {
      onToast('Lỗi đọc hoặc gửi file CSV.');
    } finally {
      setCsvBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/auth', { method: 'DELETE' });
    } finally {
      window.location.reload();
    }
  };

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
      label: 'Cổng thanh toán PayPal (USD + Guest Card)',
      ready: Boolean(integrations?.paypalEnabled && integrations?.paypalConfigured),
      detail: !integrations?.paypalEnabled
        ? 'Đang TẮT (PAYPAL_ENABLED=false) — chờ duyệt tài khoản & nạp key'
        : integrations?.paypalConfigured
          ? integrations.paypalMode === 'live'
            ? 'Đang BẬT chế độ LIVE thu tiền thật'
            : 'Đang BẬT chế độ SANDBOX (Thử nghiệm)'
          : 'Đã bật flag nhưng chưa nạp khóa PayPal',
      secretHint: 'PAYPAL_ENABLED=true, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID, PAYPAL_ENV=live',
    },
    {
      label: 'Cổng thanh toán Stripe (Thẻ quốc tế / Apple Pay)',
      ready: Boolean(integrations?.stripeEnabled && integrations?.stripeConfigured),
      detail: !integrations?.stripeEnabled
        ? 'Đang TẮT (STRIPE_ENABLED=false)'
        : integrations?.stripeConfigured
          ? 'Đang BẬT & đã nạp Stripe Secret Key'
          : 'Đã bật flag nhưng chưa nạp khóa Stripe',
      secretHint: 'STRIPE_ENABLED=true, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET',
    },
    {
      label: 'Cổng thanh toán OnePAY (Khung sẵn sàng)',
      ready: Boolean(integrations?.onepayEnabled && integrations?.onepayConfigured),
      detail: !integrations?.onepayEnabled
        ? `Đang TẮT (ONEPAY_ENABLED=false · Tiền tệ cấu hình: ${integrations?.onepaySettlementCurrency ?? 'USD'})`
        : integrations?.onepayConfigured
          ? `Đang BẬT (${integrations.onepaySettlementCurrency})`
          : 'Đã bật flag nhưng chưa nạp khóa OnePAY',
      secretHint: 'ONEPAY_ENABLED=true, ONEPAY_BASE_URL, ONEPAY_MERCHANT_ID, ONEPAY_ACCESS_CODE, ONEPAY_HASH_SECRET',
    },
    {
      label: 'Chế độ Yêu cầu báo giá / Invoice (pending_inquiry)',
      ready: Boolean(integrations?.inquiryFallbackEnabled),
      detail: integrations?.inquiryFallbackEnabled
        ? 'Đang BẬT (CHECKOUT_INQUIRY_FALLBACK=true) — khách vẫn gửi yêu cầu đơn khi cổng thanh toán đang tắt'
        : 'Đang TẮT (CHECKOUT_INQUIRY_FALLBACK=false)',
      secretHint: 'CHECKOUT_INQUIRY_FALLBACK=true | false',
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
      label: 'Lịch dọn rác tự động Cron (/api/cron/maintenance)',
      ready: Boolean(integrations?.cronSecretConfigured),
      detail: integrations?.cronSecretConfigured
        ? 'Đã có CRON_SECRET — Cron Trigger có thể gọi dọn rác D1 định kỳ'
        : 'Chưa nạp CRON_SECRET — endpoint dọn rác tự động đang khóa (503)',
      secretHint: 'CRON_SECRET (wrangler secret put CRON_SECRET)',
    },
    {
      label: 'Cổng mật khẩu tạm /mi-tam (workers.dev)',
      ready: Boolean(integrations?.adminPasscodeConfigured),
      detail: integrations?.adminPasscodeConfigured
        ? 'Đã bật mật khẩu truy cập tạm thời cho bản workers.dev'
        : 'Chưa đặt ADMIN_ACCESS_PASSCODE — dùng Cloudflare Access khi có domain chính thức',
      secretHint: 'ADMIN_ACCESS_PASSCODE',
    },
    {
      label: 'AI Studio Assistant (Cloudflare Workers AI Free / Gemini)',
      ready: true,
      detail:
        'Đã kích hoạt trợ lý AI viết SEO sản phẩm, soạn Blog/FAQ GEO & gợi ý trả lời đánh giá (ưu tiên Gemini 2.5 Flash → Cloudflare Workers AI Free → Smart Template)',
      secretHint: 'GEMINI_API_KEY (tùy chọn) hoặc Cloudflare Workers AI Free binding [ai]',
    },
    {
      label: 'Đồng bộ kho & danh mục 2 chiều Sapo (KHÔNG tạo đơn)',
      ready: Boolean(integrations?.sapoConfigured),
      detail: integrations?.sapoConfigured
        ? 'Đã kết nối Sapo — Tự trừ kho ngược khi có đơn web & nhận Webhook tồn kho tự động (không đẩy đơn làm loạn đơn sàn)'
        : 'Chờ nạp khóa SAPO_API_KEY & SAPO_API_SECRET',
      secretHint: 'SAPO_STORE_DOMAIN, SAPO_API_KEY, SAPO_API_SECRET',
    },
  ];

  const readyCount = readinessItems.filter((item) => item.ready).length;
  const sapoWebhookPath = '/api/webhooks/sapo';
  const sapoWebhookUrl = `${(integrations?.siteUrl ?? '').replace(/\/+$/, '')}${sapoWebhookPath}`;

  const handleCopyWebhookUrl = async () => {
    try {
      await navigator.clipboard.writeText(sapoWebhookUrl || sapoWebhookPath);
      onToast('Đã sao chép URL Webhook Sapo!');
    } catch {
      onToast(`URL Webhook: ${sapoWebhookUrl || sapoWebhookPath}`);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-system-tab">
      {/* Session bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-white px-6 py-3">
        <span className="text-xs text-[#666]">Phiên quản trị /mi-tam (đăng nhập bằng mật khẩu tạm)</span>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:border-[#1c1c1c]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Đăng xuất phiên /mi-tam
        </button>
      </div>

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
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:border-[#1c1c1c]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
            <a
              href="/api/admin/backup"
              download
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-ink)] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:bg-[#1c1c1c] hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Tải bản sao lưu D1 (.json)
            </a>
            <button
              type="button"
              onClick={handleCleanup}
              disabled={cleaning}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[var(--color-brand-rose)] px-4 text-xs font-semibold text-white whitespace-nowrap hover:bg-[var(--color-brand-rose-hover)] disabled:opacity-50"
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

      {/* Bulk CSV Pricing & Stock */}
      <div className="rounded-xl border border-[var(--color-border)] bg-white p-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.1em] text-[#1c1c1c] uppercase">
          <FileSpreadsheet className="h-4 w-4 text-[var(--color-brand-rose)]" />
          <span>Nhập / Xuất Bảng Giá USD & Tồn Kho hàng loạt (CSV / Excel)</span>
        </div>
        <p className="mt-1 text-xs text-[#666]">
          Tải bảng giá về, chỉnh trong Excel rồi tải lên lại. Giá luôn tính bằng USD và được kiểm tra phía máy chủ.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <a
            href="/api/admin/pricing-csv"
            download
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-ink)] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:bg-[#1c1c1c] hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Tải toàn bộ bảng giá SKU (.csv)
          </a>
          <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-[var(--color-brand-rose)] px-4 text-xs font-semibold text-white whitespace-nowrap hover:bg-[var(--color-brand-rose-hover)]">
            <Upload className="h-3.5 w-3.5" />
            {csvBusy ? 'Đang nhập CSV...' : 'Tải lên file CSV để cập nhật'}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              disabled={csvBusy}
              onChange={(e) => {
                const input = e.currentTarget;
                void handleCsvUpload(input.files?.[0]).finally(() => {
                  input.value = '';
                });
              }}
            />
          </label>
        </div>
        {csvResult && (
          <div
            className={`mt-4 rounded-xl border px-4 py-3 text-xs ${
              csvResult.ok === false
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            {csvResult.ok === false ? (
              <strong>{csvResult.error ?? 'Nhập CSV thất bại.'}</strong>
            ) : (
              <span>
                Đã cập nhật <strong>{csvResult.updated ?? 0}</strong> SKU, bỏ qua{' '}
                <strong>{csvResult.skipped ?? 0}</strong> dòng.
              </span>
            )}
            {csvResult.errors && csvResult.errors.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-5 font-mono text-[11px]">
                {csvResult.errors.slice(0, 20).map((err, idx) => (
                  <li key={idx}>
                    {typeof err === 'string'
                      ? err
                      : `Dòng ${err.row ?? err.line ?? '?'}: ${err.message ?? err.error ?? 'Lỗi'}`}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Smart Sapo 2-Way Inventory-Only Sync */}
      <div className="rounded-xl border border-[var(--color-border)] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.1em] text-[#1c1c1c] uppercase">
              <Link2 className="h-4 w-4 text-[var(--color-brand-rose)]" />
              <span>Đồng bộ Kho &amp; Danh mục 2 chiều với Sapo (KHÔNG tạo đơn)</span>
            </div>
            <p className="mt-1 text-xs text-[#666]">
              Hoạt động <strong>100% tự động</strong>: Web có đơn → tự trừ tồn kho ngược lên Sapo (không tạo đơn); Sapo bán sàn/nhập kho → tự bắn Webhook về web (sự kiện:{' '}
              <code className="font-mono text-[11px] text-[#1c1c1c]">products/create</code>,{' '}
              <code className="font-mono text-[11px] text-[#1c1c1c]">products/update</code>,{' '}
              <code className="font-mono text-[11px] text-[#1c1c1c]">products/delete</code>,{' '}
              <code className="font-mono text-[11px] text-[#1c1c1c]">inventory_levels/update</code>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSapoTest()}
              disabled={sapoTesting || sapoPulling || sapoRegisteringWh}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-ink)] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:bg-[#1c1c1c] hover:text-white disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {sapoTesting ? 'Đang kiểm tra...' : 'Kiểm tra kết nối Sapo'}
            </button>
            <button
              type="button"
              onClick={() => void handleSapoRegisterWebhooks()}
              disabled={sapoRegisteringWh || sapoTesting || sapoPulling}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-brand-rose)] bg-[var(--color-canvas-blush)] px-3.5 text-xs font-semibold text-[var(--color-brand-rose)] whitespace-nowrap hover:bg-[var(--color-brand-rose)] hover:text-white disabled:opacity-50"
            >
              <Link2 className="h-3.5 w-3.5" />
              {sapoRegisteringWh ? 'Đang đăng ký Webhook...' : 'Bật Webhook tự động lên Sapo'}
            </button>
            <button
              type="button"
              onClick={() => void handleSapoPullInventory()}
              disabled={sapoPulling || sapoTesting || sapoRegisteringWh}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[var(--color-brand-rose)] px-4 text-xs font-semibold text-white whitespace-nowrap hover:bg-[var(--color-brand-rose-hover)] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${sapoPulling ? 'animate-spin' : ''}`} />
              {sapoPulling ? 'Đang kéo tồn kho...' : 'Đối soát tồn kho từ Sapo ngay'}
            </button>
          </div>
        </div>

        {sapoStatusMsg && (
          <div
            className={`mt-4 rounded-xl border px-4 py-3 text-xs ${
              sapoStatusMsg.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {sapoStatusMsg.text}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <div className="flex h-10 min-w-0 w-full flex-1 items-center overflow-x-auto rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface-alt)]/60 px-3.5 font-mono text-xs text-[#1c1c1c] sm:min-w-[240px]">
            <span className="truncate">{sapoWebhookUrl || sapoWebhookPath}</span>
          </div>
          <button
            type="button"
            onClick={handleCopyWebhookUrl}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-[var(--color-ink)] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:bg-[#1c1c1c] hover:text-white"
          >
            <Copy className="h-3.5 w-3.5" />
            Sao chép URL
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)]/50 p-4">
            <div className="text-xs font-semibold text-[#1c1c1c]">
              1. Sapo xóa SP → Site tự xóa/ẩn ngay
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#666]">
              Tự động gỡ biến thể đã xóa trên Sapo. Nếu sản phẩm hết biến thể và chưa từng có đơn
              hàng sẽ xóa sạch; nếu đã có đơn sẽ tự ẩn về <strong>Bản nháp</strong> để giữ lịch sử
              đơn.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)]/50 p-4">
            <div className="text-xs font-semibold text-[#1c1c1c]">
              2. Sapo thêm SP mới → Tự tạo Bản nháp
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#666]">
              Chỉ nhận nhóm hàng mi &amp; dụng cụ khô xuất khẩu được (tự chặn keo nối, dung dịch,
              pin, đèn UV...) và đưa vào mục <strong>Bản nháp</strong> chờ bạn duyệt nội dung EN
              &amp; giá USD.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-alt)]/50 p-4">
            <div className="text-xs font-semibold text-[#1c1c1c]">
              3. Sapo sửa SP đã có → CHỈ cập nhật tồn kho
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#666]">
              <strong>CHỈ cập nhật tồn kho</strong>, giữ nguyên 100% Tên EN, Giá USD, Ảnh &amp; Mô
              tả SEO bạn đã chỉnh trong <strong>/mi-tam</strong>!
            </p>
          </div>
        </div>
      </div>

      {/* Customer Data Privacy Request Tool (DSAR Export / Anonymize PII) */}
      <div className="rounded-xl border border-[var(--color-border)] bg-white p-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.1em] text-[#1c1c1c] uppercase">
          <ShieldCheck className="h-4 w-4 text-[var(--color-brand-rose)]" />
          <span>Xử lý Yêu cầu Quyền Riêng Tư Dữ Liệu Khách Hàng (DSAR)</span>
        </div>
        <p className="mt-1 text-xs text-[#666]">
          Hỗ trợ quyền truy cập (Xuất JSON) và quyền xóa/ẩn danh thông tin cá nhân (PII) trên đơn hàng cũ mà vẫn giữ nguyên số liệu doanh thu USD phục vụ kế toán.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <input
            type="email"
            value={privacyEmail}
            onChange={(e) => setPrivacyEmail(e.target.value)}
            placeholder="Nhập email khách hàng yêu cầu (VD: artist@studio.com)..."
            className="h-10 min-w-0 w-full flex-1 rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs focus:border-[#1c1c1c] focus:outline-none sm:min-w-[220px]"
          />
          <button
            type="button"
            disabled={privacyBusy}
            onClick={() => void handlePrivacyExport()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-ink)] bg-white px-3.5 text-xs font-semibold text-[#1c1c1c] whitespace-nowrap hover:bg-[#1c1c1c] hover:text-white disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất dữ liệu (JSON)
          </button>
          <button
            type="button"
            disabled={privacyBusy}
            onClick={() => void handlePrivacyAnonymize()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-red-600 px-3.5 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Ẩn danh PII khách hàng
          </button>
        </div>
        {privacyMsg && (
          <div
            className={`mt-3 rounded-xl border px-4 py-2.5 text-xs ${
              privacyMsg.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {privacyMsg.text}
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
