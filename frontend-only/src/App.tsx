import { useState, useEffect } from 'react';
import Navbar, { MobileNav, type PageKey } from './components/Navbar';
import HomePage from './pages/HomePage';
import SpoilagePage from './pages/SpoilagePage';
import AlertsPage from './pages/AlertsPage';
import HistoryPage from './pages/HistoryPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MarketPricePage from './pages/MarketPricePage';
import type { Alert } from './lib/mockData';
import { useTranslation } from 'react-i18next';
import LanguageSelector from './components/LanguageSelector';
import { API_BASE, csrfFetch } from './lib/api';

interface Farmer {
  full_name: string;
  farm_name: string;
  profile_photo_url?: string | null;
}



function App() {
  const { t } = useTranslation();
  // ── Auth state ────────────────────────────────────────────────────────
  // authChecked: have we finished asking the backend "am I logged in?" yet
  // isAuthenticated: did that check come back positive
  // showRegister: toggles between Login and Register screens when logged out
  const [authChecked, setAuthChecked]         = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showRegister, setShowRegister]       = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const [activePage, setActivePage] = useState<PageKey>('home');
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const unreadAlerts = alerts.filter((a) => !a.is_read).length;


  const [farmer, setFarmer] = useState<Farmer | null>(null);
useEffect(() => {
  async function loadFarmer() {
    const res = await fetch(`${API_BASE}/profile`, {
      credentials: "include",
    });

    const json = await res.json();
    setFarmer(json.data);
  }

  if (isAuthenticated) {
    loadFarmer();
  }
}, [isAuthenticated]);

  useEffect(() => {
    function handlePhotoUpdated(event: Event) {
      const photoUrl = (event as CustomEvent<string>).detail;
      setFarmer((current) => current ? { ...current, profile_photo_url: photoUrl } : current);
    }

    window.addEventListener('profile-photo-updated', handlePhotoUpdated);
    return () => window.removeEventListener('profile-photo-updated', handlePhotoUpdated);
  }, []);

// profile fetching 
useEffect(() => {
  async function loadFarmer() {
    const res = await fetch(`${API_BASE}/profile`, {
      credentials: "include",
    });

    const json = await res.json();
    setFarmer(json.data);
  }

  if (isAuthenticated) {
    loadFarmer();
  }
}, [isAuthenticated]);

  // ── On app load: ask the backend if the auth cookie is still valid ─────
  useEffect(() => {
    fetch(`${API_BASE}/auth/me`, {
      credentials: 'include', // sends the httpOnly cookie, if any
    })
      .then(res => {
        setIsAuthenticated(res.ok); // 200 = logged in, 401 = not
        setAuthChecked(true);
      })
      .catch(() => {
        // Network error / backend down -- treat as logged out rather than
        // leaving the user stuck on a spinner forever
        setIsAuthenticated(false);
        setAuthChecked(true);
      });
  }, []);

  function handleLoginSuccess() {
    setLogoutError('');
    setIsAuthenticated(true);
  }

  function handleRegisterSuccess() {
    setLogoutError('');
    setIsAuthenticated(true);
  }

  async function handleLogout() {
    setLogoutError('');
    try {
      const response = await csrfFetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error(`Logout failed (HTTP ${response.status}). Please retry.`);
      }
      setIsAuthenticated(false);
      setActivePage('home');
    } catch (error) {
      console.error('Logout failed:', error);
      setLogoutError(error instanceof Error ? error.message : 'Logout failed. Please retry.');
    }
  }

  const handleNavigate = (page: PageKey) => {
    setActivePage(page);
    window.scrollTo(0, 0);
  };


  const renderPage = () => {
    switch (activePage) {
      case 'home':
        return <HomePage />;
      case 'spoilage':
        return <SpoilagePage />;
      case 'alerts':
        return <AlertsPage alerts={alerts} setAlerts={setAlerts} />;
      case 'history':
        return <HistoryPage />;
      case 'market':
        return <MarketPricePage />;
      case 'profile':
        return <ProfilePage />;
      default:
        return <HomePage />;
    }
  };

  // ── Step 1: still checking auth status -- show a blank/loading screen ──
  // so we don't flash the Login page for an instant before the check
  // resolves for an already-logged-in user.
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin" />
      </div>
    );
  }

  // ── Step 2: not logged in -- show Login or Register ─────────────────────
  if (!isAuthenticated) {
    return showRegister ? (
      <div>
        <div className="flex justify-end px-4 pt-4"><LanguageSelector /></div>
        <RegisterPage onRegisterSuccess={handleRegisterSuccess} />
        <p className="text-center text-sm text-stone-500 mt-4">
          {t('auth.alreadyAccount')}{' '}
          <button
            onClick={() => setShowRegister(false)}
            className="text-green-600 font-medium hover:underline"
          >
            {t('auth.login')}
          </button>
        </p>
      </div>
    ) : (
      <div>
        <div className="flex justify-end px-4 pt-4"><LanguageSelector /></div>
        <LoginPage onLoginSuccess={handleLoginSuccess} />
        <p className="text-center text-sm text-stone-500 mt-4">
          {t('auth.dontHaveAccount')}{' '}
          <button
            onClick={() => setShowRegister(true)}
            className="text-green-600 font-medium hover:underline"
          >
            {t('auth.createOne')}
          </button>
        </p>
      </div>
    );
  }

  // ── Step 3: logged in -- show the normal app ────────────────────────────
  return (
    <div className="min-h-screen bg-stone-50 flex">
      <Navbar activePage={activePage} onNavigate={handleNavigate} alertCount={unreadAlerts}  farmer={farmer}  onLogout={handleLogout} 
/>
      <div className="flex-1 min-w-0">
        {logoutError && (
          <p role="alert" className="mx-4 mt-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700 sm:mx-6 lg:mx-8">
            {logoutError}
          </p>
        )}
        {/* Mobile top bar */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-stone-200 sticky top-0 z-40">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-600 to-lime-500 flex items-center justify-center">
              <span className="text-white font-bold text-xs">OW</span>
            </div>
            <span className="font-bold text-stone-800 text-sm">OnionWatch</span>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSelector />
            {unreadAlerts > 0 && (
              <span className="px-2 py-1 rounded-full bg-red-50 text-red-600 text-xs font-bold">
                {unreadAlerts} {t('nav.alerts')}
              </span>
            )}
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-6xl mx-auto">{renderPage()}</main>
      </div>
      <MobileNav activePage={activePage} onNavigate={handleNavigate} alertCount={unreadAlerts} />
    </div>
  );
}

export default App;