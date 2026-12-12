import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpenCheck,
  Home,
  ShoppingBag,
  User,
  Volume2,
} from 'lucide-react';
import type {
  BusinessWorkspaceData,
  Language,
  PaymentNotification,
  UserProfile,
} from './types';
import { useT } from './i18n';
import { announcePaymentVoice, apiRequest, formatINR } from './utils/api';
import { BmLogo, SplashScreen } from './components/BrandMark';
import { AuthScreen } from './components/AuthScreen';
import { HomeDashboard } from './components/HomeDashboard';
import { SalesModule } from './components/SalesModule';
import { KhataModule } from './components/KhataModule';
import { ReportsModule } from './components/ReportsModule';
import { ProfileSettingsModule } from './components/ProfileSettingsModule';
import { VoiceAlertsModal } from './components/VoiceAlertsModal';
import { AdminPanel } from './components/AdminPanel';

type NavTab = 'home' | 'sales' | 'khata' | 'reports' | 'profile';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [language, setLanguage] = useState<Language>('en');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [workspace, setWorkspace] = useState<BusinessWorkspaceData | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [salesSubTab, setSalesSubTab] = useState<'pos' | 'expenses' | 'inventory'>('pos');
  const [inventoryLowOnly, setInventoryLowOnly] = useState(false);
  const [addCustomerTrigger, setAddCustomerTrigger] = useState(false);

  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [showAdminMode, setShowAdminMode] = useState(false);
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null);

  const t = useT(user?.language ?? language);

  const fetchWorkspace = useCallback(async (authToken: string) => {
    const res = await apiRequest<BusinessWorkspaceData & { user: UserProfile }>('/api/workspace', {
      token: authToken,
    });
    setUser(res.user);
    setLanguage(res.user.language);
    setWorkspace({
      products: res.products,
      sales: res.sales,
      expenses: res.expenses,
      customers: res.customers,
      khataEntries: res.khataEntries,
      suppliers: res.suppliers,
      notifications: res.notifications,
      announcements: res.announcements,
      plans: res.plans,
      tickets: res.tickets,
    });
  }, []);

  useEffect(() => {
    if (token) {
      fetchWorkspace(token).catch(() => {
        setToken(null);
        setUser(null);
        setWorkspace(null);
      });
    }
  }, [token, fetchWorkspace]);

  const handleVerifiedPayment = (notification: PaymentNotification) => {
    if (!user) return;
    if (user.voiceAlertEnabled) {
      announcePaymentVoice(notification.amount, user.voiceAlertLanguage, user.notificationSound);
    }
    const text =
      user.voiceAlertLanguage === 'hi'
        ? notification.announcedTextHi
        : notification.announcedTextEn;
    setVoiceBanner(`${text} (${formatINR(notification.amount)})`);
    setTimeout(() => setVoiceBanner(null), 5000);
  };

  const handleQuickAction = (
    action:
      | 'new-sale'
      | 'add-expense'
      | 'add-customer'
      | 'add-product'
      | 'view-reports'
      | 'low-stock'
      | 'voice-alerts'
  ) => {
    if (action === 'new-sale') {
      setSalesSubTab('pos');
      setActiveTab('sales');
    } else if (action === 'add-expense') {
      setSalesSubTab('expenses');
      setActiveTab('sales');
    } else if (action === 'add-product') {
      setInventoryLowOnly(false);
      setSalesSubTab('inventory');
      setActiveTab('sales');
    } else if (action === 'low-stock') {
      setInventoryLowOnly(true);
      setSalesSubTab('inventory');
      setActiveTab('sales');
    } else if (action === 'add-customer') {
      setAddCustomerTrigger(true);
      setActiveTab('khata');
    } else if (action === 'view-reports') {
      setActiveTab('reports');
    } else if (action === 'voice-alerts') {
      setShowVoiceModal(true);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setWorkspace(null);
    setActiveTab('home');
  };

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  if (showAdminMode) {
    return <AdminPanel language={user?.language ?? language} onBack={() => setShowAdminMode(false)} />;
  }

  if (!token || !user || !workspace) {
    return (
      <AuthScreen
        language={language}
        onChangeLanguage={setLanguage}
        onAuthenticated={(newToken, newUser) => {
          setToken(newToken);
          setUser(newUser);
          setLanguage(newUser.language);
        }}
        onOpenAdminPortal={() => setShowAdminMode(true)}
      />
    );
  }

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'sales', label: t.navSales, icon: ShoppingBag },
    { id: 'khata', label: t.navKhata, icon: BookOpenCheck },
    { id: 'reports', label: t.navReports, icon: BarChart3 },
    { id: 'profile', label: t.navProfile, icon: User },
  ];

  const activeLang = user.language;

  return (
    <div className="min-h-screen bg-[#F6F8F9] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#183153] text-white p-5 no-print">
        <div className="flex items-center gap-3 pb-6 border-b border-white/10">
          <BmLogo size={38} variant="light" />
          <div className="min-w-0">
            <p className="font-display font-bold text-base truncate">{t.appName}</p>
            <p className="text-[11px] text-[#5CD6B0] truncate">{user.shopName}</p>
          </div>
        </div>

        <nav className="mt-6 space-y-1.5 flex-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#168B68] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <item.icon className="w-5 h-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-white/10 text-xs text-slate-300 space-y-2">
          <button
            type="button"
            onClick={() => setShowVoiceModal(true)}
            className="w-full min-h-[42px] px-3 rounded-xl bg-white/10 hover:bg-white/15 flex items-center gap-2 text-white font-medium"
          >
            <Volume2 className="w-4 h-4 text-[#5CD6B0]" />
            <span className="truncate">{t.voiceAlertsTitle}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-8">
        {/* Sticky Top App Bar (compact <=56px) */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden">
              <BmLogo size={30} />
            </div>
            <span className="font-display font-bold text-base text-[#183153] truncate">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowVoiceModal(true)}
              className="min-h-[40px] min-w-[40px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-[#183153] flex items-center gap-1.5 hover:bg-slate-50"
              aria-label={t.voiceAlertsTitle}
            >
              <Volume2 className="w-4 h-4 text-[#168B68]" />
              <span className="hidden sm:inline">{t.voiceAlertsTitle}</span>
            </button>
          </div>
        </header>

        {/* Live Voice Alert Toast Banner */}
        {voiceBanner && (
          <div className="mx-4 sm:mx-6 mt-4 p-3.5 rounded-2xl bg-[#168B68] text-white text-sm font-medium flex items-center gap-3 shadow-sm no-print">
            <Volume2 className="w-5 h-5 shrink-0" />
            <span>{voiceBanner}</span>
          </div>
        )}

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6">
          {activeTab === 'home' && (
            <HomeDashboard
              user={user}
              data={workspace}
              language={activeLang}
              onQuickAction={handleQuickAction}
            />
          )}

          {activeTab === 'sales' && (
            <SalesModule
              token={token}
              user={user}
              data={workspace}
              language={activeLang}
              subTab={salesSubTab}
              onChangeSubTab={setSalesSubTab}
              inventoryLowOnly={inventoryLowOnly}
              onClearInventoryFilter={() => setInventoryLowOnly(false)}
              onRefresh={() => fetchWorkspace(token)}
              onVerifiedPayment={handleVerifiedPayment}
            />
          )}

          {activeTab === 'khata' && (
            <KhataModule
              token={token}
              user={user}
              data={workspace}
              language={activeLang}
              openAddCustomerTrigger={addCustomerTrigger}
              onHandledAddTrigger={() => setAddCustomerTrigger(false)}
              onRefresh={() => fetchWorkspace(token)}
              onVerifiedPayment={handleVerifiedPayment}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsModule user={user} data={workspace} language={activeLang} />
          )}

          {activeTab === 'profile' && (
            <ProfileSettingsModule
              token={token}
              user={user}
              data={workspace}
              language={activeLang}
              onUserUpdated={(updated) => {
                setUser(updated);
                setLanguage(updated.language);
              }}
              onRefresh={() => fetchWorkspace(token)}
              onLogout={handleLogout}
              onOpenAdmin={() => setShowAdminMode(true)}
            />
          )}
        </main>
      </div>

      {/* Fixed 5-Tab Bottom Navigation on Mobile */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-16 pb-safe no-print">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                active ? 'text-[#168B68]' : 'text-slate-500 hover:text-[#183153]'
              }`}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[11px] font-semibold mt-0.5 tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Voice Payment Alert Modal */}
      {showVoiceModal && (
        <VoiceAlertsModal
          token={token}
          user={user}
          notifications={workspace.notifications}
          language={activeLang}
          onClose={() => setShowVoiceModal(false)}
          onRefresh={() => fetchWorkspace(token)}
          onVerifiedPayment={handleVerifiedPayment}
        />
      )}
    </div>
  );
}
