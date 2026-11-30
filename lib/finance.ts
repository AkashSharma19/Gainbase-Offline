/**
 * XIRR (Extended Internal Rate of Return) calculation using Newton-Raphson method.
 */

interface CashFlow {
  amount: number;
  date: Date;
}

export function calculateXIRR(cashFlows: CashFlow[]): number {
  if (!cashFlows || cashFlows.length < 2) return 0;

  // Filter out zero amount flows and validate dates
  const validFlows = cashFlows
    .filter(
      (cf) =>
        typeof cf.amount === 'number' &&
        !isNaN(cf.amount) &&
        Math.abs(cf.amount) > 1e-6 &&
        cf.date instanceof Date &&
        !isNaN(cf.date.getTime()),
    )
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  if (validFlows.length < 2) return 0;

  const firstDate = validFlows[0].date.getTime();
  const lastDate = validFlows[validFlows.length - 1].date.getTime();
  const totalDays = (lastDate - firstDate) / (1000 * 60 * 60 * 24);

  // Check if there is at least one negative and at least one positive cash flow
  let hasPositive = false;
  let hasNegative = false;
  let totalInvested = 0;
  let totalReturned = 0;

  for (const cf of validFlows) {
    if (cf.amount > 0) {
      hasPositive = true;
      totalReturned += cf.amount;
    } else if (cf.amount < 0) {
      hasNegative = true;
      totalInvested += Math.abs(cf.amount);
    }
  }

  // If all outflows or all inflows, return simple return
  if (!hasPositive || !hasNegative) {
    if (totalInvested > 0) {
      return ((totalReturned - totalInvested) / totalInvested) * 100;
    }
    return 0;
  }

  // If all cash flows occurred within less than 30 days, annualizing returns leads to extreme volatility. Return simple return.
  if (totalDays < 30) {
    return totalInvested > 0
      ? ((totalReturned - totalInvested) / totalInvested) * 100
      : 0;
  }

  const times = validFlows.map(
    (cf) =>
      (cf.date.getTime() - firstDate) / (1000 * 60 * 60 * 24 * 365),
  );

  // NPV function: sum(cf_i / (1 + r)^t_i)
  const npv = (rate: number): number => {
    if (rate <= -0.9999) return Infinity;
    let sum = 0;
    for (let i = 0; i < validFlows.length; i++) {
      const t = times[i];
      const factor = Math.pow(1 + rate, t);
      sum += validFlows[i].amount / factor;
    }
    return sum;
  };

  // Derivative dNPV / dr = - sum(t_i * cf_i / (1 + r)^(t_i + 1))
  const dNpv = (rate: number): number => {
    if (rate <= -0.9999) return -Infinity;
    let sum = 0;
    for (let i = 0; i < validFlows.length; i++) {
      const t = times[i];
      const factor = Math.pow(1 + rate, t + 1);
      sum -= (t * validFlows[i].amount) / factor;
    }
    return sum;
  };

  // 1. Try Newton-Raphson from multiple starting guesses
  const guesses = [0.1, 0.0, -0.1, 0.25, 0.5, -0.5, 1.0, -0.8];
  const maxIterations = 60;
  const precision = 1e-6;

  for (const guess of guesses) {
    let rate = guess;
    let converged = false;

    for (let i = 0; i < maxIterations; i++) {
      const fVal = npv(rate);
      const dfVal = dNpv(rate);

      if (isNaN(fVal) || isNaN(dfVal) || Math.abs(dfVal) < 1e-10) break;

      const step = fVal / dfVal;
      const nextRate = rate - step;

      if (nextRate <= -0.9999 || nextRate > 5.0) break; // Keep within realistic bounds (-99.99% to +500%)

      if (Math.abs(nextRate - rate) < precision && Math.abs(fVal) < 1.0) {
        rate = nextRate;
        converged = true;
        break;
      }

      rate = nextRate;
    }

    if (
      converged &&
      !isNaN(rate) &&
      isFinite(rate) &&
      rate > -0.9999 &&
      rate <= 5.0
    ) {
      return rate * 100;
    }
  }

  // 2. Fallback: Bisection Method between [-0.99, 5.0]
  let low = -0.99;
  let high = 5.0;
  const fLow = npv(low);
  const fHigh = npv(high);

  if (!isNaN(fLow) && !isNaN(fHigh) && fLow * fHigh <= 0) {
    for (let i = 0; i < 100; i++) {
      const mid = (low + high) / 2;
      const fMid = npv(mid);

      if (Math.abs(fMid) < 1e-4 || (high - low) / 2 < precision) {
        return mid * 100;
      }

      if (fLow * fMid < 0) {
        high = mid;
      } else {
        low = mid;
      }
    }
    return ((low + high) / 2) * 100;
  }

  // 3. Fallback: Simple Return / Annualized return
  if (totalInvested > 0) {
    const simpleReturn = (totalReturned - totalInvested) / totalInvested;
    if (totalDays > 30) {
      const annualized =
        Math.pow(1 + Math.max(-0.99, simpleReturn), 365 / totalDays) - 1;
      if (isFinite(annualized) && Math.abs(annualized) < 5) {
        return annualized * 100;
      }
    }
    return simpleReturn * 100;
  }

  return 0;
}

