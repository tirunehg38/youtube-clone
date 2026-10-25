const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const bcrypt = require("bcrypt");
const { createApp } = require("../app");
const { openDatabase } = require("../database");
const { loadConfig } = require("../config");
const { createGoogleAuth } = require("../google-auth");

const config = {
  production: false, secret: "test-secret-with-at-least-thirty-two-characters",
  origin: "http://localhost:3000", trustProxy: false, sessionMaxAge: 604800000,
};

async function setup(t, options = {}) {
  const db = openDatabase(options.filename || ":memory:");
  const app = createApp({ db, config, ...options });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    app.locals.sessionStore.close();
    db.close();
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  function client() {
    let cookie = "";
    let token;
    return {
      get cookie() { return cookie; },
      get token() { return token; },
      async request(route, method = "GET", data, headers = {}) {
        const response = await fetch(base + route, {
          method,
          redirect: "manual",
          headers: { Origin: config.origin, Cookie: cookie,
            ...(method !== "GET" ? { "Content-Type": "application/json", "X-CSRF-Token": token || "" } : {}),
            ...headers },
          body: data === undefined ? undefined : JSON.stringify(data),
        });
        const setCookie = response.headers.get("set-cookie");
        if (setCookie) cookie = setCookie.split(";")[0];
        const body = response.headers.get("content-type")?.includes("application/json") ? await response.json() : await response.text();
        if (body.csrfToken) token = body.csrfToken;
        return { status: response.status, body, headers: response.headers };
      },
      async csrf() { return this.request("/api/auth/csrf"); },
    };
  }
  return { db, client, base };
}

const account = { name: "Test Creator", email: "creator@example.com", password: "correct-horse-123" };

test("registration, hashed storage, session rotation, restoration, profile updates and logout", async (t) => {
  const { db, client } = await setup(t);
  const browser = client();
  assert.equal((await browser.request("/api/auth/me")).status, 401);
  await browser.csrf();
  const anonymousCookie = browser.cookie;
  const registration = await browser.request("/api/auth/register", "POST", { ...account, email: " Creator@Example.com " });
  assert.equal(registration.status, 201);
  assert.notEqual(browser.cookie, anonymousCookie);
  assert.equal(registration.body.user.email, account.email);
  assert.equal(registration.body.user.avatar, "");
  assert.equal(registration.body.user.password, undefined);
  assert.equal(registration.body.user.password_hash, undefined);
  assert.match(registration.headers.get("set-cookie"), /HttpOnly/);
  assert.match(registration.headers.get("set-cookie"), /SameSite=Lax/);
  assert.match(registration.headers.get("cache-control"), /no-store/);
  const row = db.prepare("SELECT * FROM users").get();
  assert.notEqual(row.password_hash, account.password);
  assert.equal(await bcrypt.compare(account.password, row.password_hash), true);
  assert.equal((await browser.request("/api/auth/me")).body.user.id, row.id);
  const profile = await browser.request("/api/auth/profile", "PATCH", { name: "Updated Creator", avatar: "https://example.com/avatar.png", handle: "@updated_creator", id: "someone-else" });
  assert.equal(profile.status, 200);
  assert.equal(profile.body.user.name, "Updated Creator");
  assert.equal(profile.body.user.id, row.id);
  const reset = await browser.request("/api/auth/profile", "PATCH", { name: "Updated Creator", avatar: "", handle: "@updated_creator" });
  assert.equal(reset.status, 200);
  assert.equal((await browser.request("/api/auth/me")).body.user.avatar, "");
  const stolenCookie = browser.cookie;
  const logout = await browser.request("/api/auth/logout", "POST", {});
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie"), /Expires=Thu, 01 Jan 1970/);
  assert.equal((await browser.request("/api/auth/me")).status, 401);
  assert.equal((await browser.request("/api/auth/me", "GET", undefined, { Cookie: stolenCookie })).status, 401);
  assert.equal(db.prepare("SELECT count(*) AS total FROM sessions WHERE json_extract(data, '$.userId') IS NOT NULL").get().total, 0);

  await browser.csrf();
  const login = await browser.request("/api/auth/login", "POST", { email: account.email.toUpperCase(), password: account.password });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.name, "Updated Creator");
});

