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

export interface Subscription {
  id: string;
  workspaceId: string;
  accountId: string | null;
  cardId: string | null;
  categoryId: string | null;
  name: string;
  description: string | null;
  amount: string;
  billingCycle: SubscriptionBillingCycle;
  nextBillingDate: string;
  /** O dia escolhido. A data pode cair antes dele nos meses mais curtos. */
  billingDay?: number | null;
  status: SubscriptionStatus;
  color: string | null;
  icon: string | null;
  createdAt: string;
  updatedAt: string;
  account?: {
    id: string;
    name: string;
    institution: string | null;
  } | null;
  card?: {
    id: string;
    name: string;
    brand: string;
    institution: string | null;
  } | null;
  category?: {
    id: string;
    name: string;
    color: string | null;
    icon: string | null;
  } | null;
}

export interface CreateSubscriptionRequest {
  accountId?: string;
  cardId?: string;
  categoryId?: string;
  name: string;
  description?: string;
  amount: number;
  billingCycle: SubscriptionBillingCycle;
  nextBillingDate: string;
  color?: string;
  icon?: string;
}

export interface UpdateSubscriptionRequest extends CreateSubscriptionRequest {
  status: SubscriptionStatus;
}
