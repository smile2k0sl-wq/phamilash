import QRCode from 'qrcode';

export interface QrSvgOptions {
  dark?: string;
  light?: string;
  margin?: number;
}

export function buildTrackOrderUrl(
  origin: string,
  orderNumber: string,
  email: string,
): string {
  const baseOrigin = origin.replace(/\/+$/, '');
  return `${baseOrigin}/pages/track-order?order=${encodeURIComponent(orderNumber)}&email=${encodeURIComponent(email)}`;
}

export async function generateQrSvgMarkup(
  url: string,
  options?: QrSvgOptions,
): Promise<string> {
  return QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: options?.margin ?? 1,
    color: {
      dark: options?.dark ?? '#22201F',
      light: options?.light ?? '#FFFFFF',
    },
  });
}
