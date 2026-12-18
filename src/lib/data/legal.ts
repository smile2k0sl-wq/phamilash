/**
 * Centralized Business & Legal Entity Configuration for phamilash.com
 *
 * OWNER NOTE:
 * Update business registration details in this single file prior to Go-Live
 * underwriting submission (PayPal Business, OnePAY, Stripe). All policy pages,
 * footer disclosures, invoices, and contact views read directly from here.
 *
 * LEGAL DISCLAIMER:
 * Storefront policy pages generated from this config are a technical compliance
 * framework and should be reviewed by qualified legal/accounting counsel before
 * accepting live production payments.
 */
export const LEGAL_ENTITY = {
  brandName: 'Phami Lash',
  domain: 'phamilash.com',
  siteUrl: 'https://phamilash.com',
  legalNameEn: 'HO KINH DOANH LONG MI SAI GON (Long Mi Sai Gon Household Business)',
  taxId: '8525785592-001',
  registrationNumber: '41M8053841',
  issueDate: 'February 21, 2024',
  issuingAuthority:
    'Finance & Planning Division, People’s Committee of Go Vap District, Ho Chi Minh City, Vietnam',
  addressEn:
    '497/4 Pham Van Chieu Street, Ward 13, Go Vap District, Ho Chi Minh City, Vietnam',
  businessHoursEn: 'Monday–Saturday, 9:00 AM – 6:00 PM ICT (UTC+7)',
  hotlineInternational: '+84 378 702 898',
  hotlineTel: '+84378702898',
  supportEmail: 'support@phamilash.com',
  ordersEmail: 'orders@phamilash.com',
  wholesaleEmail: 'wholesale@phamilash.com',
  privacyEmail: 'privacy@phamilash.com',
  /** Fill with the new online.gov.vn URL specifically approved for phamilash.com after MOIT approval */
  moitNoticeUrl: '',
} as const;
