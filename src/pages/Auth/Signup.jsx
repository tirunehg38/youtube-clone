import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import YouTubeIcon from "@mui/icons-material/YouTube";
import UserAvatar from "../../components/UserAvatar";
import { useAuth } from "../../context/AuthContext";
import GoogleSignInButton from "./GoogleSignInButton";
import "./Auth.css";

const Signup = () => {
  const { signup } = useAuth();
  const navigate = useNavigate();

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Validate form fields
  const validate = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Your full name is required";
    } else if (formData.name.trim().length < 2) {
      newErrors.name = "Name must be at least 2 characters";
    }

    if (!formData.email.trim()) {
      newErrors.email = "Email address is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = "Please enter a valid email address";
    }

    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (formData.password.length < 8) {
      newErrors.password = "Password must be at least 8 characters";
    }

    if (new TextEncoder().encode(formData.password).length > 72) {
      newErrors.password = "Password must be at most 72 UTF-8 bytes";
    }
    if (formData.name.trim().length > 80) newErrors.name = "Name must be at most 80 characters";

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Please confirm your password";
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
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
      const res = await signup({
        name: formData.name,
        email: formData.email,
        password: formData.password,
      });

      if (res.success) {
        navigate("/", { replace: true });
      } else {
        setServerError(res.error || "Failed to create account");
      }
    } catch (err) {
      setServerError(err.message || "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div className="auth-card signup-card">
        {/* Header */}
        <div className="auth-header">
          <Link to="/" className="auth-logo-row">
            <YouTubeIcon className="auth-yt-icon" />
            <span className="auth-yt-brand">YouTube</span>
          </Link>
          <h1 className="auth-title">Create your account</h1>
          <p className="auth-subtitle">to continue to YouTube clone</p>
        </div>

        {/* Server Error Alert */}
        {serverError && (
          <div className="auth-alert error" role="alert">
            <span>{serverError}</span>
          </div>
        )}

        {/* Sign Up Form */}
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="avatar-section">
            <div className="avatar-preview-row">
              <UserAvatar name={formData.name} size={80} className="avatar-preview-img" />
              <p className="avatar-section-title">Your initials appear by default. You can upload a profile picture after signing up.</p>
            </div>
          </div>

          {/* Full Name */}
          <div className="form-group">
            <label htmlFor="signup-name">Full name (first name and father’s name)</label>
            <div className="input-container">
              <input
                id="signup-name"
                type="text"
                name="name"
                autoComplete="name"
                placeholder="e.g. Abel Tesfaye"
                className={`input-field ${errors.name ? "input-error" : ""}`}
                value={formData.name}
                onChange={handleChange}
                disabled={isSubmitting}
              />
            </div>
            {errors.name && <span className="field-error-msg">{errors.name}</span>}
          </div>

          {/* Email */}
          <div className="form-group">
            <label htmlFor="signup-email">Email Address</label>
            <div className="input-container">
              <input
                id="signup-email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="name@example.com"
                className={`input-field ${errors.email ? "input-error" : ""}`}
                value={formData.email}
                onChange={handleChange}
                disabled={isSubmitting}
              />
            </div>
            {errors.email && <span className="field-error-msg">{errors.email}</span>}
          </div>

          {/* Password */}
          <div className="form-group">
            <label htmlFor="signup-password">Password (min. 8 characters)</label>
            <div className="input-container">
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="new-password"
                placeholder="Create a strong password"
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

          {/* Confirm Password */}
          <div className="form-group">
            <label htmlFor="signup-confirm-password">Confirm Password</label>
            <div className="input-container">
              <input
                id="signup-confirm-password"
                type={showPassword ? "text" : "password"}
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter your password"
                className={`input-field ${errors.confirmPassword ? "input-error" : ""}`}
                value={formData.confirmPassword}
                onChange={handleChange}
                disabled={isSubmitting}
              />
            </div>
            {errors.confirmPassword && (
              <span className="field-error-msg">{errors.confirmPassword}</span>
            )}
          </div>

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <div className="auth-spinner"></div>
                <span>Creating Account...</span>
              </>
            ) : (
              "Create Account"
            )}
          </button>
        </form>

        <div className="auth-divider">or</div>

        {/* Google Sign-in */}
        <GoogleSignInButton
          text="Sign up with Google"
          onError={(err) => setServerError(err)}
        />

        {/* Footer Link */}
        <div className="auth-footer">
          Already have an account?
          <Link to="/login" className="auth-footer-link">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Signup;
