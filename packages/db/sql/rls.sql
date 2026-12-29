-- Tenda Row-Level Security (RLS) Policies (ADR-002)
-- Run as the DB owner role AFTER applying Drizzle Kit migrations (`pnpm db:migrate`).
--
-- Production runtime role setup (adjust password before running):
--   DO $$
--   BEGIN
--     IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tenda_app') THEN
--       CREATE ROLE tenda_app LOGIN PASSWORD 'REPLACE_WITH_STRONG_PASSWORD' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
--     END IF;
--   END $$;
--   GRANT USAGE ON SCHEMA public TO tenda_app;
--   GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO tenda_app;
--   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO tenda_app;
--
-- Note: Better Auth tables ("user", "session", "account", "verification") are accessed
-- directly by Better Auth before a user session exists and therefore do not enable RLS.

ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE capital_flows ENABLE ROW LEVEL SECURITY;
ALTER TABLE todos ENABLE ROW LEVEL SECURITY;

-- Helper expression: current user id set per transaction via SET LOCAL app.current_user_id
-- (`SELECT set_config('app.current_user_id', $1, true)`).

-- workspaces: visible/editable by members
DROP POLICY IF EXISTS workspaces_select ON workspaces;
CREATE POLICY workspaces_select ON workspaces
  FOR SELECT USING (
    created_by = current_setting('app.current_user_id', true)
    OR EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = workspaces.id
        AND wm.user_id = current_setting('app.current_user_id', true)
    )
  );

DROP POLICY IF EXISTS workspaces_insert ON workspaces;
CREATE POLICY workspaces_insert ON workspaces
  FOR INSERT WITH CHECK (created_by = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS workspaces_update ON workspaces;
CREATE POLICY workspaces_update ON workspaces
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = workspaces.id
        AND wm.user_id = current_setting('app.current_user_id', true)
        AND wm.role = 'owner'
    )
  );

-- workspace_members: users can see memberships of workspaces they belong to
DROP POLICY IF EXISTS workspace_members_select ON workspace_members;
CREATE POLICY workspace_members_select ON workspace_members
  FOR SELECT USING (
    user_id = current_setting('app.current_user_id', true)
  );

DROP POLICY IF EXISTS workspace_members_insert ON workspace_members;
CREATE POLICY workspace_members_insert ON workspace_members
  FOR INSERT WITH CHECK (
    user_id = current_setting('app.current_user_id', true)
    OR EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = workspace_members.workspace_id
        AND wm.user_id = current_setting('app.current_user_id', true)
        AND wm.role = 'owner'
    )
  );

-- Domain tables: strict workspace membership enforcement
-- accounts
DROP POLICY IF EXISTS accounts_workspace_access ON accounts;
CREATE POLICY accounts_workspace_access ON accounts
  USING (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = accounts.workspace_id
        AND wm.user_id = current_setting('app.current_user_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = accounts.workspace_id
        AND wm.user_id = current_setting('app.current_user_id', true)
        AND wm.role IN ('owner', 'editor')
    )
  );

-- trades
DROP POLICY IF EXISTS trades_workspace_access ON trades;
CREATE POLICY trades_workspace_access ON trades
  USING (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = trades.workspace_id
        AND wm.user_id = current_setting('app.current_user_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = trades.workspace_id
        AND wm.user_id = current_setting('app.current_user_id', true)
        AND wm.role IN ('owner', 'editor')
    )
  );

-- capital_flows
DROP POLICY IF EXISTS capital_flows_workspace_access ON capital_flows;
CREATE POLICY capital_flows_workspace_access ON capital_flows
  USING (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = capital_flows.workspace_id
        AND wm.user_id = current_setting('app.current_user_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = capital_flows.workspace_id
        AND wm.user_id = current_setting('app.current_user_id', true)
        AND wm.role IN ('owner', 'editor')
    )
  );

-- todos
DROP POLICY IF EXISTS todos_workspace_access ON todos;
CREATE POLICY todos_workspace_access ON todos
  USING (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = todos.workspace_id
        AND wm.user_id = current_setting('app.current_user_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = todos.workspace_id
        AND wm.user_id = current_setting('app.current_user_id', true)
        AND wm.role IN ('owner', 'editor')
    )
  );
