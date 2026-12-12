import React, { useState } from 'react';
import { ShieldCheck, Volume2, X } from 'lucide-react';
import type { Language, PaymentNotification, UserProfile } from '../types';
import { useT } from '../i18n';
import { announcePaymentVoice, apiRequest, formatDateTime, formatINR } from '../utils/api';

interface VoiceAlertsModalProps {
  token: string;
  user: UserProfile;
  notifications: PaymentNotification[];
  language: Language;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onVerifiedPayment: (n: PaymentNotification) => void;
}

export function VoiceAlertsModal({
  token,
  user,
  notifications,
  language,
  onClose,
  onRefresh,
  onVerifiedPayment,
}: VoiceAlertsModalProps) {
  const t = useT(language);
  const [amount, setAmount] = useState('500');
  const [payerName, setPayerName] = useState('');
  const [referenceId, setReferenceId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ notification: PaymentNotification }>('/api/payments/confirm', {
        method: 'POST',
        token,
        body: {
          amount: Number(amount),
          method: 'upi',
          payerName: payerName || 'UPI Customer',
          referenceId,
        },
      });
      setReferenceId('');
      setPayerName('');
      await onRefresh();
      onVerifiedPayment(res.notification);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment confirmation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#168B68]/10 text-[#168B68] flex items-center justify-center">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#183153]">{t.voiceAlertsTitle}</h3>
              <p className="text-xs text-slate-500">{t.voiceAlertsDesc}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Voice Test Preview */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-600">
            <p className="font-semibold text-[#183153]">
              {user.voiceAlertLanguage === 'hi'
                ? '"आपके बिजनेस मित्र में ₹500 का पेमेंट प्राप्त हुआ है।"'
                : '"Payment of ₹500 received in your Business Mitra."'}
            </p>
            <p className="mt-0.5">
              {language === 'hi' ? 'आवाज भाषा' : 'Voice'}: {user.voiceAlertLanguage === 'hi' ? 'Hindi' : 'English'} ·{' '}
              {language === 'hi' ? 'साउंड' : 'Sound'}: {user.notificationSound}
            </p>
          </div>
          <button
            type="button"
            onClick={() => announcePaymentVoice(500, user.voiceAlertLanguage, user.notificationSound)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#183153] text-white text-xs font-semibold whitespace-nowrap"
          >
            {language === 'hi' ? 'आवाज टेस्ट करें' : 'Test Voice'}
          </button>
        </div>

        {/* Gateway Verified Payment Confirmation Form */}
        <form onSubmit={handleConfirm} className="space-y-3 border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#183153]">
            <ShieldCheck className="w-4 h-4 text-[#168B68]" />
            <span>{t.confirmGatewayPayment}</span>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              required
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={t.amount}
              className="h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
            />
            <input
              type="text"
              value={payerName}
              onChange={(e) => setPayerName(e.target.value)}
              placeholder={language === 'hi' ? 'ग्राहक का नाम' : 'Payer Name'}
              className="h-11 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <input
            type="text"
            required
            minLength={6}
            value={referenceId}
            onChange={(e) => setReferenceId(e.target.value)}
            placeholder={language === 'hi' ? 'सत्यापित UPI UTR / गेटवे रेफरेंस ID (min 6 chars)' : 'Verified UPI UTR / Gateway Ref ID (min 6 chars)'}
            className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] rounded-xl bg-[#168B68] hover:bg-[#116E52] text-white text-sm font-semibold"
          >
            {language === 'hi' ? 'सत्यापित करें और वॉयस अलर्ट चलाएँ' : 'Confirm Verified Receipt & Announce'}
          </button>
        </form>

        {/* Notification History */}
        <div>
          <h4 className="text-sm font-bold text-[#183153] mb-2">{t.notificationHistory}</h4>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              {language === 'hi' ? 'अभी तक कोई सत्यापित पेमेंट सूचना नहीं है।' : 'No verified payment notifications yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#183153]">
                      {n.payerName} · <span className="font-mono text-xs text-slate-500">{n.referenceId}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {user.voiceAlertLanguage === 'hi' ? n.announcedTextHi : n.announcedTextEn} · {formatDateTime(n.createdAt, language)}
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono tabular-nums text-[#168B68] shrink-0">
                    +{formatINR(n.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
