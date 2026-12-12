/**
 * Display-only formatting helpers. These never compute physics —
 * they only format values already produced by the backend / simulation engine.
 */
const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const fmtNumber = (v: number, digits: 0 | 1 = 0) => (digits === 0 ? nf0 : nf1).format(v);

/** Formats energy, scaling kWh → MWh → GWh for readability. */
export function fmtEnergy(kwh: number): string {
  const abs = Math.abs(kwh);
  if (abs >= 1_000_000) return `${nf1.format(kwh / 1_000_000)} GWh`;
  if (abs >= 1_000) return `${nf1.format(kwh / 1_000)} MWh`;
  return `${nf0.format(kwh)} kWh`;
}

export function fmtPower(kw: number): string {
  return Math.abs(kw) >= 1_000 ? `${nf1.format(kw / 1_000)} MW` : `${nf0.format(kw)} kW`;
}

export const fmtTemp = (c: number) => `${nf0.format(c)} °C`;
export const fmtPct = (p: number, digits: 0 | 1 = 1) => `${(digits === 0 ? nf0 : nf1).format(p)}%`;
export const fmtUsd = (v: number) => usd.format(v);

export function fmtCo2(kg: number): string {
  return Math.abs(kg) >= 1_000 ? `${nf1.format(kg / 1_000)} t CO₂` : `${nf0.format(kg)} kg CO₂`;
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
