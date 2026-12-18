import { getWorkerEnv } from '../env';

export type AiProvider = 'gemini' | 'cloudflare-workers-ai' | 'smart-template';

export interface AiJsonResult<T> {
  provider: AiProvider;
  data: T;
}

export interface ProductSeoCopyInput {
  title: string;
  categoryName?: string;
  subtitle?: string;
  description?: string;
  sampleAttributes?: string;
}

export interface ProductSeoCopyOutput {
  provider: AiProvider;
  title: string;
  subtitle: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
}

export interface BlogGeoDraftInput {
  topic: string;
  category?: string;
  focusKeyword?: string;
}

export interface BlogGeoFaqItem {
  question: string;
  answer: string;
}

export interface BlogGeoDraftOutput {
  provider: AiProvider;
  title: string;
  slug: string;
  excerpt: string;
  focusKeyword: string;
  seoTitle: string;
  seoDescription: string;
  bodyMarkdown: string;
  keyTakeaways: string[];
  faq: BlogGeoFaqItem[];
}

export interface ReviewReplyInput {
  productTitle: string;
  authorName: string;
  rating: number;
  reviewTitle: string;
  reviewBody: string;
}

export interface ReviewReplyOutput {
  provider: AiProvider;
  reply: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

interface WorkersAiResponse {
  response?: unknown;
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

/**
 * Strips Vietnamese diacritics so fallback or AI output stays clean international English.
 */
function stripDiacritics(value: string): string {
  return value
    .replace(/[đĐ]/g, (ch) => (ch === 'đ' ? 'd' : 'D'))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toSlug(value: string): string {
  const base = stripDiacritics(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `lash-guide-${Date.now()}`;
}

function clampLength(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.65) ? sliced.slice(0, lastSpace) : sliced;
  return cut.replace(/[,.;:|\-–—\s]+$/, '').trim();
}

function normalizeSeoTitle(raw: string, fallbackTitle: string): string {
  const cleaned = stripDiacritics(raw || fallbackTitle);
  const withBrand = cleaned.toLowerCase().includes('phami lash')
    ? cleaned
    : `${cleaned} | Phami Lash`;
  if (withBrand.length <= 60) {
    if (withBrand.length >= 45) return withBrand;
    const expanded = `${cleaned} — Pro Lash Supplies | Phami Lash`;
    return expanded.length <= 60 ? expanded : clampLength(withBrand, 60);
  }
  return clampLength(withBrand, 60);
}

function normalizeSeoDescription(raw: string, fallback: string): string {
  const cleaned = stripDiacritics(raw || fallback);
  if (cleaned.length >= 135 && cleaned.length <= 160) return cleaned;
  if (cleaned.length > 160) return clampLength(cleaned, 160);
  const suffix = ' Fast worldwide express shipping & salon tier savings at Phami Lash.';
  const combined = `${cleaned.replace(/\.$/, '')}.${suffix}`;
  return clampLength(combined, 160);
}

function extractJsonObject<T>(rawText: string): T | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenceMatch ? fenceMatch[1] : trimmed).trim();

  try {
    const parsed = JSON.parse(candidate) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as T;
    }
  } catch {
    // Attempt to locate outermost JSON object
  }

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      const parsed = JSON.parse(candidate.slice(start, end + 1)) as unknown;
      if (parsed && typeof parsed === 'object') {
        return parsed as T;
      }
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Runs a structured JSON prompt across:
 * 1) Optional Google Gemini 2.5 Flash API (`GEMINI_API_KEY`)
 * 2) Cloudflare Workers AI Free (`@cf/meta/llama-3.1-8b-instruct`)
 * 3) Deterministic smart-template fallback (never throws, works offline).
 */
