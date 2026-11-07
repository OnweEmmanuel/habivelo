/**
 * The plans as customers see them. Limits mirror apps/api/app/Support/PlanLimits.php;
 * change both together.
 */
export type PlanKey = 'free' | 'pro' | 'portfolio';

export interface PlanTier {
  key: PlanKey;
  name: string;
  tagline: string;
  /** Paid plans can't be bought yet. */
  comingSoon: boolean;
  highlights: string[];
}

export const PLAN_TIERS: PlanTier[] = [
  {
    key: 'free',
    name: 'Free',
    tagline: 'For your first property',
    comingSoon: false,
    highlights: [
      '1 property',
      'Up to 3 tenants and 3 active agreements',
      'Rent ledger, dashboard and repair links',
      'Automatic email reminders',
    ],
  },
  {
    key: 'pro',
    name: 'Pro',
    tagline: 'For a growing portfolio',
    comingSoon: true,
    highlights: [
      'Up to 5 properties',
      'Unlimited tenants and agreements',
      'WhatsApp reminders as well as email',
      'Import tenants from a spreadsheet',
      'Everything in Free',
    ],
  },
  {
    key: 'portfolio',
    name: 'Portfolio',
    tagline: 'For landlords and managers at scale',
    comingSoon: true,
    highlights: [
      'Unlimited properties, tenants and agreements',
      'Team members',
      'Exports and reports',
      'Your branding on tenant emails',
      'Everything in Pro',
    ],
  },
];

export function planTier(key: string | null | undefined): PlanTier {
  return PLAN_TIERS.find((tier) => tier.key === key) ?? PLAN_TIERS[0];
}
