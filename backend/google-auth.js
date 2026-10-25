const { OAuth2Client } = require("google-auth-library");

function createGoogleAuth(config) {
  if (!config.googleClientId || !config.googleClientSecret) return null;
  const client = new OAuth2Client({
    clientId: config.googleClientId,
    clientSecret: config.googleClientSecret,
    redirectUri: config.googleRedirectUri,
  });
  return {
    async authorization(flow) {
      const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
      return {
        codeVerifier,
        url: client.generateAuthUrl({
          scope: ["openid", "email", "profile"],
          state: flow.state, nonce: flow.nonce, prompt: "select_account",
          code_challenge: codeChallenge, code_challenge_method: "S256",
        }),
      };
    },
    async verify(code, flow) {
      const { tokens } = await client.getToken({ code, codeVerifier: flow.codeVerifier });
      if (!tokens.id_token) throw new Error("Missing Google ID token");
      // Checks Google's signature, issuer, expiry and this application's audience.
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: config.googleClientId });
      return ticket.getPayload();
    },
  };
}

module.exports = { createGoogleAuth };
