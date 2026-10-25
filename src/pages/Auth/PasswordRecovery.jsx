import React, { useState } from "react";
import { Link } from "react-router-dom";
import { authRequest } from "../../api/auth";
import PasswordForm from "./PasswordForm";
import "./Auth.css";

export default function PasswordRecovery({ reset = false }) {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") || "");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  async function requestLink(event) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try { setMessage((await authRequest("/forgot-password", "post", { email })).message); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <div className="auth-page-wrapper"><div className="auth-card">
    <div className="auth-header">
      <h1 className="auth-title">{reset ? "Reset password" : "Forgot password?"}</h1>
      <p className="auth-subtitle">{reset ? "Choose a new password for your account." : "Enter your account email to receive a reset link."}</p>
    </div>
    {error && <div className="auth-alert error" role="alert">{error}</div>}
    {message && <div className="auth-alert success" role="status">{message}</div>}
    {reset ? (!token ? <p role="alert">This reset link is incomplete. <Link className="auth-footer-link" to="/forgot-password">Request a new link</Link></p> :
      !done && <PasswordForm label="Reset password" onSave={async data => {
        const result = await authRequest("/reset-password", "post", { password: data.password, token });
        setDone(true); setMessage(result.message); return result;
      }} />) : <form className="auth-form" onSubmit={requestLink}>
        <div className="form-group"><label htmlFor="recovery-email">Email</label>
          <input className="input-field" id="recovery-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} disabled={busy} />
        </div>
        <button className="auth-submit-btn" disabled={busy}>{busy ? "Sending..." : "Send reset link"}</button>
      </form>}
    {reset && !done && token && <div className="auth-footer"><Link className="auth-footer-link" to="/forgot-password">Request a new reset link</Link></div>}
    <div className="auth-footer"><Link className="auth-footer-link" to="/login">Back to sign in</Link></div>
  </div></div>;
}
