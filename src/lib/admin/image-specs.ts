/**
 * Standard image dimension specifications for Phami Lash operations staff.
 * Used across /mi-tam uploaders (Hero, Products, Categories, Blog, Home sections, R2 Library)
 * to ensure crisp framing and consistent visual quality across desktop & mobile.
 */
export type ImageSlotKey =
  | 'heroBanner'
  | 'productGallery'
  | 'categoryCover'
  | 'blogCover'
  | 'blogInline'
  | 'homeBanner'
  | 'popularCollection'
  | 'testimonialPortrait';

export interface ImageSpec {
  key: ImageSlotKey;
  labelVi: string;
  recommendedSize: string;
  aspectRatioLabel: string;
  targetRatio: number;
  minWidth: number;
  minHeight: number;
  maxSizeLabel: string;
  formatLabel: string;
  noteVi: string;
}

export const ADMIN_IMAGE_SPECS: Record<ImageSlotKey, ImageSpec> = {
  heroBanner: {
    key: 'heroBanner',
    labelVi: 'Banner Hero Trang chủ',
    recommendedSize: '1920 × 900 px',
    aspectRatioLabel: '16:9 / 21:9 (Ngang rộng)',
    targetRatio: 1920 / 900,
    minWidth: 1440,
    minHeight: 640,
    maxSizeLabel: '≤ 500 KB đề xuất (tối đa 5 MB)',
    formatLabel: 'WebP / JPG',
    noteVi: 'Đặt chủ thể chính lệch giữa hoặc sang phải để không bị chữ tiêu đề che trên mobile & desktop.',
  },
  productGallery: {
    key: 'productGallery',
    labelVi: 'Ảnh sản phẩm & Bộ sưu tập',
    recommendedSize: '1200 × 1200 px (hoặc 1200 × 1500 px)',
    aspectRatioLabel: '1:1 (Vuông chuẩn) hoặc 4:5',
    targetRatio: 1,
    minWidth: 800,
    minHeight: 800,
    maxSizeLabel: '≤ 300 KB đề xuất (tối đa 5 MB)',
    formatLabel: 'WebP / JPG / PNG',
    noteVi: 'Ảnh đầu tiên làm Ảnh Đại Diện trên card; nên dùng nền sáng sạch đồng nhất toàn gian hàng.',
  },
  categoryCover: {
    key: 'categoryCover',
    labelVi: 'Ảnh bìa Danh mục',
    recommendedSize: '1200 × 675 px',
    aspectRatioLabel: '16:9 (Ngang)',
    targetRatio: 16 / 9,
    minWidth: 800,
    minHeight: 450,
    maxSizeLabel: '≤ 300 KB đề xuất (tối đa 5 MB)',
    formatLabel: 'WebP / JPG',
    noteVi: 'Hiển thị trên trang danh mục và thẻ chia sẻ mạng xã hội.',
  },
  blogCover: {
    key: 'blogCover',
    labelVi: 'Ảnh bìa Bài viết & OG Share',
    recommendedSize: '1600 × 900 px',
    aspectRatioLabel: '16:9 (Ngang chuẩn SEO/OG)',
    targetRatio: 16 / 9,
    minWidth: 1200,
    minHeight: 675,
    maxSizeLabel: '≤ 350 KB đề xuất (tối đa 5 MB)',
    formatLabel: 'WebP / JPG',
    noteVi: 'Hiển thị sắc nét trên Google Discover, Facebook, Pinterest và đầu bài viết.',
  },
  blogInline: {
    key: 'blogInline',
    labelVi: 'Ảnh minh họa trong bài viết',
    recommendedSize: '1200 × 750 px',
    aspectRatioLabel: '16:10 hoặc 4:3',
    targetRatio: 16 / 10,
    minWidth: 800,
    minHeight: 500,
    maxSizeLabel: '≤ 300 KB đề xuất (tối đa 5 MB)',
    formatLabel: 'WebP / JPG',
    noteVi: 'Ảnh ngang rõ nét để đọc thoải mái trên cả điện thoại lẫn máy tính.',
  },
  homeBanner: {
    key: 'homeBanner',
    labelVi: 'Banner mục Trang chủ (Wholesale / New Arrival / Our Story)',
    recommendedSize: '1600 × 1000 px',
    aspectRatioLabel: '16:10 (Ngang)',
    targetRatio: 16 / 10,
    minWidth: 1200,
    minHeight: 750,
    maxSizeLabel: '≤ 400 KB đề xuất (tối đa 5 MB)',
    formatLabel: 'WebP / JPG',
    noteVi: 'Dùng ảnh ngang độ phân giải cao để không bị vỡ hạt trên màn hình lớn.',
  },
  popularCollection: {
    key: 'popularCollection',
    labelVi: 'Thẻ Danh mục Nổi bật Trang chủ',
    recommendedSize: '1000 × 750 px',
    aspectRatioLabel: '4:3 (Ngang)',
    targetRatio: 4 / 3,
    minWidth: 800,
    minHeight: 600,
    maxSizeLabel: '≤ 300 KB đề xuất (tối đa 5 MB)',
    formatLabel: 'WebP / JPG',
    noteVi: 'Ảnh có ánh sáng tốt, sản phẩm nằm giữa khung để không bị chữ đè ở mép dưới.',
  },
  testimonialPortrait: {
    key: 'testimonialPortrait',
    labelVi: 'Ảnh chân dung / Salon đánh giá',
    recommendedSize: '800 × 500 px (hoặc 800 × 800 px)',
    aspectRatioLabel: '16:10 hoặc 1:1',
    targetRatio: 16 / 10,
    minWidth: 600,
    minHeight: 400,
    maxSizeLabel: '≤ 250 KB đề xuất (tối đa 5 MB)',
    formatLabel: 'WebP / JPG',
    noteVi: 'Ưu tiên ảnh chân dung nghệ nhân nối mi hoặc góc tiệm sáng rõ.',
  },
};

