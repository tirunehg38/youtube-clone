function createResetEmail(config) {
  if (config.resetEmailProvider === "gmail") {
    if (!config.gmailUser || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.gmailUser) || !config.gmailAppPassword) return null;
    const transport = require("nodemailer").createTransport({
      host: "smtp.gmail.com", port: 465, secure: true,
      auth: { user: config.gmailUser, pass: config.gmailAppPassword },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
      disableFileAccess: true, disableUrlAccess: true,
    });
    return async ({ email, url }) => {
      const result = await transport.sendMail({
        from: { name: "YouTube Clone", address: config.gmailUser }, to: email,
        subject: "Reset your YouTube clone password",
        text: `Use this link to set a new password: ${url}\n\nThis link expires in 30 minutes and can only be used once. If you did not request it, ignore this email.`,
      });
      if (!result.accepted?.length) throw new Error("Password reset email delivery failed");
    };
  }
  if (config.resetEmailProvider && config.resetEmailProvider !== "resend") return null;
  if (!config.resetEmailKey || !config.resetEmailFrom) return null;
  return async ({ email, url }) => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${config.resetEmailKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.resetEmailFrom, to: [email], subject: "Reset your YouTube clone password",
        text: `Use this link to set a new password: ${url}\n\nThis link expires in 30 minutes and can only be used once. If you did not request it, ignore this email.` }),
    });
    if (!response.ok) throw new Error("Password reset email delivery failed");
  };
}
module.exports = { createResetEmail };
