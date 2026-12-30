// Stands in for NVIDIA in the browser tests. Words in the question or the file choose what goes wrong.
import { createServer } from "node:http";

const FAILURES: [RegExp, number][] = [[/wrong key/i, 403], [/retired model/i, 404], [/rush hour/i, 429], [/power cut/i, 503]];

createServer(async (request, response) => {
  const reply = (status: number, body: unknown) => response.writeHead(status, { "Content-Type": "application/json", "Retry-After": "0.1" }).end(JSON.stringify(body));
  if (request.method !== "POST") return reply(200, { ready: true });
  let text = "";
  for await (const part of request) text += part;
  const { input, messages } = JSON.parse(text) as { input?: string[]; messages?: { content: string }[] };
  const asked = messages?.at(-1)?.content.split("<question>").at(-1);
  const failure = FAILURES.find(([words]) => words.test(asked ?? input!.filter((t) => t.includes("\n")).join("\n"))); // Questions are one line, so search still works.
  if (failure) return reply(failure[1], { detail: "Pretend failure" });
  if (input) return reply(200, { data: input.map((t, index) => ({ index, embedding: Array.from({ length: 384 }, (_, i) => Math.sin(t.length + i)) })) });
  // Quotes the first line of the first passage, or invents a quote if asked to.
  const line = /<passage id="S1"[^>]*>\n(.+)/.exec(messages!.at(-1)!.content)![1];
  const claim = { passage: "S1", quote: /invent/i.test(asked!) ? "These words are in no document." : line, text: "Yes, this is the rule." };
  reply(200, { choices: [{ finish_reason: "stop", message: { role: "assistant", content: JSON.stringify({ claims: [claim] }) } }] });
}).listen(Number(process.argv[2]));
