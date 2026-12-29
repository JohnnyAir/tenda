import { useCallback, useEffect, useState } from "react";
import { type AppRoute, Layout } from "./components/Layout.js";
import { api, authClient } from "./lib/api.js";
import { AccountsPage } from "./pages/AccountsPage.js";
import { AuthPage } from "./pages/AuthPage.js";
import { DashboardPage } from "./pages/DashboardPage.js";
import { TodoPage } from "./pages/TodoPage.js";

export function App() {
  const [route, setRoute] = useState<AppRoute>("dashboard");
  const [user, setUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [checking, setChecking] = useState(true);

  const bootstrap = useCallback(async () => {
    setChecking(true);
    try {
      const [health, workspace] = await Promise.all([
        api.health().catch(() => ({ googleOAuthEnabled: false })),
        api.getWorkspace().catch(() => null),
      ]);
      setGoogleEnabled(health.googleOAuthEnabled);
      setUser(workspace?.user ?? null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  async function handleSignOut() {
    await authClient.signOut().catch(() => null);
    setUser(null);
    setRoute("dashboard");
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background font-mono text-xs text-muted-foreground">
        Loading Tenda...
      </div>
    );
  }

  if (!user) {
    return <AuthPage googleEnabled={googleEnabled} onSuccess={() => void bootstrap()} />;
  }

  return (
    <Layout route={route} onNavigate={setRoute} user={user} onSignOut={() => void handleSignOut()}>
      {route === "dashboard" && <DashboardPage onGoToAccounts={() => setRoute("accounts")} />}
      {route === "accounts" && <AccountsPage />}
      {route === "todo" && <TodoPage />}
    </Layout>
  );
}
