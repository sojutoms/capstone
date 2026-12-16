import React, { useState, useRef, useEffect, useCallback } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./CSS/LoginSignup.css";
import API_BASE_URL from "../services/api";
import macroPhoto from "../Components/Assets/Editorial/hero_aj1.jpg";
import brandLogo from "../Components/Assets/logo.png";

const passwordRules = [
  { key: "length", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { key: "upper", label: "One uppercase letter (A-Z)", test: (p) => /[A-Z]/.test(p) },
  { key: "number", label: "One number (0-9)", test: (p) => /[0-9]/.test(p) },
  { key: "special", label: "One special character (!@#$...)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const TERMS_CONTENT = {
  terms: {
    title: "Terms of Use",
    sections: [
      { heading: "1. Acceptance of Terms", body: "By accessing and using GoodSoles PH, you accept and agree to be bound by the terms and provision of this agreement. In addition, when using GoodSoles PH's particular services, you shall be subject to any posted guidelines or rules applicable to such services." },
      { heading: "2. Description of Service", body: "GoodSoles PH provides users with access to an online marketplace for authentic sneakers and streetwear products. You understand and agree that the service is provided 'as-is' and that GoodSoles PH assumes no responsibility for the timeliness, deletion, mis-delivery, or failure to store any user communications or personalization settings." },
      { heading: "3. Registration & Account", body: "To access certain features of the service, you will need to register for an account. You agree to provide accurate, current, and complete information during registration and to update such information to keep it accurate, current, and complete. GoodSoles PH reserves the right to suspend or terminate your account if any information provided proves inaccurate, not current, or incomplete." },
      { heading: "4. User Conduct", body: "You agree not to use the service to: (a) upload, post, or transmit any content that is unlawful, harmful, threatening, abusive, harassing, defamatory, or otherwise objectionable; (b) impersonate any person or entity; (c) forge or manipulate identifiers to disguise the origin of any content; (d) upload or transmit any material that infringes any patent, trademark, copyright, or other proprietary rights." },
      { heading: "5. Product Authenticity", body: "GoodSoles PH is committed to selling only 100% authentic products. Every item undergoes a rigorous verification process before being listed or shipped. Any item found to be inauthentic will be immediately removed, and the seller will be permanently banned from the platform." },
      { heading: "6. Payments & Pricing", body: "All prices displayed are in Philippine Pesos (PHP) unless otherwise stated. GoodSoles PH reserves the right to modify pricing at any time. Transactions are processed through secure payment gateways. You agree to pay all charges incurred by you or any users of your account at the price(s) in effect when such charges are incurred." },
      { heading: "7. Shipping & Delivery", body: "GoodSoles PH ships nationwide across the Philippines. Delivery times are estimates and are not guaranteed. GoodSoles PH shall not be liable for delays caused by the shipping carrier, natural disasters, or other circumstances beyond our reasonable control." },
      { heading: "8. Returns & Refunds", body: "Returns are accepted within 7 days of receipt for items that are defective or not as described. Items must be returned in their original, unworn condition with all original packaging and tags. Refunds will be processed within 5–10 business days after we receive and inspect the returned item." },
      { heading: "9. Limitation of Liability", body: "GoodSoles PH shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses, resulting from your access to or use of (or inability to access or use) the service." },
      { heading: "10. Changes to Terms", body: "GoodSoles PH reserves the right to modify these terms at any time. We will provide notice of significant changes by updating the date at the top of this page. Your continued use of the service after such modifications constitutes your acceptance of the revised terms." },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    sections: [
      { heading: "1. Information We Collect", body: "We collect information you provide directly to us, such as when you create an account, make a purchase, or contact us for support. This includes your name, email address, phone number, shipping address, and payment information." },
      { heading: "2. How We Use Your Information", body: "We use the information we collect to process transactions, send transactional and promotional communications, provide customer support, and improve our services. We may also use your information to personalize your experience and send you relevant product recommendations." },
      { heading: "3. Information Sharing", body: "We do not sell, trade, or otherwise transfer your personally identifiable information to third parties without your consent, except to trusted third parties who assist us in operating our website, conducting our business, or servicing you, so long as those parties agree to keep this information confidential." },
      { heading: "4. Data Security", body: "We implement a variety of security measures to maintain the safety of your personal information. Your personal information is contained behind secured networks and is only accessible by a limited number of persons who have special access rights to such systems." },
      { heading: "5. Cookies", body: "GoodSoles PH uses cookies to enhance your experience, gather general visitor information, and track visits to our website. You can choose to have your computer warn you each time a cookie is being sent, or you can choose to turn off all cookies via your browser settings." },
      { heading: "6. Third-Party Links", body: "Occasionally, at our discretion, we may include or offer third-party products or services on our website. These third-party sites have separate and independent privacy policies. We have no responsibility or liability for the content and activities of these linked sites." },
      { heading: "7. Children's Privacy", body: "Our service is not directed to individuals under the age of 13. We do not knowingly collect personal information from children under 13. If we become aware that a child under 13 has provided us with personal information, we will take steps to delete such information." },
      { heading: "8. Your Rights", body: "You have the right to access, correct, or delete your personal information at any time. You may also object to or restrict the processing of your personal information. To exercise these rights, please contact us at privacy@goodsolesph.com." },
      { heading: "9. Data Retention", body: "We retain your personal information for as long as necessary to fulfill the purposes outlined in this Privacy Policy, unless a longer retention period is required or permitted by law. When we no longer need your information, we will securely delete or anonymize it." },
      { heading: "10. Contact Us", body: "If you have any questions about this Privacy Policy or our data practices, please contact us at privacy@goodsolesph.com or write to us at GoodSoles PH, Manila, Philippines. We will respond to your inquiry within 30 days." },
    ],
  },
};

const EyeIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

const EyeOffIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.9 21.9 0 0 1 5.06-6.06" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M1 1l22 22" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M9.88 9.88A3 3 0 0 0 14.12 14.12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const LegalModal = ({ type, onClose, onAgree, agreed }) => {
  const content = TERMS_CONTENT[type];
  const scrollRef = useRef(null);
  const [scrolledToBottom, setScrolledToBottom] = useState(false);
  const [internalChecked, setInternalChecked] = useState(agreed);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 10;
    if (atBottom) setScrolledToBottom(true);
  }, []);

  useEffect(() => { setScrolledToBottom(false); setInternalChecked(agreed); }, [type, agreed]);
  useEffect(() => { if (scrolledToBottom) setInternalChecked(true); }, [scrolledToBottom]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleConfirm = () => {
    if (internalChecked) { onAgree(true); onClose(); }
  };

  return (
    <div className="ls-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ls-modal-card" role="dialog" aria-modal="true" aria-labelledby="legal-modal-title">
        <div className="ls-modal-header">
          <h2 id="legal-modal-title" className="ls-modal-title">{content.title}</h2>
          <button type="button" className="ls-modal-close" onClick={onClose} aria-label="Close legal dialog">✕</button>
        </div>
        {!scrolledToBottom && (
          <div className="ls-modal-scroll-hint">
            <span>↓ Scroll to the bottom to unlock agreement</span>
          </div>
        )}
        <div className="ls-modal-body" ref={scrollRef} onScroll={handleScroll}>
          {content.sections.map((s) => (
            <div key={s.heading} className="ls-modal-section">
              <h3 className="ls-modal-section-heading">{s.heading}</h3>
              <p className="ls-modal-section-body">{s.body}</p>
            </div>
          ))}
          <div className="ls-modal-sentinel" />
        </div>
        <div className="ls-modal-footer">
          <label className={`ls-modal-agree-row${!scrolledToBottom ? " ls-modal-agree-row--locked" : ""}`}>
            <input
              type="checkbox"
              className="ls-modal-checkbox"
              checked={internalChecked}
              disabled={!scrolledToBottom}
              onChange={(e) => setInternalChecked(e.target.checked)}
            />
            <span className="ls-modal-agree-label">
              {scrolledToBottom
                ? `I have read and agree to the ${content.title}`
                : "Read to the bottom to enable this checkbox"}
            </span>
          </label>
          <button
            type="button"
            className={`ls-modal-confirm-btn${!internalChecked ? " ls-modal-confirm-btn--disabled" : ""}`}
            onClick={handleConfirm}
            disabled={!internalChecked}
          >
            {internalChecked ? "Confirm & Close" : "Scroll to continue ↓"}
          </button>
        </div>
      </div>
    </div>
  );
};

const MultiOtpInput = ({ value, length = 6, onChange, error }) => {
  const inputsRef = useRef([]);
  const digits = value.split("").slice(0, length);

  useEffect(() => { inputsRef.current = inputsRef.current.slice(0, length); }, [length]);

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
    digit.slice(1).split("").forEach((c, i) => {
      if (idx + 1 + i < length) newArr[idx + 1 + i] = c;
    });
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

  return (
    <div className="ls-otp-wrapper">
      <div className="ls-otp-boxes" onPaste={handlePaste}>
        {Array.from({ length }).map((_, idx) => (
          <input
            key={idx}
            ref={(el) => (inputsRef.current[idx] = el)}
            className={["ls-otp-box", digits[idx] ? "ls-otp-box--filled" : "", error ? "ls-otp-box--error" : ""].filter(Boolean).join(" ")}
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
      {error && <p className="ls-error ls-error--center" role="alert">{error}</p>}
    </div>
  );
};

const ResendOtpButton = ({ email, type, onResendSuccess, initialCooldownSeconds = 60 }) => {
  const [countdown, setCountdown] = useState(initialCooldownSeconds);
  const [resendAttempts, setResendAttempts] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (countdown <= 0) return;
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) { clearInterval(timerRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [countdown]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`;
  };

  const handleResend = async () => {
    if (countdown > 0 || isResending) return;
    setIsResending(true);
    try {
      const res = await fetch(`${API_BASE_URL}/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, type }),
      });
      const data = await res.json();

      if (data.success) {
        toast.success("New OTP sent to your email!");
        const newAttempts = resendAttempts + 1;
        setResendAttempts(newAttempts);
        const nextCooldown = data.nextCooldownSeconds || (newAttempts === 1 ? 120 : 180);
        setCountdown(nextCooldown);
        if (onResendSuccess) onResendSuccess();
      } else {
        const serverRemaining = data.remainingSeconds;
        if (serverRemaining && serverRemaining > 0) setCountdown(serverRemaining);
        toast.error(data.errors || "Failed to resend OTP. Please try again.");
      }
    } catch {
      toast.error("Network error. Please check your connection.");
    } finally {
      setIsResending(false);
    }
  };

  const canResend = countdown === 0 && !isResending;

  return (
    <div className="ls-resend-row">
      <span className="ls-resend-label">Didn&apos;t receive the code?</span>
      {canResend ? (
        <button type="button" className="ls-link-btn" onClick={handleResend}>
          Resend OTP
        </button>
      ) : (
        <span className="ls-resend-countdown">
          {isResending ? "Sending…" : <>Resend in <strong>{formatTime(countdown)}</strong></>}
        </span>
      )}
    </div>
  );
};

