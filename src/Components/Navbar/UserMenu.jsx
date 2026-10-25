import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import LogoutIcon from "@mui/icons-material/Logout";
import SwitchAccountIcon from "@mui/icons-material/SwitchAccount";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import CloseIcon from "@mui/icons-material/Close";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import EditIcon from "@mui/icons-material/Edit";
import { useAuth } from "../../context/AuthContext";
import "./UserMenu.css";
import UserAvatar from "../../components/UserAvatar";

export const UserMenu = () => {
  const { currentUser, isAuthenticated, logout, updateProfileData } = useAuth();
  const navigate = useNavigate();

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Profile Edit Modal State
  const [editName, setEditName] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [editHandle, setEditHandle] = useState("");
  const [avatarUrlInput, setAvatarUrlInput] = useState("");
  const [modalLoading, setModalLoading] = useState(false);
  const [modalSuccessMsg, setModalSuccessMsg] = useState("");
  const [modalErrorMsg, setModalErrorMsg] = useState("");

  const menuRef = useRef(null);
  const fileInputRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Sync modal state when editing starts
  const openEditModal = () => {
    if (currentUser) {
      setEditName(currentUser.name || "");
      setEditAvatar(currentUser.avatar || "");
      setEditHandle(currentUser.handle || "");
      setAvatarUrlInput("");
      setModalSuccessMsg("");
      setModalErrorMsg("");
      setIsDropdownOpen(false);
      setIsEditModalOpen(true);
    }
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setModalSuccessMsg("");
    setModalErrorMsg("");
  };

  const [logoutError, setLogoutError] = useState("");
  const handleLogout = async () => {
    setLogoutError("");
    const result = await logout();
    if (!result.success) { setLogoutError(result.error); return; }
    setIsDropdownOpen(false);
    setIsEditModalOpen(false);
    navigate("/");
  };

  // Handle image file selection (FileReader -> Base64)
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
      setModalErrorMsg("Please select an image file (PNG, JPG, WEBP)");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setModalErrorMsg("Image size must be smaller than 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setEditAvatar(reader.result);
      setModalErrorMsg("");
    };
    reader.readAsDataURL(file);
  };

  // Handle URL change
  const handleUrlApply = () => {
    if (avatarUrlInput.trim()) {
      setEditAvatar(avatarUrlInput.trim());
      setModalErrorMsg("");
    }
  };

  // Handle saving profile changes
  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!editName.trim()) {
      setModalErrorMsg("Name cannot be empty");
      return;
    }

    setModalLoading(true);
    setModalErrorMsg("");
    setModalSuccessMsg("");

    try {
      const res = await updateProfileData({
        name: editName.trim(),
        avatar: editAvatar,
        handle: editHandle.trim(),
      });

      if (res.success) {
        setModalSuccessMsg("Profile updated successfully!");
        setTimeout(() => {
          setIsEditModalOpen(false);
          setModalSuccessMsg("");
        }, 1200);
      } else {
        setModalErrorMsg(res.error || "Failed to update profile");
      }
    } catch (err) {
      setModalErrorMsg(err.message || "Failed to update profile");
    } finally {
      setModalLoading(false);
    }
  };

  // 1. If user is NOT logged in: Show YouTube Sign In button
  if (!isAuthenticated || !currentUser) {
    return (
      <Link to="/login" className="yt-signin-btn">
        <AccountCircleIcon className="yt-signin-icon" />
        <span>Sign in</span>
      </Link>
    );
  }

  // 2. If user is logged in: Show Avatar + Dropdown Menu
  return (
    <div className="yt-usermenu-container" ref={menuRef}>
      {/* Avatar Trigger Button */}
      <button
        type="button"
        className="yt-avatar-trigger-btn"
        onClick={() => setIsDropdownOpen((prev) => !prev)}
        title={currentUser.name}
        aria-label="Account menu"
      >
        <UserAvatar name={currentUser.name} src={currentUser.avatar} className="yt-avatar-img" />
      </button>

      {/* Dropdown Menu Popup */}
      {isDropdownOpen && (
        <div className="yt-usermenu-dropdown" role="menu">
          {/* Header */}
          <div className="yt-dropdown-header">
            <UserAvatar name={currentUser.name} src={currentUser.avatar} size={44} className="yt-dropdown-header-avatar" />
            <div className="yt-dropdown-header-info">
              <span className="yt-dropdown-user-name">{currentUser.name}</span>
              <span className="yt-dropdown-user-handle">
                {currentUser.handle || currentUser.email}
              </span>
              <span className="yt-dropdown-view-channel" onClick={openEditModal} style={{ cursor: "pointer" }}>
                View & customize channel
              </span>
            </div>
          </div>

          <div className="yt-dropdown-divider" />

          {/* Edit Profile Action */}
          <button
            type="button"
            className="yt-dropdown-item"
            onClick={openEditModal}
          >
            <EditIcon className="yt-dropdown-item-icon" />
            <span>Customize profile & avatar</span>
          </button>

          <Link to="/account" className="yt-dropdown-item" onClick={() => setIsDropdownOpen(false)}>
            <ManageAccountsIcon className="yt-dropdown-item-icon" />
            <span>Your account</span>
          </Link>

          {/* Switch Account */}
          <Link
            to="/login"
            className="yt-dropdown-item"
            onClick={() => setIsDropdownOpen(false)}
          >
            <SwitchAccountIcon className="yt-dropdown-item-icon" />
            <span>Switch account</span>
          </Link>

          {/* Manage Google / Account info */}
          <div className="yt-dropdown-item" style={{ cursor: "default" }}>
            <ManageAccountsIcon className="yt-dropdown-item-icon" />
            <span>
              {currentUser.isGoogleUser ? "Google Account (Linked)" : "YouTube Account"}
            </span>
          </div>

          <div className="yt-dropdown-divider" />

          {/* Sign Out Action */}
          <button
            type="button"
            className="yt-dropdown-item"
            onClick={handleLogout}
          >
            <LogoutIcon className="yt-dropdown-item-icon" />
            <span>Sign out</span>
          </button>

          {logoutError && <div className="auth-alert error" role="alert">{logoutError}</div>}
          <div className="yt-dropdown-footer">YouTube Clone • 2026</div>
        </div>
      )}

      {/* Profile Edit / Avatar Customization Modal */}
      {isEditModalOpen && (
        <div className="profile-modal-overlay" onClick={closeEditModal}>
          <div
            className="profile-modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {/* Header */}
            <div className="profile-modal-header">
              <h2>Customize Channel Profile</h2>
              <button
                type="button"
                className="profile-modal-close-btn"
                onClick={closeEditModal}
                aria-label="Close"
              >
                <CloseIcon />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleProfileSave}>
              <div className="profile-modal-body">
                {/* Feedback Alerts */}
                {modalSuccessMsg && (
                  <div className="profile-modal-toast">
                    <CheckCircleIcon sx={{ fontSize: 18 }} />
                    <span>{modalSuccessMsg}</span>
                  </div>
                )}
                {modalErrorMsg && (
                  <div
                    style={{
                      padding: "10px 14px",
                      borderRadius: "8px",
                      backgroundColor: "rgba(255, 78, 69, 0.15)",
                      border: "1px solid #ff4e45",
                      color: "#ff4e45",
                      fontSize: "13px",
                    }}
                  >
                    {modalErrorMsg}
                  </div>
                )}

                {/* Avatar Preview & File / URL Controls */}
                <div className="profile-modal-avatar-section">
                  <div className="profile-modal-avatar-preview">
                    <UserAvatar name={editName} src={editAvatar} size={80} />
                  </div>

                  <div className="profile-avatar-actions">
                    <label className="profile-file-upload-btn">
                      <PhotoCameraIcon sx={{ fontSize: 17 }} />
                      <span>Upload picture file</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        style={{ display: "none" }}
                        ref={fileInputRef}
                        onChange={handleFileChange}
                      />
                    </label>

                    <button
                      type="button"
                      className="profile-modal-cancel-btn"
                      onClick={() => { setEditAvatar(""); setAvatarUrlInput(""); }}
                    >
                      Use my initials
                    </button>
                  </div>
                </div>

                {/* Custom Image URL input */}
                <div className="profile-modal-field">
                  <label>Or enter image URL</label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="url"
                      placeholder="https://example.com/avatar.jpg"
                      className="profile-modal-input"
                      value={avatarUrlInput}
                      onChange={(e) => setAvatarUrlInput(e.target.value)}
                    />
                    <button
                      type="button"
                      className="profile-modal-cancel-btn"
                      style={{
                        border: "1px solid #444",
                        padding: "8px 14px",
                        borderRadius: "8px",
                      }}
                      onClick={handleUrlApply}
                    >
                      Apply
                    </button>
                  </div>
                </div>

                {/* Display Name Field */}
                <div className="profile-modal-field">
                  <label htmlFor="edit-profile-name">Channel Name / Display Name</label>
                  <input
                    id="edit-profile-name"
                    type="text"
                    className="profile-modal-input"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="e.g. John Doe"
                    required
                  />
                  <span className="profile-field-hint">
                    This name will be displayed next to your videos and comments.
                  </span>
                </div>

                {/* Channel Handle Field */}
                <div className="profile-modal-field">
                  <label htmlFor="edit-profile-handle">Channel Handle</label>
                  <input
                    id="edit-profile-handle"
                    type="text"
                    className="profile-modal-input"
                    value={editHandle}
                    onChange={(e) => setEditHandle(e.target.value)}
                    placeholder="e.g. @john_doe"
                  />
                  <span className="profile-field-hint">
                    Choose your unique YouTube handle (e.g., @yourname).
                  </span>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="profile-modal-footer">
                <button
                  type="button"
                  className="profile-modal-cancel-btn"
                  onClick={closeEditModal}
                  disabled={modalLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="profile-modal-save-btn"
                  disabled={modalLoading}
                >
                  {modalLoading ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserMenu;
