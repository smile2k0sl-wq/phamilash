import { useState, type SyntheticEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  PackageSearch,
  Sparkles,
} from 'lucide-react';

type BranchTopic = 'order' | 'wholesale' | 'consultation';

export default function ContactFlow() {
  const [started, setStarted] = useState(false);
  const [topic, setTopic] = useState<BranchTopic | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [studioName, setStudioName] = useState('');
  const [monthlyVolume, setMonthlyVolume] = useState('50-100 trays/month');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ticketId = `SUP-${Math.floor(10000 + Math.random() * 90000)}`;
    setSubmittedRef(ticketId);
  };

  const reset = () => {
    setStarted(false);
    setTopic(null);
    setSubmittedRef(null);
    setMessage('');
  };

  if (submittedRef) {
    return (
      <div
        data-testid="contact-confirmation"
        className="mx-auto max-w-xl border border-[var(--color-border)] bg-white p-8 text-center"
      >
        <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--color-success)]" />
        <h2 className="mt-4 text-xl font-semibold tracking-[0.08em] uppercase">
          Inquiry Received ({submittedRef})
        </h2>
        <p className="mt-2 text-sm font-light text-[var(--color-muted)]">
          Thank you! Our lash specialist team has logged your request for{' '}
          <strong className="text-[var(--color-ink)]">{email}</strong> and will reply within 1
          business day.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 h-11 border border-[var(--color-ink)] px-6 text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[var(--color-ink)] hover:text-white"
        >
          Start Another Inquiry
        </button>
      </div>
    );
  }

  // Step 0: Guided Gate (no static form upfront)
  if (!started) {
    return (
      <div
        data-testid="contact-start-gate"
        className="mx-auto max-w-2xl border border-[var(--color-border)] bg-white p-10 text-center"
      >
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--color-muted)] uppercase">
          GUIDED LASH STUDIO SUPPORT
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-[0.08em] uppercase">
          HOW CAN WE HELP YOU TODAY?
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-sm font-light leading-relaxed text-[var(--color-muted)]">
          Select your inquiry type in 10 seconds so we route your question directly to our order
          fulfillment desk, wholesale specialist, or lash product advisor.
        </p>
        <button
          type="button"
          data-testid="contact-get-started-btn"
          onClick={() => setStarted(true)}
          className="mt-7 inline-flex h-12 items-center justify-center gap-2 bg-[var(--color-btn-primary-bg)] px-9 text-xs font-semibold tracking-[0.16em] text-white uppercase hover:opacity-90"
        >
          <span>Get Started</span>
          <ArrowRight className="phm-arrow h-4 w-4" />
        </button>
      </div>
    );
  }

  // Step 1: Choose Branch Topic
  if (!topic) {
    const branches: Array<{
      id: BranchTopic;
      icon: typeof PackageSearch;
      title: string;
      desc: string;
    }> = [
      {
        id: 'order',
        icon: PackageSearch,
        title: 'Order Inquiry',
        desc: 'Tracking updates, damaged trays, address changes, or customs documentation.',
      },
      {
        id: 'wholesale',
        icon: Building2,
        title: 'Wholesale Inquiry',
        desc: 'Salon restock pricing, academy starter packs, or private-label tray orders.',
      },
      {
        id: 'consultation',
        icon: Sparkles,
        title: 'Product Consultation',
        desc: 'Need help picking Short vs. Long Stem, curl mixing, or Anime mapping trays?',
      },
    ];

    return (
      <div data-testid="contact-branch-picker" className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setStarted(false)}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <span className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-muted)] uppercase">
            Step 1 of 2 · Choose Topic
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {branches.map((b) => {
            const Icon = b.icon;
            return (
              <button
                key={b.id}
                type="button"
                data-testid={`contact-branch-${b.id}`}
                onClick={() => setTopic(b.id)}
                className="flex flex-col border border-[var(--color-border-strong)] bg-white p-6 text-left transition hover:border-[var(--color-ink)] hover:bg-[var(--color-surface-alt)]"
              >
                <Icon className="h-6 w-6 text-[var(--color-ink)]" />
                <h3 className="mt-4 text-sm font-semibold tracking-[0.1em] uppercase">
                  {b.title}
                </h3>
                <p className="mt-2 flex-1 text-xs font-light leading-relaxed text-[var(--color-muted)]">
                  {b.desc}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold tracking-[0.12em] uppercase">
                  Select <ArrowRight className="phm-arrow h-3 w-3" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Step 2: Tailored Form for Chosen Branch
  return (
    <div
      data-testid={`contact-form-${topic}`}
      className="mx-auto max-w-2xl border border-[var(--color-border)] bg-white p-7"
    >
      <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
        <button
          type="button"
          onClick={() => setTopic(null)}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change Topic
        </button>
        <span className="text-[11px] font-semibold tracking-[0.14em] uppercase">
          {topic === 'order'
            ? 'Order Inquiry'
            : topic === 'wholesale'
              ? 'Wholesale Quote Request'
              : 'Product Consultation'}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
            Email Address *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="artist@yourstudio.com"
            className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white pr-9 pl-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
          />
        </div>

        {topic === 'order' && (
          <div>
            <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
              Order Number *
            </label>
            <input
              type="text"
              required
              data-testid="contact-order-number-input"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. PHM-2026-8842"
              className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white px-3.5 text-sm uppercase focus:border-[var(--color-brand-rose)] focus:outline-none"
            />
          </div>
        )}

        {topic === 'wholesale' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                Salon / Academy Name *
              </label>
              <input
                type="text"
                required
                value={studioName}
                onChange={(e) => setStudioName(e.target.value)}
                placeholder="Luxe Lash Studio"
                className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white pr-9 pl-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                Estimated Monthly Volume
              </label>
              <select
                value={monthlyVolume}
                onChange={(e) => setMonthlyVolume(e.target.value)}
                className="mt-1 h-12 w-full rounded-lg border border-[var(--color-border-strong)] bg-white pr-9 pl-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
              >
                <option value="20-50 trays/month">20–50 trays / month</option>
                <option value="50-100 trays/month">50–100 trays / month</option>
                <option value="100-300 trays/month">100–300 trays / month</option>
                <option value="300+ trays/month">300+ trays / month (Distributor)</option>
              </select>
            </div>
          </div>
        )}

        <div>
          <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
            {topic === 'consultation'
              ? 'Tell us about your lash style, preferred curls & studio climate *'
              : 'Details *'}
          </label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share your questions or specifications..."
            className="mt-1 w-full rounded-lg border border-[var(--color-border-strong)] bg-white p-3.5 text-sm focus:border-[var(--color-brand-rose)] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="focal-btn h-12 w-full rounded-full bg-[var(--color-btn-primary-bg)] text-xs font-semibold tracking-[0.16em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
        >
          Submit Inquiry
        </button>
      </form>
    </div>
  );
}
