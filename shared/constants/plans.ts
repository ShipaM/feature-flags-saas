// Monthly limits of flag READ requests. Writes and admin operations are never counted
export const PLANS = {
  free: { label: "Free", monthlyReads: 100_000 },
  pro: { label: "Pro", monthlyReads: 5_000_000 },
} as const;

export type Plan = keyof typeof PLANS;

// Share of the limit at which the owner sees an early warning
export const USAGE_WARNING_RATIO = 0.8;