test("invalid credentials, duplicate email and validation produce helpful errors", async (t) => {
  const { client } = await setup(t, { registerLimit: 30, loginLimit: 30 });
  const browser = client();
  await browser.csrf();
  assert.equal((await browser.request("/api/auth/register", "POST", account)).status, 201);
  const duplicate = await browser.request("/api/auth/register", "POST", { ...account, email: account.email.toUpperCase() });
  assert.equal(duplicate.status, 409);
  assert.match(duplicate.body.error, /already exists/);
  for (const data of [
    {}, { ...account, name: "a" }, { ...account, email: "invalid" },
    { ...account, password: "short" }, { ...account, password: "😀".repeat(19) },
    { ...account, avatar: "javascript:alert(1)" },
    { ...account, avatar: "data:image/svg+xml;base64,PHN2Zz4=" },
    { ...account, email: { $ne: null } },
  ]) {
    assert.equal((await browser.request("/api/auth/register", "POST", data)).status, 400);
  }
  const wrong = await browser.request("/api/auth/login", "POST", { ...account, password: "wrong-password" });
  const missing = await browser.request("/api/auth/login", "POST", { ...account, email: "unknown@example.com" });
  assert.equal(wrong.status, 401);
  assert.equal(missing.status, 401);
  assert.equal(wrong.body.error, missing.body.error);
});

test("CSRF, foreign origins, anonymous writes, and expired sessions are blocked", async (t) => {
  const { db, client } = await setup(t);
  const browser = client();
  assert.equal((await browser.request("/api/auth/register", "POST", account)).status, 403);
  await browser.csrf();
  assert.equal((await browser.request("/api/auth/register", "POST", account, { Origin: "https://attacker.example" })).status, 403);
  assert.equal((await browser.request("/api/auth/register", "POST", account, { "X-CSRF-Token": "é".repeat(64) })).status, 403);
  assert.equal((await browser.request("/api/auth/profile", "PATCH", { name: "Unauthenticated" })).status, 401);
  const oldToken = browser.token;
  await browser.request("/api/auth/register", "POST", account);
  assert.equal((await browser.request("/api/auth/logout", "POST", {}, { "X-CSRF-Token": oldToken })).status, 403);
  db.prepare("UPDATE sessions SET expires = ?").run(Date.now() - 1);
  assert.equal((await browser.request("/api/auth/me")).status, 401);
});

test("login and registration rate limits return 429", async (t) => {
  const { client } = await setup(t, { loginLimit: 2, registerLimit: 1 });
  const browser = client();
  await browser.csrf();
  await browser.request("/api/auth/register", "POST", account);
  assert.equal((await browser.request("/api/auth/register", "POST", account)).status, 429);
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.equal((await browser.request("/api/auth/login", "POST", { ...account, password: "wrong-password" })).status, 401);
  }
  const limited = await browser.request("/api/auth/login", "POST", account);
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.get("retry-after"));
});

test("database and sessions survive reopening the backend", async (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), "yt-auth-"));
  const filename = path.join(directory, "test.sqlite");
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const db = openDatabase(filename);
  const app = createApp({ db, config });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/api/auth`;
  const csrf = await fetch(`${base}/csrf`);
  const token = (await csrf.json()).csrfToken;
  const registration = await fetch(`${base}/register`, { method: "POST", headers: {
    "Content-Type": "application/json", "X-CSRF-Token": token,
    Cookie: csrf.headers.get("set-cookie").split(";")[0], Origin: config.origin,
  }, body: JSON.stringify(account) });
  assert.equal(registration.status, 201);
  const cookie = registration.headers.get("set-cookie").split(";")[0];
  await registration.json();
  await new Promise((resolve) => server.close(resolve));
  app.locals.sessionStore.close();
  db.close();
  const reopened = await setup(t, { filename });
  assert.equal((await reopened.client().request("/api/auth/me", "GET", undefined, { Cookie: cookie })).body.user.email, account.email);
});

test("configuration rejects missing secrets and insecure production origins", () => {
  assert.throws(() => loadConfig({}), /SESSION_SECRET/);
  assert.throws(() => loadConfig({ SESSION_SECRET: config.secret, NODE_ENV: "production", CLIENT_ORIGIN: config.origin }), /HTTPS/);
  assert.throws(() => loadConfig({ SESSION_SECRET: config.secret, CLIENT_ORIGIN: config.origin + "/" }), /exact origin/);
});

test("production session cookies use Secure and the __Host- prefix", async (t) => {
  const productionConfig = { ...config, production: true, origin: "https://youtube.example", trustProxy: 1 };
  const { client } = await setup(t, { config: productionConfig });
  const response = await client().request("/api/auth/csrf", "GET", undefined, { Origin: productionConfig.origin, "X-Forwarded-Proto": "https" });
  assert.match(response.headers.get("set-cookie"), /^__Host-yt\.sid=/);
  assert.match(response.headers.get("set-cookie"), /; Secure/);
});

function fakeGoogle() {
  let flow;
  let identity = { sub: "google-subject-123", email: "abel@gmail.com", email_verified: true, name: "Abel Tesfaye" };
  return {
    get flow() { return flow; },
    set identity(value) { identity = value; },
    authorization(pending) {
      flow = pending;
      return { codeVerifier: "test-pkce-verifier", url: `https://accounts.google.com/o/oauth2/v2/auth?state=${pending.state}` };
    },
    verify(code, pending) {
      assert.equal(pending.codeVerifier, "test-pkce-verifier");
      if (code === "invalid-code") throw new Error("Google verification rejected");
      return { nonce: pending.nonce, ...identity };
    },
  };
}