export function calculateProjection(
  currentVal: number,
  annualReturn: number,
  monthlySIP: number,
  years: number,
  stepUpPercent: number = 0,
  inflationRate: number = 0.06,
  isInflationAdjusted: boolean = false,
) {
  const safeCurrentVal = typeof currentVal === 'number' && isFinite(currentVal) && currentVal > 0 ? currentVal : 0;
  const safeMonthlySIP = typeof monthlySIP === 'number' && isFinite(monthlySIP) && monthlySIP > 0 ? monthlySIP : 0;
  const safeYears = typeof years === 'number' && isFinite(years) && years > 0 ? Math.min(Math.round(years), 50) : 15;
  const safeStepUp = typeof stepUpPercent === 'number' && isFinite(stepUpPercent) ? Math.max(0, Math.min(stepUpPercent, 50)) : 0;
  const safeInflation = typeof inflationRate === 'number' && isFinite(inflationRate) ? inflationRate : 0.06;

  // For long-term multi-year projection, expected annual return is bounded within realistic market ranges (default 12%, max 30%)
  let effectiveReturn = 0.12;
  if (typeof annualReturn === 'number' && isFinite(annualReturn) && !isNaN(annualReturn) && annualReturn > 0) {
    effectiveReturn = Math.min(Math.max(annualReturn, 0.01), 0.30);
  }

  let totalFutureValue = safeCurrentVal;
  let totalInvested = safeCurrentVal;
  let currentMonthlySIP = safeMonthlySIP;

  for (let year = 1; year <= safeYears; year++) {
    // Apply returns and SIP for 12 months
    for (let month = 1; month <= 12; month++) {
      totalFutureValue = totalFutureValue * Math.pow(1 + effectiveReturn, 1 / 12) + currentMonthlySIP;
      totalInvested += currentMonthlySIP;
    }
    // Apply step-up at the end of each year
    currentMonthlySIP = currentMonthlySIP * (1 + safeStepUp / 100);
  }

  const estimatedGains = Math.max(0, totalFutureValue - totalInvested);
  const multiplier = totalInvested > 0 ? Math.max(1, totalFutureValue / totalInvested) : 1;
  
  // Present value discounted by inflation
  const presentValue = totalFutureValue / Math.pow(1 + safeInflation, safeYears);

  // If inflation adjusted mode is ON, we return the discounted future value as the primary value
  const displayValue = isInflationAdjusted ? presentValue : totalFutureValue;

  return {
    totalFutureValue: isFinite(displayValue) ? displayValue : 0,
    totalInvested: isFinite(totalInvested) ? totalInvested : 0,
    estimatedGains: isFinite(estimatedGains) ? (isInflationAdjusted ? Math.max(0, presentValue - totalInvested) : estimatedGains) : 0,
    multiplier: isFinite(multiplier) ? multiplier : 1,
    presentValue: isFinite(presentValue) ? presentValue : 0,
  };
}

