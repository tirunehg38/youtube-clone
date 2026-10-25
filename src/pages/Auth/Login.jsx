import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import YouTubeIcon from "@mui/icons-material/YouTube";
import { useAuth } from "../../context/AuthContext";
import GoogleSignInButton from "./GoogleSignInButton";
import "./Auth.css";

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Form state
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  // Validation & UI state
  const [errors, setErrors] = useState({});
  const googleErrors = {
    expired: "Google sign-in expired. Please try again.",
    cancelled: "Google sign-in was cancelled. Please try again when you are ready.",
    failed: "Google sign-in could not be verified. Please try again.",
    existing_account: "This email already has an account. Sign in with your password, open Your account, then choose Link Google account.",
    link_mismatch: "Choose the Google account with the same email as your signed-in account.",
  };
  const [serverError, setServerError] = useState(() => googleErrors[new URLSearchParams(location.search).get("googleError")] || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Validate form fields
  const validate = () => {
    const newErrors = {};

    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = "Please enter a valid email address";
    }

    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear field-specific error upon typing
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (serverError) setServerError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setServerError("");

    try {
      const res = await login(formData.email, formData.password);
      if (res.success) {
        navigate("/", { replace: true });
      } else {
        setServerError(res.error || "Failed to log in");
      }
    } catch (err) {
      setServerError(err.message || "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div className="auth-card">
        {/* Header */}
        <div className="auth-header">
          <Link to="/" className="auth-logo-row">
            <YouTubeIcon className="auth-yt-icon" />
            <span className="auth-yt-brand">YouTube</span>
          </Link>
          <h1 className="auth-title">Sign in</h1>
          <p className="auth-subtitle">to continue to YouTube clone</p>
        </div>

        {/* Server Error Alert */}
        {serverError && (
          <div className="auth-alert error" role="alert">
            <span>{serverError}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="login-email">Email</label>
            <div className="input-container">
              <input
                id="login-email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="Enter your email"
                className={`input-field ${errors.email ? "input-error" : ""}`}
                value={formData.email}
                onChange={handleChange}
                disabled={isSubmitting}
              />
            </div>
            {errors.email && <span className="field-error-msg">{errors.email}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <div className="input-container">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                className={`input-field ${errors.password ? "input-error" : ""}`}
                value={formData.password}
                onChange={handleChange}
                disabled={isSubmitting}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                tabIndex="-1"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {errors.password && <span className="field-error-msg">{errors.password}</span>}
          </div>

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <div className="auth-spinner"></div>
                <span>Signing in...</span>
              </>
            ) : (
              "Sign In"
            )}
          </button>
        </form>

        <div className="auth-footer"><Link to="/forgot-password" className="auth-footer-link">Forgot password?</Link></div>
        <div className="auth-divider">or</div>

        {/* Google Sign-in */}
        <GoogleSignInButton
          text="Sign in with Google"
          onError={(err) => setServerError(err)}
        />

        {/* Footer Link */}
        <div className="auth-footer">
          Don't have an account?
          <Link to="/signup" className="auth-footer-link">
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