test("Google sign-up creates one real user, rotates sessions, and preserves custom profile on later sign-ins", async (t) => {
  const googleAuth = fakeGoogle();
  const { db, client } = await setup(t, { googleAuth });
  const browser = client();
  await browser.csrf();
  const start = await browser.request("/api/auth/google/start", "POST", {});
  assert.equal(start.status, 200);
  assert.equal(new URL(start.body.url).hostname, "accounts.google.com");
  const anonymousCookie = browser.cookie;
  const callback = `/api/auth/google/callback?state=${googleAuth.flow.state}&code=verified-code`;
  const response = await browser.request(callback);
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), `${config.origin}/`);
  assert.notEqual(browser.cookie, anonymousCookie);
  const me = await browser.request("/api/auth/me");
  assert.equal(me.body.user.name, "Abel Tesfaye");
  assert.equal(me.body.user.avatar, "");
  assert.equal(me.body.user.isGoogleUser, true);
  assert.equal(me.body.user.google_sub, undefined);
  assert.equal(db.prepare("SELECT password_hash FROM users").get().password_hash, "");
  await browser.csrf();
  await browser.request("/api/auth/profile", "PATCH", { name: "Abel Tesfaye", avatar: "https://example.com/custom.png", handle: "@abel_creator" });
  await browser.request("/api/auth/logout", "POST", {});
  assert.equal((await browser.request(callback)).headers.get("location"), `${config.origin}/login?googleError=expired`);
  await browser.csrf();
  await browser.request("/api/auth/google/start", "POST", {});
  await browser.request(`/api/auth/google/callback?state=${googleAuth.flow.state}&code=next-code`);
  assert.equal((await browser.request("/api/auth/me")).body.user.avatar, "https://example.com/custom.png");
  assert.equal(db.prepare("SELECT count(*) AS count FROM users").get().count, 1);
});

test("Google callback rejects state mismatches, expiry, denial, wrong nonce, unverified email and invalid tokens", async (t) => {
  const googleAuth = fakeGoogle();
  const { db, client } = await setup(t, { googleAuth });
  const browser = client();
  await browser.csrf();
  assert.equal((await browser.request("/api/auth/google/start", "POST", {}, { "X-CSRF-Token": "bad" })).status, 403);
  await browser.request("/api/auth/google/start", "POST", {});
  assert.equal((await browser.request("/api/auth/google/callback?state=wrong&code=test")).headers.get("location"), `${config.origin}/login?googleError=expired`);
  googleAuth.flow.createdAt = Date.now() - 11 * 60 * 1000;
  // Session data is stored independently, so expire the persisted attempt explicitly.
  db.prepare("UPDATE sessions SET data = json_set(data, '$.googleAuth.createdAt', ?)").run(googleAuth.flow.createdAt);
  assert.equal((await browser.request(`/api/auth/google/callback?state=${googleAuth.flow.state}&code=test`)).headers.get("location"), `${config.origin}/login?googleError=expired`);
  for (const [identity, code, error, expected] of [
    [{ sub: "sub", email: "test@gmail.com", email_verified: true, nonce: "wrong" }, "code", "", "failed"],
    [{ sub: "sub", email: "test@gmail.com", email_verified: false }, "code", "", "failed"],
    [{ sub: "sub", email: "test@gmail.com", email_verified: true }, "invalid-code", "", "failed"],
    [{ sub: "sub", email: "test@gmail.com", email_verified: true }, "code", "access_denied", "cancelled"],
  ]) {
    googleAuth.identity = identity;
    await browser.request("/api/auth/google/start", "POST", {});
    const response = await browser.request(`/api/auth/google/callback?state=${googleAuth.flow.state}&code=${code}&error=${error}`);
    assert.equal(response.headers.get("location"), `${config.origin}/login?googleError=${expected}`);
    assert.equal((await browser.request("/api/auth/me")).status, 401);
  }
  assert.equal(db.prepare("SELECT count(*) AS count FROM users").get().count, 0);
});