export function calculateProjectionSeries(
  currentVal: number,
  annualReturn: number,
  monthlySIP: number,
  years: number,
  stepUpPercent: number = 0,
  inflationRate: number = 0.06,
  isInflationAdjusted: boolean = false,
) {
  const safeCurrentVal = typeof currentVal === 'number' && isFinite(currentVal) && currentVal > 0 ? currentVal : 0;
  const safeMonthlySIP = typeof monthlySIP === 'number' && isFinite(monthlySIP) && monthlySIP > 0 ? monthlySIP : 0;
  const safeYears = typeof years === 'number' && isFinite(years) && years > 0 ? Math.min(Math.round(years), 50) : 15;
  const safeStepUp = typeof stepUpPercent === 'number' && isFinite(stepUpPercent) ? Math.max(0, Math.min(stepUpPercent, 50)) : 0;
  const safeInflation = typeof inflationRate === 'number' && isFinite(inflationRate) ? inflationRate : 0.06;

  let effectiveReturn = 0.12;
  if (typeof annualReturn === 'number' && isFinite(annualReturn) && !isNaN(annualReturn) && annualReturn > 0) {
    effectiveReturn = Math.min(Math.max(annualReturn, 0.01), 0.30);
  }

  const dataPoints = [];
  let totalFutureValue = safeCurrentVal;
  let currentMonthlySIP = safeMonthlySIP;
  let totalInvested = safeCurrentVal;

  dataPoints.push({
    year: 0,
    value: safeCurrentVal,
    label: 'Now',
    totalInvested: safeCurrentVal,
    estimatedGains: 0,
    multiplier: 1,
  });

  for (let year = 1; year <= safeYears; year++) {
    for (let month = 1; month <= 12; month++) {
      totalFutureValue = totalFutureValue * Math.pow(1 + effectiveReturn, 1 / 12) + currentMonthlySIP;
      totalInvested += currentMonthlySIP;
    }
    
    // Apply step-up for NEXT year
    currentMonthlySIP = currentMonthlySIP * (1 + safeStepUp / 100);

    const valToPush = isInflationAdjusted 
      ? totalFutureValue / Math.pow(1 + safeInflation, year)
      : totalFutureValue;

    const currentGains = Math.max(0, valToPush - totalInvested);
    const currentMult = totalInvested > 0 ? Math.max(1, valToPush / totalInvested) : 1;

    dataPoints.push({
      year,
      value: isFinite(valToPush) ? valToPush : 0,
      label: `+${year}y`,
      totalInvested: isFinite(totalInvested) ? totalInvested : 0,
      estimatedGains: isFinite(currentGains) ? currentGains : 0,
      multiplier: isFinite(currentMult) ? currentMult : 1,
    });
  }
  return dataPoints;
}

export function formatIndianNumber(num: number | string | undefined | null): string {
  if (num === null || num === undefined) return 'N/A';
  const val = typeof num === 'string' ? parseFloat(num.replace(/,/g, '')) : num;
  if (isNaN(val)) return String(num);
  if (!isFinite(val)) return '0.00';

  if (val >= 10000000) {
    const cr = val / 10000000;
    return cr >= 100000
      ? cr.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' Cr'
      : cr.toFixed(2) + ' Cr';
  } else if (val >= 100000) {
    return (val / 100000).toFixed(2) + ' L';
  } else if (val >= 1000) {
    return (val / 1000).toFixed(2) + ' K';
  }
  return val.toFixed(2);
}

export function advanceDateByCycle(dateStr: string, cycle: 'weekly' | 'monthly' | 'quarterly' | 'yearly'): string {
  const d = new Date(dateStr);
  const targetDay = d.getDate();
  if (cycle === 'weekly') {
    d.setDate(d.getDate() + 7);
  } else if (cycle === 'monthly') {
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    const maxDays = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(targetDay, maxDays));
  } else if (cycle === 'quarterly') {
    d.setDate(1);
    d.setMonth(d.getMonth() + 3);
    const maxDays = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(targetDay, maxDays));
  } else if (cycle === 'yearly') {
    d.setFullYear(d.getFullYear() + 1);
  }
  return d.toISOString();
}

