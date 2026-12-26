import { PaymentType } from '../constants/statusEnums';

export const DEFAULT_LIBRARY_RATES = [400, 400, 400, 400, 800, 800, 800, 800, 1200, 1200, 1200, 1200];
export const DEFAULT_SEAT_RATES = [200, 200, 200, 200, 350, 350, 350, 350, 500, 500, 500, 500];
export const DEFAULT_LOCKER_RATES = [100, 100, 100, 100, 150, 150, 150, 150, 200, 200, 200, 200];

export interface RevenueBreakdown {
  membershipRevenue: number;
  seatRevenue: number;
  lockerRevenue: number;
}

export interface SlotFeeBreakdown {
  libraryCharge: number;
  seatCharge: number;
  lockerCharge: number;
  subtotal: number;
}

export function parseTimeHour(tStr?: string): number {
  if (!tStr) return 0;
  const str = tStr.trim().toUpperCase();
  const isPM = str.includes('PM');
  const isAM = str.includes('AM');
  const clean = str.replace(/(AM|PM)/g, '').trim();
  const parts = clean.split(':').map(Number);
  let h = parts[0] || 0;
  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;
  return h;
}

export function getSlotHours(fromTime?: string, toTime?: string, defaultHours = 12): number {
  if (!fromTime || !toTime) return defaultHours;
  const f = parseTimeHour(fromTime);
  const t = parseTimeHour(toTime);
  const effT = t > f ? t : 24;
  return Math.max(1, effT - f);
}

/**
 * Computes gross fee components independently from PaymentMaster and optional custom item rates.
 * Inactive services (hasSeat=false / hasLocker=false) always evaluate to 0.
 */
export function computeSlotFeeComponents(
  paymentMaster: any,
  hours: number,
  months: number,
  hasSeat: boolean = false,
  hasLocker: boolean = false,
  customSeatPrice?: number,
  customLockerPrice?: number
): SlotFeeBreakdown {
  const effHours = Math.max(1, Math.min(12, Math.round(Number(hours) || 12)));
  const idx = effHours - 1;
  const effMonths = Number.isFinite(months) && months > 0 ? months : 1;

  const libRates =
    Array.isArray(paymentMaster?.libraryHourlyRates) && paymentMaster.libraryHourlyRates.length === 12
      ? paymentMaster.libraryHourlyRates
      : DEFAULT_LIBRARY_RATES;
  const libMonthlyRate = libRates[idx] ?? paymentMaster?.monthlyFee ?? 1200;

  let seatMonthlyRate = 0;
  if (hasSeat && paymentMaster?.featureFlags?.enableReservedSeats !== false) {
    const seatRates =
      Array.isArray(paymentMaster?.seatHourlyRates) && paymentMaster.seatHourlyRates.length === 12
        ? paymentMaster.seatHourlyRates
        : DEFAULT_SEAT_RATES;
    seatMonthlyRate =
      customSeatPrice !== undefined && customSeatPrice !== null
        ? Number(customSeatPrice) || 0
        : seatRates[idx] ?? paymentMaster?.seatMonthlyFee ?? 500;
  }

  let lockerMonthlyRate = 0;
  if (hasLocker && paymentMaster?.featureFlags?.enableLockers !== false) {
    const lockerRates =
      Array.isArray(paymentMaster?.lockerHourlyRates) && paymentMaster.lockerHourlyRates.length === 12
        ? paymentMaster.lockerHourlyRates
        : DEFAULT_LOCKER_RATES;
    lockerMonthlyRate =
      customLockerPrice !== undefined && customLockerPrice !== null
        ? Number(customLockerPrice) || 0
        : lockerRates[idx] ?? paymentMaster?.lockerMonthlyFee ?? 200;
  }

  const libraryCharge = Math.max(0, Math.round(libMonthlyRate * effMonths));
  const seatCharge = Math.max(0, Math.round(seatMonthlyRate * effMonths));
  const lockerCharge = Math.max(0, Math.round(lockerMonthlyRate * effMonths));

  return {
    libraryCharge,
    seatCharge,
    lockerCharge,
    subtotal: libraryCharge + seatCharge + lockerCharge,
  };
}

