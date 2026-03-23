import { Skeleton } from "@/components/ui/skeleton";
import { useCallback, useEffect, useState } from "react";
import type { Currency } from "../App";
import type { Asset, Holding, IncomeEntry } from "../backend";
import { useActor } from "../hooks/useActor";
import { formatChf, getAssetColor } from "../lib/appUtils";

interface Props {
  selectedYear: number;
  currency: Currency;
}

interface YearSummary {
  year: number;
  totalChf: number;
  incomeChf: number;
  assetCount: number;
}

const currentYear = new Date().getFullYear();
const SUMMARY_YEARS = Array.from(
  { length: currentYear - 2020 },
  (_, i) => currentYear - i,
);

export default function Dashboard({ selectedYear }: Props) {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [income, setIncome] = useState<IncomeEntry[]>([]);
  const [yearSummaries, setYearSummaries] = useState<YearSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const { actor } = useActor();

  const loadData = useCallback(async () => {
    if (!actor) return;
    setLoading(true);
    try {
      const [h, a, inc] = await Promise.all([
        actor.getHoldingsByYear(BigInt(selectedYear)),
        actor.getAllAssets(),
        actor.getIncomeEntriesByYear(BigInt(selectedYear)),
      ]);
      setHoldings(h);
      setAssets(a);
      setIncome(inc);

      const summaries = await Promise.all(
        SUMMARY_YEARS.map(async (y) => {
          const [yh, yi] = await Promise.all([
            actor.getHoldingsByYear(BigInt(y)),
            actor.getIncomeEntriesByYear(BigInt(y)),
          ]);
          return {
            year: y,
            totalChf: yh.reduce((s, x) => s + x.totalValueChf, 0),
            incomeChf: yi.reduce((s, x) => s + x.valueChf, 0),
            assetCount: new Set(yh.map((x) => x.assetId)).size,
          };
        }),
      );
      setYearSummaries(summaries);
    } finally {
      setLoading(false);
    }
  }, [selectedYear, actor]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));
  const totalPortfolio = holdings.reduce((s, h) => s + h.totalValueChf, 0);
  const totalIncome = income.reduce((s, i) => s + i.valueChf, 0);

  const holdingsSorted = [...holdings].sort(
    (a, b) => b.totalValueChf - a.totalValueChf,
  );
  const top5 = holdingsSorted.slice(0, 5);
  const othersValue = holdingsSorted
    .slice(5)
    .reduce((s, h) => s + h.totalValueChf, 0);

  const chartItems = [
    ...top5.map((h) => ({
      label: assetMap[h.assetId]?.symbol ?? h.assetId,
      value: h.totalValueChf,
      color: getAssetColor(assetMap[h.assetId]?.symbol ?? ""),
      pct: totalPortfolio > 0 ? (h.totalValueChf / totalPortfolio) * 100 : 0,
    })),
    ...(othersValue > 0
      ? [
          {
            label: "Andere",
            value: othersValue,
            color: "#9CA3AF",
            pct: totalPortfolio > 0 ? (othersValue / totalPortfolio) * 100 : 0,
          },
        ]
      : []),
  ];

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Jahresübersicht {selectedYear}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Gesamtportfolio {selectedYear}
          </div>
          <div className="mt-2 text-3xl font-bold text-[#1D6FE8]">
            {formatChf(totalPortfolio)}
          </div>
          <div className="mt-1 text-xs text-gray-400">
            {holdings.length} Positionen
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Steuerrelevante Erträge {selectedYear}
          </div>
          <div className="mt-2 text-3xl font-bold text-gray-800">
            {formatChf(totalIncome)}
          </div>
          <div className="mt-1 text-xs text-gray-400">
            {income.length} Einträge
          </div>
        </div>
      </div>

      {chartItems.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-4">
            Vermögensverteilung (Top 5 Assets)
          </div>
          <div className="space-y-3">
            {chartItems.map((item) => (
              <div key={item.label} className="flex items-center gap-3">
                <div className="w-20 text-sm font-medium text-gray-700 text-right">
                  {item.label}
                </div>
                <div className="flex-1 bg-gray-100 rounded-full h-2.5">
                  <div
                    className="h-2.5 rounded-full transition-all"
                    style={{
                      width: `${Math.max(item.pct, 1)}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
                <div className="w-12 text-xs text-gray-500 text-right">
                  {item.pct.toFixed(1)}%
                </div>
                <div className="w-32 text-xs text-gray-500 text-right">
                  {formatChf(item.value)}
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-gray-100">
            {chartItems.map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-xs text-gray-500">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Jahresvergleich
          </div>
        </div>
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">
                Jahr
              </th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                Gesamtwert CHF
              </th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                Erträge CHF
              </th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                Assets
              </th>
            </tr>
          </thead>
          <tbody>
            {yearSummaries.map((s) => (
              <tr
                key={s.year}
                className={`border-b border-gray-50 ${
                  s.year === selectedYear ? "bg-blue-50" : "hover:bg-gray-50"
                }`}
              >
                <td className="px-5 py-3 text-sm font-medium text-gray-800">
                  {s.year}
                  {s.year === selectedYear && (
                    <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                      Aktuell
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 text-sm text-right font-mono text-gray-800">
                  {formatChf(s.totalChf)}
                </td>
                <td className="px-5 py-3 text-sm text-right font-mono text-gray-600">
                  {formatChf(s.incomeChf)}
                </td>
                <td className="px-5 py-3 text-sm text-right text-gray-600">
                  {s.assetCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 gap-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-48" />
      <Skeleton className="h-48" />
    </div>
  );
}
