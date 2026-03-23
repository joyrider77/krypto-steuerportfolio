import { Toaster } from "@/components/ui/sonner";
import {
  ArrowLeftRight,
  ChevronDown,
  FileText,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Settings,
  TrendingUp,
  User,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { useActor } from "./hooks/useActor";
import { useInternetIdentity } from "./hooks/useInternetIdentity";
import { cn } from "./lib/utils";
import Bestaende from "./pages/Bestaende";
import Dashboard from "./pages/Dashboard";
import Einstellungen from "./pages/Einstellungen";
import Ertraege from "./pages/Ertraege";
import Jahresuebersicht from "./pages/Jahresuebersicht";
import Transaktionen from "./pages/Transaktionen";

type Page =
  | "dashboard"
  | "bestaende"
  | "ertraege"
  | "transaktionen"
  | "jahresuebersicht"
  | "einstellungen";

const NAV_ITEMS = [
  { id: "dashboard" as Page, label: "Dashboard", icon: LayoutDashboard },
  { id: "bestaende" as Page, label: "Bestände", icon: Wallet },
  { id: "ertraege" as Page, label: "Erträge", icon: TrendingUp },
  { id: "transaktionen" as Page, label: "Transaktionen", icon: ArrowLeftRight },
  { id: "jahresuebersicht" as Page, label: "Jahresübersicht", icon: FileText },
  { id: "einstellungen" as Page, label: "Einstellungen", icon: Settings },
];

export type Currency = "CHF" | "USD" | "EUR";

function truncatePrincipal(principal: string) {
  if (principal.length <= 12) return principal;
  return `${principal.slice(0, 5)}...${principal.slice(-5)}`;
}

const currentYear = new Date().getFullYear();
const YEARS = Array.from(
  { length: currentYear - 2020 },
  (_, i) => currentYear - i,
);

export default function App() {
  const [currentPage, setCurrentPage] = useState<Page>("dashboard");
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [currency, setCurrency] = useState<Currency>("CHF");
  const { actor } = useActor();
  const { identity, login, clear, isLoggingIn, isInitializing } =
    useInternetIdentity();

  // Suppress unused warning — actor is available for child components via hooks
  void actor;

  const isLoggedIn = !!identity && !identity.getPrincipal().isAnonymous();
  const principal = isLoggedIn ? identity.getPrincipal().toString() : null;

  const sharedProps = { selectedYear, currency };

  return (
    <div className="flex h-screen overflow-hidden bg-[#F3F6FA]">
      {/* Sidebar */}
      <aside className="sidebar-gradient w-60 flex-shrink-0 flex flex-col">
        {/* Brand */}
        <div className="px-5 py-5 border-b border-[#1e3a5f]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#2563EB] rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">C</span>
            </div>
            <div>
              <div className="text-white font-semibold text-sm">
                CryptoTax Swiss
              </div>
              <div className="text-[#64748b] text-xs">Steuerportfolio</div>
            </div>
          </div>
        </div>
        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              type="button"
              key={id}
              onClick={() => setCurrentPage(id)}
              data-ocid={`nav.${id}.link`}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors",
                currentPage === id
                  ? "bg-[#2563EB] text-white font-medium"
                  : "text-[#94a3b8] hover:text-white hover:bg-[#1e3a5f]",
              )}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {label}
            </button>
          ))}
        </nav>
        <div className="px-5 py-4 border-t border-[#1e3a5f]">
          <div className="text-[#475569] text-xs">
            © {new Date().getFullYear()}. Built with{" "}
            <a
              href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(typeof window !== "undefined" ? window.location.hostname : "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#94a3b8]"
            >
              caffeine.ai
            </a>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-[#E5E7EB] px-6 h-14 flex items-center justify-between flex-shrink-0 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Jahr:</span>
            <div className="relative">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                data-ocid="header.year.select"
                className="appearance-none bg-gray-50 border border-gray-200 text-gray-800 text-sm rounded-lg px-3 py-1.5 pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {(["CHF", "USD", "EUR"] as Currency[]).map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setCurrency(c)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-md transition-colors",
                    currency === c
                      ? "bg-[#2563EB] text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="w-px h-5 bg-gray-200" />

            {/* II Login/Logout */}
            {isInitializing ? (
              <div className="flex items-center gap-1.5 text-xs text-gray-400">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              </div>
            ) : isLoggedIn ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-green-50 border border-green-200 rounded-lg">
                  <User className="w-3.5 h-3.5 text-green-600" />
                  <span className="text-xs font-mono text-green-700">
                    {truncatePrincipal(principal!)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clear}
                  data-ocid="header.logout_button"
                  title="Abmelden"
                  className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={login}
                disabled={isLoggingIn}
                data-ocid="header.login_button"
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60"
              >
                {isLoggingIn ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogIn className="w-3.5 h-3.5" />
                )}
                {isLoggingIn ? "Anmelden..." : "Anmelden"}
              </button>
            )}
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto p-6">
          {currentPage === "dashboard" && <Dashboard {...sharedProps} />}
          {currentPage === "bestaende" && <Bestaende {...sharedProps} />}
          {currentPage === "ertraege" && <Ertraege {...sharedProps} />}
          {currentPage === "transaktionen" && (
            <Transaktionen {...sharedProps} />
          )}
          {currentPage === "jahresuebersicht" && (
            <Jahresuebersicht {...sharedProps} />
          )}
          {currentPage === "einstellungen" && (
            <Einstellungen selectedYear={selectedYear} />
          )}
        </main>
      </div>
      <Toaster richColors />
    </div>
  );
}
