const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createResetEmail } = require("../reset-email");

test("reset email uses configured sender and recipient and rejects delivery failures", async (t) => {
  const calls = [];
  const mocked = t.mock.method(global, "fetch", async (...args) => {
    calls.push(args);
    return { ok: true };
  });
  const send = createResetEmail({ resetEmailKey: "test-key", resetEmailFrom: "accounts@example.com" });
  await send({ email: "user@example.com", url: "https://app.example.com/reset-password#token=test" });
  assert.equal(calls[0][0], "https://api.resend.com/emails");
  assert.equal(calls[0][1].headers.Authorization, "Bearer test-key");
  const message = JSON.parse(calls[0][1].body);
  assert.equal(message.from, "accounts@example.com");
  assert.deepEqual(message.to, ["user@example.com"]);
  assert.match(message.text, /https:\/\/app.example.com\/reset-password#token=test/);
  mocked.mock.mockImplementation(async () => ({ ok: false }));
  await assert.rejects(send({ email: "user@example.com", url: "https://app.example.com/reset-password#token=test" }), /delivery failed/);
  assert.equal(createResetEmail({}), null);
});

test("Gmail delivery uses encrypted SMTP and sends from the authenticated account", async (t) => {
  const nodemailer = require("nodemailer");
  let options, message;
  const transport = { sendMail: async mail => { message = mail; return { accepted: [mail.to] }; } };
  t.mock.method(nodemailer, "createTransport", config => { options = config; return transport; });
  const send = createResetEmail({ resetEmailProvider: "gmail", gmailUser: "sender@gmail.com", gmailAppPassword: "test-app-password" });
  await send({ email: "recipient@example.com", url: "http://localhost:3001/reset-password#token=example" });
  assert.equal(options.host, "smtp.gmail.com");
  assert.equal(options.port, 465);
  assert.equal(options.secure, true);
  assert.equal(options.auth.user, "sender@gmail.com");
  assert.equal(message.from.address, options.auth.user);
  assert.equal(message.to, "recipient@example.com");
  assert.match(message.text, /reset-password#token=example/);
  transport.sendMail = async () => ({ accepted: [], rejected: ["recipient@example.com"] });
  await assert.rejects(send({ email: "recipient@example.com", url: "http://localhost:3001/reset-password#token=example" }), /delivery failed/);
  transport.sendMail = async () => { throw new Error("SMTP authentication failed"); };
  await assert.rejects(send({ email: "recipient@example.com", url: "http://localhost:3001/reset-password#token=example" }), /authentication failed/);
});

test("Gmail requires valid sender and credentials and does not fall back to Resend", () => {
  for (const extra of [{}, { gmailUser: "invalid", gmailAppPassword: "secret" }, { gmailUser: "sender@gmail.com" }]) {
    assert.equal(createResetEmail({ resetEmailProvider: "gmail", resetEmailKey: "key", resetEmailFrom: "sender@example.com", ...extra }), null);
  }
});

test("Gmail configuration strips App Password display spaces", () => {
  const { loadConfig } = require("../config");
  const config = loadConfig({ SESSION_SECRET: "test-secret-with-at-least-thirty-two-characters", PASSWORD_RESET_PROVIDER: "gmail",
    GMAIL_USER: " sender@gmail.com ", GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop" });
  assert.equal(config.gmailUser, "sender@gmail.com");
  assert.equal(config.gmailAppPassword, "abcdefghijklmnop");
  assert.equal(config.resetEmailProvider, "gmail");
});
