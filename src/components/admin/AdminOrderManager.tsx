import { useMemo, useState } from 'react';
import { Copy, Download, Printer, RefreshCw, Save } from 'lucide-react';
import type { AdminOrder } from '../../lib/repositories/types';
import { openLuxuryPhamiLashInvoice } from '../../lib/utils/invoice-template';

interface Props {
  orders: AdminOrder[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

type Status = AdminOrder['fulfillmentStatus'];

const STATUS_LABEL: Record<Status, string> = {
  unfulfilled: 'Chờ xử lý',
  processing: 'Đang đóng gói',
  shipped: 'Đã gửi hàng',
  delivered: 'Đã giao',
  cancelled: 'Đã hủy',
};

const STATUS_STYLE: Record<Status, string> = {
  unfulfilled: 'bg-amber-100 text-amber-800',
  processing: 'bg-blue-100 text-blue-800',
  shipped: 'bg-indigo-100 text-indigo-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-slate-200 text-slate-700',
};

const PAY_LABEL: Record<AdminOrder['paymentStatus'], string> = {
  pending: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  failed: 'Thanh toán lỗi',
  refunded: 'Đã hoàn tiền',
};

const PAY_STYLE: Record<AdminOrder['paymentStatus'], string> = {
  pending: 'bg-amber-100 text-amber-800',
  paid: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-800',
  refunded: 'bg-slate-200 text-slate-700',
};

const PROVIDER_LABEL: Record<AdminOrder['paymentProvider'], string> = {
  paypal: 'PayPal',
  stripe: 'Stripe',
  mock: 'Mock',
};

const CARRIERS = ['DHL Express', 'FedEx', 'UPS', 'USPS', 'Showroom Gò Vấp'];
const TABS: Array<'all' | Status> = ['all', 'unfulfilled', 'processing', 'shipped', 'delivered', 'cancelled'];

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

type SapoItem = { sapoVariantId?: string | null; sapoSku?: string | null };
const sapoOf = (i: object): { id: string; sku: string } => {
  const s = i as SapoItem;
  return { id: s.sapoVariantId ?? '', sku: s.sapoSku ?? '' };
};

function addressLines(o: AdminOrder): string[] {
  const a = o.shippingAddress ?? {};
  const pick = (...keys: string[]) => keys.map((k) => a[k]).find((v) => v && v.trim()) ?? '';
  const lines = [
    o.customerName,
    pick('line1', 'address1', 'address'),
    pick('line2', 'address2'),
    [pick('city'), pick('state', 'province'), pick('postalCode', 'zip', 'postal_code')].filter(Boolean).join(', '),
    pick('country', 'countryCode'),
    pick('phone'),
  ];
  return lines.filter(Boolean);
}

function splitTracking(raw: string | null): { carrier: string; number: string } {
  const t = raw ?? '';
  for (const c of CARRIERS) {
    if (t.startsWith(`${c}: `)) return { carrier: c, number: t.slice(c.length + 2) };
  }
  return { carrier: CARRIERS[0], number: t };
}

function OrderCard({
  order,
  onRefresh,
  onToast,
}: {
  order: AdminOrder;
  onRefresh: () => Promise<void>;
  onToast: (m: string) => void;
}) {
  const initial = splitTracking(order.trackingNumber);
  const [status, setStatus] = useState<Status>(order.fulfillmentStatus);
  const [carrier, setCarrier] = useState(initial.carrier);
  const [tracking, setTracking] = useState(initial.number);
  const [busy, setBusy] = useState(false);

  const call = async (url: string, method: string, body: unknown, okMsg: string) => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Thao tác thất bại.');
        return;
      }
      onToast(data.message ?? okMsg);
      await onRefresh();
    } catch {
      onToast('Lỗi mạng, vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const num = tracking.trim();
    void call(
      '/api/admin/orders',
      'PATCH',
      {
        orderId: order.id,
        fulfillmentStatus: status,
        trackingNumber: num ? `${carrier}: ${num}` : null,
      },
      'Đã lưu trạng thái & vận đơn.',
    );
  };

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(addressLines(order).join('\n'));
      onToast('Đã copy địa chỉ giao hàng.');
    } catch {
      onToast('Không thể copy địa chỉ.');
    }
  };

  const ctl = 'h-10 w-full rounded-lg border border-slate-300 px-3.5 text-sm';

  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base font-bold text-slate-900">#{order.orderNumber}</span>
        <span className="text-xs text-slate-500">{new Date(order.createdAt).toLocaleString('vi-VN')}</span>
        <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${PAY_STYLE[order.paymentStatus]}`}>
          {PAY_LABEL[order.paymentStatus]} · {PROVIDER_LABEL[order.paymentProvider]}
        </span>
        <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[order.fulfillmentStatus]}`}>
          {STATUS_LABEL[order.fulfillmentStatus]}
        </span>
        {order.sapoOrderId && (
          <span className="rounded-md bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-800">
            {order.sapoOrderId === 'STOCK-SYNCED'
              ? 'Kho Sapo: Đã trừ'
              : order.sapoOrderId === 'STOCK-RESTOCKED'
                ? 'Kho Sapo: Đã hoàn tồn'
                : order.sapoOrderId === 'STOCK-PARTIAL'
                  ? 'Kho Sapo: Trừ 1 phần'
                  : `Sapo: ${order.sapoOrderId}`}
          </span>
        )}
        <span className="ml-auto text-lg font-bold text-[#8f3855]">{money(order.totalCents)}</span>
      </div>

      <div className="mt-3 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-slate-800">{order.customerName}</p>
          <p className="break-all text-slate-500">{order.customerEmail}</p>
          <p className="mt-2 whitespace-pre-line text-slate-700">{addressLines(order).slice(1).join('\n')}</p>
          <button
            type="button"
            onClick={() => void copyAddress()}
            className="mt-2 inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" /> Copy địa chỉ
          </button>
        </div>

        <div className="min-w-0 text-sm">
          <ul className="space-y-1">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-2">
                <span className="min-w-0 text-slate-700">
                  {i.quantity}× {i.titleSnapshot}
                  <span className="block break-words text-xs text-slate-500">
                    {i.sku} · {i.variantSnapshot}
                    {sapoOf(i).id && ` · Sapo ID: ${sapoOf(i).id}`}
                    {sapoOf(i).sku && ` · SKU Sapo: ${sapoOf(i).sku}`}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-slate-800">{money(i.unitPriceCents * i.quantity)}</span>
              </li>
            ))}
          </ul>
          {order.orderNote && (
            <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Ghi chú: {order.orderNote}</p>
          )}
        </div>

        <div className="min-w-0 space-y-2">
          <select className={`${ctl} pr-8`} value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select className={`${ctl} pr-8`} value={carrier} onChange={(e) => setCarrier(e.target.value)}>
              {CARRIERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input className={ctl} placeholder="Mã vận đơn" value={tracking} onChange={(e) => setTracking(e.target.value)} />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={save}
            className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#8f3855] px-3 text-sm font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
          >
            <Save className="h-4 w-4 shrink-0" /> Lưu trạng thái &amp; vận đơn
          </button>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() =>
                openLuxuryPhamiLashInvoice(order, () =>
                  onToast('Trình duyệt đã chặn cửa sổ in. Hãy cho phép popup.'),
                )
              }
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 shrink-0" /> In Invoice
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const isRestock = order.sapoOrderId === 'STOCK-SYNCED' || status === 'cancelled';
                const confirmMsg = isRestock
                  ? `Cộng hoàn lại tồn kho các mã trong đơn #${order.orderNumber} lên Sapo (không tạo đơn)?`
                  : `Trừ tồn kho các mã trong đơn #${order.orderNumber} trên Sapo (chỉ trừ kho, không tạo đơn)?`;
                if (!window.confirm(confirmMsg)) return;
                void call(
                  '/api/admin/sapo-sync',
                  'POST',
                  {
                    action: 'adjust_order_stock',
                    orderId: order.id,
                    direction: isRestock ? 'restock' : 'deduct',
                  },
                  isRestock ? 'Đã hoàn tồn kho lên Sapo.' : 'Đã trừ tồn kho trên Sapo.',
                );
              }}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#8f3855] px-3 text-xs font-semibold text-[#8f3855] whitespace-nowrap hover:bg-[#8f3855]/5 disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4 shrink-0" />{' '}
              {order.sapoOrderId === 'STOCK-SYNCED' || status === 'cancelled'
                ? 'Hoàn kho Sapo'
                : 'Trừ kho Sapo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrderManager({ orders, onRefresh, onToast }: Props) {
  const [tab, setTab] = useState<'all' | Status>('all');
  const [search, setSearch] = useState('');

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const o of orders) c[o.fulfillmentStatus] = (c[o.fulfillmentStatus] ?? 0) + 1;
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab !== 'all' && o.fulfillmentStatus !== tab) return false;
      if (!q) return true;
      return [o.orderNumber, o.customerName, o.customerEmail, o.trackingNumber ?? ''].some((x) =>
        x.toLowerCase().includes(q),
      );
    });
  }, [orders, tab, search]);

  const exportCsv = () => {
    const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
    const header = ['Ma don', 'Ngay', 'Khach hang', 'Email', 'Dia chi', 'Thanh toan', 'Cong thanh toan', 'Trang thai', 'Van don', 'Tong USD', 'San pham'];
    const rows = filtered.map((o) =>
      [
        o.orderNumber,
        o.createdAt,
        o.customerName,
        o.customerEmail,
        addressLines(o).slice(1).join(', '),
        PAY_LABEL[o.paymentStatus],
        PROVIDER_LABEL[o.paymentProvider],
        STATUS_LABEL[o.fulfillmentStatus],
        o.trackingNumber ?? '',
        (o.totalCents / 100).toFixed(2),
        o.items.map((i) => `${i.quantity}x ${i.sku}`).join('; '),
      ]
        .map(q)
        .join(','),
    );
    const blob = new Blob(['\uFEFF' + [header.map(q).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `don-hang-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Đã xuất ${filtered.length} đơn hàng.`);
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`min-h-[38px] h-10 shrink-0 rounded-lg px-3.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap ${
              tab === t ? 'bg-[#8f3855] text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t === 'all' ? 'Tất cả' : STATUS_LABEL[t]} ({counts[t] ?? 0})
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          className="h-10 min-w-0 w-full flex-1 rounded-lg border border-slate-300 px-3.5 text-sm sm:min-w-[220px]"
          placeholder="Tìm mã đơn, tên khách, email, mã vận đơn..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex min-h-[38px] h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50"
        >
          <Download className="h-4 w-4 shrink-0" /> Xuất CSV đơn hàng
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Không có đơn hàng phù hợp.
        </p>
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => (
            <OrderCard key={`${o.id}-${o.fulfillmentStatus}-${o.trackingNumber ?? ''}`} order={o} onRefresh={onRefresh} onToast={onToast} />
          ))}
        </div>
      )}
    </div>
  );
}
