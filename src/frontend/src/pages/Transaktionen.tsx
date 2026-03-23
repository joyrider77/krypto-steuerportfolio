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
import type { Asset, Transaction, TxType } from "../backend";
import { useActor } from "../hooks/useActor";
import {
  TX_TYPE_LABELS,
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
  date: "",
  txType: "buy" as TxType,
  quantity: "",
  priceChf: "",
  totalChf: "",
  fee: "",
  feeChf: "",
  notes: "",
};
const TX_COLORS: Record<string, string> = {
  buy: "bg-green-100 text-green-700",
  sell: "bg-red-100 text-red-700",
  transfer_in: "bg-blue-100 text-blue-700",
  transfer_out: "bg-orange-100 text-orange-700",
  staking_reward: "bg-purple-100 text-purple-700",
  interest: "bg-indigo-100 text-indigo-700",
};

export default function Transaktionen({ selectedYear }: Props) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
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
    const [t, a] = await Promise.all([
      actor!.getTransactionsByYear(BigInt(selectedYear)),
      actor!.getAllAssets(),
    ]);
    setTransactions([...t].sort((x, y) => y.date.localeCompare(x.date)));
    setAssets(a);
    setLoading(false);
  }, [selectedYear, actor]);

  useEffect(() => {
    load();
  }, [load]);

  const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));

  function openAdd() {
    setForm({ ...EMPTY_FORM, date: `${selectedYear}-12-31` });
    setEditId(null);
    setShowDialog(true);
  }

  function openEdit(t: Transaction) {
    setForm({
      assetId: t.assetId,
      date: t.date,
      txType: t.txType,
      quantity: String(t.quantity),
      priceChf: String(t.priceChf),
      totalChf: String(t.totalChf),
      fee: String(t.fee),
      feeChf: String(t.feeChf),
      notes: t.notes,
    });
    setEditId(t.id);
    setShowDialog(true);
  }

  async function save() {
    setSaving(true);
    try {
      const args: [
        string,
        string,
        TxType,
        number,
        number,
        number,
        number,
        number,
        string,
      ] = [
        form.assetId,
        form.date,
        form.txType,
        Number.parseFloat(form.quantity),
        Number.parseFloat(form.priceChf),
        Number.parseFloat(form.totalChf) ||
          Number.parseFloat(form.quantity) * Number.parseFloat(form.priceChf),
        Number.parseFloat(form.fee) || 0,
        Number.parseFloat(form.feeChf) || 0,
        form.notes,
      ];
      if (editId) {
        await actor!.updateTransaction(editId, ...args);
        toast.success("Transaktion aktualisiert");
      } else {
        await actor!.createTransaction(...args);
        toast.success("Transaktion hinzugefügt");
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
    await actor!.deleteTransaction(deleteId);
    toast.success("Transaktion gelöscht");
    setDeleteId(null);
    load();
  }

  function doExport() {
    exportCsv(
      `transaktionen_${selectedYear}.csv`,
      [
        "Datum",
        "Asset",
        "Symbol",
        "Typ",
        "Menge",
        "CHF-Preis",
        "Total CHF",
        "Gebühr",
        "Gebühr CHF",
        "Notizen",
      ],
      transactions.map((t) => {
        const a = assetMap[t.assetId];
        return [
          t.date,
          a?.name ?? "",
          a?.symbol ?? "",
          TX_TYPE_LABELS[t.txType] ?? t.txType,
          t.quantity,
          t.priceChf,
          t.totalChf,
          t.fee,
          t.feeChf,
          t.notes,
        ];
      }),
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Transaktionen
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {transactions.length} Transaktionen in {selectedYear}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={doExport}>
            <Download className="w-4 h-4 mr-2" />
            CSV Export
          </Button>
          <Button size="sm" onClick={openAdd}>
            <Plus className="w-4 h-4 mr-2" />
            Transaktion hinzufügen
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            count
            {["A", "B", "C", "D", "E"].map((k) => (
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
                  Menge
                </th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                  CHF-Preis
                </th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                  Total CHF
                </th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500">
                  Gebühr CHF
                </th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-sm text-gray-400"
                  >
                    Keine Transaktionen für {selectedYear}
                  </td>
                </tr>
              )}
              {transactions.map((t) => {
                const a = assetMap[t.assetId];
                const color = getAssetColor(a?.symbol ?? "");
                return (
                  <tr
                    key={t.id}
                    className="border-b border-gray-50 hover:bg-gray-50 group"
                  >
                    <td className="px-5 py-3 text-sm text-gray-600 font-mono">
                      {t.date}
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
                          {a?.symbol ?? t.assetId}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${TX_COLORS[t.txType] ?? "bg-gray-100 text-gray-700"}`}
                      >
                        {TX_TYPE_LABELS[t.txType] ?? t.txType}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono text-gray-700">
                      {formatNumber(t.quantity)}
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono text-gray-700">
                      {formatChf(t.priceChf)}
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono font-medium text-gray-900">
                      {formatChf(t.totalChf)}
                    </td>
                    <td className="px-5 py-3 text-sm text-right font-mono text-gray-500">
                      {t.feeChf > 0 ? formatChf(t.feeChf) : "–"}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openEdit(t)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-500"
                          onClick={() => setDeleteId(t.id)}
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
              {editId ? "Transaktion bearbeiten" : "Transaktion hinzufügen"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Asset *</Label>
                <Select
                  value={form.assetId}
                  onValueChange={(v) => setForm((f) => ({ ...f, assetId: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Wählen" />
                  </SelectTrigger>
                  <SelectContent>
                    {assets.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.symbol}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Datum *</Label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, date: e.target.value }))
                  }
                />
              </div>
            </div>
            <div>
              <Label>Typ *</Label>
              <Select
                value={form.txType}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, txType: v as TxType }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TX_TYPE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {String(v)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Menge *</Label>
                <Input
                  type="number"
                  value={form.quantity}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, quantity: e.target.value }))
                  }
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label>CHF-Preis</Label>
                <Input
                  type="number"
                  value={form.priceChf}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, priceChf: e.target.value }))
                  }
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Total CHF</Label>
                <Input
                  type="number"
                  value={form.totalChf}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, totalChf: e.target.value }))
                  }
                  placeholder="Autom. berechnet"
                />
              </div>
              <div>
                <Label>Gebühr CHF</Label>
                <Input
                  type="number"
                  value={form.feeChf}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, feeChf: e.target.value }))
                  }
                  placeholder="0.00"
                />
              </div>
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
            <AlertDialogTitle>Transaktion löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Diese Transaktion wird unwiderruflich gelöscht.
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
