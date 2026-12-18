import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  parentId: text('parent_id'),
  imageUrl: text('image_url').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const products = sqliteTable(
  'products',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    siblingGroupId: text('sibling_group_id'),
    siblingLabel: text('sibling_label'),
    siblingFanType: text('sibling_fan_type'),
    siblingColor: text('sibling_color'),
    siblingColorHex: text('sibling_color_hex'),
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull().default(''),
    description: text('description').notNull().default(''),
    specsJson: text('specs_json').notNull().default('{}'),
    badgesJson: text('badges_json').notNull().default('[]'),
    imagesJson: text('images_json').notNull().default('[]'),
    collectionSlugsJson: text('collection_slugs_json').notNull().default('["all"]'),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    status: text('status', { enum: ['active', 'draft'] })
      .notNull()
      .default('active'),
    isFeatured: integer('is_featured', { mode: 'boolean' })
      .notNull()
      .default(false),
    isBestSeller: integer('is_best_seller', { mode: 'boolean' })
      .notNull()
      .default(false),
    salesRank: integer('sales_rank').notNull().default(100),
    seoMetaJson: text('seo_meta_json').notNull().default('{}'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_products_sibling_group').on(table.siblingGroupId),
    index('idx_products_category').on(table.categoryId),
    index('idx_products_status').on(table.status),
  ],
);

export const productVariants = sqliteTable(
  'product_variants',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull().unique(),
    dimension: text('dimension'),
    curl: text('curl'),
    thickness: text('thickness'),
    length: text('length'),
    lengthType: text('length_type', { enum: ['single', 'mixed'] })
      .notNull()
      .default('single'),
    optionLabel: text('option_label'),
    priceUsdCents: integer('price_usd_cents').notNull(),
    compareAtPriceCents: integer('compare_at_price_cents'),
    stockQuantity: integer('stock_quantity').notNull().default(0),
    weightGrams: integer('weight_grams').notNull().default(45),
    imageUrl: text('image_url'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    sapoVariantId: text('sapo_variant_id'),
    sapoSku: text('sapo_sku'),
  },
  (table) => [
    index('idx_variants_product').on(table.productId),
    index('idx_variants_sku').on(table.sku),
    index('idx_variants_sapo_variant_id').on(table.sapoVariantId),
  ],
);

export const blogArticles = sqliteTable(
  'blog_articles',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    excerpt: text('excerpt').notNull().default(''),
    category: text('category').notNull().default('Lash Education'),
    author: text('author').notNull().default('Phami Lash Education Team'),
    coverImageUrl: text('cover_image_url').notNull().default(''),
    bodyMarkdown: text('body_markdown').notNull().default(''),
    keyTakeawaysJson: text('key_takeaways_json').notNull().default('[]'),
    faqJson: text('faq_json').notNull().default('[]'),
    relatedProductSlugsJson: text('related_product_slugs_json').notNull().default('[]'),
    focusKeyword: text('focus_keyword').notNull().default(''),
    seoTitle: text('seo_title').notNull().default(''),
    seoDescription: text('seo_description').notNull().default(''),
    readTimeMinutes: integer('read_time_minutes').notNull().default(5),
    status: text('status', { enum: ['published', 'draft'] })
      .notNull()
      .default('published'),
    publishedAt: text('published_at').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_blog_articles_status').on(table.status),
    index('idx_blog_articles_published').on(table.publishedAt),
  ],
);

export type BlogArticleRow = typeof blogArticles.$inferSelect;

