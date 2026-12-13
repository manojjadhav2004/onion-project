import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera } from 'lucide-react';
import { API_BASE, csrfFetch, PROFILE_UPLOADS_ENABLED } from '../lib/api';

type RegisterPageProps = {
  onRegisterSuccess?: () => void;
};

type FormState = {
  email: string;
  password: string;
  full_name: string;
  farm_name: string;
  location: string;
  phone: string;
  farm_size_acres: string;
  years_of_experience: string;
};

export default function RegisterPage({ onRegisterSuccess }: RegisterPageProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<FormState>({
    email: '', password: '', full_name: '', farm_name: '', location: '',
    phone: '', farm_size_acres: '', years_of_experience: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);

  function update(key: keyof FormState, value: string) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        ...form,
        farm_size_acres: Number(form.farm_size_acres) || 0,
        years_of_experience: Number(form.years_of_experience) || 0,
      }),
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || t('auth.registrationFailed'));
        return data;
      })
      .then(async () => {
        if (profilePhoto) {
          const photoData = new FormData();
          photoData.append('photo', profilePhoto);
          const photoResponse = await csrfFetch(`${API_BASE}/profile/photo`, {
            method: 'POST',
            credentials: 'include',
            body: photoData,
          });
          if (!photoResponse.ok) {
            const photoResult = await photoResponse.json();
            throw new Error(photoResult.message || 'Profile photo upload failed');
          }
        }
        setSubmitting(false);
        onRegisterSuccess?.();
      })
      .catch((submissionError: Error) => {
        setError(submissionError.message);
        setSubmitting(false);
      });
  }

  return (
    <div className="max-w-md mx-auto mt-12 bg-white rounded-2xl border border-stone-200 p-6">
      <h2 className="text-xl font-bold text-stone-800 mb-4">{t('auth.createAccount')}</h2>
      <form onSubmit={handleSubmit} className="space-y-3">
        <InputField label={t('common.email')} type="email" value={form.email} onChange={(value) => update('email', value)} required />
        <InputField label={t('auth.passwordMin')} type="password" value={form.password} onChange={(value) => update('password', value)} required />
        <InputField label={t('auth.fullName')} value={form.full_name} onChange={(value) => update('full_name', value)} required />
        <InputField label={t('auth.farmName')} value={form.farm_name} onChange={(value) => update('farm_name', value)} required />
        <InputField label={t('auth.location')} value={form.location} onChange={(value) => update('location', value)} required />
        <InputField label={t('auth.phone')} value={form.phone} onChange={(value) => update('phone', value)} />
        <InputField label={t('auth.farmSize')} type="number" value={form.farm_size_acres} onChange={(value) => update('farm_size_acres', value)} />
        <InputField label={t('auth.experience')} type="number" value={form.years_of_experience} onChange={(value) => update('years_of_experience', value)} />
        {PROFILE_UPLOADS_ENABLED && <div>
          <label className="text-xs font-medium text-stone-400 flex items-center gap-1.5">
            <Camera className="w-4 h-4" /> Profile Photo
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0] || null;
              setProfilePhoto(file);
            }}
            className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm mt-1"
          />
          <p className="text-xs text-stone-400 mt-1">Optional image, maximum 5 MB</p>
        </div>}
        {!PROFILE_UPLOADS_ENABLED && (
          <p className="text-xs text-stone-500">
            Profile photo uploads are disabled here because local storage is temporary.
          </p>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={submitting} className="w-full py-2 rounded-xl bg-green-600 text-white text-sm font-medium hover:bg-green-700 disabled:opacity-50">
          {submitting ? t('auth.creatingAccount') : t('auth.createOne')}
        </button>
      </form>
    </div>
  );
}

type InputFieldProps = {
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
};

function InputField({ label, type = 'text', value, onChange, required = false }: InputFieldProps) {
  return (
    <div>
      <label className="text-xs font-medium text-stone-400">{label}</label>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm mt-1" />
    </div>
  );
}
