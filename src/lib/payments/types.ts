import type { CloudflareWorkerEnv } from '../env';
import type { AdminOrder } from '../repositories/types';

export type PaymentGatewayProvider = 'paypal' | 'stripe' | 'onepay';
export type OrderPaymentProvider = PaymentGatewayProvider | 'inquiry' | 'mock';

export interface GatewayPublicStatus {
  provider: PaymentGatewayProvider;
  enabled: boolean;
  configured: boolean;
  ready: boolean;
  mode: 'disabled' | 'sandbox' | 'live' | 'unconfigured';
  settlementCurrency: 'USD' | 'VND';
  usdToVndRate?: number;
  guestCardSupported?: boolean;
}

export interface GatewayCheckoutSession {
  provider: PaymentGatewayProvider;
  gatewayOrderRef: string;
  redirectUrl: string;
  settlementCurrency: 'USD' | 'VND';
  settlementAmountMinor: number;
  settlementFxRate: number;
}

export interface GatewayCreateCheckoutContext {
  env: CloudflareWorkerEnv;
  order: AdminOrder;
  siteOrigin: string;
  clientIp?: string;
  usdToVndRateOverride?: number | null;
}

export interface PaymentGatewayAdapter {
  readonly provider: PaymentGatewayProvider;
  isEnabled(env: CloudflareWorkerEnv): boolean;
  isConfigured(env: CloudflareWorkerEnv): boolean;
  getPublicStatus(
    env: CloudflareWorkerEnv,
    opts?: { usdToVndRateOverride?: number | null },
  ): GatewayPublicStatus;
  createHostedCheckout(
    ctx: GatewayCreateCheckoutContext,
  ): Promise<GatewayCheckoutSession>;
}

export interface PaymentsConfigSnapshot {
  paypal: GatewayPublicStatus;
  stripe: GatewayPublicStatus;
  onepay: GatewayPublicStatus;
  inquiryFallback: {
    enabled: boolean;
  };
  resend: {
    configured: boolean;
    mode: 'resend' | 'local_preview';
  };
  anyOnlineGatewayEnabled: boolean;
  localSimulatorAllowed: boolean;
  chargedCurrency: 'USD';
}
