import React, { useEffect, useState, useRef, useCallback } from "react";
import "./Settings.css";
import API_BASE_URL from "../../services/api";
import PH_CITIES from "../../utils/phCities";
import { censorProfanity } from "../../utils/profanity";

const BIO_MAX = 64;

// Converts a legacy 09XXXXXXXXX number (still the format most existing
// accounts/checkout have saved) into the +63XXXXXXXXXX format the register
// form now produces, so this field always matches it. Leaves an
// already-+63 value alone, defaults an empty one to the bare prefix.
const normalizePhone = (raw) => {
  const value = (raw || "").trim();
  if (value.startsWith("+63")) return value;
  const digits = value.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) return "+63" + digits.slice(1);
  if (!digits) return "+63";
  return value;
};

// Matches LoginSignup.jsx's ResendOtpButton formatTime exactly.
const formatCountdown = (secs) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`;
};

const passwordRules = [
  { key: "length", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { key: "upper", label: "One uppercase letter (A-Z)", test: (p) => /[A-Z]/.test(p) },
  { key: "number", label: "One number (0-9)", test: (p) => /[0-9]/.test(p) },
  { key: "special", label: "One special character (!@#$...)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const EyeIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const EyeOffIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.9 21.9 0 0 1 5.06-6.06" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M1 1l22 22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M9.88 9.88A3 3 0 0 0 14.12 14.12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const OtpInput = ({ value, length = 6, onChange, error }) => {
  const inputsRef = useRef([]);

  useEffect(() => {
    inputsRef.current = inputsRef.current.slice(0, length);
  }, [length]);

  const focusInput = (idx) => inputsRef.current[idx]?.focus();

  const handleChange = (e, idx) => {
    const digit = e.target.value.replace(/\D/g, "");
    if (!digit) {
      const a = value.split("");
      a[idx] = "";
      onChange(a.join("").slice(0, length));
      return;
    }
    const char = digit[0];
    const newArr = value.split("");
    newArr[idx] = char;
    digit.slice(1).split("").forEach((c, i) => { if (idx + 1 + i < length) newArr[idx + 1 + i] = c; });
    const newVal = newArr.join("").slice(0, length);
    onChange(newVal);
    let next = idx + 1;
    while (next < length && newVal[next]) next++;
    if (next < length) focusInput(next);
  };

  const handleKeyDown = (e, idx) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const a = value.split("");
      if (a[idx]) { a[idx] = ""; onChange(a.join("").slice(0, length)); focusInput(idx); }
      else if (idx > 0) { a[idx - 1] = ""; onChange(a.join("").slice(0, length)); focusInput(idx - 1); }
    } else if (e.key === "ArrowLeft" && idx > 0) { e.preventDefault(); focusInput(idx - 1); }
    else if (e.key === "ArrowRight" && idx < length - 1) { e.preventDefault(); focusInput(idx + 1); }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const paste = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, length);
    if (!paste) return;
    const newArr = Array.from({ length }, (_, i) => paste[i] || value[i] || "");
    onChange(newArr.join("").slice(0, length));
    const first = newArr.findIndex((d) => !d);
    focusInput(first === -1 ? length - 1 : first);
  };

  const digits = value.split("").slice(0, length);

  return (
    <div className="settings-otp-wrapper">
      <div className="settings-otp-boxes" onPaste={handlePaste}>
        {Array.from({ length }).map((_, idx) => (
          <input
            key={idx}
            ref={(el) => (inputsRef.current[idx] = el)}
            className={[
              "settings-otp-box",
              digits[idx] ? "settings-otp-box--filled" : "",
              error ? "settings-otp-box--error" : "",
            ].filter(Boolean).join(" ")}
            inputMode="numeric"
            pattern="\d{1}"
            maxLength={1}
            value={digits[idx] || ""}
            onChange={(e) => handleChange(e, idx)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onFocus={(e) => e.target.select()}
            aria-label={`OTP digit ${idx + 1}`}
          />
        ))}
      </div>
      {error && <p className="field-error" style={{ textAlign: "center", marginTop: 6 }}>{error}</p>}
    </div>
  );
};

const Settings = () => {
  const [activeTab, setActiveTab] = useState("profile");

  const [profile, setProfile] = useState({ firstName: "", lastName: "", email: "", phone: "", photo: "", place: "", bio: "" });
  const [originalProfile, setOriginalProfile] = useState({ firstName: "", lastName: "", email: "", phone: "", photo: "", place: "", bio: "" });
  const [editing, setEditing] = useState(false);

  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef(null);

  const [emailEditing, setEmailEditing] = useState(false);
  const [newEmailValue, setNewEmailValue] = useState("");
  const [emailError, setEmailError] = useState("");
  const [emailStep, setEmailStep] = useState("form");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailOtpError, setEmailOtpError] = useState("");
  const [emailOtpSending, setEmailOtpSending] = useState(false);
  const pendingEmailRef = useRef("");

  const [emailResendAttempts, setEmailResendAttempts] = useState(0);
  const [emailCountdown, setEmailCountdown]           = useState(60);
  const [emailCanResend, setEmailCanResend]           = useState(false);
  const [emailResending, setEmailResending]           = useState(false);

  const [passwords, setPasswords] = useState({ current: "", newPass: "", confirm: "" });
  const [pwdErrors, setPwdErrors] = useState({});
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);

  const [pwdStep, setPwdStep] = useState("form");
  const [pwdOtp, setPwdOtp] = useState("");
  const [pwdOtpError, setPwdOtpError] = useState("");
  const [pwdOtpSending, setPwdOtpSending] = useState(false);
  const pendingPwdRef = useRef({ current: "", newPass: "" });

  // Resend cooldown — same 60s -> 120s -> 180s escalation as signup/forgot.
  const [pwdResendAttempts, setPwdResendAttempts] = useState(0);
  const [pwdCountdown, setPwdCountdown]           = useState(60);
  const [pwdCanResend, setPwdCanResend]           = useState(false);
  const [pwdResending, setPwdResending]           = useState(false);

  useEffect(() => {
    if (pwdStep !== "otp") return;
    if (pwdCountdown <= 0) { setPwdCanResend(true); return; }
    const t = setTimeout(() => setPwdCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [pwdCountdown, pwdStep]);

  useEffect(() => {
    if (emailStep !== "otp") return;
    if (emailCountdown <= 0) { setEmailCanResend(true); return; }
    const t = setTimeout(() => setEmailCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [emailCountdown, emailStep]);

  const [message, setMessage] = useState(null);
  const closeMsgRef = useRef(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const showMessage = useCallback((type, text) => {
    setMessage({ type, text });
    if (closeMsgRef.current) clearTimeout(closeMsgRef.current);
    closeMsgRef.current = setTimeout(() => setMessage(null), 3500);
  }, []);

  const fetchProfile = useCallback(async () => {
    const token = localStorage.getItem("auth-token");
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/user/profile`, { headers: { "auth-token": token } });
      const data = await res.json();
      if (data.success) {
        const user = data.user || {};
        let firstName = user.firstName || "";
        let lastName = user.lastName || "";
        if (!firstName && user.name) {
          const parts = user.name.trim().split(" ");
          firstName = parts[0] || "";
          lastName = parts.slice(1).join(" ") || "";
        }
        const prof = {
          firstName,
          lastName,
          email: user.email || "",
          phone: normalizePhone(user.phone || ""),
          photo: user.photo || "",
          place: user.place || "",
          bio: censorProfanity(user.bio || "").slice(0, BIO_MAX),
        };
        setProfile(prof);
        setOriginalProfile(prof);
      }
    } catch {
      showMessage("error", "Sync Error");
    }
  }, [showMessage]);

  useEffect(() => {
    fetchProfile();
    return () => { if (closeMsgRef.current) clearTimeout(closeMsgRef.current); };
  }, [fetchProfile]);

  const handleAvatarPick = () => photoInputRef.current?.click();

  const handleAvatarFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const token = localStorage.getItem("auth-token");
    setPhotoUploading(true);
    try {
      const uploadForm = new FormData();
      uploadForm.append("product", file);
      const uploadRes = await fetch(`${API_BASE_URL}/upload`, { method: "POST", headers: { "auth-token": token }, body: uploadForm });
      const uploadData = await uploadRes.json();
      if (!uploadData.success || !uploadData.image_url) {
        showMessage("error", uploadData.error || "Upload failed");
        return;
      }

      const saveRes = await fetch(`${API_BASE_URL}/user/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "auth-token": token },
        body: JSON.stringify({ photo: uploadData.image_url }),
      });
      const saveData = await saveRes.json();
      if (saveData.success) {
        setProfile((p) => ({ ...p, photo: uploadData.image_url }));
        setOriginalProfile((p) => ({ ...p, photo: uploadData.image_url }));
        showMessage("success", "Profile picture updated");
      } else {
        showMessage("error", saveData.error || "Failed to save photo");
      }
    } catch {
      showMessage("error", "Upload failed");
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleCancel = () => {
    setProfile(originalProfile);
    setEditing(false);
    setEmailEditing(false);
    setNewEmailValue("");
    setEmailError("");
    setEmailStep("form");
    setEmailOtp("");
    setEmailOtpError("");
  };

  const handleRequestEmailOtp = async () => {
    setEmailError("");
    const trimmed = (newEmailValue || "").trim();
    if (!trimmed) { setEmailError("Email is required."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) { setEmailError("Enter a valid email address."); return; }
    if (trimmed.toLowerCase() === profile.email.toLowerCase()) { setEmailError("This is already your current email."); return; }

    setEmailOtpSending(true);
    const token = localStorage.getItem("auth-token");
    try {
      const res = await fetch(`${API_BASE_URL}/user/send-email-change-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "auth-token": token },
        body: JSON.stringify({ newEmail: trimmed }),
      });
      const data = await res.json();
      if (data.success) {
        pendingEmailRef.current = trimmed;
        setEmailStep("otp");
        setEmailOtp("");
        setEmailOtpError("");
        resetEmailResendState();
        showMessage("success", "OTP sent to your current email");
      } else {
        setEmailError(data.message || "Failed to send OTP");
      }
    } catch {
      setEmailError("Request failed. Please try again.");
    } finally {
      setEmailOtpSending(false);
    }
  };

  const resetEmailResendState = () => {
    setEmailResendAttempts(0);
    setEmailCountdown(60);
    setEmailCanResend(false);
  };

  const handleResendEmailOtp = async () => {
    if (!emailCanResend || emailResending) return;
    if (!pendingEmailRef.current) return;
    setEmailResending(true);
    setEmailOtpError("");
    const token = localStorage.getItem("auth-token");
    try {
      const res = await fetch(`${API_BASE_URL}/user/send-email-change-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "auth-token": token },
        body: JSON.stringify({ newEmail: pendingEmailRef.current }),
      });
      const data = await res.json();
      if (data.success) {
        setEmailOtp("");
        setEmailCanResend(false);
        const newAttempts = emailResendAttempts + 1;
        setEmailResendAttempts(newAttempts);
        setEmailCountdown(newAttempts === 1 ? 120 : 180);
        showMessage("success", "A new code has been sent to your email.");
      } else {
        showMessage("error", data.message || "Failed to resend code");
      }
    } catch {
      showMessage("error", "Network error. Please try again.");
    } finally {
      setEmailResending(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    setEmailOtpError("");
    if (!/^\d{6}$/.test(emailOtp)) { setEmailOtpError("Enter all 6 digits."); return; }

    const token = localStorage.getItem("auth-token");
    try {
      const res = await fetch(`${API_BASE_URL}/user/confirm-email-change`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "auth-token": token },
        body: JSON.stringify({ newEmail: pendingEmailRef.current, otp: emailOtp }),
      });
      const data = await res.json();
      if (data.success) {
        const updated = { ...profile, email: data.email || pendingEmailRef.current };
        setProfile(updated);
        setOriginalProfile(updated);
        setEmailEditing(false);
        setEmailStep("form");
        setNewEmailValue("");
        setEmailOtp("");
        showMessage("success", "Email updated");
      } else {
        setEmailOtpError(data.message || "Invalid OTP. Please try again.");
      }
    } catch {
      setEmailOtpError("Verification failed. Please try again.");
    }
  };

  const handleCancelEmailOtp = () => {
    setEmailStep("form");
    setEmailOtp("");
    setEmailOtpError("");
    setEmailEditing(false);
    setNewEmailValue("");
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    const firstName = (profile.firstName || "").replace(/\s+/g, " ").trim();
    const lastName = (profile.lastName || "").replace(/\s+/g, " ").trim();
    if (!firstName || !lastName) { showMessage("error", "First and last name are required"); return; }
    const token = localStorage.getItem("auth-token");
    const payload = { ...profile, firstName, lastName };
    try {
      const res = await fetch(`${API_BASE_URL}/user/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "auth-token": token },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        const saved = {
          ...payload,
          firstName: data.user?.firstName ?? firstName,
          lastName: data.user?.lastName ?? lastName,
        };
        setProfile(saved);
        setOriginalProfile(saved);
        setEditing(false);
        localStorage.setItem("user-name", `${saved.firstName} ${saved.lastName}`.trim());
        showMessage("success", "Profile Updated");
      }
      else showMessage("error", data.message || data.error || "Update Failed");
    } catch {
      showMessage("error", "Update Failed");
    }
  };

  const getPwdChecks = (pwd) => passwordRules.map((r) => ({ ...r, passed: r.test(pwd) }));
  const pwdChecks = getPwdChecks(passwords.newPass);

  const blockClipboard = (e) => e.preventDefault();

  const handleRequestPwdOtp = async (e) => {
    e.preventDefault();
    const errs = {};

    if (!passwords.current) errs.current = "Current password is required.";
    const checks = getPwdChecks(passwords.newPass);
    if (checks.some((c) => !c.passed)) errs.newPass = "Password does not meet all requirements.";
    if (!passwords.newPass) errs.newPass = "New password is required.";
    else if (passwords.newPass === passwords.current) errs.newPass = "New password must be different from your current password.";
    if (passwords.newPass !== passwords.confirm) errs.confirm = "Passwords do not match.";
    if (!passwords.confirm) errs.confirm = "Please confirm your new password.";

    if (Object.keys(errs).length > 0) { setPwdErrors(errs); return; }
    setPwdErrors({});
    setPwdOtpSending(true);

    const token = localStorage.getItem("auth-token");
    try {
      const verifyRes = await fetch(`${API_BASE_URL}/user/verify-current-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "auth-token": token },
        body: JSON.stringify({ currentPassword: passwords.current }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyData.success) {
        setPwdErrors({ current: verifyData.message || "Incorrect current password." });
        setPwdOtpSending(false);
        return;
      }

      const otpRes = await fetch(`${API_BASE_URL}/user/send-change-password-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "auth-token": token },
      });
      const otpData = await otpRes.json();
      if (otpData.success) {
        pendingPwdRef.current = { current: passwords.current, newPass: passwords.newPass };
        setPwdStep("otp");
        setPwdOtp("");
        setPwdOtpError("");
        resetPwdResendState();
        showMessage("success", "OTP sent to your email");
      } else {
        showMessage("error", otpData.message || "Failed to send OTP");
      }
    } catch {
      showMessage("error", "Request failed. Please try again.");
    } finally {
      setPwdOtpSending(false);
    }
  };

  const resetPwdResendState = () => {
    setPwdResendAttempts(0);
    setPwdCountdown(60);
    setPwdCanResend(false);
  };

  const handleResendPwdOtp = async () => {
    if (!pwdCanResend || pwdResending) return;
    setPwdResending(true);
    try {
      const res = await fetch(`${API_BASE_URL}/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: profile.email, type: "change-password" }),
      });
      const data = await res.json();
      if (data.success) {
        showMessage("success", "New OTP sent to your email");
        setPwdOtp("");
        setPwdOtpError("");
        setPwdCanResend(false);
        const newAttempts = pwdResendAttempts + 1;
        setPwdResendAttempts(newAttempts);
        setPwdCountdown(data.nextCooldownSeconds || (newAttempts === 1 ? 120 : 180));
      } else {
        if (data.remainingSeconds) { setPwdCanResend(false); setPwdCountdown(data.remainingSeconds); }
        showMessage("error", data.errors || "Failed to resend OTP");
      }
    } catch {
      showMessage("error", "Network error. Please try again.");
    } finally {
      setPwdResending(false);
    }
  };

  const handleVerifyPwdOtp = async () => {
    setPwdOtpError("");
    if (!/^\d{6}$/.test(pwdOtp)) { setPwdOtpError("Enter all 6 digits."); return; }

    const token = localStorage.getItem("auth-token");
    try {
      const res = await fetch(`${API_BASE_URL}/user/changepassword`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "auth-token": token },
        body: JSON.stringify({
          currentPassword: pendingPwdRef.current.current,
          newPassword: pendingPwdRef.current.newPass,
          otp: pwdOtp,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setPasswords({ current: "", newPass: "", confirm: "" });
        setShowNewPwd(false);
        setShowConfirmPwd(false);
        setShowCurrentPwd(false);
        setPwdStep("form");
        setPwdOtp("");
        showMessage("success", "Password Updated");
      } else {
        setPwdOtpError(data.message || "Invalid OTP. Please try again.");
      }
    } catch {
      setPwdOtpError("Verification failed. Please try again.");
    }
  };

  const handleCancelOtp = () => {
    setPwdStep("form");
    setPwdOtp("");
    setPwdOtpError("");
  };

  const sanitizeName = (v) => v.replace(/[^\p{L}' -]/gu, "").slice(0, 54);
  const handleFirstNameChange = (e) => setProfile((p) => ({ ...p, firstName: sanitizeName(e.target.value) }));
  const handleLastNameChange = (e) => setProfile((p) => ({ ...p, lastName: sanitizeName(e.target.value) }));
  const handleNamePaste = (e, setter) => {
    e.preventDefault();
    const paste = (e.clipboardData || window.clipboardData).getData("text") || "";
    const name = e.target.name;
    setter((p) => ({ ...p, [name]: sanitizeName(paste) }));
  };

  const deleteAccount = async () => {
    setDeleting(true);
    const token = localStorage.getItem("auth-token");
    try {
      const res = await fetch(`${API_BASE_URL}/user`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "auth-token": token },
      });
      const data = await res.json();
      if (data.success) {
        localStorage.removeItem("auth-token");
        localStorage.removeItem("cartItems");
        localStorage.removeItem("cartSizes");
        localStorage.removeItem("user-name");
        window.location.replace("/");
      }
      else showMessage("error", data.message || "Failed to delete account");
    } catch {
      showMessage("error", "Delete request failed");
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  return (
    <div className="settings-container">
      <div className="settings-glass-panel">

        <aside className="settings-sidebar">
          <div className="sidebar-brand">
            <div className="brand-dot" />
            <span>System Console</span>
          </div>
          <nav className="sidebar-nav">
            <button className={activeTab === "profile" ? "active" : ""} onClick={() => { setActiveTab("profile"); handleCancel(); }}>User Profile</button>
            <button className={activeTab === "security" ? "active" : ""} onClick={() => { setActiveTab("security"); handleCancel(); setPwdStep("form"); }}>Security</button>
            <button className={activeTab === "danger" ? "active" : ""} onClick={() => { setActiveTab("danger"); handleCancel(); }}>Advanced</button>
          </nav>
          <div style={{ marginTop: 24 }}>
            <button className="logout-trigger" onClick={() => {
              localStorage.removeItem("auth-token");
              localStorage.removeItem("cartItems");
              localStorage.removeItem("cartSizes");
              localStorage.removeItem("user-name");
              window.location.replace("/");
            }}>
              Logout Session
            </button>
          </div>
        </aside>

        <main className="settings-main">
          {message && <div className={`floating-alert ${message.type}`}>{message.text}</div>}

          {activeTab === "profile" && (
            <div className="content-fade-in">
              <header className="section-header">
                <h2>Account Details</h2>
                {!editing
                  ? <button className="edit-toggle" onClick={() => setEditing(true)}>Edit Profile</button>
                  : <button className="edit-toggle cancel-btn" onClick={handleCancel}>Cancel</button>
                }
              </header>

              <div className="settings-avatar-row">
                <div className="settings-avatar" onClick={handleAvatarPick} title="Change profile picture">
                  {photoUploading ? (
                    <span className="settings-avatar-spinner" />
                  ) : profile.photo ? (
                    <img src={profile.photo} alt="Profile" />
                  ) : (
                    <span className="settings-avatar-initial">{(profile.firstName || profile.email || "U")[0].toUpperCase()}</span>
                  )}
                  <span className="settings-avatar-badge">✎</span>
                </div>
                <input ref={photoInputRef} type="file" accept="image/*" hidden onChange={handleAvatarFile} />
                <div className="settings-avatar-info">
                  <p>Click to update your profile picture</p>
                </div>
              </div>

              <form className="innovative-form" onSubmit={handleUpdate}>
                <div className="row-flex" style={{ display: "flex", gap: 20 }}>
                  <div className="input-group" style={{ flex: 1 }}>
                    <label>First Name</label>
                    <input
                      name="firstName"
                      className={editing ? "editing" : ""}
                      disabled={!editing}
                      value={profile.firstName}
                      onChange={handleFirstNameChange}
                      onPaste={(e) => handleNamePaste(e, setProfile)}
                      placeholder="FIRST NAME"
                      required
                    />
                  </div>
                  <div className="input-group" style={{ flex: 1 }}>
                    <label>Last Name</label>
                    <input
                      name="lastName"
                      className={editing ? "editing" : ""}
                      disabled={!editing}
                      value={profile.lastName}
                      onChange={handleLastNameChange}
                      onPaste={(e) => handleNamePaste(e, setProfile)}
                      placeholder="LAST NAME"
                      required
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label>
                    Contact Email
                    {!emailEditing && <span className="field-locked-badge">Locked</span>}
                  </label>

                  {emailStep === "form" ? (
                    <>
                      <div style={{ display: "flex", gap: 10 }}>
                        <input
                          value={emailEditing ? newEmailValue : profile.email}
                          disabled={!emailEditing}
                          readOnly={!emailEditing}
                          onChange={(e) => { setNewEmailValue(e.target.value); setEmailError(""); }}
                          placeholder="EMAIL ADDRESS"
                          style={{ flex: 1 }}
                        />
                        {!emailEditing && (
                          <button
                            type="button"
                            className="edit-toggle"
                            onClick={() => { setEmailEditing(true); setNewEmailValue(profile.email); setEmailError(""); }}
                          >
                            Change
                          </button>
                        )}
                        {emailEditing && (
                          <>
                            <button
                              type="button"
                              className="edit-toggle"
                              disabled={emailOtpSending}
                              style={emailOtpSending ? { opacity: 0.6, cursor: "not-allowed" } : undefined}
                              onClick={handleRequestEmailOtp}
                            >
                              {emailOtpSending ? "Sending…" : "Send Code"}
                            </button>
                            <button
                              type="button"
                              className="edit-toggle cancel-btn"
                              onClick={() => { setEmailEditing(false); setNewEmailValue(""); setEmailError(""); }}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                      {emailError && <span className="field-error">{emailError}</span>}
                    </>
                  ) : (
                    <div className="otp-verify-block">
                      <p className="otp-verify-hint">
                        A 6-digit verification code was sent to <strong>{profile.email}</strong> (your current email)
                        to confirm changing it to <strong>{pendingEmailRef.current}</strong>.
                      </p>
                      <OtpInput value={emailOtp} onChange={setEmailOtp} error={emailOtpError} />
                      <div className="otp-resend-row">
                        <span className="otp-resend-label">Didn't receive it?</span>
                        {emailCanResend ? (
                          <button type="button" className="otp-resend-link" onClick={handleResendEmailOtp} disabled={emailResending}>
                            Resend code
                          </button>
                        ) : (
                          <span className="otp-resend-timer">
                            {emailResending ? "Sending…" : `Resend in ${formatCountdown(emailCountdown)}`}
                          </span>
                        )}
                      </div>
                      <div className="otp-verify-actions">
                        <button className="save-btn" type="button" onClick={handleVerifyEmailOtp}>Verify &amp; Update Email</button>
                        <button className="edit-toggle cancel-btn" type="button" onClick={handleCancelEmailOtp} style={{ marginTop: 10 }}>
                          ← Back
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="row-flex" style={{ display: "flex", gap: 20 }}>
                  <div className="input-group" style={{ flex: 1 }}>
                    <label>Phone Number</label>
                    <input
                      name="phone"
                      className={editing ? "editing" : ""}
                      disabled={!editing}
                      value={profile.phone}
                      inputMode="numeric"
                      maxLength={13}
                      placeholder="+639XXXXXXXXX"
                      onChange={(e) => {
                        let digits = e.target.value.replace(/\D/g, "");
                        if (!digits.startsWith("63")) digits = "63" + digits.replace(/^6?3?/, "");
                        digits = digits.slice(0, 12);
                        setProfile((p) => ({ ...p, phone: "+" + digits }));
                      }}
                    />
                    {editing && profile.phone && !/^\+63\d{10}$/.test(profile.phone) && (
                      <span className="field-error">Phone number must start with +63 and be followed by exactly 10 digits.</span>
                    )}
                  </div>
                  <div className="input-group" style={{ flex: 1 }}>
                    <label>City</label>
                    <input
                      name="place"
                      list="ph-cities"
                      className={editing ? "editing" : ""}
                      disabled={!editing}
                      value={profile.place}
                      maxLength={80}
                      placeholder="Type or pick a Philippine city"
                      onChange={(e) => setProfile((p) => ({ ...p, place: e.target.value }))}
                    />
                    <datalist id="ph-cities">
                      {PH_CITIES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                    {editing && (profile.place || "").trim() &&
                      !PH_CITIES.some((c) => c.toLowerCase() === profile.place.trim().toLowerCase()) && (
                      <span className="field-error">
                        Please pick a city from the list.
                      </span>
                    )}
                  </div>
                </div>

                <div className="input-group">
                  <div className="bio-label-row">
                    <label>Bio</label>
                    <span
                      className={`bio-word-count${(profile.bio || "").length > BIO_MAX ? " bio-word-count-over" : ""}`}
                    >
                      {(profile.bio || "").length}/{BIO_MAX} characters
                    </span>
                  </div>
                  <textarea
                    name="bio"
                    className={`bio-textarea${editing ? " editing" : ""}`}
                    disabled={!editing}
                    value={profile.bio}
                    rows={4}
                    maxLength={BIO_MAX}
                    placeholder={`Tell us a bit about yourself (max. ${BIO_MAX} characters)…`}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        bio: censorProfanity(e.target.value),
                      }))
                    }
                  />
                  {editing && (profile.bio || "").length > BIO_MAX && (
                    <span className="field-error">
                      {BIO_MAX} characters max (currently {(profile.bio || "").length})
                    </span>
                  )}
                </div>

                {editing && (
                  <button
                    type="submit"
                    className="save-btn"
                    disabled={
                      !!(profile.phone && !/^\+63\d{10}$/.test(profile.phone)) ||
                      (profile.bio || "").length > BIO_MAX ||
                      (!!(profile.place || "").trim() &&
                        !PH_CITIES.some((c) => c.toLowerCase() === profile.place.trim().toLowerCase()))
                    }
                  >
                    Submit
                  </button>
                )}
              </form>
            </div>
          )}

          {activeTab === "security" && (
            <div className="content-fade-in">
              <header className="section-header">
                <h2>Password Settings</h2>
              </header>

              {pwdStep === "form" && (
                <form className="innovative-form" onSubmit={handleRequestPwdOtp}>
                  <div className="input-group">
                    <label>Current Password</label>
                    <div className="pwd-input-wrapper">
                      <input
                        type={showCurrentPwd ? "text" : "password"}
                        placeholder="Enter current password"
                        value={passwords.current}
                        onChange={(e) => { setPasswords({ ...passwords, current: e.target.value }); setPwdErrors((p) => ({ ...p, current: "" })); }}
                        onCopy={blockClipboard} onPaste={blockClipboard} onCut={blockClipboard} onContextMenu={blockClipboard}
                        style={{ flex: 1 }}
                        aria-label="Current password"
                      />
                      <button type="button" className="pwd-toggle" onClick={() => setShowCurrentPwd((s) => !s)} aria-label={showCurrentPwd ? "Hide" : "Show"}>
                        {showCurrentPwd ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                    </div>
                    {pwdErrors.current && <span className="field-error">{pwdErrors.current}</span>}
                  </div>

                  <div className="input-group">
                    <label>New Password</label>
                    <div className="pwd-input-wrapper">
                      <input
                        type={showNewPwd ? "text" : "password"}
                        placeholder="Enter new password"
                        value={passwords.newPass}
                        onChange={(e) => { setPasswords({ ...passwords, newPass: e.target.value }); setPwdErrors((p) => ({ ...p, newPass: "" })); }}
                        onCopy={blockClipboard} onPaste={blockClipboard} onCut={blockClipboard} onContextMenu={blockClipboard}
                        style={{ flex: 1 }}
                        aria-label="New password"
                      />
                      <button type="button" className="pwd-toggle" onClick={() => setShowNewPwd((s) => !s)} aria-label={showNewPwd ? "Hide" : "Show"}>
                        {showNewPwd ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                    </div>
                    {pwdErrors.newPass && <span className="field-error">{pwdErrors.newPass}</span>}
                    {passwords.newPass.length > 0 && (
                      <ul className="pwd-checklist">
                        {pwdChecks.map((c) => (
                          <li key={c.key} className={c.passed ? "check-pass" : "check-fail"}>
                            <span className="check-icon">{c.passed ? "✓" : "✗"}</span>
                            {c.label}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="input-group">
                    <label>Confirm New Password</label>
                    <div className="pwd-input-wrapper">
                      <input
                        type={showConfirmPwd ? "text" : "password"}
                        placeholder="Confirm new password"
                        value={passwords.confirm}
                        onChange={(e) => { setPasswords({ ...passwords, confirm: e.target.value }); setPwdErrors((p) => ({ ...p, confirm: "" })); }}
                        onCopy={blockClipboard} onPaste={blockClipboard} onCut={blockClipboard} onContextMenu={blockClipboard}
                        style={{ flex: 1 }}
                        aria-label="Confirm new password"
                      />
                      <button type="button" className="pwd-toggle" onClick={() => setShowConfirmPwd((s) => !s)} aria-label={showConfirmPwd ? "Hide" : "Show"}>
                        {showConfirmPwd ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                    </div>
                    {pwdErrors.confirm && <span className="field-error">{pwdErrors.confirm}</span>}
                  </div>

                  <button className="save-btn" type="submit" disabled={pwdOtpSending}>
                    {pwdOtpSending ? "Sending OTP…" : "Continue"}
                  </button>
                </form>
              )}

              {pwdStep === "otp" && (
                <div className="innovative-form">
                  <div className="otp-verify-block">
                    <p className="otp-verify-hint">
                      A 6-digit verification code was sent to <strong>{profile.email}</strong>.
                      Enter it below to confirm the password change.
                    </p>
                    <OtpInput value={pwdOtp} onChange={setPwdOtp} error={pwdOtpError} />
                    <div className="otp-resend-row">
                      <span className="otp-resend-label">Didn't receive it?</span>
                      {pwdCanResend ? (
                        <button type="button" className="otp-resend-link" onClick={handleResendPwdOtp} disabled={pwdResending}>
                          Resend code
                        </button>
                      ) : (
                        <span className="otp-resend-timer">
                          {pwdResending ? "Sending…" : `Resend in ${formatCountdown(pwdCountdown)}`}
                        </span>
                      )}
                    </div>
                    <div className="otp-verify-actions">
                      <button className="save-btn" onClick={handleVerifyPwdOtp}>Verify &amp; Update Password</button>
                      <button className="edit-toggle cancel-btn" onClick={handleCancelOtp} style={{ marginTop: 10 }}>
                        ← Back
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "danger" && (
            <div className="content-fade-in">
              <header className="section-header">
                <h2>Account Option</h2>
              </header>
              <div className="danger-zone">
                <p>DELETING ACCOUNT DATA WILL REMOVE ALL TRANSACTION LOGS AND SAVED PREFERENCES PERMANENTLY.</p>
                <button className="destroy-btn" onClick={() => setShowDeleteModal(true)}>Delete Account Data</button>
              </div>
            </div>
          )}
        </main>
      </div>

      {showDeleteModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
          <div className="modal-card">
            <h3 id="delete-modal-title">Confirm Account Deletion</h3>
            <p className="modal-body">This action will permanently delete your account and all associated data. This cannot be undone. Are you sure you want to proceed?</p>
            <div className="modal-actions">
              <button className="modal-btn modal-cancel" onClick={() => setShowDeleteModal(false)} disabled={deleting}>Cancel</button>
              <button className="modal-btn modal-danger" onClick={deleteAccount} disabled={deleting}>
                {deleting ? "Deleting…" : "Delete Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
