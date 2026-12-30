import "server-only";
import { claudeProvider } from "./claude.ts";
import { nimProvider } from "./nim.ts";
import { scriptedProvider } from "./scripted.ts";
import type { ModelProvider } from "./types.ts";

const providers = {
  nim: () => nimProvider(),
  claude: () => claudeProvider(),
  scripted: () => scriptedProvider,
} satisfies Record<string, () => ModelProvider>;

export function providerName(): keyof typeof providers {
  const name = process.env.MODEL_PROVIDER || "nim";
  if (!Object.hasOwn(providers, name)) throw new Error(`Unknown MODEL_PROVIDER "${name}". Use one of: ${Object.keys(providers).join(", ")}.`);
  return name as keyof typeof providers;
}

export const getProvider = (): ModelProvider => providers[providerName()]();
