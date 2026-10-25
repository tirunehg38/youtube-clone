const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

function loadConfig(env = process.env) {
  const production = env.NODE_ENV === "production";
  const secret = env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Set SESSION_SECRET to a random value of at least 32 characters in backend/.env.");
  }
  const origin = env.CLIENT_ORIGIN || "http://localhost:3000";
  if (new URL(origin).origin !== origin || (production && !origin.startsWith("https://"))) {
    throw new Error("CLIENT_ORIGIN must be an exact origin (HTTPS in production), without a trailing slash.");
  }
  return {
    production, secret, origin,
    resetEmailProvider: env.PASSWORD_RESET_PROVIDER || "resend",
    gmailUser: (env.GMAIL_USER || "").trim(),
    gmailAppPassword: (env.GMAIL_APP_PASSWORD || "").replace(/\s/g, ""),
    resetEmailKey: env.RESEND_API_KEY || "",
    resetEmailFrom: env.PASSWORD_RESET_FROM || "",
    port: Number(env.PORT || 5000),
    databasePath: path.resolve(__dirname, env.DATABASE_PATH || "data/youtube.sqlite"),
    trustProxy: env.TRUST_PROXY === "1" ? 1 : false,
    sessionMaxAge: 7 * 24 * 60 * 60 * 1000,
    googleClientId: env.GOOGLE_CLIENT_ID || "",
    googleClientSecret: env.GOOGLE_CLIENT_SECRET || "",
    googleRedirectUri: env.GOOGLE_REDIRECT_URI || "http://localhost:5000/api/auth/google/callback",
  };
}

module.exports = { loadConfig };
