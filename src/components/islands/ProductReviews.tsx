import { useMemo, useState, type SyntheticEvent } from 'react';
import { CheckCircle2, Search, Star } from 'lucide-react';
import type { Review } from '../../lib/types';

interface Props {
  productId: string;
  productTitle: string;
  ratingAverage: number;
  reviewCount: number;
  initialReviews: Review[];
}

export default function ProductReviews({
  productId,
  productTitle,
  ratingAverage,
  reviewCount,
  initialReviews,
}: Props) {
  const reviews = initialReviews;
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'recent' | 'highest' | 'lowest'>('recent');
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  // Mock Write Review form
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const histogram = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      const clamped = Math.max(1, Math.min(5, Math.round(r.rating)));
      counts[clamped] += 1;
    }
    const total = reviews.length || 1;
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts[stars],
      percent: Math.round((counts[stars] / total) * 100),
    }));
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    let list = [...reviews];
    if (starFilter !== null) {
      list = list.filter((r) => Math.round(r.rating) === starFilter);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.body.toLowerCase().includes(q) ||
          r.authorName.toLowerCase().includes(q),
      );
    }
    if (sortBy === 'highest') {
      list.sort((a, b) => b.rating - a.rating);
    } else if (sortBy === 'lowest') {
      list.sort((a, b) => a.rating - b.rating);
    } else {
      list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    return list;
  }, [reviews, starFilter, searchQuery, sortBy]);

  const handleReviewSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!authorName.trim() || !title.trim() || !body.trim()) return;

    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId,
        authorName: authorName.trim(),
        rating,
        title: title.trim(),
        body: body.trim(),
      }),
    });
    if (res.ok) {
      setAuthorName('');
      setTitle('');
      setBody('');
      setSubmitted(true);
      setFormOpen(false);
    }
  };

  return (
    <section
      id="reviews"
      data-testid="pdp-reviews-section"
      className="border-t border-[var(--color-border)] bg-[var(--color-surface-alt)] py-9 sm:py-12 lg:py-16"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-6 lg:pb-8">
          {/* Overall Score */}
          <div className="flex items-center gap-6">
            <div>
              <div className="text-4xl font-semibold text-[var(--color-ink)]">
                {ratingAverage.toFixed(1)}
                <span className="text-base font-light text-[var(--color-muted)]"> / 5</span>
              </div>
              <div className="mt-1 flex items-center gap-0.5 text-[var(--color-star)]">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <div className="mt-1 text-xs font-light text-[var(--color-muted)]">
                Based on {Math.max(reviewCount, reviews.length)} studio reviews
              </div>
            </div>

            {/* 5-Star Distribution Histogram */}
            <div className="hidden w-64 space-y-1.5 sm:block">
              {histogram.map((row) => (
                <button
                  key={row.stars}
                  type="button"
                  onClick={() =>
                    setStarFilter((curr) => (curr === row.stars ? null : row.stars))
                  }
                  className="flex w-full items-center gap-2 text-xs hover:opacity-80"
                >
                  <span className="w-8 text-left font-medium">{row.stars}★</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--color-border)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-star)]"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-[11px] text-[var(--color-muted)]">
                    {row.percent}%
                  </span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="focal-btn h-10 shrink-0 rounded-full bg-[var(--color-btn-primary-bg)] px-5 text-[11px] font-semibold tracking-[0.12em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)] sm:h-11 sm:px-7 sm:text-xs"
          >
            {formOpen ? 'Close Form' : 'Write a Review'}
          </button>
        </div>

        {/* Write a Review Form */}
        {formOpen && (
          <form
            onSubmit={handleReviewSubmit}
            className="mt-6 rounded-2xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-sm)]"
          >
            <h3 className="text-xs font-semibold tracking-[0.14em] uppercase">
              Reviewing: {productTitle}
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="e.g. Jessica L."
                  className="mt-1 h-11 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                  Rating
                </label>
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} stars`}
                      className={
                        n <= rating
                          ? 'text-[var(--color-star)]'
                          : 'text-[var(--color-border-strong)]'
                      }
                    >
                      <Star className="h-5 w-5 fill-current" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-4">
              <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                Review Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Summarize your experience"
                className="mt-1 h-11 w-full rounded-lg border border-[var(--color-border-strong)] px-3.5 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
              />
            </div>
            <div className="mt-4">
              <label className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                Review Details
              </label>
              <textarea
                rows={3}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share curl accuracy, retention, fan base quality..."
                className="mt-1 w-full rounded-lg border border-[var(--color-border-strong)] p-3.5 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="focal-btn mt-4 h-11 rounded-full bg-[var(--color-btn-primary-bg)] px-7 text-xs font-semibold tracking-[0.14em] text-white uppercase hover:bg-[var(--color-brand-rose-hover)]"
            >
              Submit Review
            </button>
          </form>
        )}

        {submitted && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Thank you! Your review has been submitted and is awaiting moderation.</span>
          </div>
        )}

        {/* Filter & Search Bar (Search + Sort locked on ONE row on mobile!) */}
        <div className="mt-5 flex flex-col gap-3 lg:mt-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setStarFilter(null)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs transition ${
                starFilter === null
                  ? 'border-[var(--color-ink)] bg-[var(--color-ink)] font-semibold text-white'
                  : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)]'
              }`}
            >
              All ratings
            </button>
            {[5, 4, 3, 2, 1].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStarFilter((curr) => (curr === s ? null : s))}
                className={`shrink-0 rounded-full border px-2.5 py-1.5 text-xs transition ${
                  starFilter === s
                    ? 'border-[var(--color-ink)] bg-[var(--color-ink)] font-semibold text-white'
                    : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-rose)]'
                }`}
              >
                {s}★
              </button>
            ))}
          </div>

          <div className="flex w-full items-center gap-2 lg:w-auto">
            <div className="relative flex min-w-0 flex-1 items-center lg:w-56 lg:flex-none">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--color-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reviews..."
                className="h-10 w-full rounded-lg border border-[var(--color-border-strong)] bg-white pr-3 pl-9 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'recent' | 'highest' | 'lowest')
              }
              aria-label="Sort reviews"
              className="h-10 w-[134px] shrink-0 rounded-lg border border-[var(--color-border-strong)] bg-white pr-8 pl-3 text-xs focus:border-[var(--color-brand-rose)] focus:outline-none sm:w-[152px]"
            >
              <option value="recent">Most recent</option>
              <option value="highest">Highest rating</option>
              <option value="lowest">Lowest rating</option>
            </select>
          </div>
        </div>

        {/* Review Cards */}
        <div className="mt-6 space-y-4">
          {filteredReviews.length === 0 ? (
            <div className="rounded-2xl border border-[var(--color-border)] bg-white p-8 text-center text-xs text-[var(--color-muted)]">
              No reviews match this filter yet.
            </div>
          ) : (
            filteredReviews.map((rev) => (
              <article
                key={rev.id}
                className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-sm)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs tracking-[0.1em] text-[var(--color-star)]">
                      {'★'.repeat(rev.rating)}
                      {'☆'.repeat(5 - rev.rating)}
                    </span>
                    <span className="text-xs font-semibold text-[var(--color-ink)]">
                      {rev.authorName}
                    </span>
                    {rev.isVerifiedPurchase && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-success)] uppercase">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified Buyer
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-light text-[var(--color-muted)]">
                    {rev.createdAt.slice(0, 10)}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] font-light text-[var(--color-muted)]">
                  {rev.authorRole}
                </div>
                <h4 className="mt-3 text-sm font-semibold text-[var(--color-ink)]">
                  {rev.title}
                </h4>
                <p className="mt-1.5 text-sm font-light leading-relaxed text-[var(--color-muted)]">
                  {rev.body}
                </p>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
