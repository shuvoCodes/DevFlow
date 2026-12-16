import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail, Phone, ShieldCheck, User as UserIcon } from "lucide-react";
import { authApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import { DevFlowLogo, SmritiSoudhoIllustration } from "../components/BangladeshArtwork";

function AuthShell({ children }) {
  const { lang, setLang, t } = useLang();

  return (
    <div className="min-h-screen bg-[#EEF7F0] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-lg border border-[#D4E8D8] overflow-hidden grid grid-cols-1 md:grid-cols-2">
        <div className="bg-gradient-to-b from-[#E5F4E8] via-[#EDF8EF] to-[#D4ECD9] p-8 flex flex-col items-center justify-between text-center">
          <div className="pt-2">
            <DevFlowLogo showTagline size="lg" />
          </div>
          <SmritiSoudhoIllustration className="w-full max-w-[290px] my-6" />
          <div className="pb-2">
            <p className="text-2xl font-bold text-[#0A6B38] whitespace-pre-line leading-snug">
              {t("heroSlogan")}
            </p>
            <p className="text-xs text-[#1D6B42] mt-2">{t("footerSlogan")} ❤️</p>
          </div>
        </div>

        <div className="p-6 sm:p-9 flex flex-col justify-center">
          <div className="flex justify-end mb-4">
            <div className="inline-flex items-center bg-[#E9F5EC] rounded-full p-0.5 text-xs border border-[#CFE6D4]">
              <button
                type="button"
                onClick={() => setLang("bn")}
                className={`px-2.5 py-0.5 rounded-full ${
                  lang === "bn" ? "bg-[#0A6B38] text-white font-semibold" : "text-[#0A6B38]"
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2.5 py-0.5 rounded-full ${
                  lang === "en" ? "bg-[#0A6B38] text-white font-semibold" : "text-[#0A6B38]"
                }`}
              >
                EN
              </button>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, setupSuperAdmin } = useAuth();
  const { lang, t } = useLang();
  const navigate = useNavigate();

  const [hasAdmin, setHasAdmin] = useState(true);
  const [checkingStatus, setCheckingStatus] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    authApi
      .status()
      .then((res) => setHasAdmin(Boolean(res?.has_admin)))
      .catch(() => setHasAdmin(true))
      .finally(() => setCheckingStatus(false));
  }, []);

  const goAfterLogin = (user) => {
    if (user?.role_name === "admin" || user?.is_super_admin) navigate("/admin");
    else navigate("/dashboard");
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email, password);
      goAfterLogin(user);
    } catch (err) {
      setError(err.response?.data?.detail || "Login failed. Check credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupAdmin = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await setupSuperAdmin({ name, email, password, phone });
      goAfterLogin(user);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not create Super Admin.");
    } finally {
      setSubmitting(false);
    }
  };

  if (checkingStatus) {
    return (
      <AuthShell>
        <div className="py-12 text-center text-sm text-slate-500">Checking workspace setup...</div>
      </AuthShell>
    );
  }

  // First-time setup: No Super Admin exists yet
  if (!hasAdmin) {
    return (
      <AuthShell>
        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E9F5EC] text-[#0A6B38] text-xs font-semibold mb-2">
            <ShieldCheck className="w-4 h-4" />
            <span>{lang === "bn" ? "প্রথম সেটআপ • সুপার অ্যাডমিন" : "First Login • Super Admin Setup"}</span>
          </div>
          <h2 className="text-xl font-bold text-slate-800">
            {lang === "bn" ? "সুপার অ্যাডমিন তৈরি করুন" : "Create Super Admin"}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {lang === "bn"
              ? "কোনো অ্যাডমিন না থাকায় প্রথম লগইনেই সুপার অ্যাডমিন তৈরি হবে। এরপর আর কোনো অ্যাডমিন তৈরি করা যাবে না।"
              : "No Super Admin exists yet. This first account becomes the sole Super Admin."}
          </p>
        </div>

        {error && (
          <div className="mb-4 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSetupAdmin} className="space-y-3">
          <div className="relative">
            <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("namePlaceholder")}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] outline-none text-sm"
            />
          </div>

          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("emailPlaceholder")}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] outline-none text-sm"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type={showPwd ? "text" : "password"}
              required
              minLength={4}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("passwordPlaceholder")}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] outline-none text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPwd(!showPwd)}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
            >
              {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="relative">
            <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (optional)"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] outline-none text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white font-semibold text-sm shadow-sm transition disabled:opacity-60"
          >
            {lang === "bn" ? "সুপার অ্যাডমিন তৈরি ও লগইন করুন" : "Create Super Admin & Sign In"}
          </button>
        </form>

        <p className="text-center text-[11px] text-slate-400 mt-4">
          {lang === "bn"
            ? "একবার লগইন করলে ৩০ দিন পর্যন্ত অ্যাক্সেস থাকবে।"
            : "Your login session stays active for 30 days."}
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="text-center mb-5">
        <h2 className="text-2xl font-bold text-slate-800">{t("loginTitle")}</h2>
        <p className="text-sm text-slate-500 mt-1">{t("loginSubtitle")}</p>
      </div>

      {error && (
        <div className="mb-4 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      <form onSubmit={handleLoginSubmit} className="space-y-3.5">
        <div className="relative">
          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("emailPlaceholder")}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] focus:ring-2 focus:ring-[#0A6B38]/15 outline-none text-sm"
          />
        </div>

        <div className="relative">
          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type={showPwd ? "text" : "password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("passwordPlaceholder")}
            className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] focus:ring-2 focus:ring-[#0A6B38]/15 outline-none text-sm"
          />
          <button
            type="button"
            onClick={() => setShowPwd(!showPwd)}
            className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
          >
            {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            {lang === "bn" ? "৩০ দিন লগইন সেশন থাকবে" : "30-day persistent access"}
          </span>
          <Link to="/forgot-password" className="text-[#0A6B38] hover:underline font-medium">
            {t("forgotPassword")}
          </Link>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white font-semibold text-sm shadow-sm transition disabled:opacity-60"
        >
          {t("loginBtn")}
        </button>
      </form>

      <p className="text-center text-xs text-slate-600 mt-5">
        {t("noAccount")}{" "}
        <Link to="/register" className="text-[#0A6B38] font-semibold hover:underline">
          {t("createAccountLink")}
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { lang, t } = useLang();
  const navigate = useNavigate();

  const [hasAdmin, setHasAdmin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    authApi
      .status()
      .then((res) => {
        if (!res?.has_admin) {
          setHasAdmin(false);
          navigate("/login", { replace: true });
        }
      })
      .catch(() => {});
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await register({ name, email, password, phone });
      navigate(user.role_name === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.detail || "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!hasAdmin) return null;

  return (
    <AuthShell>
      <div className="text-center mb-5">
        <h2 className="text-2xl font-bold text-slate-800">{t("registerTitle")}</h2>
        <p className="text-xs text-slate-500 mt-1">
          {lang === "bn"
            ? "অ্যাকাউন্ট তৈরির পর Super Admin আপনার রোল ও প্রজেক্ট অ্যাক্সেস নির্ধারণ করবেন।"
            : "After registration, Super Admin will assign your role and project access."}
        </p>
      </div>

      {error && (
        <div className="mb-4 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="relative">
          <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("namePlaceholder")}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] outline-none text-sm"
          />
        </div>

        <div className="relative">
          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("emailPlaceholder")}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] outline-none text-sm"
          />
        </div>

        <div className="relative">
          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="password"
            required
            minLength={4}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("passwordPlaceholder")}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] outline-none text-sm"
          />
        </div>

        <div className="relative">
          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+8801..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] outline-none text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white font-semibold text-sm shadow-sm transition disabled:opacity-60"
        >
          {t("registerBtn")}
        </button>
      </form>

      <p className="text-center text-xs text-slate-600 mt-5">
        {t("haveAccount")}{" "}
        <Link to="/login" className="text-[#0A6B38] font-semibold hover:underline">
          {t("loginLink")}
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { t } = useLang();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <AuthShell>
      <div className="text-center mb-5">
        <h2 className="text-2xl font-bold text-slate-800">{t("forgotPassword")}</h2>
        <p className="text-sm text-slate-500 mt-1">
          Contact your Super Admin if you need to reset your password.
        </p>
      </div>
      {sent ? (
        <div className="p-4 rounded-2xl bg-[#E9F5EC] border border-[#CFE6D4] text-[#0A6B38] text-sm text-center">
          Password reset request noted for <strong>{email}</strong>.
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="space-y-4"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("emailPlaceholder")}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#0A6B38] outline-none text-sm"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white font-semibold text-sm"
          >
            Submit Request
          </button>
        </form>
      )}
      <p className="text-center text-xs text-slate-600 mt-5">
        <Link to="/login" className="text-[#0A6B38] font-semibold hover:underline">
          ← {t("loginLink")}
        </Link>
      </p>
    </AuthShell>
  );
}
