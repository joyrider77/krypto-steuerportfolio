import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { Currency } from "../App";
import { type Asset, type IncomeEntry, IncomeType } from "../backend";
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

const EMPTY_FORM = {
  assetId: "",
  period: "",
  incomeType: "staking" as IncomeType,
  amountAsset: "",
  valueChf: "",
  date: "",
  notes: "",
};
const INCOME_COLORS: Record<string, string> = {
  staking: "bg-purple-100 text-purple-700",
  interest: "bg-blue-100 text-blue-700",
  airdrop: "bg-green-100 text-green-700",
  other: "bg-gray-100 text-gray-700",
};

export default function Ertraege({ selectedYear }: Props) {
  const [entries, setEntries] = useState<IncomeEntry[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const { actor } = useActor();

  const load = useCallback(async () => {
    setLoading(true);
    const [e, a] = await Promise.all([
      actor!.getIncomeEntriesByYear(BigInt(selectedYear)),
      actor!.getAllAssets(),
    ]);
    setEntries(e);
    setAssets(a);
    setLoading(false);
  }, [selectedYear, actor]);

  useEffect(() => {
    load();
  }, [load]);

  const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));
  const totalIncome = entries.reduce((s, e) => s + e.valueChf, 0);
  const stakingTotal = entries
    .filter((e) => e.incomeType === IncomeType.staking)
    .reduce((s, e) => s + e.valueChf, 0);
  const interestTotal = entries
    .filter((e) => e.incomeType === IncomeType.interest)
    .reduce((s, e) => s + e.valueChf, 0);

  function openAdd() {
    setForm({ ...EMPTY_FORM, date: `${selectedYear}-12-31` });
    setEditId(null);
    setShowDialog(true);
  }

  function openEdit(e: IncomeEntry) {
    setForm({
      assetId: e.assetId,
      period: e.period,
      incomeType: e.incomeType,
      amountAsset: String(e.amountAsset),
      valueChf: String(e.valueChf),
      date: e.date,
      notes: e.notes,
    });
    setEditId(e.id);
    setShowDialog(true);
  }

  async function save() {
    setSaving(true);
    try {
      const args: [
        string,
        bigint,
        string,
        IncomeType,
        number,
        number,
        string,
        string,
      ] = [
        form.assetId,
        BigInt(selectedYear),
        form.period,
        form.incomeType,
        Number.parseFloat(form.amountAsset),
        Number.parseFloat(form.valueChf),
        form.date,
        form.notes,
      ];
      if (editId) {
        await actor!.updateIncomeEntry(editId, ...args);
        toast.success("Ertrag aktualisiert");
      } else {
        await actor!.createIncomeEntry(...args);
        toast.success("Ertrag hinzugefügt");
      }
      setShowDialog(false);
      load();
    } catch {
      toast.error("Fehler beim Speichern");
    }
    setSaving(false);
  }

  async function confirmDelete() {
    if (!deleteId) return;
    await actor!.deleteIncomeEntry(deleteId);
    toast.success("Ertrag gelöscht");
    setDeleteId(null);
    load();
  }

  function doExport() {
    exportCsv(
      `ertraege_${selectedYear}.csv`,
      [
        "Datum",
        "Asset",
        "Symbol",
        "Typ",
        "Betrag (Asset)",
        "Wert CHF",
        "Periode",
        "Notizen",
      ],
      entries.map((e) => {
        const a = assetMap[e.assetId];
        return [
          e.date,
          a?.name ?? "",
          a?.symbol ?? "",
          INCOME_TYPE_LABELS[e.incomeType] ?? e.incomeType,
          e.amountAsset,
          e.valueChf,
          e.period,
          e.notes,
        ];
      }),
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Erträge</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Staking & Zinserträge {selectedYear}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={doExport}>
            <Download className="w-4 h-4 mr-2" />
            CSV Export
          </Button>
          <Button size="sm" onClick={openAdd}>
            <Plus className="w-4 h-4 mr-2" />
            Ertrag hinzufügen
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="text-xs text-gray-500 uppercase tracking-wide">
            Total Erträge
          </div>
          <div className="mt-1 text-xl font-bold text-gray-900">
            {formatChf(totalIncome)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="text-xs text-gray-500 uppercase tracking-wide">
            Staking
          </div>
          <div className="mt-1 text-xl font-bold text-purple-600">
            {formatChf(stakingTotal)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="text-xs text-gray-500 uppercase tracking-wide">
            Zinsen
          </div>
          <div className="mt-1 text-xl font-bold text-blue-600">
            {formatChf(interestTotal)}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            {entries.length} Einträge
          </div>
        </div>
        {loading ? (
          <div className="p-5 space-y-3">
            count
            {["A", "B", "C", "D"].map((k) => (
              <Skeleton key={k} className="h-12" />
            ))}
          </div>
        ) : (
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
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500">
                  Periode
                </th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-sm text-gray-400"
                  >
                    Keine Erträge für {selectedYear}
                  </td>
                </tr>
              )}
              {entries.map((e) => {
                const a = assetMap[e.assetId];
                const color = getAssetColor(a?.symbol ?? "");
                return (
                  <tr
                    key={e.id}
                    className="border-b border-gray-50 hover:bg-gray-50 group"
                  >
                    <td className="px-5 py-3 text-sm text-gray-600 font-mono">
                      {e.date}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold"
                          style={{ backgroundColor: color }}
                        >
                          {(a?.symbol ?? "?").slice(0, 2)}
                        </div>
                        <span className="text-sm font-medium text-gray-800">
                          {a?.symbol ?? e.assetId}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${INCOME_COLORS[e.incomeType] ?? "bg-gray-100 text-gray-700"}`}
                      >
                        {INCOME_TYPE_LABELS[e.incomeType] ?? e.incomeType}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono text-gray-700">
                      {formatNumber(e.amountAsset)} {a?.symbol ?? ""}
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono font-medium text-gray-900">
                      {formatChf(e.valueChf)}
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-500">
                      {e.period}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openEdit(e)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-500"
                          onClick={() => setDeleteId(e.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editId ? "Ertrag bearbeiten" : "Ertrag hinzufügen"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Asset *</Label>
              <Select
                value={form.assetId}
                onValueChange={(v) => setForm((f) => ({ ...f, assetId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Asset wählen" />
                </SelectTrigger>
                <SelectContent>
                  {assets.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} ({a.symbol})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Typ *</Label>
                <Select
                  value={form.incomeType}
                  onValueChange={(v) =>
                    setForm((f) => ({ ...f, incomeType: v as IncomeType }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(INCOME_TYPE_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Datum</Label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, date: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Betrag (Asset)</Label>
                <Input
                  type="number"
                  value={form.amountAsset}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, amountAsset: e.target.value }))
                  }
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label>Wert CHF *</Label>
                <Input
                  type="number"
                  value={form.valueChf}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, valueChf: e.target.value }))
                  }
                  placeholder="0.00"
                />
              </div>
            </div>
            <div>
              <Label>Periode</Label>
              <Input
                value={form.period}
                onChange={(e) =>
                  setForm((f) => ({ ...f, period: e.target.value }))
                }
                placeholder="z.B. Q1 2024"
              />
            </div>
            <div>
              <Label>Notizen</Label>
              <Input
                value={form.notes}
                onChange={(e) =>
                  setForm((f) => ({ ...f, notes: e.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Abbrechen
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? "Speichere…" : "Speichern"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ertrag löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Dieser Eintrag wird unwiderruflich gelöscht.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
