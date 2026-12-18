-- Migration 0001: Sapo Variant ID / Original Sapo SKU mapping + WordPress-grade D1 Blog SEO/GEO CMS
ALTER TABLE product_variants ADD COLUMN sapo_variant_id TEXT;
ALTER TABLE product_variants ADD COLUMN sapo_sku TEXT;
CREATE INDEX IF NOT EXISTS idx_variants_sapo_variant_id ON product_variants(sapo_variant_id);

CREATE TABLE IF NOT EXISTS blog_articles (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Lash Education',
  author TEXT NOT NULL DEFAULT 'Phami Lash Education Team',
  cover_image_url TEXT NOT NULL DEFAULT '',
  body_markdown TEXT NOT NULL DEFAULT '',
  key_takeaways_json TEXT NOT NULL DEFAULT '[]',
  faq_json TEXT NOT NULL DEFAULT '[]',
  related_product_slugs_json TEXT NOT NULL DEFAULT '[]',
  focus_keyword TEXT NOT NULL DEFAULT '',
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  read_time_minutes INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'published',
  published_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_blog_articles_status ON blog_articles(status);
CREATE INDEX IF NOT EXISTS idx_blog_articles_published ON blog_articles(published_at);
