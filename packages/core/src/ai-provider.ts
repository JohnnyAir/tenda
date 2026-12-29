/**
 * Pluggable AI execution interface (ADR-001).
 * Phase 1 defines only the contract; Phase 2 implements:
 * - TauriCliProvider (desktop default: claude / gemini / codex / custom template)
 * - ByokApiProvider (web/mobile via encrypted API keys decrypted in the Worker proxy)
 */
export interface AIGenerateRequest {
  prompt: string;
  systemPrompt?: string;
  model?: string;
  maxTokens?: number;
}

export interface AIGenerateResponse {
  text: string;
  provider: "tauri_cli" | "byok_api";
  model?: string;
}

export interface AIProvider {
  readonly kind: "tauri_cli" | "byok_api";
  isAvailable(): Promise<boolean>;
  generate(
    request: AIGenerateRequest,
    onChunk?: (chunk: string) => void,
  ): Promise<AIGenerateResponse>;
}