/**
 * Allocates net collected amount across independent revenue categories using largest-remainder
 * proportional rounding so active categories remain proportional after discounts/adjustments,
 * inactive (zero-charge) categories stay 0, and components always sum strictly to netAmount.
 */
export function allocateNetRevenue(
  netAmount: number,
  libraryCharge: number,
  seatCharge: number,
  lockerCharge: number,
  fallbackCategory: 'membership' | 'seat' | 'locker' = 'membership'
): RevenueBreakdown {
  const total = Math.max(0, Math.round(Number(netAmount) || 0));
  if (total === 0) {
    return { membershipRevenue: 0, seatRevenue: 0, lockerRevenue: 0 };
  }

  const lib = Math.max(0, Number(libraryCharge) || 0);
  const seat = Math.max(0, Number(seatCharge) || 0);
  const locker = Math.max(0, Number(lockerCharge) || 0);
  const grossSum = lib + seat + locker;

  if (grossSum <= 0) {
    if (fallbackCategory === 'seat') return { membershipRevenue: 0, seatRevenue: total, lockerRevenue: 0 };
    if (fallbackCategory === 'locker') return { membershipRevenue: 0, seatRevenue: 0, lockerRevenue: total };
    return { membershipRevenue: total, seatRevenue: 0, lockerRevenue: 0 };
  }

  const roundedLib = Math.round(lib);
  const roundedSeat = Math.round(seat);
  const roundedLocker = Math.round(locker);
  if (roundedLib + roundedSeat + roundedLocker === total) {
    return {
      membershipRevenue: roundedLib,
      seatRevenue: roundedSeat,
      lockerRevenue: roundedLocker,
    };
  }

  const entries: Array<{ key: keyof RevenueBreakdown; weight: number; raw: number; floorVal: number; frac: number }> = [
    { key: 'membershipRevenue', weight: lib, raw: 0, floorVal: 0, frac: 0 },
    { key: 'seatRevenue', weight: seat, raw: 0, floorVal: 0, frac: 0 },
    { key: 'lockerRevenue', weight: locker, raw: 0, floorVal: 0, frac: 0 },
  ];

  let floorSum = 0;
  for (const entry of entries) {
    if (entry.weight > 0) {
      entry.raw = (total * entry.weight) / grossSum;
      entry.floorVal = Math.floor(entry.raw);
      entry.frac = entry.raw - entry.floorVal;
      floorSum += entry.floorVal;
    }
  }

  let remainder = total - floorSum;
  const activeSorted = entries
    .filter((e) => e.weight > 0)
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < activeSorted.length && remainder > 0; i++) {
    activeSorted[i].floorVal += 1;
    remainder -= 1;
  }

  return {
    membershipRevenue: entries[0].floorVal,
    seatRevenue: entries[1].floorVal,
    lockerRevenue: entries[2].floorVal,
  };
}

/**
 * Resolves categorized revenue for any Payment record (persisted breakdown or legacy records).
 * Distinguishes bundled enrollments/extensions from standalone seat or locker add-on rentals.
 */
