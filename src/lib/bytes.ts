// How the database API writes file contents.
export const toHex = (bytes: Uint8Array) => `\\x${Buffer.from(bytes).toString("hex")}`;
export const fromHex = (text: string) => new Uint8Array(Buffer.from(text.slice(2), "hex"));
