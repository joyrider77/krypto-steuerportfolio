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
import { Download, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { Currency } from "../App";
import { type Asset, AssetType, type Holding } from "../backend";
import { useActor } from "../hooks/useActor";
import {
  ASSET_TYPE_LABELS,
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
  assetSymbol: "",
  assetName: "",
  assetType: "crypto" as AssetType,
  quantity: "",
  priceChf: "",
  totalValueChf: "",
  notes: "",
};

export default function Bestaende({ selectedYear }: Props) {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showDialog, setShowDialog] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const { actor } = useActor();

  const load = useCallback(async () => {
    setLoading(true);
    const [h, a] = await Promise.all([
      actor!.getHoldingsByYear(BigInt(selectedYear)),
      actor!.getAllAssets(),
    ]);
    setHoldings(h);
    setAssets(a);
    setLoading(false);
  }, [selectedYear, actor]);

  useEffect(() => {
    load();
  }, [load]);

  const assetMap = Object.fromEntries(assets.map((a) => [a.id, a]));
  const totalPortfolio = holdings.reduce((s, h) => s + h.totalValueChf, 0);

  const filtered = holdings.filter((h) => {
    const a = assetMap[h.assetId];
    const q = search.toLowerCase();
    return (
      !q ||
      a?.symbol.toLowerCase().includes(q) ||
      a?.name.toLowerCase().includes(q)
    );
  });

  function openAdd() {
    setForm({ ...EMPTY_FORM });
    setEditId(null);
    setShowDialog(true);
  }

  function openEdit(h: Holding) {
    const a = assetMap[h.assetId];
    setForm({
      assetId: h.assetId,
      assetSymbol: a?.symbol ?? "",
      assetName: a?.name ?? "",
      assetType: a?.assetType ?? AssetType.crypto,
      quantity: String(h.quantity),
      priceChf: String(h.priceChf),
      totalValueChf: String(h.totalValueChf),
      notes: h.notes,
    });
    setEditId(h.id);
    setShowDialog(true);
  }

  async function save() {
    setSaving(true);
    try {
      let assetId = form.assetId;
      if (!assetId) {
        const existing = assets.find(
          (a) => a.symbol.toUpperCase() === form.assetSymbol.toUpperCase(),
        );
        if (existing) {
          assetId = existing.id;
        } else {
          const a = await actor!.createAsset(
            form.assetSymbol.toUpperCase(),
            form.assetName,
            form.assetType,
          );
          assetId = a.id;
        }
      }
      const q = Number.parseFloat(form.quantity);
      const p = Number.parseFloat(form.priceChf);
      const t = Number.parseFloat(form.totalValueChf) || q * p;
      if (editId) {
        await actor!.updateHolding(
          editId,
          assetId,
          BigInt(selectedYear),
          q,
          p,
          t,
          form.notes,
        );
        toast.success("Bestand aktualisiert");
      } else {
        await actor!.createHolding(
          assetId,
          BigInt(selectedYear),
          q,
          p,
          t,
          form.notes,
        );
        toast.success("Bestand hinzugefügt");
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
    await actor!.deleteHolding(deleteId);
    toast.success("Bestand gelöscht");
    setDeleteId(null);
    load();
  }

  function doExport() {
    exportCsv(
      `bestaende_${selectedYear}.csv`,
      ["Asset", "Symbol", "Menge", "CHF-Preis", "Gesamtwert CHF", "Anteil %"],
      filtered.map((h) => {
        const a = assetMap[h.assetId];
        const pct =
          totalPortfolio > 0
            ? ((h.totalValueChf / totalPortfolio) * 100).toFixed(2)
            : "0";
        return [
          a?.name ?? "",
          a?.symbol ?? "",
          h.quantity,
          h.priceChf,
          h.totalValueChf,
          pct,
        ];
      }),
    );
  }

  const autoCalcTotal = () => {
    const q = Number.parseFloat(form.quantity);
    const p = Number.parseFloat(form.priceChf);
    if (!Number.isNaN(q) && !Number.isNaN(p))
      setForm((f) => ({ ...f, totalValueChf: (q * p).toFixed(2) }));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Bestände</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Jahresendbestände per 31.12.{selectedYear}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={doExport}>
            <Download className="w-4 h-4 mr-2" />
            CSV Export
          </Button>
          <Button size="sm" onClick={openAdd}>
            <Plus className="w-4 h-4 mr-2" />
            Bestand hinzufügen
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            {filtered.length} Assets · Gesamt: {formatChf(totalPortfolio)}
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Suchen…"
              className="pl-9 h-8 w-52 text-sm"
            />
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
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-gray-400"
                  >
                    Keine Bestände für {selectedYear}
                  </td>
                </tr>
              )}
              {filtered.map((h) => {
                const a = assetMap[h.assetId];
                const pct =
                  totalPortfolio > 0
                    ? (h.totalValueChf / totalPortfolio) * 100
                    : 0;
                const color = getAssetColor(a?.symbol ?? "");
                return (
                  <tr
                    key={h.id}
                    className="border-b border-gray-50 hover:bg-gray-50 group"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                          style={{ backgroundColor: color }}
                        >
                          {(a?.symbol ?? "?").slice(0, 2)}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-800">
                            {a?.name ?? h.assetId}
                          </div>
                          <div className="text-xs text-gray-400">
                            {a?.symbol ?? ""}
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
                    <td className="px-5 py-3 text-sm text-right font-mono font-medium text-gray-900">
                      {formatChf(h.totalValueChf)}
                    </td>
                    <td className="px-5 py-3 text-sm text-right text-gray-500">
                      {pct.toFixed(1)}%
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openEdit(h)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-500"
                          onClick={() => setDeleteId(h.id)}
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

      {/* Add/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editId ? "Bestand bearbeiten" : "Bestand hinzufügen"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!editId && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Symbol *</Label>
                    <Input
                      value={form.assetSymbol}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, assetSymbol: e.target.value }))
                      }
                      placeholder="BTC"
                    />
                  </div>
                  <div>
                    <Label>Name *</Label>
                    <Input
                      value={form.assetName}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, assetName: e.target.value }))
                      }
                      placeholder="Bitcoin"
                    />
                  </div>
                </div>
                <div>
                  <Label>Asset-Typ</Label>
                  <Select
                    value={form.assetType}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, assetType: v as AssetType }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(ASSET_TYPE_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k}>
                          {String(v)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            {editId && (
              <div>
                <Label>Asset</Label>
                <Input
                  disabled
                  value={`${assetMap[form.assetId]?.name} (${assetMap[form.assetId]?.symbol})`}
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Menge *</Label>
                <Input
                  type="number"
                  value={form.quantity}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, quantity: e.target.value }))
                  }
                  onBlur={autoCalcTotal}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label>CHF-Preis *</Label>
                <Input
                  type="number"
                  value={form.priceChf}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, priceChf: e.target.value }))
                  }
                  onBlur={autoCalcTotal}
                  placeholder="0.00"
                />
              </div>
            </div>
            <div>
              <Label>Gesamtwert CHF</Label>
              <Input
                type="number"
                value={form.totalValueChf}
                onChange={(e) =>
                  setForm((f) => ({ ...f, totalValueChf: e.target.value }))
                }
                placeholder="Automatisch berechnet"
              />
            </div>
            <div>
              <Label>Notizen</Label>
              <Input
                value={form.notes}
                onChange={(e) =>
                  setForm((f) => ({ ...f, notes: e.target.value }))
                }
                placeholder="Optional"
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

      {/* Delete Dialog */}
      <AlertDialog
        open={!!deleteId}
        onOpenChange={(o) => !o && setDeleteId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bestand löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Dieser Bestand wird unwiderruflich gelöscht.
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
