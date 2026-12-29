import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTheme } from "@/lib/theme";
import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { api, authClient } from "../lib/api.js";

interface AuthPageProps {
  onSuccess: () => void;
  googleEnabled: boolean;
}

export function AuthPage({ onSuccess, googleEnabled }: AuthPageProps) {
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "signup") {
        const res = await authClient.signUp.email({
          name: name.trim() || email.split("@")[0] || "Trader",
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message ?? "Could not create account");
          return;
        }
      } else {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message ?? "Invalid email or password");
          return;
        }
      }
      await api.getWorkspace().catch(() => null);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setLoading(true);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: window.location.origin,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed");
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4">
      <div className="absolute right-4 top-4">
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
      </div>

      <Card className="w-full max-w-sm overflow-hidden shadow-xl">
        <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-primary to-transparent" />
        <CardContent className="p-6">
          <div className="mb-5 flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary/15 ring-1 ring-primary/40">
              <span className="grid grid-cols-2 gap-[3px]">
                <span className="h-[6px] w-[6px] rounded-[1px] bg-primary" />
                <span className="h-[6px] w-[6px] rounded-[1px] bg-[var(--pnl-profit)]" />
                <span className="h-[6px] w-[6px] rounded-[1px] bg-primary/50" />
                <span className="h-[6px] w-[6px] rounded-[1px] bg-primary" />
              </span>
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-foreground">Tenda</h1>
              <p className="text-xs text-muted-foreground">Daily PnL Tracker & Finance Workspace</p>
            </div>
          </div>

          <Tabs
            value={mode}
            onValueChange={(v) => {
              setMode(v as "signin" | "signup");
              setError(null);
            }}
            className="mb-4"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>
          </Tabs>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="auth-name">Name</Label>
                <Input
                  id="auth-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="auth-email">Email</Label>
              <Input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="auth-password">Password</Label>
              <Input
                id="auth-password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
              />
            </div>

            {error && (
              <div className="rounded-md border border-[var(--pnl-loss)]/30 bg-[var(--pnl-loss-soft)] px-3 py-2 text-xs text-[var(--pnl-loss)]">
                {error}
              </div>
            )}

            <Button type="submit" size="lg" disabled={loading} className="w-full text-xs">
              {loading ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>

          {googleEnabled && (
            <>
              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="font-mono text-[10px] uppercase text-muted-foreground">or</span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <Button
                variant="outline"
                size="lg"
                disabled={loading}
                onClick={handleGoogle}
                className="w-full text-xs"
              >
                Continue with Google
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
