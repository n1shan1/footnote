import { embedProvider } from "./embed.ts";
import { providerName } from "./model/index.ts";

/** True if NVIDIA receives the text of uploads and questions. With a NIM of your own, nothing goes there. */
export const readByNvidia = () => embedProvider() === "nim" && !process.env.NVIDIA_BASE_URL;

/** Who receives a visitor's text with the current settings, in plain words. Shown wherever someone can type or upload. */
export function dataUse(): string {
  const reader = readByNvidia(), writer = { nim: process.env.NVIDIA_BASE_URL ? null : "NVIDIA", claude: "Anthropic", scripted: null }[providerName()];
  const parts = [
    reader && "To make search work, the app sends the text of your uploads and your questions to NVIDIA.",
    writer && `To write an answer, ${reader ? "it" : "the app"} sends your question and the closest passages to ${writer}.`,
    (reader || writer === "NVIDIA") && "NVIDIA may use what it receives to improve its products.",
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : "Your text isn’t sent to an AI company.";
}
