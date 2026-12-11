/** Local-only demo mode: serves seed data from memory with no login. Hard-off in production. */
export const FIXTURES = process.env.SOCIAL_FIXTURES === "1" && process.env.NODE_ENV !== "production";
