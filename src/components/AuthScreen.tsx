import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Globe, KeyRound, ShieldCheck, Smartphone, Store } from 'lucide-react';
import type { BusinessCategory, Language, UserProfile } from '../types';
import { useT } from '../i18n';
import { apiRequest } from '../utils/api';
import { BmLogo } from './BrandMark';

interface AuthScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onOpenAdminPortal: () => void;
}

const CATEGORIES: BusinessCategory[] = [
  'Grocery',
  'Medical',
  'Clothing',
  'Retail',
  'Wholesale',
  'General',
];

export function AuthScreen({
  language,
  onChangeLanguage,
  onAuthenticated,
  onOpenAdminPortal,
}: AuthScreenProps) {
  const t = useT(language);
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [loginMethod, setLoginMethod] = useState<'pin' | 'otp'>('pin');

  const [mobile, setMobile] = useState('');
  const [pin, setPin] = useState('');
  const [otp, setOtp] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [businessCategory, setBusinessCategory] = useState<BusinessCategory>('Grocery');

  const [otpSent, setOtpSent] = useState(false);
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const resetFeedback = () => {
    setError(null);
    setSuccessMsg(null);
  };

  const handleRequestOtp = async () => {
    resetFeedback();
    setLoading(true);
    try {
      const res = await apiRequest<{ sent: boolean; previewOtp?: string }>('/api/auth/request-otp', {
        method: 'POST',
        body: { mobile, purpose: mode },
      });
      setOtpSent(true);
      setPreviewOtp(res.previewOtp ?? null);
      setSuccessMsg(
        language === 'hi'
          ? 'OTP सत्यापन कोड तैयार है। नीचे दर्ज करें।'
          : 'OTP verification code issued. Enter it below.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    setLoading(true);
    try {
      const endpoint = loginMethod === 'pin' ? '/api/auth/login-pin' : '/api/auth/login-otp';
      const payload = loginMethod === 'pin' ? { mobile, pin } : { mobile, otp };
      const res = await apiRequest<{ token: string; user: UserProfile }>(endpoint, {
        method: 'POST',
        body: payload,
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: {
          mobile,
          otp,
          pin,
          ownerName,
          shopName,
          shopAddress,
          businessCategory,
          language,
        },
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();
    setLoading(true);
    try {
      await apiRequest('/api/auth/recover', {
        method: 'POST',
        body: { mobile, otp, newPin: pin },
      });
      setSuccessMsg(
        language === 'hi'
          ? 'पिन सफलतापूर्वक बदल दिया गया है। अब आप लॉगिन कर सकते हैं।'
          : 'PIN reset successful. You can now log in with your new PIN.'
      );
      setMode('login');
      setLoginMethod('pin');
      setOtp('');
      setOtpSent(false);
      setPreviewOtp(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account recovery failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F9] flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BmLogo size={36} />
            <span className="font-display font-bold text-lg text-[#183153] whitespace-nowrap truncate">
              {t.appName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeLanguage('en')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  language === 'en' ? 'bg-white text-[#183153] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage('hi')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  language === 'hi' ? 'bg-white text-[#183153] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                हिंदी
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenAdminPortal}
              className="min-h-[40px] px-3 py-2 text-xs font-semibold text-[#183153] hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              {t.adminPanel}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Brand Presentation Panel */}
        <section className="lg:col-span-6 bg-[#183153] text-white rounded-3xl p-6 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#5CD6B0] mb-4">
              <Globe className="w-4 h-4" />
              <span>{language === 'hi' ? 'हिंदी और अंग्रेजी सपोर्ट' : 'Bilingual Hindi & English'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-balance">
              {t.welcomeTitle}
            </h1>
            <p className="mt-3 text-base text-slate-200 max-w-md leading-relaxed">
              {t.tagline} — {t.welcomeSub}
            </p>

            <div className="mt-8 space-y-4">
              {[
                {
                  icon: Store,
                  title: language === 'hi' ? 'बिलिंग, इन्वेंटरी और डिजिटल खाता' : 'POS Billing, Stock & Digital Khata',
                  desc:
                    language === 'hi'
                      ? 'नकद, UPI और उधार बिक्री एक क्लिक में। स्टॉक अपने आप अपडेट होता है।'
                      : 'Cash, UPI, and Credit (Udhar) billing with automatic stock deduction.',
                },
                {
                  icon: Smartphone,
                  title: language === 'hi' ? 'वॉयस पेमेंट अलर्ट' : 'Verified Voice Payment Alerts',
                  desc:
                    language === 'hi'
                      ? 'सत्यापित पेमेंट पर हिंदी और अंग्रेजी में तुरंत आवाज में घोषणा।'
                      : 'Instant Hindi & English voice announcements for verified payments.',
                },
                {
                  icon: ShieldCheck,
                  title: language === 'hi' ? 'हर दुकान का अलग सुरक्षित डेटा' : 'Private User-Isolated Business Ledger',
                  desc:
                    language === 'hi'
                      ? 'रियल-टाइम लाभ-हानि रिपोर्ट, Excel व PDF एक्सपोर्ट और बैकअप।'
                      : 'Accurate COGS & Net Profit reports with Excel, PDF, and JSON backups.',
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3.5 p-4 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-10 h-10 rounded-xl bg-[#168B68]/25 text-[#5CD6B0] flex items-center justify-center shrink-0">
                    <item.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 text-xs text-slate-300 flex items-center justify-between gap-4">
            <span>{language === 'hi' ? 'किराना · मेडिकल · कपड़ा · रिटेल · होलसेल' : 'Grocery · Medical · Clothing · Retail · Wholesale'}</span>
          </div>
        </section>

        {/* Auth Form Card */}
        <section className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-center">
          {/* Segmented Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl mb-6">
            {(['login', 'register', 'recover'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setOtpSent(false);
                  setPreviewOtp(null);
                  resetFeedback();
                }}
                className={`min-h-[44px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === tab ? 'bg-white text-[#183153] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'login' ? t.loginTab : tab === 'register' ? t.registerTab : t.recoverTab}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#168B68]" />
              <span>{successMsg}</span>
            </div>
          )}

          {previewOtp && (
            <div className="mb-4 p-3.5 rounded-xl bg-[#183153]/5 border border-[#183153]/15 text-xs text-[#183153] flex items-center justify-between gap-2">
              <span>
                {language === 'hi'
                  ? 'टेस्ट OTP कोड (SMS गेटवे प्रीव्यू):'
                  : 'Verification OTP (Preview mode):'}
              </span>
              <span className="font-mono font-bold text-base tracking-widest tabular-nums">{previewOtp}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.mobileNumber}</label>
                <div className="flex items-center">
                  <span className="inline-flex items-center px-3.5 h-12 rounded-l-xl border border-r-0 border-slate-300 bg-slate-50 text-sm font-mono text-slate-600">
                    +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                    placeholder={t.enterMobile}
                    className="w-full h-12 px-4 rounded-r-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68] focus:border-[#168B68]"
                  />
                </div>
              </div>

              {loginMethod === 'pin' ? (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.pinLabel}</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    required
                    minLength={4}
                    maxLength={12}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder={t.enterPin}
                    className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#168B68] focus:border-[#168B68]"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.otpLabel}</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                        placeholder={t.enterOtp}
                        className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm font-mono tracking-widest tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={loading || mobile.length !== 10}
                      onClick={handleRequestOtp}
                      className="h-12 px-4 rounded-xl border border-[#183153] text-[#183153] text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      {t.sendOtp}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>{loginMethod === 'pin' ? t.loginWithPin : t.loginWithOtp}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod(loginMethod === 'pin' ? 'otp' : 'pin');
                    resetFeedback();
                  }}
                  className="min-h-[40px] px-2 text-[#168B68] font-semibold hover:underline"
                >
                  {loginMethod === 'pin' ? t.useOtpInstead : t.usePinInstead}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('recover');
                    setOtpSent(false);
                    setPreviewOtp(null);
                    resetFeedback();
                  }}
                  className="min-h-[40px] px-2 text-slate-600 hover:text-[#183153] flex items-center gap-1"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{t.forgotPin}</span>
                </button>
              </div>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.shopName}</label>
                  <input
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder={language === 'hi' ? 'जैसे: शर्मा किराना स्टोर' : 'e.g. Sharma Kirana Store'}
                    className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.ownerName}</label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder={language === 'hi' ? 'जैसे: राजेश शर्मा' : 'e.g. Rajesh Sharma'}
                    className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.businessCategory}</label>
                  <select
                    value={businessCategory}
                    onChange={(e) => setBusinessCategory(e.target.value as BusinessCategory)}
                    className="w-full h-12 px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.shopAddress}</label>
                  <input
                    type="text"
                    value={shopAddress}
                    onChange={(e) => setShopAddress(e.target.value)}
                    placeholder={language === 'hi' ? 'शहर / मार्केट' : 'Market, City'}
                    className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.mobileNumber}</label>
                <div className="flex items-center gap-2">
                  <div className="flex items-center flex-1">
                    <span className="inline-flex items-center px-3 h-12 rounded-l-xl border border-r-0 border-slate-300 bg-slate-50 text-sm font-mono text-slate-600">
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                      placeholder={t.enterMobile}
                      className="w-full h-12 px-3 rounded-r-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={loading || mobile.length !== 10}
                    onClick={handleRequestOtp}
                    className="h-12 px-4 rounded-xl border border-[#183153] text-[#183153] text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                  >
                    {t.sendOtp}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.otpLabel}</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder={t.enterOtp}
                    className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm font-mono tracking-widest tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.pinLabel}</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    required
                    minLength={4}
                    maxLength={12}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder={t.enterPin}
                    className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !otpSent}
                className="w-full h-12 rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>{t.createAccount}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'recover' && (
            <form onSubmit={handleRecover} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.mobileNumber}</label>
                <div className="flex items-center gap-2">
                  <div className="flex items-center flex-1">
                    <span className="inline-flex items-center px-3 h-12 rounded-l-xl border border-r-0 border-slate-300 bg-slate-50 text-sm font-mono text-slate-600">
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                      placeholder={t.enterMobile}
                      className="w-full h-12 px-3 rounded-r-xl border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={loading || mobile.length !== 10}
                    onClick={handleRequestOtp}
                    className="h-12 px-4 rounded-xl border border-[#183153] text-[#183153] text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                  >
                    {t.sendOtp}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.otpLabel}</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder={t.enterOtp}
                  className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm font-mono tracking-widest tabular-nums focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">{t.newPin}</label>
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  minLength={4}
                  maxLength={12}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder={t.enterPin}
                  className="w-full h-12 px-4 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#168B68]"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !otpSent}
                className="w-full h-12 rounded-xl bg-[#183153] hover:bg-[#10233E] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>{t.resetPin}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