const getPasswordStrength = (pw) => {
  if (!pw) return "";
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  if (s <= 2) return "Weak";
  if (s <= 4) return "Medium";
  return "Strong";
};

const EditorialBrandPanel = () => (
  <div className="ls-brand-panel">
    <div className="ls-brand-photo-wrap" aria-hidden="true">
      <img src={macroPhoto} alt="" className="ls-brand-photo" draggable="false" />
      <div className="ls-brand-scrim" />
    </div>

    <div className="ls-brand-content">
      <div className="ls-brand-top">
        <img src={brandLogo} alt="GoodSoles PH" className="ls-brand-logo" draggable="false" />
        <span className="ls-brand-wordmark">GOODSOLES.PH</span>
      </div>

      <div className="ls-brand-bottom">
        <h2 className="ls-brand-headline ls-stagger ls-stagger--1">
          <span>STEP INTO</span>
          <span>THE CULTURE.</span>
        </h2>

        <span className="ls-brand-red-bar ls-stagger ls-stagger--2" aria-hidden="true" />

        <p className="ls-brand-kicker ls-stagger ls-stagger--3">
          AUTHENTIC SNEAKERS
        </p>
      </div>
    </div>
  </div>
);

const UnderlineField = ({ id, label, error, rightSlot, className = "", children }) => (
  <div className={`ls-field ${error ? "ls-field--error" : ""} ${className}`}>
    <label htmlFor={id} className="ls-field-label">{label}</label>
    <div className="ls-underline-wrap">
      {children}
      {rightSlot}
      <span className="ls-underline-bar" aria-hidden="true" />
    </div>
    {error && <p className="ls-error" role="alert">{error}</p>}
  </div>
);

