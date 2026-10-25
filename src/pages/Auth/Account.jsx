import React, { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import "./Auth.css";
import UserAvatar from "../../components/UserAvatar";
import PasswordForm from "./PasswordForm";
import GoogleSignInButton from "./GoogleSignInButton";

export default function Account() {
  const { currentUser, savePassword } = useAuth();
  const [error, setError] = useState("");
  return (
    <div className="auth-page-wrapper">
      <div className="auth-card">
        <h1 className="auth-title">Your account</h1>
        <UserAvatar size={80} name={currentUser.name} src={currentUser.avatar} className="avatar-preview-img" />
        <h2>{currentUser.name}</h2>
        <p>{currentUser.email}</p>
        <p>{currentUser.handle}</p>
        <p>Use your navbar account menu to edit your profile or sign out.</p>
        {error && <p role="alert" className="auth-alert error">{error}</p>}
        {!currentUser.isGoogleUser && <GoogleSignInButton link text="Link Google account" onError={setError} />}
        <section className="account-password">
          <h2>{currentUser.hasPassword ? "Change password" : "Set a password"}</h2>
          {!currentUser.hasPassword && <p>Add a password to sign in using your email. You can still use Google sign-in.</p>}
          <PasswordForm hasPassword={currentUser.hasPassword} onSave={savePassword} />
        </section>
      </div>
    </div>
  );
}