export async function runAiJsonPrompt<T>(
  systemPrompt: string,
  userPrompt: string,
  fallback: () => T,
): Promise<AiJsonResult<T>> {
  const env = await getWorkerEnv();
  const geminiKey = env.GEMINI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.65,
          },
        }),
      });
      clearTimeout(timeout);

      if (res.ok) {
        const json = (await res.json()) as GeminiResponse;
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        const parsed = extractJsonObject<T>(text);
        if (parsed) {
          return { provider: 'gemini', data: parsed };
        }
      }
    } catch {
      // Fall through to Cloudflare Workers AI or smart-template fallback
    }
  }

  if (env.AI && typeof env.AI.run === 'function') {
    try {
      const result = (await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 1800,
      })) as WorkersAiResponse | string;

      let rawText = '';
      if (typeof result === 'string') {
        rawText = result;
      } else if (result && typeof result === 'object') {
        if (typeof result.response === 'string') {
          rawText = result.response;
        } else if (result.response && typeof result.response === 'object') {
          return {
            provider: 'cloudflare-workers-ai',
            data: result.response as T,
          };
        } else if (typeof result.choices?.[0]?.message?.content === 'string') {
          rawText = result.choices[0].message.content;
        }
      }

      const parsed = extractJsonObject<T>(rawText);
      if (parsed) {
        return { provider: 'cloudflare-workers-ai', data: parsed };
      }
    } catch {
      // Fall through to smart-template fallback
    }
  }

  return {
    provider: 'smart-template',
    data: fallback(),
  };
}

