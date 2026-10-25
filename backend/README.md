# YouTube Clone authentication API

Extends the existing Express backend. SQLite stores users and sessions in one
database; no database server, cloud account, or manual schema setup is required.
Use Node.js 22 or 24 LTS and npm. The React app continues to use Create React App,
React Router, Axios, Material UI, and its existing styles.

## Local setup

From the project root, install frontend dependencies with `npm ci`. Then:

```bash
cd backend
npm ci
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

If `backend/.env` already has your settings, retain it instead of copying over it.
Paste the generated random value into `SESSION_SECRET` in `backend/.env`. Keep
this secret unchanged between server restarts to preserve existing sessions.
Then run `npm run dev` (or `npm start`). The API listens on port 5000.

In another terminal, from the project root:

```bash
cp .env.example .env
# Set REACT_APP_YOUTUBE_API_KEY in .env to your existing YouTube Data API key.
npm start
```

Retain an existing root `.env` if one is already configured. Open
**http://localhost:3000**. Use `localhost` for both servers; mixing it with
`127.0.0.1` changes cookie behavior. Restart CRA after changing frontend variables.

`backend/data/youtube.sqlite` is created automatically on the first API startup.
It contains both users and sessions, with an initial schema created by
`database.js`. `DATABASE_PATH` can point elsewhere; relative paths resolve from
`backend/`. Keep the file and its WAL files on persistent, private storage.
There is no seeded demo account. Old localStorage accounts are untrusted mock
data and are removed from the browser; register a new account in the real API.

## Configuration

| Variable | Location | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | backend/.env | Required random secret, at least 32 characters; never put it in frontend variables |
| `PORT` | backend/.env | API port, default 5000 |
| `CLIENT_ORIGIN` | backend/.env | Exact allowed browser origin, default http://localhost:3000, no trailing slash |
| `DATABASE_PATH` | backend/.env | SQLite file, default data/youtube.sqlite |
| `NODE_ENV` | backend/.env | Set production for HTTPS-only session cookies |
| `TRUST_PROXY` | backend/.env | Default 0; set 1 only behind exactly one trusted reverse proxy |
| `GOOGLE_CLIENT_ID` | backend/.env | Google Cloud OAuth web client ID |
| `GOOGLE_CLIENT_SECRET` | backend/.env | Server-only Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | backend/.env | Exact registered callback URL, default http://localhost:5000/api/auth/google/callback |
| `REACT_APP_API_URL` | root .env | API origin, default http://localhost:5000, no trailing slash |
| `REACT_APP_YOUTUBE_API_KEY` | root .env | Browser API key for existing YouTube functionality |

Environment files, dependency directories, database files, and build output are
ignored by Git. Only the `.env.example` templates should be committed. Frontend
`REACT_APP_*` values are public in the browser bundle: restrict the YouTube key by
HTTP referrer and to the YouTube Data API in Google Cloud. If a key was previously
published, rotate it there; removing it from source does not remove Git history.

## Authentication and endpoints

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET | `/` and `/api/status` | Existing health checks |
| GET | `/api/auth/csrf` | Creates/returns the current session's CSRF token |
| POST | `/api/auth/register` | Validates name/email/password/avatar, creates user, signs in; returns 201 |
| POST | `/api/auth/login` | Verifies credentials and rotates session ID |
| GET | `/api/auth/me` | Returns the current user; 401 without a valid session |
| PATCH | `/api/auth/profile` | Protected: persists name, avatar and handle |
| POST | `/api/auth/google/start` | CSRF-protected: returns Google authorization URL; accepts `{ link: true }` for signed-in account linking |
| GET | `/api/auth/google/callback` | Validates OAuth state, code, PKCE and ID-token nonce; creates or restores a session |
| POST | `/api/auth/logout` | Deletes the server session and clears the browser cookie |

JSON request bodies: registration accepts `{ name, email, password, avatar? }`,
login accepts `{ email, password }`, profile accepts `{ name, avatar, handle }`,
and logout accepts `{}`. Every write requires `Content-Type: application/json`
and `X-CSRF-Token` from `/csrf` or the latest login/registration response.
Clients must preserve cookies, including the anonymous CSRF session cookie.
Successful authentication and profile responses expose `user`, never its hash.
Errors use `{ error }` and appropriate HTTP status codes (400, 401, 403, 409, 429).

Passwords are hashed with bcrypt cost 12, require at least 8 characters on
registration, and must fit bcrypt's 72 UTF-8 byte limit. Email is trimmed and
normalized to lowercase; a database constraint prevents duplicates. Names are
2–80 characters; handles contain 3–40 letters, digits or underscores. The
existing avatar upload UI supports PNG, JPEG, WebP and GIF up to 5MB, or HTTPS
image URLs. SVG and arbitrary data URLs are rejected.

The browser holds an HttpOnly, SameSite=Lax cookie with an opaque signed session
ID. User records and sessions stay server-side; passwords and session IDs are never
written to localStorage. Sessions expire after seven days and survive backend
restarts. Logout invalidates the server-side session, including replay of the
old cookie. The UI restores `/me` on refresh and rechecks it when a tab regains
focus. The server enforces authentication on every protected API request.

The React `/account` route is protected and redirects anonymous visitors to
login, preserving their destination. Home, search and video routes remain
public. Account profile editing and sign-out remain in the existing navbar menu.
The demo login button, simulated Google users and preset portraits have been
removed. New email and Google accounts use initials from the first two words
in the user's name (for example Abel Tesfaye → AT), including non-Latin names.
A single name displays one initial. Google account photos are not automatically
imported. Users can upload a photo after signing in through the navbar profile
editor, or choose **Use my initials** and save to remove their photo. Existing
custom profile images are preserved.

## Enable real Google login and signup

The implementation uses Google's authorization code flow with PKCE, a random
session-bound state, a ten-minute attempt lifetime, and an ID-token nonce.
The backend verifies Google's ID-token signature, issuer, expiration, audience
and verified email using `google-auth-library`. Tokens and the OAuth client
secret are never sent to the React app or stored in localStorage.

1. Open [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
   and create or select your project.
2. Configure the Google Auth Platform / OAuth consent screen with your app's
   name, support email and audience. For an external app in testing mode, add
   the Google accounts you want to test under **Test users**.
3. Create an OAuth client with application type **Web application**.
4. Add this exact **Authorized redirect URI**:
   `http://localhost:5000/api/auth/google/callback`.
   If adding an authorized JavaScript origin, use `http://localhost:3000`.