export function stepBackDateByCycle(dateStr: string, cycle: 'weekly' | 'monthly' | 'quarterly' | 'yearly'): string {
  const prevDate = new Date(dateStr);
  const targetDay = prevDate.getDate();
  if (cycle === 'weekly') {
    prevDate.setDate(prevDate.getDate() - 7);
  } else if (cycle === 'monthly') {
    prevDate.setDate(1);
    prevDate.setMonth(prevDate.getMonth() - 1);
    const maxDays = new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 0).getDate();
    prevDate.setDate(Math.min(targetDay, maxDays));
  } else if (cycle === 'quarterly') {
    prevDate.setDate(1);
    prevDate.setMonth(prevDate.getMonth() - 3);
    const maxDays = new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 0).getDate();
    prevDate.setDate(Math.min(targetDay, maxDays));
  } else if (cycle === 'yearly') {
    prevDate.setFullYear(prevDate.getFullYear() - 1);
  }
  return prevDate.toISOString();
}

/**
 * Reconciles a subscription's nextPaymentDate against logged paid subscriptionPayments.
 * Ensures that if a payment was logged on or after the recorded nextPaymentDate
 * (e.g. if a sync reverted nextPaymentDate), the effective next renewal advances past it.
 */
export function getEffectiveSubscriptionNextPaymentDate(
  subscription: {
    id: string;
    nextPaymentDate: string;
    billingCycle: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  },
  subscriptionPayments: Array<{
    subscriptionId: string;
    date: string;
    status?: 'paid' | 'upcoming' | 'missed';
  }> = []
): string {
  if (!subscription?.nextPaymentDate) {
    return subscription?.nextPaymentDate || new Date().toISOString();
  }

  const paidPayments = subscriptionPayments.filter(
    (p) => p.subscriptionId === subscription.id && (p.status === 'paid' || !p.status)
  );
  if (paidPayments.length === 0) {
    return subscription.nextPaymentDate;
  }

  let latestPaidTime = -Infinity;
  for (const p of paidPayments) {
    const d = new Date(p.date);
    if (!isNaN(d.getTime())) {
      d.setHours(0, 0, 0, 0);
      if (d.getTime() > latestPaidTime) {
        latestPaidTime = d.getTime();
      }
    }
  }
  if (!isFinite(latestPaidTime)) {
    return subscription.nextPaymentDate;
  }

  let nextDateStr = subscription.nextPaymentDate;
  let nextDue = new Date(nextDateStr);
  if (isNaN(nextDue.getTime())) {
    return subscription.nextPaymentDate;
  }

  const startOfDay = (dt: Date) => {
    const c = new Date(dt);
    c.setHours(0, 0, 0, 0);
    return c.getTime();
  };

  let iterations = 0;
  while (startOfDay(nextDue) <= latestPaidTime && iterations < 100) {
    nextDateStr = advanceDateByCycle(nextDateStr, subscription.billingCycle);
    nextDue = new Date(nextDateStr);
    if (isNaN(nextDue.getTime())) break;
    iterations++;
  }

  return nextDateStr;
}

/**
 * Calculates the next due payment date for a loan based on cumulative payments and monthly advance credits.
 * Handles multiple payments in the same month and rolling advance installments.
 */
