  import { useState } from 'react';
  import { useTranslation } from 'react-i18next';

  const API_BASE = "http://localhost:8080/api"; // confirm this matches your real backend port
interface LoginPageProps {
  onLoginSuccess: () => void;
}

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const { t } = useTranslation();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
      e.preventDefault();
      setError('');
      setSubmitting(true);

      fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', // REQUIRED -- tells the browser to accept/send the httpOnly cookie
        body: JSON.stringify({ email, password }),
      })
        .then(async res => {
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || t('auth.loginFailed'));
          return data;
        })
        .then(() => {
          setSubmitting(false);
          onLoginSuccess?.(); // let the parent component know login succeeded (e.g. redirect to dashboard)
        })
        .catch(err => {
          setError(err.message);
          setSubmitting(false);
        });
    }

    return (
      <div className="max-w-sm mx-auto mt-20 bg-white rounded-2xl border border-stone-200 p-6">
        <h2 className="text-xl font-bold text-stone-800 mb-4">{t('auth.login')}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-stone-400">{t('common.email')}</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-stone-400">{t('common.password')}</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm mt-1"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 rounded-xl bg-green-600 text-white text-sm font-medium hover:bg-green-700 disabled:opacity-50"
          >
            {submitting ? t('auth.loggingIn') : t('auth.login')}
          </button>
        </form>
      </div>
    );
  }