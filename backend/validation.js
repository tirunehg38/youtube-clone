function fail(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

function credentials(body, registering = false) {
  if (!body || typeof body.email !== "string" || typeof body.password !== "string") {
    fail("Email and password are required.");
  }
  const email = body.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Please enter a valid email address.");
  const password = body.password;
  if (!password || Buffer.byteLength(password, "utf8") > 72) fail("Password must be between 1 and 72 UTF-8 bytes.");
  if (registering && password.length < 8) fail("Password must be at least 8 characters.");
  return { email, password };
}

function avatarValue(value = "") {
  if (typeof value !== "string") fail("Avatar must be an image URL or uploaded image.");
  const avatar = value.trim();
  if (!avatar) return "";
  if (/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar)) {
    if (Buffer.from(avatar.split(",")[1], "base64").length > 5 * 1024 * 1024) fail("Avatar must be at most 5MB.");
    return avatar;
  }
  try {
    const url = new URL(avatar);
    if (url.protocol === "https:" && !url.username && !url.password && avatar.length <= 2048) return avatar;
  } catch { /* Report the same validation error for malformed URLs. */ }
  fail("Choose a PNG, JPEG, WebP or GIF image (up to 5MB), or an HTTPS image URL.");
}

function profile(body, withHandle = false) {
  if (!body || typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 80) {
    fail("Name must be between 2 and 80 characters.");
  }
  const result = { name: body.name.trim(), avatar: avatarValue(body.avatar) };
  if (withHandle) {
    if (typeof body.handle !== "string") fail("Handle is required.");
    result.handle = `@${body.handle.trim().replace(/^@/, "")}`;
    if (!/^@[a-zA-Z0-9_]{3,40}$/.test(result.handle)) fail("Handle must contain 3–40 letters, numbers or underscores.");
  }
  return result;
}

module.exports = { credentials, profile };