export interface ImageInspectionResult {
  width: number;
  height: number;
  warningVi: string | null;
}

/**
 * Inspects an image File's natural pixel dimensions on the client and compares
 * against the target slot spec to warn staff before/during upload.
 */
export async function inspectImageFileAgainstSpec(
  file: File,
  specKey: ImageSlotKey,
): Promise<ImageInspectionResult | null> {
  if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
    return null;
  }
  const spec = ADMIN_IMAGE_SPECS[specKey];
  const dims = await new Promise<{ width: number; height: number } | null>(
    (resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const result = { width: img.naturalWidth, height: img.naturalHeight };
        URL.revokeObjectURL(url);
        resolve(result);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    },
  );

  if (!dims || dims.width === 0 || dims.height === 0) return null;

  const warnings: string[] = [];
  if (dims.width < spec.minWidth || dims.height < spec.minHeight) {
    warnings.push(
      `kích thước ${dims.width}×${dims.height}px hơi nhỏ so với chuẩn ${spec.recommendedSize}`,
    );
  }
  const actualRatio = dims.width / dims.height;
  // Allow generous tolerance for square/4:5 product photos, stricter for wide banners
  const maxRatioDelta = specKey === 'productGallery' ? 0.5 : 0.45;
  if (Math.abs(actualRatio - spec.targetRatio) / spec.targetRatio > maxRatioDelta) {
    warnings.push(`tỷ lệ khung chưa khớp chuẩn ${spec.aspectRatioLabel}`);
  }

  return {
    width: dims.width,
    height: dims.height,
    warningVi:
      warnings.length > 0
        ? `Lưu ý ảnh "${file.name}" (${dims.width}×${dims.height}px): ${warnings.join('; ')}. Nên dùng chuẩn ${spec.recommendedSize}.`
        : null,
  };
}
