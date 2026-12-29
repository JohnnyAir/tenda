import Decimal from "decimal.js";

/** Format a decimal string as USD-style currency without using floating-point math. */
export function formatMoney(
  value: string | null | undefined,
  options?: { signed?: boolean; currency?: string },
): string {
  if (value === null || value === undefined || value === "") return "—";
  const d = new Decimal(value);
  const abs = d.abs();
  const scale = abs.gt(0) && abs.lt("0.01") ? 6 : 2;
  const fixed = abs.toFixed(scale);
  const [intPart = "0", decPart] = fixed.split(".");
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const symbol = options?.currency && options.currency !== "USD" ? `${options.currency} ` : "$";
  const sign = d.lt(0) ? "-" : options?.signed && d.gt(0) ? "+" : "";
  return decPart ? `${sign}${symbol}${withCommas}.${decPart}` : `${sign}${symbol}${withCommas}`;
}

export function formatPercent(
  value: string | null | undefined,
  options?: { signed?: boolean },
): string {
  if (value === null || value === undefined || value === "") return "—";
  const d = new Decimal(value);
  const sign = options?.signed && d.gt(0) ? "+" : "";
  return `${sign}${d.toFixed(2)}%`;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function pnlTextClass(value: string | null | undefined): string {
  if (!value) return "text-muted-foreground";
  const d = new Decimal(value);
  if (d.gt(0)) return "text-[var(--pnl-profit)]";
  if (d.lt(0)) return "text-[var(--pnl-loss)]";
  return "text-muted-foreground";
}
