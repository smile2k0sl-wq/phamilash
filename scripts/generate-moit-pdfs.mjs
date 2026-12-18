import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = (process.env.MOIT_BASE_URL || 'https://phamilash.com').replace(/\/+$/, '');
const OUT_DIR = path.resolve('data-import/moit-pdfs');

const DOCS = [
  {
    file: '01-chinh-sach-bao-mat.pdf',
    url: `${BASE_URL}/pages/privacy-policy`,
    label: '1. Chính sách bảo mật (*)',
  },
  {
    file: '02-tiep-nhan-giai-quyet-khieu-nai.pdf',
    url: `${BASE_URL}/pages/refund-policy`,
    label: '2. Phương thức tiếp nhận và giải quyết phản ánh, yêu cầu, khiếu nại (*)',
  },
  {
    file: '03-chinh-sach-gia.pdf',
    url: `${BASE_URL}/pages/terms-and-conditions`,
    label: '3. Chính sách giá (*)',
  },
  {
    file: '04-chinh-sach-thanh-toan.pdf',
    url: `${BASE_URL}/checkout`,
    label: '4. Chính sách về thanh toán (*)',
  },
  {
    file: '05-dieu-kien-han-che-cung-cap-hang-hoa.pdf',
    url: `${BASE_URL}/pages/terms-and-conditions`,
    label: '5. Các điều kiện hoặc hạn chế trong việc cung cấp hàng hóa (*)',
  },
  {
    file: '06-giao-hang-doi-tra-hoan-tien.pdf',
    url: `${BASE_URL}/pages/shipping-policy`,
    label: '6. Chính sách giao hàng, đổi trả và hoàn tiền (*)',
  },
  {
    file: '07-ho-tro-truc-tuyen.pdf',
    url: `${BASE_URL}/pages/questions`,
    label: '7. Hình thức hỗ trợ trực tuyến',
  },
];

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1366, height: 900 },
  });

  try {
    for (const doc of DOCS) {
      const page = await context.newPage();
      const res = await page.goto(doc.url, { waitUntil: 'networkidle', timeout: 30_000 });
      const status = res?.status() ?? 0;
      if (status !== 200) {
        throw new Error(`Failed to load ${doc.url} (HTTP ${status})`);
      }
      // Hide cookie consent banner & floating widgets for crisp official MOIT captures
      await page.addStyleTag({
        content: `
          [data-testid="cookie-consent-banner"],
          [data-testid="loyalty-widget"],
          [data-testid="chat-mascot-widget"],
          .fixed { display: none !important; }
        `,
      });
      await page.waitForTimeout(300);

      const outPath = path.join(OUT_DIR, doc.file);
      await page.pdf({
        path: outPath,
        format: 'A4',
        printBackground: true,
        displayHeaderFooter: true,
        margin: { top: '16mm', bottom: '16mm', left: '10mm', right: '10mm' },
        headerTemplate: `<div style="font-size:8px;color:#555;width:100%;padding:0 12mm;display:flex;justify-content:space-between;"><span>Phami Lash — ${doc.url}</span><span>HO KINH DOANH LONG MI SAI GON</span></div>`,
        footerTemplate: `<div style="font-size:8px;color:#666;width:100%;padding:0 12mm;display:flex;justify-content:space-between;"><span>${doc.url}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
      });
      const sizeKb = Math.round(fs.statSync(outPath).size / 1024);
      console.log(`[moit-pdf] OK ${doc.file} (${sizeKb} KB) <- ${doc.url}`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(`\nAll 7 MOIT PDFs generated cleanly in: ${OUT_DIR}`);
}

main().catch((err) => {
  console.error('[moit-pdf] ERROR:', err);
  process.exit(1);
});