test("Google cannot silently take over an existing email; the signed-in owner can link it", async (t) => {
  const googleAuth = fakeGoogle();
  googleAuth.identity = { sub: "linked-google-id", email: account.email, email_verified: true, name: "Test Creator" };
  const { client } = await setup(t, { googleAuth });
  const owner = client();
  await owner.csrf();
  const registered = await owner.request("/api/auth/register", "POST", account);
  const stranger = client();
  await stranger.csrf();
  await stranger.request("/api/auth/google/start", "POST", {});
  assert.equal((await stranger.request(`/api/auth/google/callback?state=${googleAuth.flow.state}&code=verified-code`)).headers.get("location"), `${config.origin}/login?googleError=existing_account`);
  assert.equal((await stranger.request("/api/auth/me")).status, 401);
  assert.equal((await stranger.request("/api/auth/google/start", "POST", { link: true })).status, 401);

  googleAuth.identity = { sub: "other-google-id", email: "someone-else@gmail.com", email_verified: true };
  await owner.request("/api/auth/google/start", "POST", { link: true });
  const mismatch = await owner.request(`/api/auth/google/callback?state=${googleAuth.flow.state}&code=verified-code`);
  assert.equal(mismatch.headers.get("location"), `${config.origin}/login?googleError=link_mismatch`);
  assert.equal((await owner.request("/api/auth/me")).body.user.isGoogleUser, false);
  googleAuth.identity = { sub: "linked-google-id", email: account.email, email_verified: true, name: "Test Creator" };
  await owner.request("/api/auth/google/start", "POST", { link: true });
  await owner.request(`/api/auth/google/callback?state=${googleAuth.flow.state}&code=verified-code`);
  const linked = await owner.request("/api/auth/me");
  assert.equal(linked.body.user.id, registered.body.user.id);
  assert.equal(linked.body.user.isGoogleUser, true);
  await owner.csrf();
  await owner.request("/api/auth/logout", "POST", {});
  await stranger.request("/api/auth/google/start", "POST", {});
  await stranger.request(`/api/auth/google/callback?state=${googleAuth.flow.state}&code=verified-code`);
  assert.equal((await stranger.request("/api/auth/me")).body.user.id, registered.body.user.id);
});

test("Google sign-in reports missing configuration", async (t) => {
  const { client } = await setup(t, { googleAuth: null });
  const browser = client();
  await browser.csrf();
  const response = await browser.request("/api/auth/google/start", "POST", {});
  assert.equal(response.status, 503);
  assert.match(response.body.error, /configured/);
});

test("Google authorization URL includes the configured client, redirect, nonce, state and PKCE", async () => {
  const google = createGoogleAuth({
    googleClientId: "test-client.apps.googleusercontent.com", googleClientSecret: "test-server-secret",
    googleRedirectUri: "http://localhost:5000/api/auth/google/callback",
  });
  const result = await google.authorization({ state: "random-state", nonce: "random-nonce" });
  const url = new URL(result.url);
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.searchParams.get("client_id"), "test-client.apps.googleusercontent.com");
  assert.equal(url.searchParams.get("redirect_uri"), "http://localhost:5000/api/auth/google/callback");
  assert.equal(url.searchParams.get("state"), "random-state");
  assert.equal(url.searchParams.get("nonce"), "random-nonce");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.ok(url.searchParams.get("code_challenge"));
  assert.ok(result.codeVerifier);
  assert.equal(url.searchParams.get("client_secret"), null);
});

