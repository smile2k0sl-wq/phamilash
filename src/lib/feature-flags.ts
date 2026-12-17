export interface FeatureFlags {
  enableCrossBrandBar: boolean;
  enableWelcomePopup: boolean;
  enableLoyaltyWidget: boolean;
  enableChatWidget: boolean;
  enableBnplBadge: boolean;
  enableLocalPickup: boolean;
  enableTrainingMenu: boolean;
  enableDigitalTryOn: boolean;
}

/**
 * Default feature flags for Phase 1 Prototype (all reference features enabled
 * so the project owner can evaluate and decide what to keep or disable in Phase 2).
 */
export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  enableCrossBrandBar: false,
  enableWelcomePopup: true,
  enableLoyaltyWidget: true,
  enableChatWidget: true,
  enableBnplBadge: true,
  enableLocalPickup: false,
  enableTrainingMenu: true,
  enableDigitalTryOn: false,
};

export function resolveFeatureFlags(
  overrides?: Partial<FeatureFlags> | null,
): FeatureFlags {
  if (!overrides) {
    return { ...DEFAULT_FEATURE_FLAGS };
  }
  return {
    ...DEFAULT_FEATURE_FLAGS,
    ...overrides,
  };
}
