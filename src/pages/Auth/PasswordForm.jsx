import React, { useState } from "react";

export default function PasswordForm({ hasPassword = false, onSave, label = "Save password" }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError(""); setMessage("");
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const result = await onSave({ password, currentPassword });
      setMessage(result.message || "Password saved. You can now sign in with your email and password.");
      setPassword(""); setConfirm(""); setCurrentPassword("");
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <form className="auth-form" onSubmit={submit}>
    {error && <div className="auth-alert error" role="alert">{error}</div>}
    {message && <div className="auth-alert success" role="status">{message}</div>}
    {hasPassword && <div className="form-group">
      <label htmlFor="current-password">Current password</label>
      <input className="input-field" id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} disabled={busy} />
    </div>}
    <div className="form-group">
      <label htmlFor="new-password">New password</label>
      <input className="input-field" id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} />
      <span className="password-help">Use at least 8 characters.</span>
    </div>
    <div className="form-group">
      <label htmlFor="confirm-password">Confirm new password</label>
      <input className="input-field" id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy} />
    </div>
    <button className="auth-submit-btn" type="submit" disabled={busy}>{busy ? "Saving..." : label}</button>
  </form>;
}