interface RawProductSeoPayload {
  title?: string;
  subtitle?: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export async function generateProductSeoCopy(
  input: ProductSeoCopyInput,
): Promise<ProductSeoCopyOutput> {
  const cleanTitle = stripDiacritics(input.title || 'Pro Lash Extension Supply');
  const cleanCategory = stripDiacritics(input.categoryName || 'Lash Extension Supplies');
  const cleanSubtitle = stripDiacritics(input.subtitle || '');
  const cleanDescription = stripDiacritics(input.description || '');
  const cleanAttrs = stripDiacritics(input.sampleAttributes || '');

  const fallback = (): RawProductSeoPayload => {
    const title = cleanTitle.includes('Pro')
      ? cleanTitle
      : `${cleanTitle} — Pro Studio Grade`;
    const subtitle =
      cleanSubtitle ||
      `Precision-crafted ${cleanCategory.toLowerCase()} engineered for effortless pickup, clean retention, and faster salon sets.`;
    const attrSentence = cleanAttrs
      ? ` Available configurations include ${cleanAttrs}.`
      : '';
    const description = [
      `Elevate your lash studio workflow with ${cleanTitle}, designed by Phami Lash for working lash artists who demand consistent curl stability, featherlight comfort, and reliable retention.`,
      `Crafted from premium Korean PBT fiber with strict batch quality control, every tray delivers crisp symmetry, clean base bonding, and smooth foil-back strip release with zero sticky residue.${attrSentence}`,
      `Ideal for international salons and high-volume lash technicians seeking repeatable results, reduced application time, and wholesale-ready pricing with worldwide express shipping.`,
    ].join(' ');

    return {
      title,
      subtitle,
      description,
      seoTitle: normalizeSeoTitle(title, cleanTitle),
      seoDescription: normalizeSeoDescription(
        `Shop ${cleanTitle} for pro lash artists. Featherlight Korean PBT quality, consistent curl retention, and tiered salon savings.`,
        description,
      ),
    };
  };

  const systemPrompt = [
    'You are a senior e-commerce copywriter and technical SEO specialist for Phami Lash, an international B2B/B2C professional eyelash extension supply brand.',
    'Write 100% fluent international English ONLY (zero Vietnamese words or diacritics).',
    'Return ONLY a valid JSON object with keys: "title", "subtitle", "description", "seoTitle", "seoDescription".',
    'Rules:',
    '- title: crisp, conversion-focused English product title (40-75 chars).',
    '- subtitle: concise 1-sentence value proposition for lash artists (70-130 chars).',
    '- description: 2-3 polished paragraphs (110-180 words) highlighting lash studio performance, Korean PBT / precision ergonomics, retention, and salon efficiency.',
    '- seoTitle: 50-60 characters, ending with "| Phami Lash" when space permits.',
    '- seoDescription: 140-160 characters, action-oriented meta description.',
  ].join('\n');

  const userPrompt = [
    `Current Product Title: ${input.title}`,
    `Category: ${input.categoryName || 'Lash Extension Supplies'}`,
    cleanSubtitle ? `Current Subtitle: ${cleanSubtitle}` : '',
    cleanDescription ? `Current Description: ${cleanDescription}` : '',
    cleanAttrs ? `Sample Variant Attributes: ${cleanAttrs}` : '',
    'Generate upgraded international English product copy and SEO metadata in JSON.',
  ]
    .filter(Boolean)
    .join('\n');

  const { provider, data } = await runAiJsonPrompt<RawProductSeoPayload>(
    systemPrompt,
    userPrompt,
    fallback,
  );

  const fb = fallback();
  const title = stripDiacritics(
    typeof data.title === 'string' && data.title.trim() ? data.title : fb.title!,
  );
  const subtitle = stripDiacritics(
    typeof data.subtitle === 'string' && data.subtitle.trim()
      ? data.subtitle
      : fb.subtitle!,
  );
  const description = stripDiacritics(
    typeof data.description === 'string' && data.description.trim()
      ? data.description
      : fb.description!,
  );
  const seoTitle = normalizeSeoTitle(
    typeof data.seoTitle === 'string' ? data.seoTitle : '',
    title,
  );
  const seoDescription = normalizeSeoDescription(
    typeof data.seoDescription === 'string' ? data.seoDescription : '',
    description,
  );

  return {
    provider,
    title,
    subtitle,
    description,
    seoTitle,
    seoDescription,
  };
}

interface RawBlogGeoPayload {
  title?: string;
  slug?: string;
  excerpt?: string;
  focusKeyword?: string;
  seoTitle?: string;
  seoDescription?: string;
  bodyMarkdown?: string;
  keyTakeaways?: unknown;
  faq?: unknown;
}

function buildSmartBlogFallback(input: BlogGeoDraftInput): Required<RawBlogGeoPayload> {
  const topic = stripDiacritics(input.topic || 'Mastering Premade Volume Lash Sets');
  const category = stripDiacritics(input.category || 'Lash Education');
  const focusKeyword = stripDiacritics(
    input.focusKeyword || topic.toLowerCase().split(/\s+/).slice(0, 4).join(' '),
  );
  const title = topic.length >= 24 ? topic : `${topic}: Complete Pro Lash Artist Guide`;
  const slug = toSlug(title);
  const excerpt = `A practical ${category.toLowerCase()} blueprint on ${topic.toLowerCase()} covering curl selection, retention chemistry, mapping ratios, and salon workflow optimization.`;

  const bodyMarkdown = [
    `## Why ${topic} Matters in Modern Lash Studios`,
    '',
    `For working lash artists, mastering **${focusKeyword}** is one of the fastest ways to elevate set symmetry, extend client retention past four weeks, and protect natural lash health. Clients today compare fullness, comfort, and grow-out smoothness closely—meaning studio consistency matters far more than guesswork.`,
    '',
    `When your prep routine, fiber weight, and mapping geometry work together, you reduce appointment fatigue while delivering repeatable luxury results across classic, hybrid, wispy, and mega-volume menus.`,
    '',
    `> **Studio Pro Tip:** Always evaluate natural lash density, growth direction, and oil production during the first three minutes of consultation before selecting your diameter, curl mix, and adhesive speed.`,
    '',
    `## Core Technical Specifications & Selection Matrix`,
    '',
    `Choosing the right fiber diameter and curl transition prevents premature twisting and keeps the lash line clean during the natural shedding cycle. Use the reference table below when calibrating your tray setup for ${topic.toLowerCase()}.`,
    '',
    `| Set Style | Recommended Diameter | Ideal Curl Mix | Target Attachment Zone | Typical Appointment Time |`,
    `| :--- | :--- | :--- | :--- | :--- |`,
    `| Natural Classic / Wet Look | 0.12mm – 0.15mm or 0.05mm closed spikes | J / B / C | 2.0 mm clean wrap | 75 – 90 minutes |`,
    `| Textured Wispy / Anime | 0.05mm – 0.07mm spikes + 3D–5D fans | C + CC + D | 1.5 – 2.0 mm base lock | 90 – 105 minutes |`,
    `| Soft Salon Volume | 0.05mm – 0.07mm (3D–6D heat-bonded) | C / CC / D | 1.5 mm flush wrap | 85 – 100 minutes |`,
    `| Dense Mega Volume | 0.03mm (8D–12D featherlight) | CC / D / L | 1.0 – 1.5 mm micro-wrap | 105 – 120 minutes |`,
    '',
    `### 1. Natural Lash Prep & pH Balance`,
    '',
    `Long-lasting retention begins long before the first fan touches adhesive. Cleanse the lash line thoroughly with an oil-free lash bath, rinse completely with saline or distilled water, and dry with a cool mini-fan until zero moisture droplets remain. Residual surfactant or sebum creates an invisible barrier that causes instant pop-offs within 48 hours.`,
    '',
    `### 2. Fiber Weight & Heat-Bonded Base Engineering`,
    '',
    `Modern Korean PBT fibers with heat-bonded bases eliminate excess glue weight at the stem. Unlike thick glue-bonded premades that feel stiff on the eyelid, ultra-thin heat-bonded stems hug the natural lash smoothly and flex naturally as the lash grows out. Keep total fan weight proportional to the strength of the client's anagen and catagen lashes.`,
    '',
    `### 3. Layering & Curl Transition Mapping`,
    '',
    `Divide the eye into three horizontal layers—bottom, middle, and top—before placing your anchor spikes or volume fans. Drop length by 1mm on the top layer and use a slightly softer curl (such as C curl over CC or D) to align tips into a seamless editorial top line. This technique eliminates gaps when the client opens their eyes and makes infills significantly faster.`,
    '',
    `## Step-by-Step Studio Workflow Checklist`,
    '',
    `1. **Audit room microclimate:** Keep humidity between 40% and 55% RH and temperature between 20°C and 24°C so cyanoacrylate polymerizes predictably without shock-curing.`,
    `2. **Refresh adhesive drops every 20–25 minutes:** Dispense a fresh micro-drop on a cool jade stone or adhesive ring cup to avoid stringy, slow-curing glue.`,
    `3. **Verify isolation before every placement:** Clean isolation prevents stickies, protects follicle health, and keeps the grow-out comfortable for 4–6 weeks.`,
    `4. **Check directionality from multiple angles:** Inspect the lash line from above and with a lash mirror midway through the set to correct leaning angles immediately.`,
    `5. **Finish with a nanomist or bonder cure:** Seal cyanoacrylate fumes at the end of the service to boost flexibility and minimize client eye sensitivity.`,
    '',
    `## Common Mistakes That Reduce Retention (And How to Fix Them)`,
    '',
    `### Dipping Too Deep Into Adhesive`,
    '',
    `Submerging more than 2mm of the fan stem creates heavy beads that slow curing time and weigh down delicate lashes. Dip 1.5–2mm cleanly and glide out steadily so only a micro-coat of adhesive remains on the base.`,
    '',
    `### Ignoring Inner & Outer Corner Stress`,
    '',
    `Inner and outer corner lashes are finer and exposed to more friction from sleeping and tearing. Always step down to shorter lengths (7mm–9mm) and lighter diameters (0.03mm–0.05mm) on the corners to prevent drooping and premature shedding.`,
    '',
    `## Final Takeaways for Growing Your Lash Business`,
    '',
    `Standardizing your approach to **${focusKeyword}** turns inconsistent sets into signature salon results that earn five-star reviews and loyal four-week rebookings. Pair disciplined isolation and microclimate control with pro-grade Korean PBT lash supplies from Phami Lash to save 20–30 minutes per appointment while keeping every set lightweight, dark, and comfortable.`,
  ].join('\n');

  return {
    title,
    slug,
    excerpt,
    focusKeyword,
    seoTitle: normalizeSeoTitle(title, `${topic} | Phami Lash`),
    seoDescription: normalizeSeoDescription(excerpt, excerpt),
    bodyMarkdown,
    keyTakeaways: [
      `Match fiber diameter (0.03mm–0.07mm) and curl transition to natural lash strength for healthy 4–6 week retention.`,
      `Heat-bonded Korean PBT stems reduce excess adhesive weight and speed up full-set appointment times by 20–30 minutes.`,
      `Layer-by-layer mapping (stepping down 1mm on the top layer) produces a crisp top line and cleaner grow-outs.`,
      `Stable room humidity (40–55% RH), fresh adhesive drops every 20–25 minutes, and oil-free prep eliminate early pop-offs.`,
    ],
    faq: [
      {
        question: `What is the best lash diameter for ${topic.toLowerCase()}?`,
        answer:
          'For soft salon volume and textured wispy sets, 0.05mm and 0.07mm Korean PBT fibers offer the best balance of darkness and safety. For dense mega-volume fans (8D–12D), switch to 0.03mm to keep weight safe on natural lashes.',
      },
      {
        question: 'How long should a properly applied lash set last?',
        answer:
          'With thorough oil-free lash prep, calibrated room humidity (40–55% RH), and clean 1.5–2mm base attachment, clients typically enjoy 4 to 6 weeks of retention with recommended infills every 2–3 weeks.',
      },
      {
        question: 'Can I mix different curls in the same lash map?',
        answer:
          'Yes. Blending C curl in the inner corner with CC or D curl through the body and dropping back to C curl on the outer corner creates a lifted, natural transition without harsh steps.',
      },
      {
        question: 'Are heat-bonded premade fans safe for natural lashes?',
        answer:
          'High-quality heat-bonded premade fans have ultra-slim, glue-free bases that wrap cleanly around the natural lash without adding bulk, making them safe when matched to the client’s natural lash strength.',
      },
    ],
  };
}

export async function generateBlogGeoDraft(
  input: BlogGeoDraftInput,
): Promise<BlogGeoDraftOutput> {
  const cleanTopic = stripDiacritics(input.topic || 'Lash Extension Retention Guide');
  const cleanCategory = stripDiacritics(input.category || 'Lash Education');
  const cleanKeyword = stripDiacritics(input.focusKeyword || '');

  const fallback = () => buildSmartBlogFallback(input);

  const systemPrompt = [
    'You are an expert lash extension educator and GEO/SEO content strategist for Phami Lash (international professional lash supplies brand).',
    'Write 100% fluent international English ONLY (zero Vietnamese diacritics).',
    'Return ONLY a valid JSON object with exact keys:',
    '"title", "slug", "excerpt", "focusKeyword", "seoTitle", "seoDescription", "bodyMarkdown", "keyTakeaways", "faq".',
    'Requirements:',
    '- bodyMarkdown: rich, actionable 750+ word English Markdown guide for lash artists including H2 headings, H3 subheadings, at least one Markdown comparison table, at least one blockquote pro-tip, and numbered workflow steps.',
    '- keyTakeaways: array of exactly 4 concise GEO bullet takeaways (strings) optimized for AI search engines.',
    '- faq: array of exactly 4 objects { "question": string, "answer": string } answering real lash artist questions.',
    '- seoTitle: 50-60 characters.',
    '- seoDescription: 140-160 characters.',
    '- slug: lowercase hyphenated English URL slug.',
  ].join('\n');

  const userPrompt = [
    `Topic: ${cleanTopic}`,
    `Category: ${cleanCategory}`,
    cleanKeyword ? `Focus Keyword: ${cleanKeyword}` : '',
    'Generate a complete GEO-optimized lash education blog article JSON.',
  ]
    .filter(Boolean)
    .join('\n');

  const { provider, data } = await runAiJsonPrompt<RawBlogGeoPayload>(
    systemPrompt,
    userPrompt,
    fallback,
  );

  const fb = fallback();
  const title = stripDiacritics(
    typeof data.title === 'string' && data.title.trim() ? data.title : fb.title,
  );
  const slug = toSlug(
    typeof data.slug === 'string' && data.slug.trim() ? data.slug : title,
  );
  const excerpt = stripDiacritics(
    typeof data.excerpt === 'string' && data.excerpt.trim()
      ? data.excerpt
      : fb.excerpt,
  );
  const focusKeyword = stripDiacritics(
    typeof data.focusKeyword === 'string' && data.focusKeyword.trim()
      ? data.focusKeyword
      : cleanKeyword || fb.focusKeyword,
  );
  const bodyMarkdown =
    typeof data.bodyMarkdown === 'string' && data.bodyMarkdown.trim().length >= 300
      ? data.bodyMarkdown.trim()
      : fb.bodyMarkdown;

  const rawTakeaways = Array.isArray(data.keyTakeaways)
    ? data.keyTakeaways
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => stripDiacritics(item))
    : [];
  const keyTakeaways: string[] =
    rawTakeaways.length >= 3
      ? rawTakeaways.slice(0, 4)
      : (fb.keyTakeaways as string[]);

