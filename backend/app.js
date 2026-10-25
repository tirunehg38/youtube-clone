const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const session = require("express-session");
const { rateLimit } = require("express-rate-limit");
const bcrypt = require("bcrypt");
const { randomBytes, randomUUID, timingSafeEqual, createHash } = require("node:crypto");
const { publicUser } = require("./database");
const SQLiteSessionStore = require("./session-store");
const { credentials, profile } = require("./validation");
const { createGoogleAuth } = require("./google-auth");

const { createCreatorRouter } = require("./creator");
const { createEngagementRouter } = require("./engagement");
const { createResetEmail } = require("./reset-email");

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

function createApp({ db, config, loginLimit = 10, registerLimit = 5, googleAuth = createGoogleAuth(config), sendResetEmail = createResetEmail(config) }) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(helmet());
  app.use(cors({ origin: config.origin, credentials: true }));
  app.get("/", (req, res) => res.json({ message: "Backend is running" }));
  app.get("/api/status", (req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    // CORS alone does not prevent cross-origin writes.
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && req.get("Origin") && req.get("Origin") !== config.origin) {
      return res.status(403).json({ error: "Request origin is not allowed." });
    }
    next();
  });
  const makeLimiter = (limit) => rateLimit({
    windowMs: 15 * 60 * 1000, limit, standardHeaders: "draft-7", legacyHeaders: false,
    message: { error: "Too many attempts. Please try again in 15 minutes." },
  });
  // Limit requests before parsing potentially large avatar bodies or creating sessions.
  app.use("/api", makeLimiter(300));
  app.use("/api/auth/login", makeLimiter(loginLimit));
  app.use("/api/auth/register", makeLimiter(registerLimit));
  app.use("/api/auth/google", makeLimiter(20));
  for (const route of ["forgot-password", "reset-password", "password"]) {
    app.use(`/api/auth/${route}`, makeLimiter(10));
  }
  app.use(express.json({ limit: "8mb" }));
  const store = new SQLiteSessionStore(db);
  store.on("error", () => console.error("Session store cleanup failed."));
  app.locals.sessionStore = store;
  const cookieOptions = { httpOnly: true, secure: config.production, sameSite: "lax", path: "/" };
  const cookieName = config.production ? "__Host-yt.sid" : "yt.sid";
  app.use("/api", session({
    name: cookieName, secret: config.secret, store,
    resave: false, saveUninitialized: false,
    cookie: { ...cookieOptions, maxAge: config.sessionMaxAge },
  }));

  app.get("/api/auth/csrf", (req, res) => {
    if (!req.session.csrfToken) req.session.csrfToken = randomBytes(32).toString("hex");
    res.json({ csrfToken: req.session.csrfToken });
  });
  app.use("/api", (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const token = req.get("X-CSRF-Token");
    const expected = req.session.csrfToken;
    if (!token || !expected || !/^[a-f0-9]{64}$/.test(token) || token.length !== expected.length ||
        !timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
      return res.status(403).json({ error: "Your session has changed. Please refresh and try again.", code: "CSRF_INVALID" });
    }
    if (!req.is("application/json") && !(req.path === "/auth/uploads" && req.method === "POST" && req.is("multipart/form-data"))) return res.status(415).json({ error: "Send requests as application/json." });
    next();
  });

  function requireAuth(req, res, next) {
    const row = req.session.userId && db.prepare("SELECT * FROM users WHERE id = ?").get(req.session.userId);
    if (!row) return res.status(401).json({ error: "Please sign in to continue." });
    req.user = row;
    next();
  }

  app.use("/api", createCreatorRouter({ db, config, requireAuth }));
  app.use("/api/auth", createEngagementRouter({ db, requireAuth }));

  async function startSession(req, row) {
    await new Promise((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
    req.session.userId = row.id;
    req.session.csrfToken = randomBytes(32).toString("hex");
    await new Promise((resolve, reject) => req.session.save((error) => error ? reject(error) : resolve()));
    return { user: publicUser(row), csrfToken: req.session.csrfToken };
  }

  const saveSession = (req) => new Promise((resolve, reject) => req.session.save((error) => error ? reject(error) : resolve()));
  const googleFailure = (res, reason) => res.redirect(`${config.origin}/login?googleError=${reason}`);

  app.post("/api/auth/google/start", asyncRoute(async (req, res) => {
    if (!googleAuth) return res.status(503).json({ error: "Google sign-in needs to be configured by the site owner. You can use email and password for now." });
    const link = req.body?.link === true;
    if (link && !req.session.userId) return res.status(401).json({ error: "Sign in before linking your Google account." });
    const flow = {
      state: randomBytes(32).toString("hex"), nonce: randomBytes(32).toString("hex"),
      createdAt: Date.now(), linkUserId: link ? req.session.userId : null,
    };
    const authorization = await googleAuth.authorization(flow);
    req.session.googleAuth = { ...flow, codeVerifier: authorization.codeVerifier };
    await saveSession(req);
    res.json({ url: authorization.url });
  }));

  app.get("/api/auth/google/callback", asyncRoute(async (req, res) => {
    const flow = req.session.googleAuth;
    if (!googleAuth || !flow || typeof req.query.state !== "string" ||
        req.query.state !== flow.state || Date.now() - flow.createdAt > 10 * 60 * 1000) {
      return googleFailure(res, "expired");
    }
    // Consume the attempt before exchanging the single-use Google authorization code.
    delete req.session.googleAuth;
    await saveSession(req);
    if (req.query.error) return googleFailure(res, "cancelled");
    if (typeof req.query.code !== "string" || req.query.code.length > 4096) return googleFailure(res, "failed");
    let identity;
    try {
      identity = await googleAuth.verify(req.query.code, flow);
      if (!identity || identity.nonce !== flow.nonce || identity.email_verified !== true ||
          typeof identity.sub !== "string" || !identity.sub || identity.sub.length > 255 ||
          typeof identity.email !== "string" || identity.email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email)) throw new Error("Invalid Google identity");
    } catch {
      return googleFailure(res, "failed");
    }
    const email = identity.email.trim().toLowerCase();
    const resolveUser = db.transaction(() => {
      let user = db.prepare("SELECT * FROM users WHERE google_sub = ?").get(identity.sub);
      if (flow.linkUserId) {
        const target = db.prepare("SELECT * FROM users WHERE id = ?").get(flow.linkUserId);
        if (req.session.userId !== flow.linkUserId || !target || target.email !== email ||
            (user && user.id !== target.id) || (target.google_sub && target.google_sub !== identity.sub)) {
          return { error: "link_mismatch" };
        }
        db.prepare("UPDATE users SET google_sub = ? WHERE id = ?").run(identity.sub, target.id);
        user = db.prepare("SELECT * FROM users WHERE id = ?").get(target.id);
      }
      if (!user) {
        // Email alone is insufficient to silently link an existing password account.
        if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) return { error: "existing_account" };
        const name = (typeof identity.name === "string" ? identity.name.trim() : "") || email.split("@")[0];
        user = {
          id: randomUUID(), name: name.slice(0, 80), email, avatar: "", password_hash: "",
          handle: `@${randomBytes(12).toString("hex")}`, created_at: new Date().toISOString(), google_sub: identity.sub,
        };
        db.prepare("INSERT INTO users (id, name, email, password_hash, avatar, handle, created_at, google_sub) VALUES (@id, @name, @email, @password_hash, @avatar, @handle, @created_at, @google_sub)").run(user);
      }
      return { user };
    });
    const result = resolveUser();
    if (result.error) return googleFailure(res, result.error);
    await startSession(req, result.user);
    res.redirect(`${config.origin}/`);
  }));

  // Equal-cost comparison for unknown users avoids a fast email-existence timing path.
  const dummyHash = bcrypt.hashSync(randomBytes(32).toString("hex"), 12);
  app.post("/api/auth/register", asyncRoute(async (req, res) => {
    const { email, password } = credentials(req.body, true);
    const { name, avatar } = profile(req.body);
    if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) {
      return res.status(409).json({ error: "An account with this email address already exists." });
    }
    const row = {
      id: randomUUID(), name, email, avatar,
      password_hash: await bcrypt.hash(password, 12),
      handle: `@${randomBytes(12).toString("hex")}`,
      created_at: new Date().toISOString(),
    };
    try {
      db.prepare("INSERT INTO users (id, name, email, password_hash, avatar, handle, created_at) VALUES (@id, @name, @email, @password_hash, @avatar, @handle, @created_at)").run(row);
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "An account with this email address already exists." });
      throw error;
    }
    res.status(201).json(await startSession(req, row));
  }));

  app.post("/api/auth/login", asyncRoute(async (req, res) => {
    const { email, password } = credentials(req.body);
    const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    const matches = await bcrypt.compare(password, row?.password_hash || dummyHash);
    if (!row || !row.password_hash || !matches) return res.status(401).json({ error: "Invalid email or password. Please try again." });
    res.json(await startSession(req, row));
  }));

  const hashToken = (token) => createHash("sha256").update(token).digest("hex");
  const revokeSessions = (userId) => db.prepare("DELETE FROM sessions WHERE json_extract(data, '$.userId') = ?").run(userId);

  app.post("/api/auth/password", requireAuth, asyncRoute(async (req, res) => {
    const { password } = credentials({ email: req.user.email, password: req.body?.password }, true);
    const originalHash = req.user.password_hash;
    if (originalHash && (typeof req.body.currentPassword !== "string" ||
        Buffer.byteLength(req.body.currentPassword, "utf8") > 72 ||
        !await bcrypt.compare(req.body.currentPassword, originalHash))) {
      return res.status(400).json({ error: "Your current password is incorrect." });
    }
    const hash = await bcrypt.hash(password, 12);
    const updated = db.transaction(() => {
      const result = db.prepare("UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?").run(hash, req.user.id, originalHash);
      if (!result.changes) return false;
      db.prepare("DELETE FROM password_resets WHERE user_id = ?").run(req.user.id);
      revokeSessions(req.user.id);
      return true;
    })();
    if (!updated) return res.status(409).json({ error: "Your password changed. Sign in again to continue." });
    res.json(await startSession(req, db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id)));
  }));

  app.post("/api/auth/forgot-password", asyncRoute(async (req, res) => {
    const { email } = credentials({ email: req.body?.email, password: "unused" });
    if (!sendResetEmail) return res.status(503).json({ error: "Password recovery email is not configured yet. Please use Google sign-in or contact the site owner." });
    const row = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (row) {
      const token = randomBytes(32).toString("hex");
      const tokenHash = hashToken(token);
      db.prepare("DELETE FROM password_resets WHERE expires <= ?").run(Date.now());
      db.prepare("INSERT INTO password_resets (token_hash, user_id, expires) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET token_hash = excluded.token_hash, expires = excluded.expires")
        .run(tokenHash, row.id, Date.now() + 30 * 60 * 1000);
      try {
        await sendResetEmail({ email, url: `${config.origin}/reset-password#token=${token}` });
      } catch {
        db.prepare("DELETE FROM password_resets WHERE token_hash = ?").run(tokenHash);
        // Keep the public response identical for registered and unknown addresses.
        console.error("Password reset email delivery failed. Check email provider configuration.");
      }
    }
    res.json({ message: "If an account exists for this email, you will receive a password reset link shortly." });
  }));

  app.post("/api/auth/reset-password", asyncRoute(async (req, res) => {
    const { password } = credentials({ email: "reset@example.com", password: req.body?.password }, true);
    const token = req.body?.token;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({ error: "This reset link is invalid or expired. Please request a new one." });
    }
    const hash = await bcrypt.hash(password, 12);
    const changed = db.transaction(() => {
      const reset = db.prepare("SELECT * FROM password_resets WHERE token_hash = ? AND expires > ?").get(hashToken(token), Date.now());
      if (!reset) return false;
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, reset.user_id);
      db.prepare("DELETE FROM password_resets WHERE user_id = ?").run(reset.user_id);
      revokeSessions(reset.user_id);
      return true;
    })();
    if (!changed) return res.status(400).json({ error: "This reset link is invalid or expired. Please request a new one." });
    await new Promise((resolve, reject) => req.session.destroy(error => error ? reject(error) : resolve()));
    res.clearCookie(cookieName, cookieOptions);
    res.json({ message: "Password saved. You can now sign in with your email and new password." });
  }));

  app.get("/api/auth/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));
  app.patch("/api/auth/profile", requireAuth, (req, res, next) => {
    try {
      const { name, avatar, handle } = profile(req.body, true);
      db.prepare("UPDATE users SET name = ?, avatar = ?, handle = ? WHERE id = ?").run(name, avatar, handle, req.user.id);
      res.json({ user: publicUser(db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id)) });
    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "That handle is already in use." });
      next(error);
    }
  });
  app.post("/api/auth/logout", asyncRoute(async (req, res) => {
    await new Promise((resolve, reject) => req.session.destroy((error) => error ? reject(error) : resolve()));
    res.clearCookie(cookieName, cookieOptions);
    res.json({ success: true });
  }));
  app.use((req, res) => res.status(404).json({ error: "API endpoint not found." }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status || 500;
    if (status >= 500) console.error("API request failed:", error.code || error.name);
    res.status(status).json({ error: status === 413 ? "Request is too large. Avatar images must be at most 5MB." :
      status === 400 && error.type === "entity.parse.failed" ? "Invalid JSON request." :
      status < 500 ? error.message : "Something went wrong. Please try again." });
  });
  return app;
}

module.exports = { createApp };
