import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EXAM_OPTIONS } from '../lib/userLogins';
import { CountryCodeSelect } from '../components/CountryCodeSelect';
import {
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  AlertTriangle,
  Sparkles,
  ChevronDown,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';

const Signup: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+971');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedExam, setSelectedExam] = useState('DHA (Dubai Health Authority)');
  const [otherExamText, setOtherExamText] = useState('');

  const [error, setError] = useState('');
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [providerNotEnabled, setProviderNotEnabled] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [domainCopied, setDomainCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    user,
    loading: authLoading,
    signUpWithEmail,
    signInWithGoogle,
    signInWithGoogleRedirect
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTarget = location.state?.from || '/dashboard';
  const customMessage = location.state?.message;

  useEffect(() => {
    if (!authLoading && user && !loading && !googleLoading) {
      navigate(redirectTarget, { replace: true });
    }
  }, [authLoading, user, loading, googleLoading, navigate, redirectTarget]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedPhone = phoneNumber.trim();
    const finalExam =
      selectedExam === 'Other'
        ? otherExamText.trim()
          ? `Other: ${otherExamText.trim()}`
          : 'Other'
        : selectedExam;

    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }
    if (!normalizedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!trimmedPhone) {
      setError('Please enter your mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (!finalExam) {
      setError('Please select the exam you are preparing for.');
      return;
    }

    const fullPhone = `${countryCode} ${trimmedPhone}`;

    setError('');
    setUnauthorizedDomain(null);
    setProviderNotEnabled(false);
    setPopupBlocked(false);
    setLoading(true);

    try {
      await signUpWithEmail({
        name: trimmedName,
        email: normalizedEmail,
        password,
        phone: fullPhone,
        examPreparingFor: finalExam
      });
      navigate(redirectTarget, { replace: true });
    } catch (err: any) {
      const errMsg = (err?.message || String(err)).toLowerCase();
      if (!errMsg.includes('disk') && !errMsg.includes('indexeddb') && !errMsg.includes('file_error_no_space')) {
        console.error('Signup error:', err);
      }
      if (err.code === 'auth/email-already-in-use') {
        setError('This email address is already registered. Please log in instead.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password must be at least 6 characters long.');
      } else if (err.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('Email/Password registration is currently disabled in Firebase Console.');
      } else if (err.code === 'auth/network-request-failed') {
        setError('Network error while creating your account. Please check your connection and try again.');
      } else {
        setError(err.message || 'Failed to create account. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setError('');
    setUnauthorizedDomain(null);
    setProviderNotEnabled(false);
    setPopupBlocked(false);
    setGoogleLoading(true);

    const trimmedPhone = phoneNumber.trim();
    const fullPhone = trimmedPhone ? `${countryCode} ${trimmedPhone}` : '';
    const finalExam =
      selectedExam === 'Other'
        ? otherExamText.trim()
          ? `Other: ${otherExamText.trim()}`
          : 'Other'
        : selectedExam;

    try {
      if (fullPhone) localStorage.setItem('promedo_user_phone', fullPhone);
      if (finalExam) localStorage.setItem('promedo_user_exam', finalExam);
    } catch (_) {}

    try {
      await signInWithGoogle({
        defaultRole: 'student',
        phone: fullPhone,
        examPreparingFor: finalExam,
        source: 'Google Auth Registration'
      });
      navigate(redirectTarget, { replace: true });
    } catch (err: any) {
      if (err.code === 'auth/unauthorized-domain') {
        console.warn('Firebase domain authorization required for Google Auth. Hostname:', window.location.hostname);
        setUnauthorizedDomain(window.location.hostname);
        setError('');
      } else if (err.code === 'auth/operation-not-allowed') {
        console.warn('Google sign-in provider is not enabled in Firebase Console.');
        setProviderNotEnabled(true);
        setError('');
      } else if (err.code === 'auth/account-exists-with-different-credential') {
        setError('An account already exists with this email using a different sign-in method. Please log in instead.');
      } else if (err.code === 'auth/popup-closed-by-user') {
        setError('Google sign-up was cancelled.');
      } else if (err.code === 'auth/popup-blocked') {
        setPopupBlocked(true);
        setError('Google sign-up popup was blocked by your browser.');
      } else if (err.code === 'auth/cancelled-popup-request') {
        setError('Previous sign-in attempt was interrupted. Please try again.');
      } else if (err.code === 'auth/network-request-failed') {
        setError('Network error while connecting to Google. Please check your connection and try again.');
      } else {
        console.error('Google Auth signup error:', err);
        setError(err.message || 'Google authentication failed. Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleRedirectFallback = async () => {
    setError('');
    setPopupBlocked(false);
    setGoogleLoading(true);
    const trimmedPhone = phoneNumber.trim();
    const fullPhone = trimmedPhone ? `${countryCode} ${trimmedPhone}` : '';
    const finalExam =
      selectedExam === 'Other'
        ? otherExamText.trim()
          ? `Other: ${otherExamText.trim()}`
          : 'Other'
        : selectedExam;

    try {
      await signInWithGoogleRedirect({
        defaultRole: 'student',
        phone: fullPhone,
        examPreparingFor: finalExam,
        source: 'Google Auth Redirect Registration'
      });
    } catch (err: any) {
      setGoogleLoading(false);
      setError(err?.message || 'Unable to start Google redirect sign-up.');
    }
  };

  return (
    <div className="login-page-root min-h-screen bg-slate-50 flex flex-col items-center justify-center w-full relative pb-10">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-72 bg-gradient-to-b from-blue-100/50 via-slate-50/0 to-transparent pointer-events-none" />

      {/* Top Header Navigation */}
      <header className="w-full max-w-md sm:max-w-xl md:max-w-2xl px-4 py-4 sm:py-6 flex items-center justify-between z-10">
        <Link to="/" className="inline-flex items-center gap-2.5 group">
          <img
            src="/promedo-logo.png"
            alt="Promedo"
            className="w-10 h-10 object-contain group-hover:scale-105 transition-transform"
          />
          <span className="text-2xl font-display font-extrabold tracking-tight text-gray-900">Promedo</span>
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-brand-blue bg-white hover:bg-gray-100 px-3.5 py-1.5 rounded-full transition-colors border border-gray-200 shadow-2xs"
        >
          <ArrowLeft size={14} />
          <span>Back to Home</span>
        </Link>
      </header>

      {/* Main Registration Card */}
      <main className="w-full max-w-md px-4 sm:px-0 z-10 my-auto">
        <div className="bg-white rounded-3xl p-6 sm:p-8 md:p-10 shadow-xl shadow-slate-200/60 border border-slate-200/80">
          <div className="mb-6 text-left">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight font-display mb-1.5">
              Student Registration
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 font-medium">
              Create your Promedo student account in seconds.
            </p>
          </div>

          {customMessage && (
            <div className="bg-blue-50 text-brand-blue p-3.5 rounded-2xl text-xs font-semibold mb-5 flex items-center gap-2.5 border border-blue-100">
              <Sparkles size={16} className="shrink-0 text-brand-blue" />
              <span>{customMessage}</span>
            </div>
          )}

          {error && (
            <div className="bg-red-50 text-red-700 p-3.5 rounded-2xl text-xs font-semibold mb-5 space-y-2 border border-red-200">
              <div className="flex items-start gap-2.5">
                <AlertCircle size={16} className="shrink-0 text-red-600 mt-0.5" />
                <span>{error}</span>
              </div>
              {popupBlocked && (
                <button
                  type="button"
                  onClick={handleGoogleRedirectFallback}
                  className="text-xs font-bold text-brand-blue hover:underline cursor-pointer pl-6 block"
                >
                  Continue with redirect instead →
                </button>
              )}
            </div>
          )}

          {unauthorizedDomain && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-5 text-left text-xs">
              <div className="flex items-start gap-2.5 mb-2.5">
                <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={18} />
                <div>
                  <h4 className="font-bold text-amber-900 text-sm">Firebase Domain Authorization Required</h4>
                  <p className="text-amber-700 mt-1 leading-relaxed">
                    Google OAuth popups require this domain to be added to Authorized Domains in Firebase Console (<span className="font-mono font-bold text-amber-900 bg-amber-100/80 px-1 py-0.5 rounded">promedo-5ff5b</span>).
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-xl p-2.5 border border-amber-200 flex items-center justify-between gap-2 mt-2 shadow-2xs">
                <code className="text-[11px] font-mono font-bold text-gray-800 truncate select-all">
                  {unauthorizedDomain}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(unauthorizedDomain);
                    setDomainCopied(true);
                    setTimeout(() => setDomainCopied(false), 2500);
                  }}
                  className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs shrink-0 transition-all flex items-center gap-1 cursor-pointer"
                >
                  {domainCopied ? (
                    <>
                      <Check size={12} />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>Copy Domain</span>
                    </>
                  )}
                </button>
              </div>

              <ol className="list-decimal list-inside space-y-1 pl-0.5 text-amber-900/90 text-[11px] mt-3 pt-2.5 border-t border-amber-200/70">
                <li>
                  Open{' '}
                  <a
                    href="https://console.firebase.google.com/project/promedo-5ff5b/authentication/settings"
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-bold text-brand-blue hover:text-blue-700 inline-flex items-center gap-0.5"
                  >
                    Firebase Console Settings <ExternalLink size={10} />
                  </a>
                </li>
                <li>Scroll to <strong>Authorized domains</strong> and click <strong>Add domain</strong></li>
                <li>Paste the copied domain above and save</li>
              </ol>
            </div>
          )}

          {providerNotEnabled && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-5 text-left text-xs">
              <div className="flex items-start gap-2.5 mb-2">
                <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={18} />
                <div>
                  <h4 className="font-bold text-amber-900 text-sm">Enable Google Sign-In in Firebase</h4>
                  <p className="text-amber-700 mt-1 leading-relaxed">
                    Google Sign-In needs to be toggled on in your Firebase Console (<span className="font-mono font-bold text-amber-900 bg-amber-100/80 px-1 py-0.5 rounded">promedo-5ff5b</span>).
                  </p>
                </div>
              </div>
              <ol className="list-decimal list-inside space-y-1 pl-0.5 text-amber-900/90 text-[11px] mt-2 pt-2 border-t border-amber-200/70">
                <li>
                  Open{' '}
                  <a
                    href="https://console.firebase.google.com/project/promedo-5ff5b/authentication/providers"
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-bold text-brand-blue hover:text-blue-700 inline-flex items-center gap-0.5"
                  >
                    Firebase Sign-in Providers <ExternalLink size={10} />
                  </a>
                </li>
                <li>Click <strong>Add new provider</strong> → <strong>Google</strong></li>
                <li>Toggle <strong>Enable</strong>, select a support email, and click <strong>Save</strong></li>
              </ol>
            </div>
          )}

          {/* Google Authentication via Firebase (1-Click) */}
          <button
            type="button"
            onClick={handleGoogleSignup}
            disabled={googleLoading || loading}
            className="auth-action-btn w-full py-3.5 px-4 bg-white border border-gray-300 hover:border-gray-400 hover:bg-gray-50 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 transition-all flex items-center justify-center gap-3 shadow-2xs active:scale-[0.99] cursor-pointer disabled:opacity-70"
          >
            {googleLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-gray-500 border-t-transparent rounded-full animate-spin" />
                <span>Connecting to Google...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>

          {/* Divider */}
          <div className="flex items-center my-6 gap-3">
            <div className="flex-1 h-px bg-gray-200"></div>
            <span className="text-xs text-gray-400 font-bold uppercase tracking-wider">
              Or register with email
            </span>
            <div className="flex-1 h-px bg-gray-200"></div>
          </div>

          <form onSubmit={handleSignup} className="space-y-4">
            {/* Full Name */}
            <div>
              <label htmlFor="signup-name" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                id="signup-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="auth-input-element w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-medium text-gray-800 placeholder-gray-400 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15 transition-all"
                placeholder="Dr. John Smith"
                required
              />
            </div>

            {/* Email */}
            <div>
              <label htmlFor="signup-email" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                id="signup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="auth-input-element w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-medium text-gray-800 placeholder-gray-400 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15 transition-all"
                placeholder="doctor@example.com"
                required
              />
            </div>

            {/* Mobile Number */}
            <div>
              <label htmlFor="signup-mobile" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <CountryCodeSelect
                  id="signup-country-code"
                  value={countryCode}
                  onChange={setCountryCode}
                  className="shrink-0 w-[122px] sm:w-[132px]"
                />
                <input
                  id="signup-mobile"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="auth-input-element flex-1 h-[50px] px-4 bg-white border border-gray-200 rounded-2xl text-sm font-medium text-gray-800 placeholder-gray-400 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15 transition-all"
                  placeholder="50 123 4567"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="signup-password" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="auth-input-element w-full px-4 py-3 pr-11 bg-white border border-gray-200 rounded-2xl text-sm font-medium text-gray-800 placeholder-gray-400 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15 transition-all"
                  placeholder="Minimum 6 characters"
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-lg transition-colors cursor-pointer"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Select Exam */}
            <div>
              <label htmlFor="signup-exam" className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Select Exam <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  id="signup-exam"
                  value={selectedExam}
                  onChange={(e) => setSelectedExam(e.target.value)}
                  className="auth-input-element w-full px-4 py-3 pr-10 bg-white border border-gray-200 rounded-2xl text-sm font-medium text-gray-800 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15 transition-all appearance-none cursor-pointer"
                  required
                >
                  {EXAM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-gray-400">
                  <ChevronDown size={16} />
                </div>
              </div>

              {selectedExam === 'Other' && (
                <div className="pt-2">
                  <input
                    id="signup-other-exam"
                    type="text"
                    value={otherExamText}
                    onChange={(e) => setOtherExamText(e.target.value)}
                    placeholder="Please specify your exam"
                    className="auth-input-element w-full px-4 py-2.5 bg-blue-50/40 border border-blue-200 rounded-2xl text-xs font-medium text-gray-800 placeholder-gray-400 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15"
                    required
                  />
                </div>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || googleLoading}
              className="auth-action-btn w-full py-3.5 bg-brand-blue hover:bg-brand-blue/90 text-white font-bold rounded-2xl text-sm transition-all shadow-md shadow-brand-blue/25 active:scale-[0.99] cursor-pointer mt-3 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <span>Register Student Account</span>
              )}
            </button>
          </form>

          <div className="text-center mt-6 pt-6 border-t border-gray-100">
            <p className="text-xs text-gray-600 font-medium">
              Already have a student account?{' '}
              <Link
                to="/login"
                state={{ from: redirectTarget, message: customMessage }}
                className="text-brand-blue font-bold hover:underline"
              >
                Log in here
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Signup;