test("Google users can set a password, then sign in with email; changes require the current password", async (t) => {
  const googleAuth = fakeGoogle();
  const { client } = await setup(t, { googleAuth });
  const browser = client();
  await browser.csrf();
  assert.equal((await browser.request("/api/auth/password", "POST", { password: account.password })).status, 401);
  await browser.request("/api/auth/google/start", "POST", {});
  await browser.request(`/api/auth/google/callback?state=${googleAuth.flow.state}&code=verified`);
  await browser.csrf();
  assert.equal((await browser.request("/api/auth/me")).body.user.hasPassword, false);
  assert.equal((await browser.request("/api/auth/password", "POST", { password: "short" })).status, 400);
  const oldCookie = browser.cookie;
  const saved = await browser.request("/api/auth/password", "POST", { password: account.password });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.user.hasPassword, true);
  assert.equal((await client().request("/api/auth/me", "GET", undefined, { Cookie: oldCookie })).status, 401);
  assert.equal((await browser.request("/api/auth/password", "POST", { password: "new-password-123" })).status, 400);
  assert.equal((await browser.request("/api/auth/password", "POST", { password: "new-password-123", currentPassword: account.password })).status, 200);
  await browser.request("/api/auth/logout", "POST", {});
  await browser.csrf();
  assert.equal((await browser.request("/api/auth/login", "POST", { email: "abel@gmail.com", password: "new-password-123" })).status, 200);
});

test("reset emails contain single-use expiring tokens, stored hashed; reset revokes sessions", async (t) => {
  const emails = [];
  const { db, client } = await setup(t, { sendResetEmail: async data => emails.push(data) });
  const owner = client();
  await owner.csrf();
  await owner.request("/api/auth/register", "POST", account);
  const visitor = client();
  await visitor.csrf();
  const unknown = await visitor.request("/api/auth/forgot-password", "POST", { email: "unknown@example.com" });
  const known = await visitor.request("/api/auth/forgot-password", "POST", { email: account.email });
  assert.deepEqual(known.body, unknown.body);
  assert.equal(emails.length, 1);
  assert.equal(emails[0].email, account.email);
  const tokenOf = mail => new URLSearchParams(new URL(mail.url).hash.slice(1)).get("token");
  const expired = tokenOf(emails[0]);
  assert.notEqual(db.prepare("SELECT token_hash FROM password_resets").get().token_hash, expired);
  db.prepare("UPDATE password_resets SET expires = ?").run(Date.now() - 1);
  assert.equal((await visitor.request("/api/auth/reset-password", "POST", { token: expired, password: "new-password-123" })).status, 400);
  await visitor.request("/api/auth/forgot-password", "POST", { email: account.email });
  const replaced = tokenOf(emails[1]);
  await visitor.request("/api/auth/forgot-password", "POST", { email: account.email });
  assert.equal((await visitor.request("/api/auth/reset-password", "POST", { token: replaced, password: "new-password-123" })).status, 400);
  const token = tokenOf(emails[2]);
  assert.equal((await visitor.request("/api/auth/reset-password", "POST", { token, password: "short" })).status, 400);
  assert.equal((await visitor.request("/api/auth/reset-password", "POST", { token, password: "new-password-123" }, { "X-CSRF-Token": "bad" })).status, 403);
  assert.equal((await visitor.request("/api/auth/reset-password", "POST", { token, password: "new-password-123" })).status, 200);
  assert.equal((await owner.request("/api/auth/me")).status, 401);
  await visitor.csrf();
  assert.equal((await visitor.request("/api/auth/reset-password", "POST", { token, password: "other-password" })).status, 400);
  assert.equal((await visitor.request("/api/auth/login", "POST", account)).status, 401);
  assert.equal((await visitor.request("/api/auth/login", "POST", { ...account, password: "new-password-123" })).status, 200);
});

test("recovery reports missing configuration and rejects malformed emails", async (t) => {
  const { client } = await setup(t, { sendResetEmail: null });
  const browser = client();
  await browser.csrf();
  assert.equal((await browser.request("/api/auth/forgot-password", "POST", { email: "invalid" })).status, 400);
  assert.equal((await browser.request("/api/auth/forgot-password", "POST", { email: account.email })).status, 503);
});

