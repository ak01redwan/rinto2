/**
 * Rinto Pricing & 70/30 Split Engine
 * Pure functions — zero floating point drift, strictly integer YER math.
 */

import type { FulfillmentType, Motorcycle, PricingMode } from './types';

export const PILOT_HOURLY_BENCHMARK_YER = 1000;
export const FIELD_DELIVERY_FEE_YER = 1500;
export const OWNER_SHARE_RATIO = 0.7;
export const PLATFORM_SHARE_RATIO = 0.3;

export interface PriceQuote {
  pricing_mode: PricingMode;
  units: number;
  unit_rate: number;
  rental_subtotal: number;
  delivery_fee_amount: number; // Strictly isolated from rental revenue
  deposit_amount: number; // Refundable cash liability, never revenue
  total_payable_now: number; // Rental + delivery + cash deposit collected at handover
  owner_share_amount: number; // 70% if partner bike, 0 if platform-owned
  platform_share_amount: number; // 30% if partner bike, 100% if platform-owned
}

export function calculateRentalQuote(params: {
  motorcycle: Pick<
    Motorcycle,
    'owner_id' | 'hourly_rate' | 'km_rate' | 'deposit_required'
  >;
  pricing_mode: PricingMode;
  units: number;
  fulfillment_type: FulfillmentType;
}): PriceQuote {
  const safeUnits = Math.max(1, Math.round(params.units));
  const unit_rate =
    params.pricing_mode === 'hourly'
      ? params.motorcycle.hourly_rate
      : params.motorcycle.km_rate;

  const rental_subtotal = Math.round(unit_rate * safeUnits);
  const delivery_fee_amount =
    params.fulfillment_type === 'field_delivery' ? FIELD_DELIVERY_FEE_YER : 0;
  const deposit_amount = Math.round(params.motorcycle.deposit_required);

  const isPartnerBike = params.motorcycle.owner_id !== null;
  const owner_share_amount = isPartnerBike
    ? Math.round(rental_subtotal * OWNER_SHARE_RATIO)
    : 0;
  const platform_share_amount = rental_subtotal - owner_share_amount;

  return {
    pricing_mode: params.pricing_mode,
    units: safeUnits,
    unit_rate,
    rental_subtotal,
    delivery_fee_amount,
    deposit_amount,
    total_payable_now: rental_subtotal + delivery_fee_amount + deposit_amount,
    owner_share_amount,
    platform_share_amount,
  };
}