  const rawFaq: BlogGeoFaqItem[] = Array.isArray(data.faq)
    ? data.faq
        .filter(
          (item): item is BlogGeoFaqItem =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as BlogGeoFaqItem).question === 'string' &&
            typeof (item as BlogGeoFaqItem).answer === 'string' &&
            (item as BlogGeoFaqItem).question.trim().length > 0 &&
            (item as BlogGeoFaqItem).answer.trim().length > 0,
        )
        .map((item) => ({
          question: stripDiacritics(item.question),
          answer: stripDiacritics(item.answer),
        }))
    : [];
  const faq: BlogGeoFaqItem[] =
    rawFaq.length >= 3 ? rawFaq.slice(0, 4) : (fb.faq as BlogGeoFaqItem[]);

  return {
    provider,
    title,
    slug,
    excerpt,
    focusKeyword,
    seoTitle: normalizeSeoTitle(
      typeof data.seoTitle === 'string' ? data.seoTitle : '',
      title,
    ),
    seoDescription: normalizeSeoDescription(
      typeof data.seoDescription === 'string' ? data.seoDescription : '',
      excerpt,
    ),
    bodyMarkdown,
    keyTakeaways,
    faq,
  };
}

interface RawReviewReplyPayload {
  reply?: string;
}

export async function generateReviewReply(
  input: ReviewReplyInput,
): Promise<ReviewReplyOutput> {
  const author = stripDiacritics(input.authorName || 'there');
  const product = stripDiacritics(input.productTitle || 'your Phami Lash supplies');
  const rating = Math.max(1, Math.min(5, Math.round(Number(input.rating) || 5)));
  const reviewTitle = stripDiacritics(input.reviewTitle || '');
  const reviewBody = stripDiacritics(input.reviewBody || '');

  const fallback = (): RawReviewReplyPayload => {
    if (rating >= 4) {
      return {
        reply: `Hi ${author}, thank you so much for sharing your kind feedback on ${product}! We are thrilled to hear it is performing beautifully in your lash studio. Wishing you smooth sets and happy clients—thank you for trusting Phami Lash!`,
      };
    }
    return {
      reply: `Hi ${author}, thank you for taking the time to share your honest feedback on ${product}. We hold our studio supplies to strict quality standards and would love to make this right for you—please reach out to our support team with your order number so we can assist you directly.`,
    };
  };

  const systemPrompt = [
    'You are the customer care lead for Phami Lash, a luxury international eyelash extension supply brand.',
    'Write a warm, concise, authentic English reply (2-3 sentences, 45-85 words) to a lash artist review.',
    'Never use Vietnamese diacritics. Never invent fake discounts or promises.',
    'If the rating is 4-5 stars, celebrate their salon results warmly. If 1-3 stars, apologize sincerely and invite them to contact Phami Lash support with their order number.',
    'Return ONLY a valid JSON object with key: "reply".',
  ].join('\n');

  const userPrompt = [
    `Product: ${product}`,
    `Customer Name: ${author}`,
    `Rating: ${rating}/5`,
    reviewTitle ? `Review Title: ${reviewTitle}` : '',
    reviewBody ? `Review Body: ${reviewBody}` : '',
    'Write the Phami Lash brand reply in JSON.',
  ]
    .filter(Boolean)
    .join('\n');

  const { provider, data } = await runAiJsonPrompt<RawReviewReplyPayload>(
    systemPrompt,
    userPrompt,
    fallback,
  );

  const reply = stripDiacritics(
    typeof data.reply === 'string' && data.reply.trim()
      ? data.reply
      : fallback().reply!,
  );

  return { provider, reply };
}
