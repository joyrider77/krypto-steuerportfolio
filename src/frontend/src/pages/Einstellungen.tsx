import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Info,
  Key,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Trash2,
  User,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { AssetType, IncomeType, NNSSnapshot } from "../backend";
import { loadConfig } from "../config";
import { useActor } from "../hooks/useActor";
import { useInternetIdentity } from "../hooks/useInternetIdentity";

interface Props {
  selectedYear: number;
}

function truncatePrincipal(principal: string) {
  if (principal.length <= 12) return principal;
  return `${principal.slice(0, 5)}...${principal.slice(-5)}`;
}

function formatDissolveDelay(secs: bigint) {
  const days = Number(secs) / 86400;
  if (days >= 365) return `${(days / 365).toFixed(1)} Jahre`;
  if (days >= 30) return `${Math.round(days / 30)} Monate`;
  return `${Math.round(days)} Tage`;
}

/**
 * After a successful NNS import, persist the snapshot data as Holdings and
 * IncomeEntries so all other pages can display the data.
 *
 * Strategy:
 *  - Find or create an ICP asset
 *  - Delete all existing ICP holdings for the year
 *  - Delete all existing ICP staking income entries for the year
 *  - Create a holding for the liquid ICP balance
 *  - Create a holding per neuron (stake)
 *  - Create a staking income entry per neuron with maturity > 0
 *  - CHF prices are set to 0; user must fill them in manually via ictax.admin.ch
 */
async function syncNNSToBackend(
  actor: any,
  snapshot: NNSSnapshot,
  year: number,
): Promise<void> {
  // 1. Find or create ICP asset
  const assets = await actor.getAllAssets();
  let icpAsset = assets.find(
    (a: { symbol: string }) => a.symbol.toUpperCase() === "ICP",
  );
  if (!icpAsset) {
    icpAsset = await actor.createAsset(
      "ICP",
      "Internet Computer",
      "crypto" as AssetType,
    );
  }
  const icpAssetId: string = icpAsset.id;

  // 2. Delete existing ICP holdings for the year
  const existingHoldings = await actor.getHoldingsByYear(BigInt(year));
  await Promise.all(
    existingHoldings
      .filter((h: { assetId: string }) => h.assetId === icpAssetId)
      .map((h: { id: string }) => actor.deleteHolding(h.id)),
  );

  // 3. Delete existing ICP staking income entries for the year
  const existingIncome = await actor.getIncomeEntriesByYear(BigInt(year));
  await Promise.all(
    existingIncome
      .filter(
        (e: { assetId: string; incomeType: string }) =>
          e.assetId === icpAssetId && e.incomeType === "staking",
      )
      .map((e: { id: string }) => actor.deleteIncomeEntry(e.id)),
  );

  const dateStr = `${year}-12-31`;

  // 4. Create holding for liquid ICP balance
  if (snapshot.icpBalance > 0) {
    await actor.createHolding(
      icpAssetId,
      BigInt(year),
      snapshot.icpBalance,
      0, // priceChf — must be set manually via ictax.admin.ch
      0, // totalValueChf
      "NNS Liquid ICP",
    );
  }

  // 5. Create holding + optional income per neuron
  for (const neuron of snapshot.neurons) {
    const shortId = neuron.id.slice(0, 8);

    if (neuron.stakeIcp > 0) {
      await actor.createHolding(
        icpAssetId,
        BigInt(year),
        neuron.stakeIcp,
        0,
        0,
        `Neuron ${shortId} Stake`,
      );
    }

    if (neuron.maturityIcp > 0) {
      await actor.createIncomeEntry(
        icpAssetId,
        BigInt(year),
        String(year),
        "staking" as IncomeType,
        neuron.maturityIcp,
        0, // valueChf — must be set manually via ictax.admin.ch
        dateStr,
        `Neuron ${shortId} Maturity`,
      );
    }
  }
}