export function getNextLoanDuePayment(
  loan: {
    id: string;
    startDate: string;
    endDate: string;
    emiAmount: number;
    outstandingAmount: number;
    interestRate: number;
    isActive: boolean;
  },
  emiPayments: Array<{
    loanId: string;
    date: string;
    amount: number;
    principalPortion?: number;
    interestPortion?: number;
    status?: 'paid' | 'upcoming' | 'overdue';
  }>,
  today: Date = new Date()
): Date | null {
  if (!loan.isActive || loan.emiAmount <= 0 || loan.outstandingAmount <= 0) {
    return null;
  }

  const start = new Date(loan.startDate);
  const targetDay = start.getDate();
  const endLimit = new Date(loan.endDate);

  const getSafeDueDate = (year: number, month: number) => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, Math.min(targetDay, daysInMonth));
  };

  // Filter regular paid payments for this loan
  const loanPayments = emiPayments.filter((p) => {
    if (p.loanId !== loan.id) return false;
    if (p.status && p.status !== 'paid') return false;
    // Exclude explicit pure prepayments where interest is 0 and amount differs from standard EMI
    const isPrepayment =
      loan.interestRate > 0 &&
      p.interestPortion === 0 &&
      Math.abs(p.amount - loan.emiAmount) > 1;
    return !isPrepayment;
  });

  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  let startTrackYear = start.getFullYear();
  let startTrackMonth = start.getMonth();

  // If start date is far in the past and user only logged recent payments
  const earliestPayment = loanPayments.reduce<Date | null>((earliest, p) => {
    const d = new Date(p.date);
    return !earliest || d < earliest ? d : earliest;
  }, null);

  if (earliestPayment) {
    const pYear = earliestPayment.getFullYear();
    const pMonth = earliestPayment.getMonth();
    const pTotalMonths = pYear * 12 + pMonth;
    const startTotalMonths = startTrackYear * 12 + startTrackMonth;
    if (pTotalMonths > startTotalMonths) {
      startTrackYear = pYear;
      startTrackMonth = pMonth;
    }
  } else {
    const startTotalMonths = startTrackYear * 12 + startTrackMonth;
    const currentTotalMonths = currentYear * 12 + currentMonth;
    if (startTotalMonths < currentTotalMonths) {
      startTrackYear = currentYear;
      startTrackMonth = currentMonth;
    }
  }

  // Iterate month by month from startTrack up to currentMonth
  let credits = 0;
  let iterYear = startTrackYear;
  let iterMonth = startTrackMonth;

  while (iterYear < currentYear || (iterYear === currentYear && iterMonth <= currentMonth)) {
    const paymentsInMonth = loanPayments.filter((p) => {
      const pDate = new Date(p.date);
      return pDate.getFullYear() === iterYear && pDate.getMonth() === iterMonth;
    }).length;

    credits += paymentsInMonth;

    if (iterYear < currentYear || iterMonth < currentMonth) {
      if (credits > 0) {
        credits -= 1;
      }
    }

    iterMonth++;
    if (iterMonth > 11) {
      iterMonth = 0;
      iterYear++;
    }
  }

  // Determine next due date based on accumulated credits
  let nextDue: Date;
  if (credits === 0) {
    nextDue = getSafeDueDate(currentYear, currentMonth);
  } else {
    nextDue = getSafeDueDate(currentYear, currentMonth + credits);
  }

  if (nextDue < start) {
    nextDue = new Date(start);
  }

  if (nextDue > endLimit) {
    return null;
  }

  return nextDue;
}

/**
 * Calculates the accurate effective outstanding balance of a loan,
 * reconciling it against logged payments in emiPayments.
 */
export function getEffectiveLoanOutstanding(
  loan: {
    id: string;
    principalAmount: number;
    outstandingAmount: number;
  },
  emiPayments: Array<{
    loanId: string;
    amount: number;
    principalPortion?: number;
    status?: 'paid' | 'upcoming' | 'overdue';
  }> = []
): number {
  if (!loan) return 0;
  const loanPayments = emiPayments.filter(
    (p) => p.loanId === loan.id && (p.status === 'paid' || !p.status)
  );
  if (loanPayments.length > 0) {
    const totalPrincipalPaid = loanPayments.reduce(
      (sum, p) => sum + (p.principalPortion !== undefined ? p.principalPortion : p.amount),
      0
    );
    const expectedFromPrincipal = Math.max(0, loan.principalAmount - totalPrincipalPaid);
    return Math.max(0, Math.min(loan.outstandingAmount, expectedFromPrincipal));
  }
  return Math.max(0, loan.outstandingAmount);
}
