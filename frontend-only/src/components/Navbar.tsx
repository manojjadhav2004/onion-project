import { Home, AlertTriangle, LineChart, Sprout, ShieldAlert, Store } from 'lucide-react';
import { useEffect, useState } from "react";
import { useTranslation } from 'react-i18next';
import LanguageSelector from './LanguageSelector';
import { resolveApiAssetUrl } from '../lib/api';

export type PageKey = 'home' | 'spoilage' | 'alerts' | 'history' | 'market' | 'profile';




type Farmer = {
  full_name: string;
  farm_name: string;
  profile_photo_url?: string | null;
};

function profilePhotoUrl(photoPath: string) {
  return resolveApiAssetUrl(photoPath);
}

type NavbarProps = {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  alertCount: number;
  farmer: Farmer | null;
    onLogout: () => void;
};

const navItems: { key: PageKey; translationKey: string; icon: typeof Home }[] = [
  { key: 'home', translationKey: 'nav.home', icon: Home },
  { key: 'spoilage', translationKey: 'nav.spoilage', icon: Sprout },
  { key: 'alerts', translationKey: 'nav.alerts', icon: AlertTriangle },
  { key: 'history', translationKey: 'nav.history', icon: LineChart },
  { key: 'market', translationKey: 'nav.market', icon: Store },
  { key: 'profile', translationKey: 'nav.profile', icon: ShieldAlert },
];


export default function Navbar({ activePage, onNavigate, alertCount, farmer , onLogout,}: NavbarProps) {
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);  //logout
  const [profilePhotoFailed, setProfilePhotoFailed] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    setProfilePhotoFailed(false);
  }, [farmer?.profile_photo_url]);

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col bg-white border-r border-stone-200 h-screen sticky top-0">
      <div className="flex items-center gap-3 px-6 py-6 border-b border-stone-200">
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-green-600 to-lime-500 shadow-md">
          <Sprout className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-sm font-bold text-stone-800 leading-tight">OnionWatch</h1>
          <p className="text-xs text-stone-500">{t('brand.tagline')}</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onNavigate(item.key)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-green-600 text-white shadow-md shadow-green-600/20'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="flex-1 text-left">{t(item.translationKey)}</span>
              {item.key === 'alerts' && alertCount > 0 && (
                <span
                  className={`flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-xs font-bold ${
                    isActive ? 'bg-white text-green-700' : 'bg-red-500 text-white'
                  }`}
                >
                  {alertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

     <div
className="px-4 py-4 border-t border-stone-200">
  <div className="flex items-center gap-3 px-2">
    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-500 to-lime-400 flex items-center justify-center text-white font-bold text-sm overflow-hidden">
      {farmer?.profile_photo_url && !profilePhotoFailed ? (
        <img
          src={profilePhotoUrl(farmer.profile_photo_url)}
          alt="Profile"
          className="w-full h-full object-cover"
          onError={() => setProfilePhotoFailed(true)}
        />
      ) : farmer
        ? farmer.full_name
            .split(" ")
            .map((name) => name[0])
            .join("")
            .toUpperCase()
        : "?"}
    </div>

    <div className="flex-1 min-w-0">
      <p className="text-sm font-semibold text-stone-700 truncate">
        {farmer?.full_name || t('common.loading')}
      </p>

      <p className="text-xs text-stone-500 truncate">
        {farmer?.farm_name || ""}
      </p>

     
    </div>
    
  </div>
<div className="flex justify-center mt-4">
  <button
    onClick={() => setShowLogoutConfirm(true)}
    className="px-5 py-2 rounded-lg bg-green-600 text-white text-sm font-medium shadow-md hover:bg-green-700 hover:shadow-lg transition-all duration-200"
  >
    {t('common.logout')}
  </button>
</div>
</div>
 
  {/* logout logic at the fontend */}
{showLogoutConfirm && (
  <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
    <div className="bg-white rounded-xl shadow-xl p-6 w-80">

      <h3 className="text-lg font-semibold text-stone-800">
        {t('common.confirmLogout')}
      </h3>

      <p className="text-sm text-stone-500 mt-2">
        {t('common.logoutQuestion')}
      </p>

      <div className="flex justify-end gap-3 mt-6">

        <button
          onClick={() => setShowLogoutConfirm(false)}
          className="px-4 py-2 rounded-lg border border-stone-300 hover:bg-stone-100"
        >
          {t('common.cancel')}
        </button>

        <button
          onClick={() => {
            setShowLogoutConfirm(false);
            onLogout();
          }}
          className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700"
        >
          {t('common.yesLogout')}
        </button>

      </div>
    </div>
  <div className="flex justify-center mt-3"><LanguageSelector /></div>
  </div>
)}

    </aside>
  );
}

export function MobileNav({ activePage, onNavigate, alertCount }: Pick<NavbarProps, 'activePage' | 'onNavigate' | 'alertCount'>) {
  const { t } = useTranslation();
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-stone-200 z-50">
      <div className="flex items-center justify-around px-2 py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onNavigate(item.key)}
              className={`relative flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg transition-colors ${
                isActive ? 'text-green-600' : 'text-stone-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{t(item.translationKey).split(' ')[0]}</span>
              {item.key === 'alerts' && alertCount > 0 && (
                <span className="absolute top-0 right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {alertCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
