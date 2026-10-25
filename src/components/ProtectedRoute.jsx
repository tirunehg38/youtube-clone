import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { loading, currentUser, authError } = useAuth();
  const location = useLocation();
  if (loading) return <p role="status">Checking your session...</p>;
  if (!currentUser && authError) return (
    <div className="auth-page-wrapper">
      <div className="auth-card">
        <p role="alert">{authError}</p>
        <button className="auth-submit-btn" onClick={() => window.location.reload()}>Try again</button>
      </div>
    </div>
  );
  if (!currentUser) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}
