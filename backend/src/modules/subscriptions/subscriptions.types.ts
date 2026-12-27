export type SubscriptionBillingCycle =
  | "MONTHLY"
  | "BIMONTHLY"
  | "QUARTERLY"
  | "SEMIANNUAL"
  | "ANNUAL";

export type SubscriptionStatus =
  | "ACTIVE"
  | "PAUSED"
  | "CANCELED";

export interface CreateSubscriptionDTO {
  accountId?: string;
  cardId?: string;
  categoryId?: string | null;
  name: string;
  description?: string | null;
  amount: number;
  billingCycle: SubscriptionBillingCycle;
  nextBillingDate: Date;
  color?: string;
  icon?: string;
}

export interface UpdateSubscriptionDTO extends CreateSubscriptionDTO {
  status: SubscriptionStatus;
}
