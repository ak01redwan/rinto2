/**
 * Rinto Double-Entry Isolated Ledger & 20% Misuse Risk Cap Guardrail
 * Invariant #4: Never mix owned fleet revenue, 70/30 partner split, security deposits, and delivery budget.
 * Invariant #5: Alert at 15% Amber and 20% Red for (unrecovered_misuse_cost / total_rental_revenue).
 */

import { OWNER_SHARE_RATIO } from './pricing';
import type {
  FaultClassification,
  LedgerAccount,
  LedgerAccountType,
  LedgerEntry,
  RiskMetrics,
  WorkshopTicket,
} from './types';

export const MISUSE_WARNING_THRESHOLD_PERCENT = 15;
export const MISUSE_CRITICAL_THRESHOLD_PERCENT = 20;

export function findAccountByType(
  accounts: LedgerAccount[],
  account_type: LedgerAccountType
): LedgerAccount {
  const found = accounts.find((a) => a.account_type === account_type);
  if (!found) {
    throw new Error(`Missing required ledger account: ${account_type}`);
  }
  return found;
}

export function postDoubleEntry(params: {
  accounts: LedgerAccount[];
  entries: LedgerEntry[];
  debit_type: LedgerAccountType;
  credit_type: LedgerAccountType;
  amount: number;
  reference_type: LedgerEntry['reference_type'];
  reference_id: string;
  description_ar: string;
  description_en: string;
  created_at: string;
}): { accounts: LedgerAccount[]; entries: LedgerEntry[] } {
  if (params.amount <= 0) {
    return { accounts: params.accounts, entries: params.entries };
  }

  const debitAccount = findAccountByType(params.accounts, params.debit_type);
  const creditAccount = findAccountByType(params.accounts, params.credit_type);

  const updatedAccounts = params.accounts.map((acc) => {
    if (acc.id === debitAccount.id) {
      return { ...acc, balance: acc.balance - params.amount };
    }
    if (acc.id === creditAccount.id) {
      return { ...acc, balance: acc.balance + params.amount };
    }
    return acc;
  });

  const newEntry: LedgerEntry = {
    id: `led_${params.entries.length + 1}_${Date.now().toString(36)}`,
    debit_account_id: debitAccount.id,
    credit_account_id: creditAccount.id,
    amount: params.amount,
    reference_type: params.reference_type,
    reference_id: params.reference_id,
    description_ar: params.description_ar,
    description_en: params.description_en,
    created_at: params.created_at,
  };

  return {
    accounts: updatedAccounts,
    entries: [newEntry, ...params.entries],
  };
}

/**
 * Settles a completed rental across strictly isolated accounts:
 * - Owned fleet bike -> 100% credited to owned_fleet_revenue
 * - Partner bike -> 70% credited to owner_payable, 30% to platform_commission
 * - Delivery fee (if any) -> strictly credited to delivery_budget
 */
export function settleTripLedger(params: {
  accounts: LedgerAccount[];
  entries: LedgerEntry[];
  booking_id: string;
  is_partner_bike: boolean;
  rental_amount: number;
  delivery_fee_amount: number;
  created_at: string;
}): { accounts: LedgerAccount[]; entries: LedgerEntry[] } {
  let state = { accounts: params.accounts, entries: params.entries };

  if (params.is_partner_bike) {
    const ownerShare = Math.round(params.rental_amount * OWNER_SHARE_RATIO);
    const platformShare = params.rental_amount - ownerShare;

    state = postDoubleEntry({
      ...state,
      debit_type: 'cash_clearing',
      credit_type: 'owner_payable',
      amount: ownerShare,
      reference_type: 'owner_split',
      reference_id: params.booking_id,
      description_ar: `حصة المالك (70%) للرحلة ${params.booking_id}`,
      description_en: `Partner owner share (70%) for booking ${params.booking_id}`,
      created_at: params.created_at,
    });

    state = postDoubleEntry({
      ...state,
      debit_type: 'cash_clearing',
      credit_type: 'platform_commission',
      amount: platformShare,
      reference_type: 'owner_split',
      reference_id: params.booking_id,
      description_ar: `عمولة منصة رينتو (30%) للرحلة ${params.booking_id}`,
      description_en: `Rinto platform commission (30%) for booking ${params.booking_id}`,
      created_at: params.created_at,
    });
  } else {
    state = postDoubleEntry({
      ...state,
      debit_type: 'cash_clearing',
      credit_type: 'owned_fleet_revenue',
      amount: params.rental_amount,
      reference_type: 'rental_settlement',
      reference_id: params.booking_id,
      description_ar: `إيراد أسطول المنصة للرحلة ${params.booking_id}`,
      description_en: `Owned fleet rental revenue for booking ${params.booking_id}`,
      created_at: params.created_at,
    });
  }

  if (params.delivery_fee_amount > 0) {
    state = postDoubleEntry({
      ...state,
      debit_type: 'cash_clearing',
      credit_type: 'delivery_budget',
      amount: params.delivery_fee_amount,
      reference_type: 'delivery_fee',
      reference_id: params.booking_id,
      description_ar: `رسوم التوصيل الميداني (ميزانية معزولة) — ${params.booking_id}`,
      description_en: `Field delivery fee (isolated budget) — ${params.booking_id}`,
      created_at: params.created_at,
    });
  }

  return state;
}

