import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Download } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { Currency } from "../App";
import {
  type Asset,
  type Holding,
  type IncomeEntry,
  IncomeType,
} from "../backend";
import { useActor } from "../hooks/useActor";
import {
  INCOME_TYPE_LABELS,
  exportCsv,
  formatChf,
  formatNumber,
  getAssetColor,
} from "../lib/appUtils";

interface Props {
  selectedYear: number;
  currency: Currency;
}

export default function Jahresuebersicht({ selectedYear }: Props) {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [income, setIncome] = useState<IncomeEntry[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const { actor } = useActor();

  const load = useCallback(async () => {
    setLoading(true);
    const [h, e, a] = await Promise.all([
      actor!.getHoldingsByYear(BigInt(selectedYear)),
      actor!.getIncomeEntriesByYear(BigInt(selectedYear)),
      actor!.getAllAssets(),
    ]);
    setHoldings(h);
    setIncome(e);
    setAssets(a);
    setLoading(false);
  }, [selectedYear, actor]);

  useEffect(() => {
    load();
  }, [load]);

  const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));
  const totalPortfolio = holdings.reduce((s, h) => s + h.totalValueChf, 0);
  const totalIncome = income.reduce((s, e) => s + e.valueChf, 0);
  const stakingIncome = income
    .filter((e) => e.incomeType === IncomeType.staking)
    .reduce((s, e) => s + e.valueChf, 0);
  const interestIncome = income
    .filter((e) => e.incomeType === IncomeType.interest)
    .reduce((s, e) => s + e.valueChf, 0);

  function exportAll() {
    // Holdings
    exportCsv(
      `jahresuebersicht_${selectedYear}_bestaende.csv`,
      ["Asset", "Symbol", "Menge", "CHF-Preis", "Gesamtwert CHF"],
      holdings.map((h) => {
        const a = assetMap[h.assetId];
        return [
          a?.name ?? "",
          a?.symbol ?? "",
          h.quantity,
          h.priceChf,
          h.totalValueChf,
        ];
      }),
    );
    setTimeout(() => {
      exportCsv(
        `jahresuebersicht_${selectedYear}_ertraege.csv`,
        ["Datum", "Asset", "Symbol", "Typ", "Betrag", "Wert CHF"],
        income.map((e) => {
          const a = assetMap[e.assetId];
          return [
            e.date,
            a?.name ?? "",
            a?.symbol ?? "",
            INCOME_TYPE_LABELS[e.incomeType] ?? e.incomeType,
            e.amountAsset,
            e.valueChf,
          ];
        }),
      );
    }, 500);
  }

  if (loading)
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-4 gap-4">
          {["A", "B", "C", "D"].map((k) => (
            <Skeleton key={k} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Jahresübersicht {selectedYear}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Steuererklärung Schweiz – Zusammenfassung
          </p>
        </div>
        <Button onClick={exportAll}>
          <Download className="w-4 h-4 mr-2" />
          Gesamtbericht als CSV exportieren
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="text-xs text-gray-500 uppercase tracking-wide">
            Gesamtvermögen
          </div>
          <div className="mt-1 text-xl font-bold text-[#1D6FE8]">
            {formatChf(totalPortfolio)}
          </div>
          <div className="text-xs text-gray-400 mt-0.5">
            per 31.12.{selectedYear}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="text-xs text-gray-500 uppercase tracking-wide">
            Anzahl Assets
          </div>
          <div className="mt-1 text-xl font-bold text-gray-800">
            {new Set(holdings.map((h) => h.assetId)).size}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="text-xs text-gray-500 uppercase tracking-wide">
            Staking-Erträge
          </div>
          <div className="mt-1 text-xl font-bold text-purple-600">
            {formatChf(stakingIncome)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="text-xs text-gray-500 uppercase tracking-wide">
            Zinserträge
          </div>
          <div className="mt-1 text-xl font-bold text-blue-600">
            {formatChf(interestIncome)}
          </div>
        </div>
      </div>

      {/* Tax Relevant Callout */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="text-sm font-medium text-blue-800">
          Steuerrelevante Informationen {selectedYear}
        </div>
        <div className="mt-2 grid grid-cols-3 gap-6 text-sm">
          <div>
            <span className="text-gray-600">
              Vermögenswert (Wertschriftenverzeichnis):
            </span>{" "}
            <span className="font-semibold text-gray-900 ml-2">
              {formatChf(totalPortfolio)}
            </span>
          </div>
          <div>
            <span className="text-gray-600">
              Steuerbarer Ertrag (Staking/Zinsen):
            </span>{" "}
            <span className="font-semibold text-gray-900 ml-2">
              {formatChf(totalIncome)}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Staking:</span>{" "}
            <span className="font-semibold text-gray-900 ml-2">
              {formatChf(stakingIncome)}
            </span>{" "}
            <span className="text-gray-500">
              / Zinsen:{" "}
              <span className="font-semibold text-gray-900">
                {formatChf(interestIncome)}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Holdings Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
            Bestände per 31.12.{selectedYear}
          </div>
        </div>
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">
                Asset
              </th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                Menge
              </th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                CHF-Preis
              </th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                Gesamtwert CHF
              </th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                Anteil
              </th>
            </tr>
          </thead>
          <tbody>
            {holdings.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-8 text-center text-sm text-gray-400"
                >
                  Keine Bestände für {selectedYear}
                </td>
              </tr>
            )}
            {[...holdings]
              .sort((a, b) => b.totalValueChf - a.totalValueChf)
              .map((h) => {
                const a = assetMap[h.assetId];
                const pct =
                  totalPortfolio > 0
                    ? (h.totalValueChf / totalPortfolio) * 100
                    : 0;
                const color = getAssetColor(a?.symbol ?? "");
                return (
                  <tr key={h.id} className="border-b border-gray-50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
                          style={{ backgroundColor: color }}
                        >
                          {(a?.symbol ?? "?").slice(0, 2)}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-800">
                            {a?.name ?? h.assetId}
                          </div>
                          <div className="text-xs text-gray-400">
                            {a?.symbol}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono text-gray-700">
                      {formatNumber(h.quantity)}
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono text-gray-700">
                      {formatChf(h.priceChf)}
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono font-semibold text-gray-900">
                      {formatChf(h.totalValueChf)}
                    </td>
                    <td className="px-5 py-3 text-sm text-right text-gray-500">
                      {pct.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            <tr className="bg-gray-50 border-t border-gray-200">
              <td
                className="px-5 py-3 text-sm font-semibold text-gray-800"
                colSpan={3}
              >
                Total
              </td>
              <td className="px-5 py-3 text-sm text-right font-mono font-bold text-[#1D6FE8]">
                {formatChf(totalPortfolio)}
              </td>
              <td className="px-5 py-3 text-sm text-right font-semibold text-gray-600">
                100%
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Income Table */}
      {income.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <div className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
              Erträge {selectedYear}
            </div>
          </div>
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">
                  Datum
                </th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">
                  Asset
                </th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">
                  Typ
                </th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                  Betrag
                </th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                  Wert CHF
                </th>
              </tr>
            </thead>
            <tbody>
              {income.map((e) => {
                const a = assetMap[e.assetId];
                const color = getAssetColor(a?.symbol ?? "");
                return (
                  <tr key={e.id} className="border-b border-gray-50">
                    <td className="px-5 py-3 text-sm font-mono text-gray-600">
                      {e.date}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-bold"
                          style={{ backgroundColor: color }}
                        >
                          {(a?.symbol ?? "?").slice(0, 1)}
                        </div>
                        <span className="text-sm text-gray-800">
                          {a?.symbol ?? e.assetId}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-600">
                      {INCOME_TYPE_LABELS[e.incomeType] ?? e.incomeType}
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono text-gray-700">
                      {formatNumber(e.amountAsset)}
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono font-semibold text-gray-900">
                      {formatChf(e.valueChf)}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-gray-50 border-t border-gray-200">
                <td
                  className="px-5 py-3 text-sm font-semibold text-gray-800"
                  colSpan={4}
                >
                  Total Erträge
                </td>
                <td className="px-5 py-3 text-sm text-right font-mono font-bold text-gray-900">
                  {formatChf(totalIncome)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