const LoginSignup = () => {
  const [mode, setMode] = useState("login");
  const [submitting, setSubmitting] = useState(false);
  const [formBannerError, setFormBannerError] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(true);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "+63",
    password: "",
    confirmPassword: "",
    newPassword: "",
  });

  const [agreed, setAgreed] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const bothAgreed = termsAgreed && privacyAgreed;
  const [legalModal, setLegalModal] = useState(null);

  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [resetOtpVerified, setResetOtpVerified] = useState(false);
  const [errors, setErrors] = useState({});
  const [pwStrength, setPwStrength] = useState("");
  const [resendKey, setResendKey] = useState(0);

  const [showLoginPwd, setShowLoginPwd] = useState(false);
  const [showSignupPwd, setShowSignupPwd] = useState(false);
  const [showSignupConfirm, setShowSignupConfirm] = useState(false);
  const [showResetNewPwd, setShowResetNewPwd] = useState(false);
  const [showResetConfirmPwd, setShowResetConfirmPwd] = useState(false);

  const MAX_NAME = 64;

  useEffect(() => {
    setAgreed(bothAgreed);
    if (bothAgreed) setErrors((p) => ({ ...p, agreed: "" }));
  }, [bothAgreed]);

  const change = (e) => {
    const { name, value } = e.target;
    setErrors((p) => ({ ...p, [name]: "" }));
    setFormBannerError("");
    setFormData((p) => ({ ...p, [name]: value }));
    if (name === "password" && mode === "signup") setPwStrength(getPasswordStrength(value));
    if (name === "newPassword") setPwStrength(getPasswordStrength(value));
  };

  const setErr = (field, msg) => setErrors((p) => ({ ...p, [field]: msg }));
  const clearErrors = () => {
    setErrors({});
    setFormBannerError("");
  };

  const api = async (path, body) => {
    try {
      const res = await fetch(`${API_BASE_URL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return await res.json();
    } catch {
      return { success: false, errors: "Network error. Please check your connection." };
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      phone: "+63",
      password: "",
      confirmPassword: "",
      newPassword: "",
    });
    setOtpSent(false);
    setOtp("");
    setResetOtpVerified(false);
    clearErrors();
    setPwStrength("");
    setResendKey((k) => k + 1);
  };

  const getPwdChecks = (pwd) => passwordRules.map((r) => ({ ...r, passed: r.test(pwd) }));
  const signupPwdChecks = getPwdChecks(formData.password || "");
  const resetPwdChecks = getPwdChecks(formData.newPassword || "");

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    clearErrors();

    const email = (formData.email || "").trim();
    const password = formData.password || "";
    let bad = false;
    if (!email) { setErr("email", "Email address is required."); bad = true; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr("email", "Enter a valid email address."); bad = true; }
    if (!password) { setErr("password", "Password is required."); bad = true; }
    if (bad) return;

    setSubmitting(true);
    const data = await api("/login", { email, password, remember: keepSignedIn });
    setSubmitting(false);

    if (data.success) {
      localStorage.setItem("auth-token", data.token);
      if (keepSignedIn) localStorage.setItem("gs-keep-signed-in", "1");
      else localStorage.removeItem("gs-keep-signed-in");
      window.location.replace("/");
      return;
    }

    const msg = String(data.errors || "").trim() || "Invalid email or password.";
    setFormBannerError(msg);
    const lower = msg.toLowerCase();
    if (lower.includes("password")) {
      setErr("password", msg);
    } else if (lower.includes("email")) {
      setErr("email", msg);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (otpSent) {
      await verifyOtp();
      return;
    }
    clearErrors();

    const firstName = (formData.firstName || "").trim();
    const lastName = (formData.lastName || "").trim();
    const email = (formData.email || "").trim();
    const phone = (formData.phone || "").trim();
    const password = formData.password || "";
    const confirmPassword = formData.confirmPassword || "";

    if (!agreed) { setErr("agreed", "You must read and agree to both documents to continue."); return; }
    let bad = false;
    if (!firstName) { setErr("firstName", "First name is required."); bad = true; }
    else if (!/^[A-Za-z]+$/.test(firstName)) { setErr("firstName", "Only letters are allowed."); bad = true; }
    else if (firstName.length < 2) { setErr("firstName", "At least 2 characters."); bad = true; }
    if (!lastName) { setErr("lastName", "Last name is required."); bad = true; }
    else if (!/^[A-Za-z]+$/.test(lastName)) { setErr("lastName", "Only letters are allowed."); bad = true; }
    else if (lastName.length < 2) { setErr("lastName", "At least 2 characters."); bad = true; }
    if (!email) { setErr("email", "Email address is required."); bad = true; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr("email", "Enter a valid email address."); bad = true; }
    if (!phone) { setErr("phone", "Phone number is required."); bad = true; }
    else if (!/^\+63\d{10}$/.test(phone)) { setErr("phone", "Format: +63 followed by 10 digits."); bad = true; }
    if (!password) { setErr("password", "Password is required."); bad = true; }
    else if (getPwdChecks(password).some((c) => !c.passed)) { setErr("password", "Password does not meet all requirements."); bad = true; }
    if (!confirmPassword) { setErr("confirmPassword", "Confirm your password."); bad = true; }
    else if (password !== confirmPassword) { setErr("confirmPassword", "Passwords don't match."); bad = true; }
    if (bad) return;

    setSubmitting(true);
    const data = await api("/signup", { firstName, lastName, email, phone, password });
    setSubmitting(false);

    if (data.success) {
      setOtpSent(true);
      setResendKey((k) => k + 1);
      toast.success("OTP sent to your email!");
    } else if (data.field) {
      setErr(data.field, data.errors);
    } else {
      setFormBannerError(data.errors || "Failed to send OTP.");
    }
  };

  const verifyOtp = async () => {
    if (submitting) return;
    clearErrors();
    if (!/^\d{6}$/.test(otp)) { setErr("otp", "Enter all 6 digits."); return; }
    setSubmitting(true);
    const data = await api("/verify-otp", { email: formData.email.trim(), otp });
    setSubmitting(false);
    if (data.success) {
      localStorage.setItem("auth-token", data.token);
      window.location.replace("/");
    } else {
      setErr("otp", data.errors || "OTP verification failed.");
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    clearErrors();
    const email = (formData.email || "").trim();
    if (!email) { setErr("email", "Email address is required."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr("email", "Enter a valid email address."); return; }

    setSubmitting(true);
    const data = await api("/forgot-password", { email });
    setSubmitting(false);

    if (data.success) {
      setOtpSent(true);
      setResendKey((k) => k + 1);
      toast.success("Reset OTP sent!");
      setMode("reset");
    } else {
      setFormBannerError(data.errors || "Failed to send reset OTP.");
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    clearErrors();

    if (!resetOtpVerified) {
      if (!/^\d{6}$/.test(otp)) { setErr("otp", "Enter all 6 digits."); return; }
      setSubmitting(true);
      const data = await api("/verify-reset-otp", { email: formData.email.trim(), otp });
      setSubmitting(false);
      if (data.success) setResetOtpVerified(true);
      else setErr("otp", data.errors || "OTP verification failed.");
      return;
    }

    const newPassword = formData.newPassword || "";
    const confirmPassword = formData.confirmPassword || "";
    if (!newPassword) { setErr("newPassword", "New password is required."); return; }
    if (getPwdChecks(newPassword).some((c) => !c.passed)) { setErr("newPassword", "Password does not meet all requirements."); return; }
    if (!confirmPassword) { setErr("confirmPassword", "Confirm your password."); return; }
    if (newPassword !== confirmPassword) { setErr("confirmPassword", "Passwords don't match."); return; }

    setSubmitting(true);
    const data = await api("/reset-password", { email: formData.email.trim(), otp, newPassword });
    setSubmitting(false);

    if (data.success) {
      toast.success("Password reset! Please sign in.");
      switchMode("login");
    } else {
      setFormBannerError(data.errors || "Reset failed.");
    }
  };

  return (
    <>
      <main className="ls-page">
        <div className="ls-container">
          {/* Mobile-only compact header (<900px) */}
          <div className="ls-mobile-header">
            <div className="ls-brand-top">
              <img src={brandLogo} alt="GoodSoles PH" className="ls-brand-logo" draggable="false" />
              <span className="ls-brand-wordmark">GOODSOLES.PH</span>
            </div>
            <p className="ls-mobile-tagline">STEP INTO THE CULTURE.</p>
          </div>

          <section className="ls-card" aria-label="GoodSoles PH member authentication">
            <EditorialBrandPanel />

            <div className="ls-form-panel">
              {mode === "login" && (
                <form className="ls-form" onSubmit={handleLoginSubmit} noValidate>
                  <div className="ls-form-head">
                    <p className="ls-eyebrow ls-stagger ls-stagger--1">MEMBER ACCESS</p>
                    <h1 className="ls-heading ls-stagger ls-stagger--2">SIGN IN</h1>
                    <p className="ls-subheading ls-stagger ls-stagger--3">
                      Welcome back to GoodSoles PH.
                    </p>
                  </div>

                  {formBannerError && (
                    <div className="ls-banner-error" role="alert">
                      {formBannerError}
                    </div>
                  )}

                  <div className="ls-fields">
                    <UnderlineField
                      id="login-email"
                      label="EMAIL ADDRESS"
                      error={errors.email}
                      className="ls-stagger ls-stagger--4"
                    >
                      <input
                        id="login-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        className="ls-input"
                        value={formData.email}
                        onChange={change}
                        disabled={submitting}
                        aria-invalid={Boolean(errors.email)}
                      />
                    </UnderlineField>

                    <UnderlineField
                      id="login-password"
                      label="PASSWORD"
                      error={errors.password}
                      className="ls-stagger ls-stagger--5"
                      rightSlot={
                        <button
                          type="button"
                          className="ls-pwd-toggle"
                          onClick={() => setShowLoginPwd((s) => !s)}
                          aria-label={showLoginPwd ? "Hide password" : "Show password"}
                        >
                          {showLoginPwd ? <EyeOffIcon /> : <EyeIcon />}
                        </button>
                      }
                    >
                      <input
                        id="login-password"
                        name="password"
                        type={showLoginPwd ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        className="ls-input ls-input--with-icon"
                        value={formData.password}
                        onChange={change}
                        disabled={submitting}
                        aria-invalid={Boolean(errors.password)}
                      />
                    </UnderlineField>

                    <div className="ls-options-row ls-stagger ls-stagger--6">
                      <label className="ls-checkbox-label">
                        <input
                          type="checkbox"
                          className="ls-checkbox"
                          checked={keepSignedIn}
                          onChange={(e) => setKeepSignedIn(e.target.checked)}
                        />
                        <span className="ls-checkbox-box" aria-hidden="true" />
                        <span>Keep me signed in</span>
                      </label>

                      <button
                        type="button"
                        className="ls-link-btn"
                        onClick={() => switchMode("forgot")}
                      >
                        Forgot password?
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="ls-primary-btn ls-stagger ls-stagger--7"
                    disabled={submitting}
                  >
                    <span>{submitting ? "SIGNING IN…" : "SIGN IN"}</span>
                  </button>

                  <p className="ls-switch-prompt ls-stagger ls-stagger--8">
                    New here?{" "}
                    <button
                      type="button"
                      className="ls-link-btn ls-link-btn--strong"
                      onClick={() => switchMode("signup")}
                    >
                      Create an account
                    </button>
                  </p>
                </form>
              )}

              {mode === "signup" && (
                <form className="ls-form ls-form--compact" onSubmit={handleSignupSubmit} noValidate>
                  <div className="ls-form-head">
                    <p className="ls-eyebrow">NEW MEMBER</p>
                    <h1 className="ls-heading">CREATE ACCOUNT</h1>
                    <p className="ls-subheading">Join the GoodSoles PH collective.</p>
                  </div>

                  {formBannerError && (
                    <div className="ls-banner-error" role="alert">
                      {formBannerError}
                    </div>
                  )}

                  <div className="ls-fields ls-fields--compact">
                    <div className="ls-fields-grid">
                      <UnderlineField id="signup-first" label="FIRST NAME" error={errors.firstName}>
                        <input
                          id="signup-first"
                          name="firstName"
                          type="text"
                          autoComplete="given-name"
                          placeholder="Juan"
                          className="ls-input"
                          value={formData.firstName}
                          disabled={otpSent || submitting}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const v = raw.replace(/[^A-Za-z]/g, "").slice(0, MAX_NAME);
                            setErrors((p) => ({
                              ...p,
                              firstName: raw.length > v.length ? "Only letters are allowed." : "",
                            }));
                            setFormData((p) => ({ ...p, firstName: v }));
                          }}
                        />
                      </UnderlineField>

                      <UnderlineField id="signup-last" label="LAST NAME" error={errors.lastName}>
                        <input
                          id="signup-last"
                          name="lastName"
                          type="text"
                          autoComplete="family-name"
                          placeholder="Dela Cruz"
                          className="ls-input"
                          value={formData.lastName}
                          disabled={otpSent || submitting}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const v = raw.replace(/[^A-Za-z]/g, "").slice(0, MAX_NAME);
                            setErrors((p) => ({
                              ...p,
                              lastName: raw.length > v.length ? "Only letters are allowed." : "",
                            }));
                            setFormData((p) => ({ ...p, lastName: v }));
                          }}
                        />
                      </UnderlineField>
                    </div>

                    <div className="ls-fields-grid">
                      <UnderlineField id="signup-email" label="EMAIL ADDRESS" error={errors.email}>
                        <input
                          id="signup-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          className="ls-input"
                          value={formData.email}
                          onChange={change}
                          disabled={otpSent || submitting}
                        />
                      </UnderlineField>

                      <UnderlineField id="signup-phone" label="MOBILE NUMBER" error={errors.phone}>
                        <input
                          id="signup-phone"
                          name="phone"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel"
                          placeholder="+639XXXXXXXXX"
                          className="ls-input"
                          value={formData.phone}
                          maxLength={13}
                          disabled={otpSent || submitting}
                          onChange={(e) => {
                            let digits = e.target.value.replace(/\D/g, "");
                            if (!digits.startsWith("63")) digits = "63" + digits.replace(/^6?3?/, "");
                            digits = digits.slice(0, 12);
                            setErrors((p) => ({ ...p, phone: "" }));
                            setFormData((p) => ({ ...p, phone: "+" + digits }));
                          }}
                        />
                      </UnderlineField>
                    </div>

                    <div className="ls-fields-grid">
                      <UnderlineField
                        id="signup-password"
                        label="PASSWORD"
                        error={errors.password}
                        rightSlot={
                          <button
                            type="button"
                            className="ls-pwd-toggle"
                            onClick={() => setShowSignupPwd((s) => !s)}
                            aria-label={showSignupPwd ? "Hide password" : "Show password"}
                          >
                            {showSignupPwd ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                          </button>
                        }
                      >
                        <input
                          id="signup-password"
                          name="password"
                          type={showSignupPwd ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Create password"
                          className="ls-input ls-input--with-icon"
                          value={formData.password}
                          onChange={change}
                          disabled={otpSent || submitting}
                        />
                      </UnderlineField>

                      <UnderlineField
                        id="signup-confirm"
                        label="CONFIRM PASSWORD"
                        error={errors.confirmPassword}
                        rightSlot={
                          <button
                            type="button"
                            className="ls-pwd-toggle"
                            onClick={() => setShowSignupConfirm((s) => !s)}
                            aria-label={showSignupConfirm ? "Hide confirm password" : "Show confirm password"}
                          >
                            {showSignupConfirm ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                          </button>
                        }
                      >
                        <input
                          id="signup-confirm"
                          name="confirmPassword"
                          type={showSignupConfirm ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Repeat password"
                          className="ls-input ls-input--with-icon"
                          value={formData.confirmPassword}
                          onChange={change}
                          disabled={otpSent || submitting}
                        />
                      </UnderlineField>
                    </div>

                    {formData.password.length > 0 && !otpSent && (
                      <div className="ls-pwd-meta">
                        <ul className="ls-pwd-checklist">
                          {signupPwdChecks.map((c) => (
                            <li key={c.key} className={c.passed ? "check-pass" : "check-fail"}>
                              <span>{c.passed ? "✓" : "·"}</span> {c.label}
                            </li>
                          ))}
                        </ul>
                        {pwStrength && (
                          <span className={`ls-pw-strength ls-pw-${pwStrength.toLowerCase()}`}>
                            {pwStrength}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="ls-terms-block">
                      <div
                        className="ls-terms-row"
                        onClick={() => !bothAgreed && setLegalModal("terms")}
                      >
                        <span
                          className={`ls-checkbox-box ${bothAgreed ? "is-checked" : ""}`}
                          aria-hidden="true"
                        />
                        <span className="ls-terms-text">
                          I agree to the{" "}
                          <button
                            type="button"
                            className={`ls-link-btn ${termsAgreed ? "ls-link-btn--done" : ""}`}
                            onClick={(e) => { e.stopPropagation(); setLegalModal("terms"); }}
                          >
                            Terms of Use{termsAgreed ? " ✓" : " ↗"}
                          </button>
                          {" & "}
                          <button
                            type="button"
                            className={`ls-link-btn ${privacyAgreed ? "ls-link-btn--done" : ""}`}
                            onClick={(e) => { e.stopPropagation(); setLegalModal("privacy"); }}
                          >
                            Privacy Policy{privacyAgreed ? " ✓" : " ↗"}
                          </button>
                        </span>
                      </div>
                      {errors.agreed && <p className="ls-error" role="alert">{errors.agreed}</p>}
                    </div>
                  </div>

                  {!otpSent ? (
                    <button type="submit" className="ls-primary-btn" disabled={submitting}>
                      <span>{submitting ? "SENDING CODE…" : "CONTINUE"}</span>
                    </button>
                  ) : (
                    <div className="ls-otp-section">
                      <p className="ls-otp-hint">
                        Enter the 6-digit code sent to <strong>{formData.email}</strong>
                      </p>
                      <MultiOtpInput value={otp} onChange={setOtp} error={errors.otp} />
                      <button type="submit" className="ls-primary-btn" disabled={submitting}>
                        <span>{submitting ? "VERIFYING…" : "VERIFY & CREATE ACCOUNT"}</span>
                      </button>
                      <ResendOtpButton
                        key={resendKey}
                        email={formData.email.trim()}
                        type="signup"
                        initialCooldownSeconds={60}
                        onResendSuccess={() => {
                          setOtp("");
                          setErrors((p) => ({ ...p, otp: "" }));
                        }}
                      />
                    </div>
                  )}

                  <p className="ls-switch-prompt">
                    Already have an account?{" "}
                    <button
                      type="button"
                      className="ls-link-btn ls-link-btn--strong"
                      onClick={() => switchMode("login")}
                    >
                      Sign in
                    </button>
                  </p>
                </form>
              )}

              {mode === "forgot" && (
                <form className="ls-form" onSubmit={handleForgotSubmit} noValidate>
                  <div className="ls-form-head">
                    <button
                      type="button"
                      className="ls-link-btn ls-back-btn"
                      onClick={() => switchMode("login")}
                    >
                      ← Back to sign in
                    </button>
                    <p className="ls-eyebrow">ACCOUNT RECOVERY</p>
                    <h1 className="ls-heading">FORGOT PASSWORD</h1>
                    <p className="ls-subheading">
                      We&apos;ll send a 6-digit verification code to your email.
                    </p>
                  </div>

                  {formBannerError && (
                    <div className="ls-banner-error" role="alert">
                      {formBannerError}
                    </div>
                  )}

                  <div className="ls-fields">
                    <UnderlineField id="forgot-email" label="EMAIL ADDRESS" error={errors.email}>
                      <input
                        id="forgot-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        className="ls-input"
                        value={formData.email}
                        onChange={change}
                        disabled={submitting}
                      />
                    </UnderlineField>
                  </div>

                  <button type="submit" className="ls-primary-btn" disabled={submitting}>
                    <span>{submitting ? "SENDING CODE…" : "SEND RESET CODE"}</span>
                  </button>
                </form>
              )}

              {mode === "reset" && (
                <form className="ls-form" onSubmit={handleResetSubmit} noValidate>
                  <div className="ls-form-head">
                    <button
                      type="button"
                      className="ls-link-btn ls-back-btn"
                      onClick={() => switchMode("login")}
                    >
                      ← Back to sign in
                    </button>
                    <p className="ls-eyebrow">ACCOUNT RECOVERY</p>
                    <h1 className="ls-heading">RESET PASSWORD</h1>
                    <p className="ls-subheading">
                      {resetOtpVerified ? (
                        "Choose a strong new password for your account."
                      ) : (
                        <>Enter the 6-digit code sent to <strong>{formData.email}</strong></>
                      )}
                    </p>
                  </div>

                  {formBannerError && (
                    <div className="ls-banner-error" role="alert">
                      {formBannerError}
                    </div>
                  )}

                  {!resetOtpVerified ? (
                    <div className="ls-otp-section">
                      <MultiOtpInput value={otp} onChange={setOtp} error={errors.otp} />
                      <button type="submit" className="ls-primary-btn" disabled={submitting}>
                        <span>{submitting ? "VERIFYING…" : "VERIFY CODE"}</span>
                      </button>
                      <ResendOtpButton
                        key={resendKey}
                        email={formData.email.trim()}
                        type="forgot"
                        initialCooldownSeconds={60}
                        onResendSuccess={() => {
                          setOtp("");
                          setErrors((p) => ({ ...p, otp: "" }));
                        }}
                      />
                    </div>
                  ) : (
                    <div className="ls-fields">
                      <UnderlineField
                        id="reset-new-password"
                        label="NEW PASSWORD"
                        error={errors.newPassword}
                        rightSlot={
                          <button
                            type="button"
                            className="ls-pwd-toggle"
                            onClick={() => setShowResetNewPwd((s) => !s)}
                            aria-label={showResetNewPwd ? "Hide password" : "Show password"}
                          >
                            {showResetNewPwd ? <EyeOffIcon /> : <EyeIcon />}
                          </button>
                        }
                      >
                        <input
                          id="reset-new-password"
                          name="newPassword"
                          type={showResetNewPwd ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Enter new password"
                          className="ls-input ls-input--with-icon"
                          value={formData.newPassword}
                          onChange={change}
                          disabled={submitting}
                        />
                      </UnderlineField>

                      {formData.newPassword && (
                        <ul className="ls-pwd-checklist">
                          {resetPwdChecks.map((c) => (
                            <li key={c.key} className={c.passed ? "check-pass" : "check-fail"}>
                              <span>{c.passed ? "✓" : "·"}</span> {c.label}
                            </li>
                          ))}
                        </ul>
                      )}

                      <UnderlineField
                        id="reset-confirm-password"
                        label="CONFIRM NEW PASSWORD"
                        error={errors.confirmPassword}
                        rightSlot={
                          <button
                            type="button"
                            className="ls-pwd-toggle"
                            onClick={() => setShowResetConfirmPwd((s) => !s)}
                            aria-label={showResetConfirmPwd ? "Hide confirm password" : "Show confirm password"}
                          >
                            {showResetConfirmPwd ? <EyeOffIcon /> : <EyeIcon />}
                          </button>
                        }
                      >
                        <input
                          id="reset-confirm-password"
                          name="confirmPassword"
                          type={showResetConfirmPwd ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Repeat new password"
                          className="ls-input ls-input--with-icon"
                          value={formData.confirmPassword}
                          onChange={change}
                          disabled={submitting}
                        />
                      </UnderlineField>

                      <button type="submit" className="ls-primary-btn" disabled={submitting}>
                        <span>{submitting ? "UPDATING…" : "RESET PASSWORD"}</span>
                      </button>
                    </div>
                  )}
                </form>
              )}
            </div>
          </section>
        </div>
      </main>

      {legalModal && (
        <LegalModal
          type={legalModal}
          agreed={legalModal === "terms" ? termsAgreed : privacyAgreed}
          onClose={() => setLegalModal(null)}
          onAgree={(val) => {
            if (legalModal === "terms") setTermsAgreed(val);
            if (legalModal === "privacy") setPrivacyAgreed(val);
          }}
        />
      )}

      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnHover
        draggable
        theme="dark"
      />
    </>
  );
};

export default LoginSignup;