/**
 * Workshop Fault Classification Financial Settlement:
 * - normal_wear: Renter pays 0; full deposit refunded; zero misuse liability.
 * - misuse: Renter pays 100%; deducted from held cash deposit; excess escalated to guarantor.
 */
export function evaluateWorkshopFaultLiability(params: {
  classification: FaultClassification;
  repair_cost: number;
  held_deposit_amount: number;
  guarantor_recovered_amount?: number;
}): {
  deposit_deducted: number;
  deposit_refunded: number;
  guarantor_balance_due: number;
  unrecovered_cost: number;
} {
  const repair = Math.max(0, Math.round(params.repair_cost));
  const deposit = Math.max(0, Math.round(params.held_deposit_amount));

  if (params.classification === 'normal_wear') {
    return {
      deposit_deducted: 0,
      deposit_refunded: deposit,
      guarantor_balance_due: 0,
      unrecovered_cost: 0,
    };
  }

  const deposit_deducted = Math.min(deposit, repair);
  const deposit_refunded = deposit - deposit_deducted;
  const excess = Math.max(0, repair - deposit_deducted);
  const recoveredFromGuarantor = Math.min(
    excess,
    Math.max(0, Math.round(params.guarantor_recovered_amount ?? 0))
  );
  const unrecovered_cost = excess - recoveredFromGuarantor;

  return {
    deposit_deducted,
    deposit_refunded,
    guarantor_balance_due: excess,
    unrecovered_cost,
  };
}

/**
 * Invariant #5: 20% Misuse Risk Cap
 * Ratio = (unrecovered_misuse_repair_costs / total_rental_revenue) * 100
 * - < 15% => safe
 * - >= 15% and < 20% => warning_15 (Amber)
 * - >= 20% => critical_20 (Red)
 */
export function calculateMisuseRiskMetrics(
  accounts: LedgerAccount[],
  workshopTickets: WorkshopTicket[]
): RiskMetrics {
  const ownedRevenue = findAccountByType(
    accounts,
    'owned_fleet_revenue'
  ).balance;
  const platformCommission = findAccountByType(
    accounts,
    'platform_commission'
  ).balance;
  const ownerPayable = findAccountByType(accounts, 'owner_payable').balance;

  // Total rental revenue strictly excludes security deposits and delivery budget
  const total_rental_revenue = Math.max(
    0,
    ownedRevenue + platformCommission + ownerPayable
  );

  const unrecovered_misuse_cost = workshopTickets
    .filter((t) => t.classification === 'misuse')
    .reduce((sum, t) => sum + Math.max(0, t.unrecovered_cost), 0);

  const rawRatio =
    total_rental_revenue > 0
      ? (unrecovered_misuse_cost / total_rental_revenue) * 100
      : 0;
  const misuse_ratio_percent = Number(rawRatio.toFixed(1));

  let status: RiskMetrics['status'] = 'safe';
  if (misuse_ratio_percent >= MISUSE_CRITICAL_THRESHOLD_PERCENT) {
    status = 'critical_20';
  } else if (misuse_ratio_percent >= MISUSE_WARNING_THRESHOLD_PERCENT) {
    status = 'warning_15';
  }

  return {
    total_rental_revenue,
    unrecovered_misuse_cost,
    misuse_ratio_percent,
    status,
  };
}