export default function Einstellungen({ selectedYear }: Props) {
  const { identity, login, clear, isLoggingIn, isInitializing } =
    useInternetIdentity();
  const { actor } = useActor();
  const [nnsPrincipal, setNnsPrincipal] = useState("");
  const [importing, setImporting] = useState(false);
  const [snapshot, setSnapshot] = useState<NNSSnapshot | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncDone, setSyncDone] = useState(false);
  const [canisterPrincipal, setCanisterPrincipal] = useState<string | null>(
    null,
  );

  const isLoggedIn = !!identity && !identity.getPrincipal().isAnonymous();
  const principal = isLoggedIn ? identity.getPrincipal().toString() : null;

  // Load canister ID directly from config
  useEffect(() => {
    loadConfig()
      .then((config) => setCanisterPrincipal(config.backend_canister_id))
      .catch(() => setCanisterPrincipal(null));
  }, []);

  // Load saved NNS principal and last snapshot from backend when actor is ready
  useEffect(() => {
    if (!actor || !isLoggedIn) return;
    // Load saved principal
    (actor as any)
      .getNNSPrincipal()
      .then((result: [] | [string]) => {
        if (result && result.length > 0 && result[0]) {
          setNnsPrincipal(result[0]);
        }
      })
      .catch(() => {});
    // Load last snapshot
    actor
      .fetchNNSSnapshot()
      .then((result) => {
        if (result) setSnapshot(result);
      })
      .catch(() => {});
  }, [actor, isLoggedIn]);

  function copyToClipboard(text: string, label: string) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success(`${label} kopiert`))
      .catch(() => toast.error("Kopieren fehlgeschlagen"));
  }

  async function handleImport() {
    if (!actor || !nnsPrincipal.trim()) return;
    setImporting(true);
    setSnapshot(null);
    setSyncDone(false);
    try {
      const result = await actor.importNNSDataForPrincipal(
        nnsPrincipal.trim(),
        BigInt(selectedYear),
      );
      setSnapshot(result);

      // Save principal if logged in
      if (isLoggedIn) {
        (actor as any).saveNNSPrincipal(nnsPrincipal.trim()).catch(() => {});
      }

      toast.success(
        `NNS-Daten für ${selectedYear} importiert: ${result.icpBalance.toFixed(4)} ICP, ${result.neurons.length} Neurons`,
      );

      // Sync snapshot data to Holdings and IncomeEntries
      setSyncing(true);
      try {
        await syncNNSToBackend(actor, result, selectedYear);
        setSyncDone(true);
        toast.success(
          "Bestände und Erträge aktualisiert. CHF-Preise bitte auf ictax.admin.ch nachschlagen.",
        );
      } catch (syncErr) {
        toast.error(`Synchronisation fehlgeschlagen: ${String(syncErr)}`);
      } finally {
        setSyncing(false);
      }
    } catch (err) {
      toast.error(`Import fehlgeschlagen: ${String(err)}`);
    } finally {
      setImporting(false);
    }
  }

  async function handleDeleteAll() {
    if (!actor) return;
    setDeleting(true);
    try {
      await actor.clearAllData();
      toast.success("Alle Daten wurden gelöscht.");
      setDeleteOpen(false);
      setSnapshot(null);
      setSyncDone(false);
    } catch {
      toast.error("Löschen fehlgeschlagen.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Einstellungen</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Kontoverwaltung und NNS-Datenimport
        </p>
      </div>

      {/* Internet Identity Card */}
      <Card data-ocid="settings.panel">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="w-4 h-4" />
            Internet Identity
          </CardTitle>
          <CardDescription>
            Optional: Verbinde dich mit Internet Identity.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isInitializing ? (
            <div
              className="flex items-center gap-2 text-sm text-gray-500"
              data-ocid="settings.loading_state"
            >
              <Loader2 className="w-4 h-4 animate-spin" />
              Initialisiere...
            </div>
          ) : isLoggedIn ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-500" />
                <span className="text-sm text-gray-700 font-medium">
                  Verbunden
                </span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {truncatePrincipal(principal!)}
                </Badge>
              </div>
              <div className="text-xs text-gray-400 font-mono break-all">
                Principal: {principal}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={clear}
                data-ocid="settings.logout_button"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Abmelden
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">Nicht angemeldet.</p>
              <Button
                onClick={login}
                disabled={isLoggingIn}
                data-ocid="settings.login_button"
              >
                {isLoggingIn ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4 mr-2" />
                )}
                {isLoggingIn ? "Anmelden..." : "Mit Internet Identity anmelden"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* App Hotkey Card */}
      <Card className="border-blue-200 bg-blue-50/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Key className="w-4 h-4 text-blue-600" />
            App-Hotkey für NNS
          </CardTitle>
          <CardDescription>
            Damit die App deine Neuron-Daten lesen kann, musst du den folgenden
            Principal einmalig als Hotkey in deinem Neuron hinterlegen.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {canisterPrincipal ? (
            <>
              <div className="space-y-1.5">
                <Label className="text-xs text-gray-500 uppercase tracking-wide">
                  App-Principal (Hotkey)
                </Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-white border border-blue-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-800 break-all">
                    {canisterPrincipal}
                  </code>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0 border-blue-200 hover:bg-blue-50"
                    onClick={() =>
                      copyToClipboard(canisterPrincipal, "App-Principal")
                    }
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                  So fügst du den Hotkey hinzu:
                </p>
                <ol className="space-y-1.5 text-sm text-gray-600">
                  <li className="flex gap-2">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs flex items-center justify-center font-semibold">
                      1
                    </span>
                    <span>
                      Kopiere den App-Principal oben mit dem Kopier-Button.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs flex items-center justify-center font-semibold">
                      2
                    </span>
                    <span>
                      Öffne{" "}
                      <a
                        href="https://nns.ic0.app"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline font-medium"
                      >
                        nns.ic0.app
                      </a>{" "}
                      und melde dich an.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs flex items-center justify-center font-semibold">
                      3
                    </span>
                    <span>
                      Gehe zu deinem Neuron &rarr; <strong>Hotkeys</strong>{" "}
                      &rarr; <strong>Add Hotkey</strong> und füge den kopierten
                      Principal ein.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs flex items-center justify-center font-semibold">
                      4
                    </span>
                    <span>
                      Kehre hierher zurück und importiere deine NNS-Daten mit
                      dem Abschnitt unten.
                    </span>
                  </li>
                </ol>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              Lade App-Principal...
            </div>
          )}
        </CardContent>
      </Card>

      {/* NNS Import Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Download className="w-4 h-4" />
            NNS Daten importieren
          </CardTitle>
          <CardDescription>
            Importiere deine ICP-Bestände, Neurons und Transaktionen direkt aus
            dem NNS. Bestehende ICP-Daten werden ersetzt.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="nns-principal">Dein NNS Principal</Label>
            <Input
              id="nns-principal"
              value={nnsPrincipal}
              onChange={(e) => setNnsPrincipal(e.target.value)}
              placeholder="xxxxx-xxxxx-xxxxx-xxxxx-cai"
              className="font-mono text-sm"
              disabled={importing}
              data-ocid="settings.input"
            />
            <p className="text-xs text-gray-500">
              Deinen Principal findest du auf{" "}
              <a
                href="https://nns.ic0.app"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                nns.ic0.app
              </a>{" "}
              nach dem Einloggen.
              {isLoggedIn && (
                <span className="ml-1 text-green-600">
                  (Wird automatisch gespeichert)
                </span>
              )}
            </p>
          </div>

          <Button
            onClick={handleImport}
            disabled={!nnsPrincipal.trim() || importing || syncing}
            data-ocid="settings.import_button"
          >
            {importing || syncing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            {importing
              ? "Importiere..."
              : syncing
                ? "Synchronisiere..."
                : `NNS Daten jetzt importieren (${selectedYear})`}
          </Button>

          {(importing || syncing) && (
            <div
              className="text-sm text-gray-500"
              data-ocid="settings.loading_state"
            >
              {importing
                ? "Verbinde mit NNS und lese Daten aus..."
                : "Speichere Bestände und Erträge..."}
            </div>
          )}

          {/* CHF Price reminder */}
          {syncDone && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
              <Info className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div className="text-sm text-amber-800 space-y-1">
                <p className="font-medium">CHF-Preise noch nicht gesetzt</p>
                <p className="text-amber-700">
                  Bitte trage die ICP-Jahresschlusskurse in CHF manuell in den
                  Bestandän nach. Die massgeblichen Kurse findest du auf:
                </p>
                <a
                  href="https://www.ictax.admin.ch/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-amber-800 font-semibold hover:underline"
                >
                  ictax.admin.ch
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {snapshot && (
            <div
              className="border border-green-200 bg-green-50 rounded-xl p-4 space-y-3"
              data-ocid="settings.success_state"
            >
              <div className="flex items-center gap-2 text-green-700 font-medium text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Daten wurden für Jahr {selectedYear} importiert
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-lg p-3 border border-green-100">
                  <div className="text-xs text-gray-500 uppercase tracking-wide">
                    ICP Balance
                  </div>
                  <div className="mt-1 text-lg font-bold text-gray-800">
                    {snapshot.icpBalance.toFixed(4)} ICP
                  </div>
                </div>
                <div className="bg-white rounded-lg p-3 border border-green-100">
                  <div className="text-xs text-gray-500 uppercase tracking-wide">
                    Neurons
                  </div>
                  <div className="mt-1 text-lg font-bold text-gray-800">
                    {snapshot.neurons.length} gefunden
                  </div>
                </div>
              </div>

              {snapshot.neurons.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    Neuron Details
                  </div>
                  <div className="space-y-1.5" data-ocid="settings.list">
                    {snapshot.neurons.map((n, i) => (
                      <div
                        key={n.id}
                        className="bg-white rounded-lg p-3 border border-green-100 text-xs"
                        data-ocid={`settings.item.${i + 1}`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-mono text-gray-500">
                            ID: {n.id.slice(0, 12)}...
                          </span>
                          <Badge
                            variant="outline"
                            className="text-xs capitalize"
                          >
                            {n.state}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-gray-700">
                          <div>
                            <span className="text-gray-400">Stake:</span>{" "}
                            <span className="font-semibold">
                              {n.stakeIcp.toFixed(4)} ICP
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">Maturity:</span>{" "}
                            <span className="font-semibold">
                              {n.maturityIcp.toFixed(4)} ICP
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400">Dissolve:</span>{" "}
                            <span className="font-semibold">
                              {formatDissolveDelay(n.dissolveDelaySecs)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-red-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-red-700">
            <AlertTriangle className="w-4 h-4" />
            Gefahrenzone
          </CardTitle>
          <CardDescription>
            Diese Aktionen können nicht rükgängig gemacht werden.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogTrigger asChild>
              <Button
                variant="destructive"
                size="sm"
                data-ocid="settings.delete_button"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Alle Daten löschen
              </Button>
            </DialogTrigger>
            <DialogContent data-ocid="settings.dialog">
              <DialogHeader>
                <DialogTitle>Alle Daten löschen?</DialogTitle>
                <DialogDescription>
                  Diese Aktion löscht sämtliche Bestände, Erträge und
                  Transaktionen unwiderruflich. Dieser Vorgang kann nicht
                  rükgängig gemacht werden.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDeleteOpen(false)}
                  data-ocid="settings.cancel_button"
                >
                  Abbrechen
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteAll}
                  disabled={deleting}
                  data-ocid="settings.confirm_button"
                >
                  {deleting && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  Ja, alles löschen
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    </div>
  );
}
