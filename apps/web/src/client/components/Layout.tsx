import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { BarChart3, CheckSquare, LogOut, Moon, Sun, Wallet } from "lucide-react";
import type { ReactNode } from "react";

export type AppRoute = "dashboard" | "accounts" | "todo";

interface LayoutProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  user: { name: string; email: string };
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppRoute; label: string; icon: typeof BarChart3 }[] = [
  { id: "dashboard", label: "PnL Dashboard", icon: BarChart3 },
  { id: "accounts", label: "Accounts", icon: Wallet },
  { id: "todo", label: "Todo", icon: CheckSquare },
];

export function Layout({ route, onNavigate, user, onSignOut, children }: LayoutProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-background text-foreground pb-20 md:pb-8">
      {/* Desktop Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-13 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className="flex items-center gap-2 font-semibold tracking-tight text-foreground cursor-pointer"
            >
              <span className="grid h-6 w-6 place-items-center rounded-md bg-primary/15 ring-1 ring-primary/40">
                <span className="grid grid-cols-2 gap-[2px]">
                  <span className="h-[5px] w-[5px] rounded-[1px] bg-primary" />
                  <span className="h-[5px] w-[5px] rounded-[1px] bg-[var(--pnl-profit)]" />
                  <span className="h-[5px] w-[5px] rounded-[1px] bg-primary/50" />
                  <span className="h-[5px] w-[5px] rounded-[1px] bg-primary" />
                </span>
              </span>
              <span className="text-sm font-semibold tracking-tight">Tenda</span>
              <span className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-muted-foreground sm:inline-block">
                Terminal
              </span>
            </button>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = route === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onNavigate(id)}
                    className={cn(
                      "relative flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                    )}
                  >
                    <Icon className={cn("h-3.5 w-3.5", active && "text-primary")} />
                    {label}
                    {active && (
                      <span className="absolute inset-x-2 -bottom-[10px] h-[2px] rounded-full bg-primary" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <div className="mr-1 hidden text-right sm:block">
              <div className="text-xs font-medium leading-tight text-foreground">{user.name}</div>
              <div className="font-mono text-[10px] text-muted-foreground">{user.email}</div>
            </div>
            <Button
              variant="outline"
              size="icon-sm"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </Button>
            <Button variant="outline" size="sm" onClick={onSignOut} title="Sign out">
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur-md md:hidden"
        aria-label="Mobile"
      >
        <div className="grid grid-cols-3">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = route === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="h-4.5 w-4.5" />
                <span>{label === "PnL Dashboard" ? "PnL" : label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