test("delivery failure invalidates the reset token without revealing account existence", async (t) => {
  const { db, client } = await setup(t, { sendResetEmail: async () => { throw new Error("delivery failed"); } });
  const browser = client();
  await browser.csrf();
  await browser.request("/api/auth/register", "POST", account);
  const known = await browser.request("/api/auth/forgot-password", "POST", { email: account.email });
  const unknown = await browser.request("/api/auth/forgot-password", "POST", { email: "missing@example.com" });
  assert.deepEqual(known.body, unknown.body);
  assert.equal(db.prepare("SELECT count(*) AS total FROM password_resets").get().total, 0);
});

test("video reactions, subscriptions and comments persist and are isolated between accounts", async (t) => {
  const { db, client } = await setup(t);
  const video = "dQw4w9WgXcQ", otherVideo = "fJ9rUzIMcZQ";
  const owner = client(), other = client(), guest = client();
  await owner.csrf(); await other.csrf(); await guest.csrf();
  await owner.request("/api/auth/register", "POST", account);
  await other.request("/api/auth/register", "POST", { ...account, email: "other@example.com" });
  const route = `/api/auth/videos/${video}`;
  assert.equal((await guest.request(`${route}/reaction`, "PUT", { reaction: "like" })).status, 401);
  assert.equal((await owner.request(`${route}/reaction`, "PUT", { reaction: "like" }, { "X-CSRF-Token": "bad" })).status, 403);
  assert.equal((await owner.request(`${route}/reaction`, "PUT", { reaction: "like" })).body.likes, 1);
  assert.equal((await owner.request(`${route}/reaction`, "PUT", { reaction: "like" })).body.likes, 1);
  const disliked = await owner.request(`${route}/reaction`, "PUT", { reaction: "dislike" });
  assert.equal(disliked.body.likes, 0); assert.equal(disliked.body.dislikes, 1);
  assert.equal((await other.request(route)).body.reaction, null);
  assert.equal((await guest.request(route)).body.reaction, null);
  await owner.request(`${route}/reaction`, "PUT", { reaction: null });
  assert.equal((await owner.request(route)).body.dislikes, 0);
  assert.equal((await owner.request(`${route}/reaction`, "PUT", { reaction: "invalid" })).status, 400);
  assert.equal((await owner.request("/api/auth/videos/bad/reaction", "PUT", { reaction: "like" })).status, 400);
  const subscribed = await owner.request("/api/auth/subscriptions/UCchannel", "PUT", { subscribed: true, channelTitle: "Test Channel" });
  assert.equal(subscribed.body.subscribed, true);
  await owner.request("/api/auth/subscriptions/UCchannel", "PUT", { subscribed: true, channelTitle: "Test Channel" });
  assert.equal((await owner.request("/api/auth/subscriptions")).body.subscriptions.length, 1);
  assert.equal((await other.request("/api/auth/subscriptions")).body.subscriptions.length, 0);
  assert.equal((await owner.request(`${route}?channelId=UCchannel`)).body.subscribed, true);
  assert.equal((await other.request(`${route}?channelId=UCchannel`)).body.subscribed, false);
  const created = await owner.request(`${route}/comments`, "POST", { text: "  Great video!  ", userId: "forged" });
  assert.equal(created.status, 201);
  assert.equal(created.body.comment.text, "Great video!");
  assert.equal(created.body.comment.name, account.name);
  assert.equal((await other.request(`/api/auth/videos/${otherVideo}`)).body.comments.length, 0);
  assert.equal((await guest.request(route)).body.comments.length, 1);
  assert.equal((await other.request(`${route}/comments/${created.body.comment.id}`, "DELETE", {})).status, 404);
  assert.equal((await owner.request(`${route}/comments`, "POST", { text: " " })).status, 400);
  assert.equal((await owner.request(`${route}/comments`, "POST", { text: "x".repeat(2001) })).status, 400);
  await owner.request("/api/auth/logout", "POST", {});
  await owner.csrf();
  await owner.request("/api/auth/login", "POST", account);
  assert.equal((await owner.request(route)).body.comments[0].id, created.body.comment.id);
  assert.equal((await owner.request("/api/auth/subscriptions")).body.subscriptions.length, 1);
  assert.equal((await owner.request(`${route}/comments/${created.body.comment.id}`, "DELETE", {})).status, 200);
  assert.equal((await owner.request(route)).body.commentCount, 0);
  await owner.request("/api/auth/subscriptions/UCchannel", "PUT", { subscribed: false });
  assert.equal(db.prepare("SELECT count(*) AS n FROM subscriptions").get().n, 0);
});