5. Copy the client ID and client secret into **backend/.env**:

   ```dotenv
   GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
   ```

6. Restart the backend. No Google secret belongs in the frontend `.env`.
7. Open `/login` or `/signup`, choose the Google button, and select your real
   Google account on Google's page. The first successful login creates a user
   with an initials avatar; later logins reuse the same Google subject ID and
   preserve any profile edits. You return to `/account` signed in.
8. Sign out and repeat to test login. Cancel on Google's consent screen to
   confirm the app shows a helpful error. If you see `redirect_uri_mismatch`,
   compare the configured callback URL and Google Console entry character for
   character, including port, protocol and path.

If the same email already has a password account, sign in with its password,
open **Your account** from the navbar, then choose **Link Google account** and
select the matching Google email. Future Google logins use the same user.
Emails are not automatically merged, and Google-only users have no usable
password until a password-setting flow is added. Google sign-in does not
request access to your YouTube account or videos.

Google credentials must be supplied by the project owner. Until they are
configured, the buttons report that Google sign-in needs configuration.
For deployment, register the production HTTPS callback in Google Cloud and
set `GOOGLE_REDIRECT_URI` to that exact value. See Google's
[web-server OAuth guide](https://developers.google.com/identity/protocols/oauth2/web-server)
and [backend identity verification guide](https://developers.google.com/identity/sign-in/web/backend-auth).

## Manual test

1. Visit `/account` while signed out: you should reach `/login`.
2. Visit `/signup`; create a user with a unique email and a password of at least
   eight characters. Confirm the navbar avatar/name and `/account` details.
3. Refresh the page and restart the backend. Your session should still work.
4. Edit your name, avatar and handle through the navbar menu; refresh to verify
   that the changes persisted.
5. Sign out. `/account` should now redirect to login; `/api/auth/me` returns 401.
6. Try a wrong password: expect a helpful invalid-credentials message. Sign in
   with the correct password; a previous protected destination is restored.
7. Try registering the same email with different capitalization: expect the
   duplicate-email message. Try a short password or invalid email for validation.
8. Try more than 10 login requests within 15 minutes: expect 429 and a retry
   message. Registration allows 5 requests per IP per 15 minutes. These counts
   include invalid and successful requests; wait 15 minutes or restart the API
   to reset the in-memory counters while developing.
9. In browser developer tools, confirm `yt.sid` is HttpOnly and SameSite=Lax,
   and that localStorage contains no authentication database or session.

For an HTTP-only smoke test (requires curl; generates a test account):

```bash
curl -s -c /tmp/yt-cookies http://localhost:5000/api/auth/csrf
# Copy csrfToken from that response as TOKEN below.
curl -i -b /tmp/yt-cookies -c /tmp/yt-cookies \
  -H 'Origin: http://localhost:3000' \
  -H 'Content-Type: application/json' -H 'X-CSRF-Token: TOKEN' \
  -d '{"name":"Test Creator","email":"test@example.com","password":"a-long-test-password"}' \
  http://localhost:5000/api/auth/register
curl -i -b /tmp/yt-cookies http://localhost:5000/api/auth/me
# Use the NEW csrfToken from the registration response for logout.
curl -i -b /tmp/yt-cookies -c /tmp/yt-cookies \
  -H 'Content-Type: application/json' -H 'X-CSRF-Token: NEW_TOKEN' \
  -d '{}' http://localhost:5000/api/auth/logout
curl -i -b /tmp/yt-cookies http://localhost:5000/api/auth/me
```

## Automated checks

```bash
# From backend/: uses isolated databases and ephemeral HTTP ports.
npm test

# From project root:
CI=true npm test -- --watchAll=false --runInBand
npm run build
```

The backend suite tests registration, bcrypt verification, duplicate email,
validation, invalid credentials, profile persistence, session rotation,
CSRF/origin checks, anonymous access, expiry, logout replay, rate limits,
database/session persistence across restart, and production cookie flags.
Google integration tests exercise the application flow with a stubbed Google
service boundary: account creation and reuse, session rotation, profile
preservation, CSRF, state, expiry, nonce, unverified email, rejected codes,
consent cancellation, and explicit linking. These tests do not replace the live
Google sign-in check after you configure your OAuth credentials.
Frontend tests cover restoration, removal of mock plaintext data, login,
failed/successful logout, tab-focus session expiry, name initials, uploaded
photos, and fallback to initials after image loading failures.

## Deployment

Use HTTPS with `NODE_ENV=production`, a strong secret, and an HTTPS
`CLIENT_ORIGIN`. The cookie is then Secure and named `__Host-yt.sid`. Serve the
frontend and API on the same site (for example app.example.com and
api.example.com), or proxy `/api` under the frontend origin and set
`REACT_APP_API_URL` to that origin. Unrelated hosting domains are not supported
by this SameSite=Lax configuration. Configure your frontend host to serve
`index.html` for React routes such as `/account`.

SQLite and the rate limiter here target one API process on a persistent disk.
Multiple replicas need a shared database/session store and a shared rate-limit
store. Rate-limit counters reset on restart. Only enable proxy trust when the
network topology matches the configured single proxy; do not expose a trusted
proxy configuration directly to untrusted clients.

Security references: [Express session documentation](https://expressjs.com/en/resources/middleware/session/),
[bcrypt password limits](https://www.npmjs.com/package/bcrypt), and
[express-rate-limit usage](https://github.com/express-rate-limit/express-rate-limit/blob/main/docs/quickstart/usage.mdx).

## Passwords and recovery

Google users can open **Your account → Set a password** and then sign in with
email and that password. Changing an existing password requires the current
password. Saving it revokes other sessions and rotates the current session.

**Forgot password?** on the sign-in page sends an email using
[Resend's email API](https://resend.com/docs/api-reference/emails/send-email).
Set these values in `backend/.env`, then restart the backend:

```env
RESEND_API_KEY=your-resend-api-key
PASSWORD_RESET_FROM=YouTube Clone <accounts@your-verified-domain.com>
```

Use a verified sender domain in Resend. No emails can be delivered until these
credentials are configured. Missing configuration produces a clear unavailable
message. Delivery failures are logged without exposing credentials or tokens;
the public response stays identical for known and unknown addresses.

Reset links use the configured `CLIENT_ORIGIN`, expire after 30 minutes, and
work once. Only SHA-256 token hashes are stored. A new request replaces the
previous link; resetting a password revokes existing sessions. Tokens are in the
URL fragment so they are not sent in HTTP requests or referrers. Keep production
`CLIENT_ORIGIN` on HTTPS. Google sign-in continues to work after setting or
resetting a password.

## Video interactions

Signed-in users can like/dislike videos (one reaction per video), subscribe or
unsubscribe to channels, and post/delete their own comments. These actions are
stored in this app's SQLite database and survive sign-out and backend restarts.
They do not modify the user's YouTube account. The sidebar shows actual saved
subscriptions; selecting a channel opens a channel-filtered search.

All routes below are under `/api/auth`. Writes require the existing session
cookie, allowed Origin, JSON body and CSRF token, and are rate limited.

| Method | Route | Behavior |
| --- | --- | --- |
| GET | `/videos/:videoId?channelId=...` | Public comments/counts plus current user's reaction/subscription |
| PUT | `/videos/:videoId/reaction` | `{ reaction: "like", "dislike", or null }` |
| POST | `/videos/:videoId/comments` | `{ text }`, up to 2000 characters |
| DELETE | `/videos/:videoId/comments/:commentId` | Delete only your own comment |
| GET | `/subscriptions` | List current user's channels |
| PUT | `/subscriptions/:channelId` | `{ subscribed: boolean, channelTitle }` |

Watch-page recommendations search by the video's title/tags and category, rank
by topic overlap and channel, exclude the playing video, and cache results for
five minutes. If no topic matches exist, search uses the same channel. API/quota
failures display a retry message rather than unrelated curated videos.

### Gmail delivery

To send password reset links from Gmail, set these in `backend/.env`:

```env
PASSWORD_RESET_PROVIDER=gmail
GMAIL_USER=your-address@gmail.com
GMAIL_APP_PASSWORD=your-16-character-google-app-password
```

Enable Google 2-Step Verification, then create an App Password at
https://myaccount.google.com/apppasswords . Use this App Password rather than your
normal Google password. Spaces in the displayed App Password are removed when
loading configuration. Restart the backend after editing `.env`.

Gmail uses encrypted SMTP on `smtp.gmail.com:465`, authenticates as `GMAIL_USER`,
and sends from that same address. Choosing Gmail ignores Resend credentials.
Missing Gmail credentials keep recovery unavailable. Do not commit these secrets.

## Uploads and notifications

Use **Create** in the header to upload an MP4 or WebM video (up to 100 MB).
The server validates the file header, stores files under `backend/data/uploads`,
and stores metadata in SQLite. Published uploads appear on the home page and
play at `/uploads/:videoId` using the browser's native video player. Playback
supports HTTP byte ranges. Files must use a codec supported by the viewer's
browser; this app does not transcode uploads. Keep `backend/data` on persistent
storage when hosting the backend.

The bell shows persistent notifications for your published videos, uploads by
community creators you subscribe to, and other users' comments on your uploads.
Unread counts refresh every 30 seconds and on window focus. Users can open a
notification to mark it read, or mark all their notifications read. Notifications
and upload writes require a signed-in session and CSRF protection. Uploads have
an additional limit of 10 per hour per IP.

| Method | Route | Behavior |
| --- | --- | --- |
| POST | `/api/auth/uploads` | Multipart `video`, `title`, `description`; CSRF header required |
| GET | `/api/auth/uploads` | Latest public uploads; optional `mine=1` or `channelId` filter |
| GET | `/api/auth/uploads/:id` | Public upload metadata |
| GET | `/api/media/:id` | Public video playback, with byte-range support |
| GET | `/api/auth/notifications` | Current user's notifications and unread count |
| PATCH | `/api/auth/notifications/:id/read` | Mark one owned notification read |
| PATCH | `/api/auth/notifications/read` | Mark all current user's notifications read |
