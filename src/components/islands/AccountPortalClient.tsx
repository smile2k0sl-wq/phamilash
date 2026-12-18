import { useEffect, useRef, useState, type KeyboardEvent, type SyntheticEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Heart,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  Mail,
  Package,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react';
import type { AdminOrder } from '../../lib/repositories/types';
import { formatMoneyFromUsdCents } from '../../lib/utils/currency';
import { storefrontStore, useStorefront } from '../../lib/store/storefront-store';
import type { LashCashSummary } from '../../lib/utils/loyalty';

type AuthMode = 'otp' | 'password' | 'guest';

interface AccountSession {
  email: string;
  name: string;
  provider: 'email-otp' | 'google' | 'apple' | 'password';
  signedInAt: string;
}

const SESSION_KEY = 'phamilash_customer_session_v1';

export default function AccountPortalClient() {
  const { market, favorites } = useStorefront();
  const [session, setSession] = useState<AccountSession | null>(null);
  const [mode, setMode] = useState<AuthMode>('otp');

  // OTP flow state
  const [otpEmail, setOtpEmail] = useState('');
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [demoCode, setDemoCode] = useState('482910');
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  // Password flow state
  const [pwEmail, setPwEmail] = useState('');
  const [pwPass, setPwPass] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [pwName, setPwName] = useState('');

  // Guest Lookup state
  const [guestOrderNum, setGuestOrderNum] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  // Status & Orders
  const [notice, setNotice] = useState<string | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loyalty, setLoyalty] = useState<LashCashSummary | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (raw) {
        setSession(JSON.parse(raw) as AccountSession);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!session?.email) return;
    setLoadingOrders(true);
    fetch(`/api/account/orders?email=${encodeURIComponent(session.email)}`)
      .then((r) =>
        r.ok
          ? (r.json() as Promise<{ orders: AdminOrder[]; loyalty?: LashCashSummary }>)
          : { orders: [] as AdminOrder[], loyalty: undefined },
      )
      .then((data) => {
        setOrders(data.orders ?? []);
        setLoyalty(data.loyalty ?? null);
      })
      .catch(() => {
        setOrders([]);
        setLoyalty(null);
      })
      .finally(() => setLoadingOrders(false));
  }, [session?.email]);

  const completeSignIn = (next: AccountSession) => {
    setSession(next);
    setNotice(null);
    try {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleSignOut = () => {
    setSession(null);
    setOrders([]);
    setLoyalty(null);
    setOtpStep('email');
    setOtpDigits(['', '', '', '', '', '']);
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const handleSendOtp = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!otpEmail.trim()) return;
    const generated = String(Math.floor(100000 + Math.random() * 900000));
    setDemoCode(generated);
    setOtpStep('code');
    setOtpDigits(['', '', '', '', '', '']);
    setNotice(`Verification code sent to ${otpEmail.trim()} (Local preview code: ${generated}).`);
    setTimeout(() => otpRefs.current[0]?.focus(), 50);
  };

  const handleOtpChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '');
    if (clean.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6; i++) {
        next[i] = clean[i] ?? '';
      }
      setOtpDigits(next);
      otpRefs.current[Math.min(5, clean.length - 1)]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    if (clean && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const entered = otpDigits.join('');
    if (entered.length < 6) {
      setNotice('Please enter all 6 digits.');
      return;
    }
    completeSignIn({
      email: otpEmail.trim(),
      name: otpEmail.split('@')[0] || 'Lash Artist',
      provider: 'email-otp',
      signedInAt: new Date().toISOString(),
    });
  };

  const handlePasswordSubmit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!pwEmail.trim() || pwPass.length < 6) {
      setNotice('Please enter a valid email and password (minimum 6 characters).');
      return;
    }
    completeSignIn({
      email: pwEmail.trim(),
      name: pwName.trim() || pwEmail.split('@')[0] || 'Studio Partner',
      provider: 'password',
      signedInAt: new Date().toISOString(),
    });
  };

  const handleSocialDemo = (provider: 'google' | 'apple') => {
    const label = provider === 'google' ? 'Google' : 'Apple';
    completeSignIn({
      email: 'artist@demo.com',
      name: `${label} Studio Artist`,
      provider,
      signedInAt: new Date().toISOString(),
    });
  };

  const handleGuestLookup = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (guestOrderNum.trim()) params.set('order', guestOrderNum.trim());
    if (guestEmail.trim()) params.set('email', guestEmail.trim());
    window.location.href = `/pages/track-order?${params.toString()}`;
  };

  // SIGNED-IN CUSTOMER DASHBOARD (Full-Width 12-Col Layout)
  if (session) {
    const lashCashPoints = loyalty?.points ?? 0;

    return (
      <div
        data-testid="account-dashboard"
        className="w-full px-4 py-10 sm:px-6 lg:px-10 lg:py-14 xl:px-12"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--color-border)] bg-gradient-to-r from-[var(--color-canvas-blush)] via-white to-[var(--color-surface-alt)] p-6 shadow-[var(--shadow-sm)] sm:p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-[var(--color-brand-rose)] uppercase shadow-xs">
              <Sparkles className="h-3 w-3" />
              PHAMI LASH STUDIO MEMBER · {session.provider.toUpperCase()}
            </span>
            <h1 className="mt-3 text-2xl font-semibold tracking-[0.06em] uppercase sm:text-3xl">
              Welcome back, {session.name}
            </h1>
            <p className="mt-1 text-xs font-light text-[var(--color-muted)]">{session.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="focal-btn inline-flex h-10 items-center gap-2 rounded-full border border-[var(--color-border-strong)] bg-white px-5 text-xs font-semibold tracking-[0.1em] uppercase hover:border-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        {/* KPI Cards */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-sm)]">
            <div className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
              Lash Cash Balance
            </div>
            <div className="mt-2 text-3xl font-semibold text-[var(--color-brand-rose)]">
              {lashCashPoints.toLocaleString()} pts
            </div>
            <div className="mt-1 text-xs font-light text-[var(--color-muted)]">
              Worth ${((loyalty?.redeemableUsdCents ?? 0) / 100).toFixed(2)} USD toward future restocks
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-sm)]">
            <div className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
              Total Orders
            </div>
            <div className="mt-2 text-3xl font-semibold text-[var(--color-ink)]">
              {orders.length}
            </div>
            <div className="mt-1 text-xs font-light text-[var(--color-muted)]">
              Synced live with Cloudflare D1 order ledger
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-sm)]">
            <div className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
              Studio Discount Tier
            </div>
            <div className="mt-2 text-3xl font-semibold text-[var(--color-ink)]">
              Up to 15%
            </div>
            <div className="mt-1 text-xs font-light text-[var(--color-muted)]">
              Auto-applied in Cart on 3 / 6 / 12+ trays
            </div>
          </div>
        </div>

        {/* Lash Cash Rewards & Salon Tier Card */}
        <div
          data-testid="lash-cash-card"
          className="mt-6 rounded-2xl border border-[var(--color-border)] bg-gradient-to-br from-[#22201f] via-[#34242b] to-[#6d3549] p-6 text-white shadow-[var(--shadow-sm)] sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-brand-pastel)] uppercase">
                Lash Cash Rewards
              </div>
              <div className="mt-2 text-4xl font-semibold">
                {(loyalty?.points ?? 0).toLocaleString()} <span className="text-base font-light">pts</span>
              </div>
              <p className="mt-1 text-xs font-light text-white/75">
                Earn 10 pts per $1 on paid orders · 100 pts = $1.00 credit
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--color-brand-rose)] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              {loyalty?.tier ?? 'Studio Member'}
            </span>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-white/10 p-4">
              <div className="text-[10px] font-semibold tracking-[0.12em] text-white/70 uppercase">
                Redeemable Credit
              </div>
              <div className="mt-1 text-xl font-semibold">
                ${((loyalty?.redeemableUsdCents ?? 0) / 100).toFixed(2)} USD
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-4">
              <div className="text-[10px] font-semibold tracking-[0.12em] text-white/70 uppercase">
                Lifetime Paid Orders
              </div>
              <div className="mt-1 text-xl font-semibold">{loyalty?.paidOrderCount ?? 0}</div>
            </div>
            <div className="rounded-xl bg-white/10 p-4">
              <div className="text-[10px] font-semibold tracking-[0.12em] text-white/70 uppercase">
                Lifetime Spend
              </div>
              <div className="mt-1 text-xl font-semibold">
                ${((loyalty?.lifetimeSpendUsdCents ?? 0) / 100).toFixed(2)} USD
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between text-[11px] font-medium text-white/80">
              <span>{loyalty?.tier ?? 'Studio Member'}</span>
              <span>
                {loyalty?.nextTier
                  ? `${loyalty.pointsToNextTier.toLocaleString()} pts to ${loyalty.nextTier}`
                  : loyalty
                    ? 'Top tier unlocked'
                    : '1,000 pts to Pro Artist'}
              </span>
            </div>
            <div
              className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/20"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={loyalty?.progressPercent ?? 0}
            >
              <div
                className="h-full rounded-full bg-[var(--color-brand-pastel)] transition-all"
                style={{ width: `${loyalty?.progressPercent ?? 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* Orders Table */}
        <div className="mt-8 rounded-3xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-sm)]">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-[0.12em] uppercase">
              <Package className="h-4 w-4 text-[var(--color-brand-rose)]" />
              Order History
            </h2>
            <a
              href="/collections/all"
              className="text-xs font-semibold text-[var(--color-brand-rose)] underline"
            >
              Shop New Restock <span className="phm-arrow">→</span>
            </a>
          </div>

          {loadingOrders ? (
            <p className="py-10 text-center text-xs text-[var(--color-muted)]">
              Loading your orders...
            </p>
          ) : orders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-[var(--color-ink)]">
                No orders found for {session.email} yet.
              </p>
              <p className="mt-1 text-xs font-light text-[var(--color-muted)]">
                Try signing in with Google/Apple demo (<code>artist@demo.com</code>) or place a
                test order to see live order history.
              </p>
              <a
                href="/collections/premade-volume-fans"
                className="focal-btn mt-5 inline-flex h-11 items-center rounded-full bg-[var(--color-btn-primary-bg)] px-7 text-xs font-semibold tracking-[0.12em] text-white uppercase"
              >
                Explore Premade Fans
              </a>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[var(--color-border)]">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4 text-xs"
                >
                  <div>
                    <div className="font-mono text-sm font-semibold text-[var(--color-ink)]">
                      {order.orderNumber}
                    </div>
                    <div className="mt-0.5 text-[var(--color-muted)]">
                      {order.createdAt.slice(0, 10)} · {order.items.length} item(s) ·{' '}
                      <span className="uppercase">{order.paymentProvider}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-[var(--color-canvas-blush)] px-3 py-1 text-[10px] font-semibold text-[var(--color-brand-rose)] uppercase">
                      {order.fulfillmentStatus}
                    </span>
                    <span className="font-semibold text-[var(--color-ink)]">
                      {formatMoneyFromUsdCents(order.totalCents, market.currencyCode)}
                    </span>
                    {order.trackingNumber && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700">
                        <Truck className="h-3.5 w-3.5" />
                        {order.trackingNumber}
                      </span>
                    )}
                    {order.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          storefrontStore.addManyItems(
                            order.items.map((item) => ({
                              variantId: item.variantId,
                              quantity: item.quantity,
                            })),
                            true,
                          )
                        }
                        className="focal-btn inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--color-brand-rose)] bg-white px-3.5 text-[11px] font-semibold text-[var(--color-brand-rose)] transition hover:bg-[var(--color-brand-rose)] hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Buy Again
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Saved Studio Trays (1-Click Reorder Wishlist) */}
        <div
          id="saved"
          className="mt-8 rounded-3xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-sm)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-[0.12em] uppercase">
              <Heart className="h-4 w-4 fill-current text-[var(--color-brand-rose)]" />
              Saved Studio Trays ({favorites.length})
            </h2>
            {favorites.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  storefrontStore.addManyItems(
                    favorites.map((f) => ({ variantId: f.defaultVariantId, quantity: 1 })),
                    true,
                  )
                }
                className="focal-btn inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--color-btn-primary-bg)] px-4 text-[11px] font-semibold tracking-[0.1em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reorder All Saved ({favorites.length})
              </button>
            )}
          </div>

          {favorites.length === 0 ? (
            <p className="py-8 text-center text-xs font-light text-[var(--color-muted)]">
              Tap the heart icon on any lash tray or tweezer to save your go-to studio supplies for
              1-click monthly restocks.
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {favorites.map((fav) => (
                <div
                  key={fav.slug}
                  className="flex flex-col rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-alt)]/50 p-3"
                >
                  <a
                    href={`/products/${fav.slug}`}
                    className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-[var(--color-media-frame)]"
                  >
                    {fav.image ? (
                      <img src={fav.image} alt={fav.title} className="h-full w-full object-cover" />
                    ) : (
                      <ImageIcon className="h-5 w-5 opacity-35" />
                    )}
                  </a>
                  <a
                    href={`/products/${fav.slug}`}
                    className="mt-2.5 line-clamp-2 text-xs font-semibold text-[var(--color-ink)] hover:text-[var(--color-brand-rose)]"
                  >
                    {fav.title}
                  </a>
                  <div className="mt-1 text-xs font-semibold text-[var(--color-brand-rose)]">
                    {formatMoneyFromUsdCents(fav.priceUsdCents, market.currencyCode)}
                  </div>
                  <div className="mt-auto flex items-center gap-1.5 pt-3">
                    <button
                      type="button"
                      onClick={() => storefrontStore.addItem(fav.defaultVariantId, 1, true)}
                      className="focal-btn h-8 flex-1 rounded-full bg-[var(--color-btn-primary-bg)] text-[10px] font-semibold tracking-[0.1em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                    >
                      + Rebuy
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${fav.title}`}
                      onClick={() => storefrontStore.removeFavorite(fav.slug)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-white text-[var(--color-muted)] hover:border-[var(--color-danger)] hover:text-[var(--color-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // MULTI-METHOD INTERNATIONAL LOGIN VIEW (Full-Width 12-Col Split)
  return (
    <div
      data-testid="account-login-portal"
      className="w-full px-4 py-10 sm:px-6 lg:px-10 lg:py-16 xl:px-12"
    >
      <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
        {/* Left Editorial Perks Card (5 Cols) */}
        <div className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-[#22201f] via-[#34242b] to-[#6d3549] p-8 text-white shadow-[var(--shadow-lg)] sm:p-10 lg:col-span-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-[var(--color-brand-pastel)] uppercase">
              <Sparkles className="h-3 w-3" />
              PHAMI LASH STUDIO ACCOUNT
            </span>
            <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-[0.06em] uppercase sm:text-4xl">
              FASTER RESTOCKS. REWARDS ON EVERY TRAY.
            </h1>
            <p className="mt-4 text-sm font-light leading-relaxed text-white/80">
              Sign in effortlessly with a 1-time email code, Google, or Apple — built for busy
              international lash artists across the US, Canada, Australia, UK, and Europe.
            </p>

            <ul className="mt-8 space-y-3.5 text-xs font-light text-white/90">
              {[
                'Earn 10 Lash Cash points per $1 USD spent on every studio order',
                'Instant DHL / FedEx tracking timeline & 1-click tray reordering',
                'Automatic Salon Tiered Savings (3+ 5% · 6+ 10% · 12+ 15%) synced to cart',
                'Zero password required — or sign in with Google / Apple in 1 tap',
              ].map((perk) => (
                <li key={perk} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-pastel)]" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-10 flex items-center gap-2 border-t border-white/15 pt-5 text-[11px] font-light text-white/70">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--color-brand-pastel)]" />
            <span>Encrypted authentication · All orders securely billed in USD</span>
          </div>
        </div>

        {/* Right Interactive Multi-Method Auth Card (7 Cols) */}
        <div className="rounded-3xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-md)] sm:p-10 lg:col-span-7">
          <h2 className="text-xl font-semibold tracking-[0.08em] text-[var(--color-ink)] uppercase">
            Sign In or Access Your Orders
          </h2>
          <p className="mt-1.5 text-xs font-light text-[var(--color-muted)]">
            Choose your preferred international sign-in method below.
          </p>

          {/* Express Social OAuth Row (Google + Apple) */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleSocialDemo('google')}
              className="focal-btn flex h-12 items-center justify-center gap-2.5 rounded-lg border border-[var(--color-border-strong)] bg-white px-4 text-xs font-semibold text-[var(--color-ink)] shadow-2xs hover:border-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.5v2.9h3.9c2.3-2.1 3.5-5.2 3.5-8.6z" />
                <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-2.9c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.8-2.1-6.8-5H1.2v3C3.2 21.3 7.3 24 12 24z" />
                <path fill="#FBBC05" d="M5.2 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.7.4-2.4v-3H1.2C.4 8.2 0 10 0 12s.4 3.8 1.2 5.4l4-3z" />
                <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.5C18 1.1 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.6l4 3c1-2.9 3.6-4.8 6.8-4.8z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={() => handleSocialDemo('apple')}
              className="focal-btn flex h-12 items-center justify-center gap-2.5 rounded-lg bg-[#111111] px-4 text-xs font-semibold text-white shadow-2xs hover:bg-[#2a2a2a]"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
              </svg>
              <span>Continue with Apple</span>
            </button>
          </div>

          <div className="my-6 flex items-center gap-3 text-[11px] text-[var(--color-muted)]">
            <span className="h-px flex-1 bg-[var(--color-border)]" />
            <span>or sign in with email</span>
            <span className="h-px flex-1 bg-[var(--color-border)]" />
          </div>

          {/* LucianLabs-Style Segmented Mode Switcher */}
          <div className="grid grid-cols-3 rounded-xl bg-[var(--color-surface-alt)] p-1 text-xs">
            {(
              [
                ['otp', 'Email Code (OTP)'],
                ['password', 'Password'],
                ['guest', 'Guest Track'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  setNotice(null);
                }}
                className={`rounded-lg py-2.5 font-semibold transition ${
                  mode === id
                    ? 'bg-white text-[var(--color-brand-rose)] shadow-xs'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {notice && (
            <div className="mt-4 rounded-xl border border-[var(--color-brand-accent)]/50 bg-[var(--color-canvas-blush)] px-4 py-3 text-xs text-[var(--color-ink)]">
              {notice}
            </div>
          )}

          {/* MODE 1: PASSWORDLESS 6-DIGIT EMAIL OTP */}
          {mode === 'otp' && (
            <div className="mt-6">
              {otpStep === 'email' ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                      Studio Email Address
                    </label>
                    <div className="relative mt-1.5">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
                      <input
                        type="email"
                        required
                        value={otpEmail}
                        onChange={(e) => setOtpEmail(e.target.value)}
                        placeholder="artist@yourstudio.com"
                        className="h-12 w-full rounded-lg border border-[var(--color-border-strong)] pr-3.5 pl-10 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="focal-btn flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                  >
                    <span>Send 6-Digit Sign-In Code</span>
                    <ArrowRight className="phm-arrow h-4 w-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--color-ink)]">
                        Enter 6-digit code
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtpStep('email')}
                        className="text-[var(--color-brand-rose)] underline"
                      >
                        Change email
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-6 gap-2">
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            otpRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={digit}
                          onChange={(e) => handleOtpChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          aria-label={`OTP digit ${idx + 1}`}
                          className="h-12 w-full rounded-lg border border-[var(--color-border-strong)] text-center font-mono text-lg font-semibold focus:border-[var(--color-brand-rose)] focus:outline-none"
                        />
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] text-[var(--color-muted)]">
                      Tip: Paste the 6-digit code ({demoCode}) directly into any box.
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="focal-btn flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
                  >
                    <KeyRound className="h-4 w-4" />
                    Verify &amp; Sign In
                  </button>
                </form>
              )}
            </div>
          )}

          {/* MODE 2: CLASSIC EMAIL + PASSWORD */}
          {mode === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-4">
              {isRegister && (
                <div>
                  <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                    Full Name / Studio Name
                  </label>
                  <input
                    type="text"
                    required
                    value={pwName}
                    onChange={(e) => setPwName(e.target.value)}
                    placeholder="Hannah Miller"
                    className="mt-1.5 h-12 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={pwEmail}
                  onChange={(e) => setPwEmail(e.target.value)}
                  placeholder="artist@yourstudio.com"
                  className="mt-1.5 h-12 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwPass}
                  onChange={(e) => setPwPass(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 h-12 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="focal-btn h-12 w-full rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
              >
                {isRegister ? 'Create Studio Account' : 'Sign In'}
              </button>
              <div className="text-center text-xs text-[var(--color-muted)]">
                {isRegister ? 'Already have an account?' : 'New to Phami Lash?'}{' '}
                <button
                  type="button"
                  onClick={() => setIsRegister((v) => !v)}
                  className="font-semibold text-[var(--color-brand-rose)] underline"
                >
                  {isRegister ? 'Sign in here' : 'Create an account'}
                </button>
              </div>
            </form>
          )}

          {/* MODE 3: INSTANT GUEST ORDER TRACKING */}
          {mode === 'guest' && (
            <form onSubmit={handleGuestLookup} className="mt-6 space-y-4">
              <p className="text-xs font-light text-[var(--color-muted)]">
                Checked out as a guest? Enter your Order Number and Email to view real-time DHL /
                FedEx tracking without creating an account.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={guestOrderNum}
                  onChange={(e) => setGuestOrderNum(e.target.value)}
                  placeholder="Order # (e.g. PHM-2026-8842)"
                  className="h-12 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 font-mono text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="artist@demo.com"
                  className="h-12 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="focal-btn h-12 w-full rounded-full bg-[var(--color-ink)] text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose)]"
              >
                Track Guest Order
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
