import { AssetType, IncomeType, TxType } from "../backend";

export function formatChf(value: number): string {
  return new Intl.NumberFormat("de-CH", {
    style: "currency",
    currency: "CHF",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value: number): string {
  if (value === 0) return "0";
  if (Math.abs(value) < 0.01) return value.toFixed(8);
  if (Math.abs(value) < 1) return value.toFixed(4);
  return new Intl.NumberFormat("de-CH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

const ASSET_COLORS: Record<string, string> = {
  BTC: "#F7931A",
  ETH: "#627EEA",
  ICP: "#3B00B9",
  USDC: "#2775CA",
  USDT: "#26A17B",
  BNB: "#F3BA2F",
  SOL: "#9945FF",
  ADA: "#0033AD",
  DOT: "#E6007A",
  MATIC: "#8247E5",
};

const DEFAULT_COLORS = [
  "#6366F1",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#F97316",
];

export function getAssetColor(symbol: string): string {
  const upper = symbol.toUpperCase();
  if (ASSET_COLORS[upper]) return ASSET_COLORS[upper];
  let hash = 0;
  for (let i = 0; i < upper.length; i++) {
    hash = (hash * 31 + upper.charCodeAt(i)) % DEFAULT_COLORS.length;
  }
  return DEFAULT_COLORS[hash];
}

export function exportCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
): void {
  const escapeCsv = (v: string | number) => {
    const s = String(v);
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((r) => r.map(escapeCsv).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  [AssetType.crypto]: "Kryptowährung",
  [AssetType.stablecoin]: "Stablecoin",
  [AssetType.other]: "Sonstiges",
};

export const INCOME_TYPE_LABELS: Record<IncomeType, string> = {
  [IncomeType.staking]: "Staking",
  [IncomeType.interest]: "Zinsen",
  [IncomeType.airdrop]: "Airdrop",
  [IncomeType.other]: "Sonstiges",
};

export const TX_TYPE_LABELS: Record<TxType, string> = {
  [TxType.buy]: "Kauf",
  [TxType.sell]: "Verkauf",
  [TxType.transfer_in]: "Eingang",
  [TxType.transfer_out]: "Ausgang",
  [TxType.staking_reward]: "Staking-Reward",
  [TxType.interest]: "Zinsen",
};
