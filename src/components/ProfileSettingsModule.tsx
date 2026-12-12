import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Crown,
  Database,
  Download,
  FileText,
  HelpCircle,
  LogOut,
  Shield,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type {
  BusinessCategory,
  BusinessWorkspaceData,
  Language,
  PlanConfig,
  PlanTier,
  UserProfile,
} from '../types';
import { useT } from '../i18n';
import { apiRequest, formatDateTime, formatINR } from '../utils/api';

interface ProfileSettingsModuleProps {
  token: string;
  user: UserProfile;
  data: BusinessWorkspaceData;
  language: Language;
  onUserUpdated: (user: UserProfile) => void;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
  onOpenAdmin: () => void;
}

const CATEGORIES: BusinessCategory[] = ['Grocery', 'Medical', 'Clothing', 'Retail', 'Wholesale', 'General'];

export function ProfileSettingsModule({
  token,
  user,
  data,
  language,
  onUserUpdated,
  onRefresh,
  onLogout,
  onOpenAdmin,
}: ProfileSettingsModuleProps) {
  const t = useT(language);

  const [ownerName, setOwnerName] = useState(user.ownerName);
  const [shopName, setShopName] = useState(user.shopName);
  const [shopAddress, setShopAddress] = useState(user.shopAddress);
  const [businessCategory, setBusinessCategory] = useState<BusinessCategory>(user.businessCategory);
  const [voiceEnabled, setVoiceEnabled] = useState(user.voiceAlertEnabled);
  const [voiceLang, setVoiceLang] = useState<Language>(user.voiceAlertLanguage);
  const [notifSound, setNotifSound] = useState(user.notificationSound);
  const [notifEnabled, setNotifEnabled] = useState(user.notificationsEnabled);

  const [confirmPlan, setConfirmPlan] = useState<PlanConfig | null>(null);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMsg, setSupportMsg] = useState('');
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showDocsModal, setShowDocsModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/me', {
        method: 'PATCH',
        token,
        body: {
          ownerName,
          shopName,
          shopAddress,
          businessCategory,
          language,
          voiceAlertEnabled: voiceEnabled,
          voiceAlertLanguage: voiceLang,
          notificationSound: notifSound,
          notificationsEnabled: notifEnabled,
        },
      });
      onUserUpdated(res.user);
      showToast(language === 'hi' ? 'सेटिंग्स सहेजी गईं।' : 'Settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setBusy(false);
    }
  };

  const handleLanguageChange = async (nextLang: Language) => {
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/me', {
        method: 'PATCH',
        token,
        body: { language: nextLang },
      });
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Language update failed');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmUpgrade = async () => {
    if (!confirmPlan) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/subscription/upgrade', {
        method: 'POST',
        token,
        body: { tier: confirmPlan.tier as PlanTier, confirmed: true },
      });
      onUserUpdated(res.user);
      setConfirmPlan(null);
      showToast(
        language === 'hi'
          ? `${confirmPlan.nameHi} सक्रिय हो गया है।`
          : `${confirmPlan.nameEn} activated.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Plan change failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const backup = await apiRequest<Record<string, unknown>>('/api/backup', { token });
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `BusinessMitra_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(language === 'hi' ? 'बैकअप डाउनलोड हो गया।' : 'Backup downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup failed');
    }
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await apiRequest('/api/restore', { method: 'POST', token, body: parsed });
      await onRefresh();
      showToast(language === 'hi' ? 'डेटा सफलतापूर्वक रिकवर हो गया।' : 'Data restored successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest('/api/support', {
        method: 'POST',
        token,
        body: { subject: supportSubject, message: supportMsg },
      });
      setSupportSubject('');
      setSupportMsg('');
      await onRefresh();
      showToast(language === 'hi' ? 'सपोर्ट अनुरोध भेज दिया गया।' : 'Support ticket submitted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit ticket');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    try {
      await apiRequest('/api/account', { method: 'DELETE', token });
      onLogout();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account deletion failed');
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}
      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#168B68]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Profile, Shop & Voice Settings Form */}
      <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-[#183153]">{t.profileSettings}</h2>
            <p className="text-xs text-slate-500 font-mono">
              +91 {user.mobile} · {user.plan}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => handleLanguageChange('en')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                language === 'en' ? 'bg-white text-[#183153] shadow-sm' : 'text-slate-600'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => handleLanguageChange('hi')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                language === 'hi' ? 'bg-white text-[#183153] shadow-sm' : 'text-slate-600'
              }`}
            >
              हिंदी
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t.ownerName}</label>
            <input type="text" required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t.shopName}</label>
            <input type="text" required value={shopName} onChange={(e) => setShopName(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t.businessCategory}</label>
            <select value={businessCategory} onChange={(e) => setBusinessCategory(e.target.value as BusinessCategory)} className="w-full h-11 px-3 rounded-xl border border-slate-300 bg-white text-sm">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t.shopAddress}</label>
            <input type="text" value={shopAddress} onChange={(e) => setShopAddress(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm" />
          </div>
        </div>

        {/* Voice Alert & Notification Settings */}
        <div className="pt-4 border-t border-slate-100 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#183153]">
            <Volume2 className="w-4 h-4 text-[#168B68]" />
            <span>{t.voiceSettings}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer">
              <span className="text-sm font-medium text-slate-700">
                {language === 'hi' ? 'वॉयस अलर्ट चालू' : 'Voice Alerts'}
              </span>
              <input
                type="checkbox"
                checked={voiceEnabled}
                onChange={(e) => setVoiceEnabled(e.target.checked)}
                className="w-5 h-5 accent-[#168B68]"
              />
            </label>

            <div>
              <select
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as Language)}
                className="w-full h-12 px-3 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="hi">{language === 'hi' ? 'आवाज: हिंदी' : 'Voice: Hindi'}</option>
                <option value="en">{language === 'hi' ? 'आवाज: अंग्रेजी' : 'Voice: English'}</option>
              </select>
            </div>

            <div>
              <select
                value={notifSound}
                onChange={(e) => setNotifSound(e.target.value as UserProfile['notificationSound'])}
                className="w-full h-12 px-3 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="chime">Sound: Chime</option>
                <option value="bell">Sound: Bell</option>
                <option value="coin">Sound: Coin</option>
                <option value="none">Sound: Mute</option>
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer sm:w-fit sm:gap-6">
            <span className="text-sm font-medium text-slate-700">
              {language === 'hi' ? 'इन-ऐप सूचनाएँ चालू रखें' : 'Enable In-App Notifications'}
            </span>
            <input
              type="checkbox"
              checked={notifEnabled}
              onChange={(e) => setNotifEnabled(e.target.checked)}
              className="w-5 h-5 accent-[#168B68]"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white text-sm font-semibold"
        >
          {t.saveChanges}
        </button>
      </form>

      {/* Subscription Plans */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-[#168B68]" />
          <h2 className="text-lg font-bold text-[#183153]">{t.subscriptionSettings}</h2>
        </div>
        <p className="text-xs text-slate-500">
          {language === 'hi'
            ? 'पारदर्शी मूल्य। आपकी स्पष्ट पुष्टि के बिना कोई शुल्क नहीं लिया जाता।'
            : 'Transparent pricing. You are never charged or switched without your explicit confirmation.'}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.plans.map((plan) => {
            const isCurrent = user.plan === plan.tier;
            return (
              <div
                key={plan.tier}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${
                  isCurrent ? 'border-[#168B68] bg-[#168B68]/5' : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#183153]">
                      {language === 'hi' ? plan.nameHi : plan.nameEn}
                    </h3>
                    {isCurrent && (
                      <span className="text-xs font-bold text-[#168B68]">
                        {language === 'hi' ? 'सक्रिय' : 'Active'}
                      </span>
                    )}
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#183153] mt-2">
                    {formatINR(plan.priceMonthly)}
                    <span className="text-xs font-sans font-normal text-slate-500">
                      /{language === 'hi' ? 'माह' : 'month'}
                    </span>
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-600">
                    {(language === 'hi' ? plan.featuresHi : plan.featuresEn).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#168B68] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => setConfirmPlan(plan)}
                  className={`w-full min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-slate-100 text-slate-500 cursor-default'
                      : 'bg-[#183153] hover:bg-[#10233E] text-white'
                  }`}
                >
                  {isCurrent
                    ? language === 'hi'
                      ? 'वर्तमान प्लान'
                      : 'Current Plan'
                    : language === 'hi'
                    ? 'प्लान चुनें'
                    : 'Select Plan'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Data Backup & Support */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Backup & Recovery */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[#183153]" />
            <h2 className="text-base font-bold text-[#183153]">{t.backupRecovery}</h2>
          </div>
          <p className="text-xs text-slate-600">
            {language === 'hi'
              ? 'अपने उत्पादों, बिक्री, खर्च और खाता बही का सुरक्षित JSON बैकअप डाउनलोड या रीस्टोर करें।'
              : 'Download a full JSON backup of your shop inventory, sales, expenses, and khata or restore from a saved file.'}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="min-h-[44px] px-4 rounded-xl bg-[#183153] text-white text-sm font-semibold flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>{language === 'hi' ? 'बैकअप डाउनलोड करें' : 'Download Backup'}</span>
            </button>
            <label className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-[#183153] text-sm font-semibold flex items-center gap-2 cursor-pointer hover:bg-slate-50">
              <Upload className="w-4 h-4" />
              <span>{language === 'hi' ? 'बैकअप रीस्टोर करें' : 'Restore Backup'}</span>
              <input type="file" accept="application/json,.json" onChange={handleRestoreBackup} className="hidden" />
            </label>
          </div>
        </section>

        {/* Help & Support */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#168B68]" />
            <h2 className="text-base font-bold text-[#183153]">{t.helpSupport}</h2>
          </div>
          <form onSubmit={handleSubmitTicket} className="space-y-3">
            <input
              type="text"
              required
              value={supportSubject}
              onChange={(e) => setSupportSubject(e.target.value)}
              placeholder={language === 'hi' ? 'विषय लिखें...' : 'Issue subject...'}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
            />
            <textarea
              required
              rows={2}
              value={supportMsg}
              onChange={(e) => setSupportMsg(e.target.value)}
              placeholder={language === 'hi' ? 'अपनी समस्या विस्तार से लिखें...' : 'Describe how we can help...'}
              className="w-full p-3 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-4 rounded-xl bg-[#168B68] text-white text-sm font-semibold"
            >
              {language === 'hi' ? 'सपोर्ट अनुरोध भेजें' : 'Submit Support Request'}
            </button>
          </form>

          {data.tickets.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2 max-h-40 overflow-y-auto">
              {data.tickets.map((tk) => (
                <div key={tk.id} className="text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex justify-between font-semibold text-[#183153]">
                    <span>{tk.subject}</span>
                    <span>{tk.status}</span>
                  </div>
                  {tk.adminReply && <p className="text-[#168B68] mt-1">Admin: {tk.adminReply}</p>}
                  <p className="text-slate-400 mt-0.5">{formatDateTime(tk.createdAt, language)}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Quick Utility Actions Row */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowPrivacyModal(true)}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-[#183153] flex items-center gap-2 hover:bg-slate-50"
          >
            <FileText className="w-4 h-4" />
            <span>{t.privacyTerms}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowDocsModal(true)}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-[#183153] flex items-center gap-2 hover:bg-slate-50"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t.setupDocs}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-[#183153] flex items-center gap-2 hover:bg-slate-50"
          >
            <Shield className="w-4 h-4" />
            <span>{t.adminPanel}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowDeleteAccountModal(true)}
            className="min-h-[44px] px-4 rounded-xl border border-red-200 text-sm font-semibold text-red-600 flex items-center gap-2 hover:bg-red-50"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.deleteAccount}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-4 rounded-xl bg-[#183153] text-white text-sm font-semibold flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.logout}</span>
          </button>
        </div>
      </section>

      {/* Subscription Confirmation Modal */}
      {confirmPlan && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#183153]">
              {language === 'hi' ? 'सब्सक्रिप्शन पुष्टि' : 'Confirm Subscription Change'}
            </h3>
            <p className="text-sm text-slate-600">
              {language === 'hi'
                ? `क्या आप ${confirmPlan.nameHi} (${formatINR(confirmPlan.priceMonthly)}/माह) को सक्रिय करना चाहते हैं?`
                : `Confirm switching your account to ${confirmPlan.nameEn} at ${formatINR(confirmPlan.priceMonthly)}/month?`}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmPlan(null)} className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-sm font-semibold">
                {t.cancel}
              </button>
              <button type="button" disabled={busy} onClick={handleConfirmUpgrade} className="flex-1 min-h-[44px] rounded-xl bg-[#168B68] text-white text-sm font-semibold">
                {language === 'hi' ? 'पुष्टि करें' : 'Confirm Plan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Account Deletion Modal */}
      {showDeleteAccountModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-red-700">{t.deleteAccount}</h3>
            <p className="text-sm text-slate-600">
              {language === 'hi'
                ? 'यह आपकी दुकान के सभी बिक्री, ग्राहक, स्टॉक और खाता रिकॉर्ड स्थायी रूप से हटा देगा। पहले बैकअप डाउनलोड करने की सलाह दी जाती है।'
                : 'This permanently deletes your shop account, sales, customers, inventory, and khata records. Download a JSON backup first if needed.'}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowDeleteAccountModal(false)} className="flex-1 min-h-[44px] rounded-xl border border-slate-300 text-sm font-semibold">
                {t.cancel}
              </button>
              <button type="button" disabled={busy} onClick={handleDeleteAccount} className="flex-1 min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-semibold">
                {t.deleteAccount}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy & Terms Modal */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#183153]">{t.privacyTerms}</h3>
              <button type="button" onClick={() => setShowPrivacyModal(false)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-slate-600 space-y-3 leading-relaxed">
              <p><strong>Data Isolation:</strong> Every shopkeeper account in Business Mitra is strictly isolated by user ID on the server. Other users can never read or modify your customers, invoices, or khata ledger.</p>
              <p><strong>Verified Payments:</strong> Business Mitra never marks digital UPI, bank, or card transactions as received without a verified payment gateway reference or HMAC-signed webhook confirmation.</p>
              <p><strong>Account Control & Deletion:</strong> You can export a full JSON backup of your business data at any time or permanently delete your account from Settings.</p>
              <p><strong>Terms of Use:</strong> Shopkeepers are responsible for verifying tax/GST applicability on invoices generated for their business.</p>
            </div>
          </div>
        </div>
      )}

      {/* Setup & Deployment Documentation Modal */}
      {showDocsModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#183153]">{t.setupDocs}</h3>
              <button type="button" onClick={() => setShowDocsModal(false)} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs sm:text-sm text-slate-700 space-y-3 leading-relaxed">
              <p><strong>1. Architecture:</strong> Full-stack TypeScript web & mobile-responsive application (React 19 + Tailwind CSS v4 + Express server on port 3000) with scrypt-hashed PIN/OTP authentication, in-memory HMAC Bearer sessions, and atomic data storage.</p>
              <p><strong>2. Environment Secrets (.env):</strong> Configure <code>ADMIN_PASSCODE</code> for administrator access and <code>PAYMENT_WEBHOOK_SECRET</code> for HMAC-SHA256 merchant payment gateway webhooks (<code>POST /api/payments/webhook</code>).</p>
              <p><strong>3. Production Build & Run:</strong> Run <code>npm run build</code> followed by <code>npm start</code> (or <code>npx tsx server.ts</code>).</p>
              <p><strong>4. Mobile Wrapper / Android AAB & iOS App Store Packaging:</strong> Wrap the built <code>dist/</code> bundle with Capacitor (<code>npx cap add android && npx cap add ios</code>) or connect your Flutter client to the same REST schema (<code>/api/auth/*</code>, <code>/api/products</code>, <code>/api/sales</code>, <code>/api/khata</code>, <code>/api/payments/webhook</code>). For Android release builds run <code>./gradlew bundleRelease</code> (AAB); for iOS archive via Xcode Organizer for App Store Connect.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