test("video uploads validate files, support playback ranges, and notify only their owners/subscribers", async (t) => {
  const { readdirSync } = require("node:fs");
  const directory = mkdtempSync(path.join(tmpdir(), "yt-upload-"));
  const { db, client, base } = await setup(t, { config: { ...config, uploadDirectory: directory, maxUploadBytes: 64 } });
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const owner = client(), subscriber = client(), stranger = client(), guest = client();
  for (const [browser, email] of [[owner, "owner@example.com"], [subscriber, "subscriber@example.com"], [stranger, "stranger@example.com"]]) {
    await browser.csrf(); await browser.request("/api/auth/register", "POST", { ...account, email });
  }
  const ownerId = (await owner.request("/api/auth/me")).body.user.id;
  await subscriber.request(`/api/auth/subscriptions/${ownerId}`, "PUT", { subscribed: true, channelTitle: "Owner" });
  const valid = Buffer.from([0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]);
  async function upload(browser, bytes = valid, type = "video/mp4", title = "My first upload", headers = {}) {
    const form = new FormData();
    form.append("title", title); form.append("description", "A community video");
    form.append("video", new Blob([bytes], { type }), "clip.mp4");
    const response = await fetch(base + "/api/auth/uploads", { method: "POST", headers: { Origin: config.origin, Cookie: browser.cookie, "X-CSRF-Token": browser.token || "", ...headers }, body: form });
    return { status: response.status, body: await response.json() };
  }
  await guest.csrf();
  assert.equal((await upload(guest)).status, 401);
  assert.equal((await upload(owner, valid, "video/mp4", "Title", { "X-CSRF-Token": "bad" })).status, 403);
  assert.equal((await upload(owner, Buffer.from("not a video"))).status, 400);
  assert.equal((await upload(owner, valid, "text/html")).status, 400);
  assert.equal((await upload(owner, valid, "video/mp4", " ")).status, 400);
  assert.equal((await upload(owner, Buffer.alloc(65))).status, 413);
  assert.equal(readdirSync(directory).length, 0);
  const result = await upload(owner);
  assert.equal(result.status, 201);
  const video = result.body.video;
  assert.equal(video.channelId, ownerId);
  assert.equal(video.filename, undefined);
  assert.equal((await guest.request("/api/auth/uploads")).body.videos.length, 1);
  assert.equal((await guest.request(`/api/auth/uploads/${video.id}`)).body.video.title, "My first upload");
  assert.equal((await owner.request("/api/auth/uploads?mine=1")).body.videos.length, 1);
  assert.equal((await subscriber.request("/api/auth/uploads?mine=1")).body.videos.length, 0);
  assert.equal((await guest.request(`/api/auth/uploads?channelId=${ownerId}`)).body.videos.length, 1);
  const playback = await fetch(base + video.mediaUrl, { headers: { Range: "bytes=0-7" } });
  assert.equal(playback.status, 206);
  assert.equal(playback.headers.get("content-type"), "video/mp4");
  assert.equal(playback.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.deepEqual(Buffer.from(await playback.arrayBuffer()), valid.subarray(0, 8));
  assert.equal((await owner.request("/api/auth/notifications")).body.unreadCount, 1);
  const notices = (await subscriber.request("/api/auth/notifications")).body;
  assert.equal(notices.unreadCount, 1);
  assert.equal(notices.notifications[0].link, `/uploads/${video.id}`);
  assert.equal((await stranger.request("/api/auth/notifications")).body.notifications.length, 0);
  assert.equal((await stranger.request(`/api/auth/notifications/${notices.notifications[0].id}/read`, "PATCH", {})).status, 404);
  assert.equal((await subscriber.request(`/api/auth/notifications/${notices.notifications[0].id}/read`, "PATCH", {})).status, 200);
  assert.equal((await subscriber.request("/api/auth/notifications")).body.unreadCount, 0);
  await subscriber.request(`/api/auth/videos/${video.id}/comments`, "POST", { text: "Great upload!" });
  assert.equal((await owner.request("/api/auth/notifications")).body.unreadCount, 2);
  await owner.request("/api/auth/notifications/read", "PATCH", {});
  assert.equal((await owner.request("/api/auth/notifications")).body.unreadCount, 0);
  assert.equal((await guest.request("/api/auth/notifications")).status, 401);
  assert.equal(db.prepare("SELECT count(*) AS n FROM uploads").get().n, 1);
});