export function resolvePaymentRevenueBreakdown(payment: any, paymentMaster: any): RevenueBreakdown {
  const amt = Math.max(0, Math.round(Number(payment?.amount) || 0));
  if (amt === 0) {
    return { membershipRevenue: 0, seatRevenue: 0, lockerRevenue: 0 };
  }

  const hasStoredBreakdown =
    typeof payment?.libraryFee === 'number' ||
    typeof payment?.seatFee === 'number' ||
    typeof payment?.lockerFee === 'number';

  if (hasStoredBreakdown) {
    return allocateNetRevenue(
      amt,
      Number(payment?.libraryFee) || 0,
      Number(payment?.seatFee) || 0,
      Number(payment?.lockerFee) || 0,
      payment?.paymentType === PaymentType.SEAT
        ? 'seat'
        : payment?.paymentType === PaymentType.LOCKER
          ? 'locker'
          : 'membership'
    );
  }

  const pType = String(payment?.paymentType || '').toUpperCase();
  const idempKey = String(payment?.idempotencyKey || '');
  const isEnrollmentOrExtension =
    idempKey.startsWith('ENROLL-') || idempKey.startsWith('extension_');

  const hasSeat = !!(payment?.targetSeatId || payment?.hasSeat || (isEnrollmentOrExtension && pType === PaymentType.SEAT));
  const hasLocker = !!(payment?.targetLockerId || payment?.hasLocker || (isEnrollmentOrExtension && pType === PaymentType.LOCKER));

  const seatPrice = (payment?.targetSeatId as any)?.priceMonthly;
  const lockerPrice = (payment?.targetLockerId as any)?.priceMonthly;
  const hours =
    typeof payment?.hours === 'number' && payment.hours > 0
      ? payment.hours
      : getSlotHours(payment?.fromTime, payment?.toTime, 12);
  const months =
    typeof payment?.months === 'number' && payment.months > 0 ? payment.months : 1;

  const expectedFees = computeSlotFeeComponents(
    paymentMaster,
    hours,
    months,
    hasSeat,
    hasLocker,
    seatPrice,
    lockerPrice
  );

  if (pType === PaymentType.FEES || pType === 'MEMBERSHIP') {
    if (isEnrollmentOrExtension && (hasSeat || hasLocker)) {
      return allocateNetRevenue(amt, expectedFees.libraryCharge, expectedFees.seatCharge, expectedFees.lockerCharge, 'membership');
    }
    return { membershipRevenue: amt, seatRevenue: 0, lockerRevenue: 0 };
  }

  if (pType === PaymentType.SEAT) {
    const bundledSeatFees = hasSeat
      ? expectedFees
      : computeSlotFeeComponents(paymentMaster, hours, months, true, hasLocker, seatPrice, lockerPrice);

    if (isEnrollmentOrExtension) {
      return allocateNetRevenue(
        amt,
        bundledSeatFees.libraryCharge,
        bundledSeatFees.seatCharge,
        hasLocker ? bundledSeatFees.lockerCharge : 0,
        'membership'
      );
    }

    // Distinguish legacy student plan renewals mis-tagged as SEAT from standalone seat rentals
    const standaloneSeatTotal = bundledSeatFees.seatCharge;
    const bundledTotal = bundledSeatFees.libraryCharge + bundledSeatFees.seatCharge;
    if (
      bundledSeatFees.libraryCharge > 0 &&
      amt > standaloneSeatTotal &&
      Math.abs(amt - bundledTotal) < Math.abs(amt - standaloneSeatTotal)
    ) {
      return allocateNetRevenue(
        amt,
        bundledSeatFees.libraryCharge,
        bundledSeatFees.seatCharge,
        hasLocker ? bundledSeatFees.lockerCharge : 0,
        'membership'
      );
    }

    return { membershipRevenue: 0, seatRevenue: amt, lockerRevenue: 0 };
  }

  if (pType === PaymentType.LOCKER) {
    const bundledLockerFees = hasLocker
      ? expectedFees
      : computeSlotFeeComponents(paymentMaster, hours, months, hasSeat, true, seatPrice, lockerPrice);

    if (isEnrollmentOrExtension) {
      return allocateNetRevenue(
        amt,
        bundledLockerFees.libraryCharge,
        hasSeat ? bundledLockerFees.seatCharge : 0,
        bundledLockerFees.lockerCharge,
        'membership'
      );
    }

    // Distinguish legacy student plan renewals mis-tagged as LOCKER from standalone locker rentals
    const standaloneLockerTotal = bundledLockerFees.lockerCharge;
    const bundledTotal = bundledLockerFees.libraryCharge + bundledLockerFees.lockerCharge;
    if (
      bundledLockerFees.libraryCharge > 0 &&
      amt > standaloneLockerTotal &&
      Math.abs(amt - bundledTotal) < Math.abs(amt - standaloneLockerTotal)
    ) {
      return allocateNetRevenue(
        amt,
        bundledLockerFees.libraryCharge,
        hasSeat ? bundledLockerFees.seatCharge : 0,
        bundledLockerFees.lockerCharge,
        'membership'
      );
    }

    return { membershipRevenue: 0, seatRevenue: 0, lockerRevenue: amt };
  }

  // COMBINED / PLAN / other bundled records
  return allocateNetRevenue(
    amt,
    expectedFees.libraryCharge,
    hasSeat ? expectedFees.seatCharge : 0,
    hasLocker ? expectedFees.lockerCharge : 0,
    'membership'
  );
}
