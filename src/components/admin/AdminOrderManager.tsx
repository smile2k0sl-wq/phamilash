import { useMemo, useState } from 'react';
import { CheckCircle2, Copy, Download, Printer, RefreshCw, Save, X } from 'lucide-react';
import type { AdminOrder } from '../../lib/repositories/types';
import {
  openBatchLuxuryInvoices,
  openLuxuryPhamiLashInvoice,
} from '../../lib/utils/invoice-template';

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
  pending_inquiry: 'Chờ báo giá / Invoice',
  paid: 'Đã thanh toán',
  failed: 'Thanh toán lỗi',
  refunded: 'Đã hoàn tiền',
};

const PAY_STYLE: Record<AdminOrder['paymentStatus'], string> = {
  pending: 'bg-amber-100 text-amber-800',
  pending_inquiry: 'bg-purple-100 text-purple-800',
  paid: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-800',
  refunded: 'bg-slate-200 text-slate-700',
};

const PROVIDER_LABEL: Record<AdminOrder['paymentProvider'], string> = {
  paypal: 'PayPal',
  stripe: 'Stripe',
  onepay: 'OnePAY',
  inquiry: 'Yêu cầu báo giá',
  mock: 'Mock',
};

const CARRIERS = ['DHL Express', 'FedEx', 'UPS', 'USPS', 'Showroom Gò Vấp'];
const TABS: Array<'all' | Status> = ['all', 'unfulfilled', 'processing', 'shipped', 'delivered', 'cancelled'];

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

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
  selected,
  onToggleSelect,
  onRefresh,
  onToast,
}: {
  order: AdminOrder;
  selected: boolean;
  onToggleSelect: () => void;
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

  const canRestockSapo =
    (status === 'cancelled' || order.paymentStatus === 'refunded') &&
    (order.sapoOrderId === 'STOCK-SYNCED' || order.sapoOrderId === 'STOCK-PARTIAL');
  const canRetryDeductSapo =
    order.paymentStatus === 'paid' &&
    order.paymentProvider !== 'mock' &&
    status !== 'cancelled' &&
    (!order.sapoOrderId || order.sapoOrderId === 'STOCK-PARTIAL');

  return (
    <div
      className={`min-w-0 rounded-xl border bg-white p-4 transition sm:p-5 ${
        selected ? 'border-[#8f3855] ring-2 ring-[#8f3855]/20' : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelect}
          aria-label={`Chọn đơn #${order.orderNumber}`}
          className="h-4 w-4 shrink-0 cursor-pointer accent-[#8f3855]"
        />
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
        {order.settlementCurrency === 'VND' && (order.settlementAmountMinor ?? 0) > 0 && (
          <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-800">
            Thu VND: {(order.settlementAmountMinor ?? 0).toLocaleString('vi-VN')}₫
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void openLuxuryPhamiLashInvoice(order, () =>
                  onToast('Trình duyệt đã chặn cửa sổ in. Hãy cho phép popup.'),
                )
              }
              className="inline-flex min-h-[40px] flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 shrink-0" /> In Invoice
            </button>

            {canRestockSapo ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    !window.confirm(
                      `Cộng hoàn lại tồn kho các mã trong đơn #${order.orderNumber} lên Sapo?`,
                    )
                  ) {
                    return;
                  }
                  void call(
                    '/api/admin/sapo-sync',
                    'POST',
                    { action: 'adjust_order_stock', orderId: order.id, direction: 'restock' },
                    'Đã hoàn tồn kho lên Sapo.',
                  );
                }}
                className="inline-flex min-h-[40px] flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#8f3855] px-3 text-xs font-semibold text-[#8f3855] whitespace-nowrap hover:bg-[#8f3855]/5 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" /> Hoàn kho Sapo
              </button>
            ) : canRetryDeductSapo ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    !window.confirm(
                      `Thử trừ lại tồn kho đơn #${order.orderNumber} trên Sapo (chỉ trừ kho, không tạo đơn)?`,
                    )
                  ) {
                    return;
                  }
                  void call(
                    '/api/admin/sapo-sync',
                    'POST',
                    { action: 'adjust_order_stock', orderId: order.id, direction: 'deduct' },
                    'Đã trừ tồn kho trên Sapo.',
                  );
                }}
                className="inline-flex min-h-[40px] flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-amber-500 bg-amber-50 px-3 text-xs font-semibold text-amber-800 whitespace-nowrap hover:bg-amber-100 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" /> Thử trừ lại kho Sapo
              </button>
            ) : (
              <span
                className={`inline-flex min-h-[40px] flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap ${
                  order.sapoOrderId === 'STOCK-SYNCED'
                    ? 'bg-emerald-50 text-emerald-700'
                    : order.sapoOrderId === 'STOCK-RESTOCKED'
                      ? 'bg-slate-100 text-slate-600'
                      : 'bg-slate-50 text-slate-500'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {order.sapoOrderId === 'STOCK-SYNCED'
                  ? 'Đã tự trừ kho Sapo'
                  : order.sapoOrderId === 'STOCK-RESTOCKED'
                    ? 'Đã hoàn kho Sapo'
                    : 'Đơn test / chưa trừ kho'}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrderManager({ orders, onRefresh, onToast }: Props) {
  const [tab, setTab] = useState<'all' | Status>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<Status>('processing');
  const [bulkBusy, setBulkBusy] = useState(false);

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

  const selectedOrders = useMemo(
    () => orders.filter((o) => selectedIds.includes(o.id)),
    [orders, selectedIds],
  );
  const allFilteredSelected =
    filtered.length > 0 && filtered.every((o) => selectedIds.includes(o.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const fSet = new Set(filtered.map((o) => o.id));
      setSelectedIds((prev) => prev.filter((id) => !fSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filtered.map((o) => o.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleBulkStatus = async () => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await fetch('/api/admin/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'orders_status',
          ids: selectedIds,
          fulfillmentStatus: bulkStatus,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        updated?: number;
        error?: string;
      };
      if (!res.ok || data.ok === false) {
        onToast(data.error ?? 'Cập nhật trạng thái hàng loạt thất bại.');
        return;
      }
      onToast(
        `Đã chuyển ${data.updated ?? selectedIds.length} đơn hàng sang "${STATUS_LABEL[bulkStatus]}".`,
      );
      setSelectedIds([]);
      await onRefresh();
    } catch {
      onToast('Lỗi mạng khi cập nhật đơn hàng hàng loạt.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBatchPrint = async () => {
    if (selectedOrders.length === 0) return;
    await openBatchLuxuryInvoices(selectedOrders, () =>
      onToast('Trình duyệt đã chặn cửa sổ in. Hãy cho phép popup cho phamilash.com.'),
    );
  };

  const exportCsv = (listToExport: AdminOrder[]) => {
    const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
    const header = ['Ma don', 'Ngay', 'Khach hang', 'Email', 'Dia chi', 'Thanh toan', 'Cong thanh toan', 'Trang thai', 'Van don', 'Tong USD', 'San pham'];
    const rows = listToExport.map((o) =>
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
    onToast(`Đã xuất ${listToExport.length} đơn hàng.`);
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

      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50">
          <input
            type="checkbox"
            checked={allFilteredSelected}
            onChange={toggleSelectAllFiltered}
            className="h-4 w-4 accent-[#8f3855]"
          />
          <span>Chọn tất cả ({filtered.length})</span>
        </label>
        <input
          className="h-10 min-w-0 w-full flex-1 rounded-lg border border-slate-300 px-3.5 text-sm sm:min-w-[220px]"
          placeholder="Tìm mã đơn, tên khách, email, mã vận đơn..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          onClick={() => exportCsv(filtered)}
          className="inline-flex min-h-[38px] h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs sm:text-sm font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50"
        >
          <Download className="h-4 w-4 shrink-0" /> Xuất CSV ({filtered.length})
        </button>
      </div>

      {/* Thanh thao tác hàng loạt khi tích chọn >= 1 đơn hàng */}
      {selectedIds.length > 0 && (
        <div className="sticky top-[68px] z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#8f3855]/30 bg-[#faf1f4] px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8f3855]">
            <span>Đã chọn {selectedIds.length} đơn hàng</span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-white/70"
            >
              <X className="h-3 w-3" /> Bỏ chọn
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleBatchPrint()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#22201f] px-3.5 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90"
            >
              <Printer className="h-3.5 w-3.5" /> In hàng loạt ({selectedOrders.length} Invoice)
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as Status)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 pr-7 text-xs font-medium text-slate-800"
              >
                {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkStatus()}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#8f3855] px-3.5 text-xs font-semibold text-white whitespace-nowrap hover:opacity-90 disabled:opacity-50"
              >
                Đổi trạng thái
              </button>
            </div>

            <button
              type="button"
              onClick={() => exportCsv(selectedOrders)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Xuất CSV đã chọn
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Không có đơn hàng phù hợp.
        </p>
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => (
            <OrderCard
              key={`${o.id}-${o.fulfillmentStatus}-${o.trackingNumber ?? ''}-${o.sapoOrderId ?? ''}`}
              order={o}
              selected={selectedIds.includes(o.id)}
              onToggleSelect={() =>
                setSelectedIds((prev) =>
                  prev.includes(o.id) ? prev.filter((id) => id !== o.id) : [...prev, o.id],
                )
              }
              onRefresh={onRefresh}
              onToast={onToast}
            />
          ))}
        </div>
      )}
    </div>
  );
}