export const reviews = sqliteTable(
  'reviews',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    authorName: text('author_name').notNull(),
    authorRole: text('author_role').notNull().default('Verified Lash Artist'),
    rating: integer('rating').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    imagesJson: text('images_json').notNull().default('[]'),
    isVerifiedPurchase: integer('is_verified_purchase', { mode: 'boolean' })
      .notNull()
      .default(true),
    status: text('status', { enum: ['pending', 'approved'] })
      .notNull()
      .default('approved'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_reviews_product').on(table.productId)],
);

export const orders = sqliteTable(
  'orders',
  {
    id: text('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    customerEmail: text('customer_email').notNull(),
    customerName: text('customer_name').notNull(),
    shippingAddressJson: text('shipping_address_json').notNull(),
    shippingZone: text('shipping_zone').notNull(),
    orderNote: text('order_note').notNull().default(''),
    displayCurrency: text('display_currency').notNull().default('USD'),
    chargedCurrency: text('charged_currency').notNull().default('USD'),
    subtotalCents: integer('subtotal_cents').notNull(),
    shippingCents: integer('shipping_cents').notNull(),
    discountCents: integer('discount_cents').notNull().default(0),
    totalCents: integer('total_cents').notNull(),
    paymentProvider: text('payment_provider', {
      enum: ['paypal', 'stripe', 'onepay', 'inquiry', 'mock'],
    }).notNull(),
    paymentIntentId: text('payment_intent_id'),
    gatewayOrderRef: text('gateway_order_ref'),
    settlementCurrency: text('settlement_currency').notNull().default('USD'),
    settlementAmountMinor: integer('settlement_amount_minor').notNull().default(0),
    settlementFxRate: integer('settlement_fx_rate').notNull().default(1),
    consentAcceptedAt: text('consent_accepted_at'),
    marketingOptIn: integer('marketing_opt_in', { mode: 'boolean' })
      .notNull()
      .default(false),
    piiAnonymizedAt: text('pii_anonymized_at'),
    paymentStatus: text('payment_status', {
      enum: ['pending', 'pending_inquiry', 'paid', 'failed', 'refunded'],
    })
      .notNull()
      .default('pending'),
    fulfillmentStatus: text('fulfillment_status', {
      enum: ['unfulfilled', 'processing', 'shipped', 'delivered', 'cancelled'],
    })
      .notNull()
      .default('unfulfilled'),
    sapoOrderId: text('sapo_order_id'),
    trackingNumber: text('tracking_number'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('idx_orders_email').on(table.customerEmail),
    index('idx_orders_number').on(table.orderNumber),
  ],
);

export const orderItems = sqliteTable(
  'order_items',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    variantId: text('variant_id').notNull(),
    sku: text('sku').notNull(),
    titleSnapshot: text('title_snapshot').notNull(),
    variantSnapshot: text('variant_snapshot').notNull(),
    quantity: integer('quantity').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
  },
  (table) => [index('idx_order_items_order').on(table.orderId)],
);

export const coupons = sqliteTable('coupons', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  discountType: text('discount_type', { enum: ['percent', 'fixed'] }).notNull(),
  discountValue: integer('discount_value').notNull(),
  minOrderCents: integer('min_order_cents').notNull().default(0),
  maxUses: integer('max_uses'),
  usedCount: integer('used_count').notNull().default(0),
  expiresAt: text('expires_at'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const backInStockSubscriptions = sqliteTable(
  'back_in_stock_subscriptions',
  {
    id: text('id').primaryKey(),
    variantId: text('variant_id').notNull(),
    sku: text('sku').notNull(),
    email: text('email').notNull(),
    notifiedAt: text('notified_at'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_bis_variant').on(table.variantId)],
);

export const newsletterSubscribers = sqliteTable('newsletter_subscribers', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  source: text('source', { enum: ['popup', 'footer'] }).notNull(),
  createdAt: text('created_at').notNull(),
});

export const siteSettings = sqliteTable('site_settings', {
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull(),
});

export const paymentWebhookEvents = sqliteTable(
  'payment_webhook_events',
  {
    id: text('id').primaryKey(),
    provider: text('provider').notNull(),
    eventId: text('event_id').notNull(),
    eventType: text('event_type').notNull(),
    orderId: text('order_id'),
    status: text('status').notNull().default('processed'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_webhook_created_at').on(table.createdAt)],
);

export type CategoryRow = typeof categories.$inferSelect;
export type ProductRow = typeof products.$inferSelect;
export type ProductVariantRow = typeof productVariants.$inferSelect;
export type ReviewRow = typeof reviews.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;
export type CouponRow = typeof coupons.$inferSelect;
export type SiteSettingRow = typeof siteSettings.$inferSelect;
