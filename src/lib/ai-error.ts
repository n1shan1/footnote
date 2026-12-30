/**
 * What went wrong at an AI service, in the terms a person can act on.
 * key: missing or refused. model: doesn't exist or was retired. busy: too many requests. slow: no reply in time. down: anything else.
 */
export type Trouble = "key" | "model" | "busy" | "slow" | "down";

/** The message is for the server's log. Visitors see one of the texts below, or one on the answer page. */
export class AiError extends Error {
  readonly trouble: Trouble;
  constructor(message: string, trouble: Trouble, options?: ErrorOptions) {
    super(message, options);
    this.trouble = trouble;
  }
}

/** Shown on an upload that couldn't be made searchable. "Try again" is a button beside it. */
export const UPLOAD_TROUBLE: Record<Trouble, string> = {
  key: "This file couldn't be made searchable, because the app's key for its AI service is missing or was refused. Tell whoever runs this app.",
  model: "This file couldn't be made searchable, because the AI model the app uses isn't available. Tell whoever runs this app.",
  busy: "The AI service has too many requests right now. Wait a minute, then try again.",
  slow: "The AI service took too long to read this file. Try again in a minute.",
  down: "The AI service can't be reached right now. Try again in a few minutes.",
};
