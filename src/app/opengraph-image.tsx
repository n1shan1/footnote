import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Footnote. Ask the handbook. See the paragraph.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const font = await readFile(join(process.cwd(), "src/fonts/AtkinsonHyperlegibleNext_700Bold.ttf"));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", gap: 60, padding: 80, background: "#1d4d3a", color: "#fff", fontFamily: "Atkinson" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 28 }}>
          <div style={{ fontSize: 44 }}>Footnote</div>
          <div style={{ fontSize: 82, lineHeight: 1.06 }}>Ask the handbook. See the paragraph.</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, width: 440, padding: 40, background: "#fff", color: "#18231c", borderRadius: 4, fontSize: 30, lineHeight: 1.35 }}>
          <span style={{ background: "#ffc2dd", padding: "4px 10px" }}>Don&apos;t start a job without a signed quote.</span>
          <span style={{ padding: "0 10px", color: "#4d5b52" }}>Page 1, Signed quotes and starting work</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Atkinson", data: font, weight: 700 }] },
  );
}
