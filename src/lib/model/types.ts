import type { Source } from "../answer";

// The whole contract between the app and an AI provider.
// To add a provider: implement ModelProvider and register it in ./index.ts.

export interface AnswerRequest {
  instructions: string;
  /** The passages and the question as one message. */
  input: string;
  /** JSON Schema the answer should follow. */
  schema: Record<string, unknown>;
  /** The same content in parts, for providers that don't read text. */
  question: string;
  sources: Source[];
}

export interface AnswerResponse {
  /** Unchecked model output. The app validates it before use. */
  output: unknown;
  /** In millionths of a US dollar. */
  costMicros: number;
}

export interface ModelProvider {
  answer(request: AnswerRequest): Promise<AnswerResponse>;
}

/** The provider failed. If it still charged for the request, costMicros says how much. */
export class ModelError extends Error {
  constructor(message: string, readonly costMicros: number | null = null, options?: ErrorOptions) {
    super(message, options);
  }
}
