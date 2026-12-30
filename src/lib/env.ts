import "server-only";

export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

export function limit(name: string, fallback: number): number {
  const value = Number(process.env[name] || fallback);
  if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be a number, 0 or more.`);
  return value;
}

/** True once Supabase can send emails to anyone. Until then nobody confirms an address, and a forgotten password can't be reset by link. */
export const emailsWork = () => process.env.EMAIL_LINKS === "on";
