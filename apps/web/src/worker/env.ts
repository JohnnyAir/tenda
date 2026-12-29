export interface Env {
  DATABASE_URL: string;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  CORS_ORIGIN?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

export interface AppVariables {
  user: AuthUser;
  workspaceId: string;
  workspaceRole: "owner" | "editor" | "viewer";
}
