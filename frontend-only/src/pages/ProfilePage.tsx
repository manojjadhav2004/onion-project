import { useState, useEffect } from 'react';
import { MapPin, Phone, Mail, Sprout, Award, Calendar, Save, Tractor, Camera } from 'lucide-react';
import { FarmerProfile } from '../lib/mockData';
import { useTranslation } from 'react-i18next';
import DeviceStatusIndicator from '../components/DeviceStatusIndicator';
import { useDeviceStatus } from '../lib/useDeviceStatus';
import { API_BASE, csrfFetch, PROFILE_UPLOADS_ENABLED, resolveApiAssetUrl } from '../lib/api';

function profilePhotoUrl(photoPath: string) {
  return resolveApiAssetUrl(photoPath);
}
export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const deviceStatus = useDeviceStatus();

  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [profilePhotoFailed, setProfilePhotoFailed] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    farm_name: '',
    location: '',
    phone: '',
    email: '',
    farm_size_acres: 0,
    years_of_experience: 0,
  });

  // ---- Change 1: profile-loading useEffect now sends the auth cookie
  // and redirects/handles a 401 (not logged in / session expired) ----
  useEffect(() => {
    fetch(`${API_BASE}/profile`, {
      credentials: 'include', // REQUIRED -- sends the httpOnly auth cookie
    })
      .then(res => {
        if (res.status === 401) {
          // Not logged in (or session expired) -- redirect to your login page.
          // Adjust this to however your app handles routing, e.g.:
          //   navigate('/login');
          throw new Error(t('errors.notAuthenticated'));
        }
        return res.json();
      })
      .then(({ data }) => {
        setFarmer(data);
        setForm({
          full_name: data.full_name,
          farm_name: data.farm_name,
          location: data.location,
          phone: data.phone || '',
          email: data.email || '',
          farm_size_acres: data.farm_size_acres,
          years_of_experience: data.years_of_experience,
        });
        setLoading(false);
      })
      .catch(err => {
        console.log('Failed to load profile', err);
        setLoading(false);
      });
  }, []); // empty array = run once on mount

  // ---- Change 2: handleSave now sends the auth cookie too ----
  function handleSave() {
    setSaving(true);

    csrfFetch(`${API_BASE}/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include', // REQUIRED -- sends the httpOnly auth cookie
      body: JSON.stringify(form),
    })
      .then(res => {
        if (!res.ok) throw new Error(t('errors.save', { status: res.status }));
        return res.text();
      })
      .then(() => {
        setFarmer((current) => current ? { ...current, ...form } : current);
        setEditing(false);
        setSaving(false);
      })
      .catch(err => {
        console.log('Failed to save profile', err);
        setSaving(false);
      });
  }

  async function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please select an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('The image must be 5 MB or smaller.');
      return;
    }

    setPhotoError('');
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      const response = await csrfFetch(`${API_BASE}/profile/photo`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Photo upload failed');
      setFarmer((current) => current ? { ...current, profile_photo_url: result.data.profile_photo_url } : current);
      setProfilePhotoFailed(false);
      window.dispatchEvent(new CustomEvent('profile-photo-updated', { detail: result.data.profile_photo_url }));
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin" />
      </div>
    );
  }

  const initials = farmer?.full_name
    ? farmer.full_name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()
    : 'NA';

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">{t('profile.title')}</h2>
          <p className="text-sm text-stone-500 mt-1">{t('profile.subtitle')}</p>
        </div>
        {!editing ? (
          <button
            onClick={() => setEditing(true)}
            className="px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors"
          >
            {t('common.edit')}
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={() => setEditing(false)}
              className="px-4 py-2 rounded-xl border border-stone-200 text-sm font-medium text-stone-600 hover:bg-stone-100 transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        )}
      </div>

      {/* Profile Banner */}
      <div className="bg-gradient-to-r from-green-600 to-lime-500 rounded-2xl p-6 text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-white" />
          <div className="absolute bottom-0 left-1/3 w-32 h-32 rounded-full bg-white" />
        </div>
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex shrink-0 flex-col items-center gap-2">
            <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl font-bold border-2 border-white/30 overflow-hidden">
              {farmer?.profile_photo_url && !profilePhotoFailed ? (
                <img
                  src={profilePhotoUrl(farmer.profile_photo_url)}
                  alt="Profile"
                  className="w-full h-full object-cover"
                  onError={() => setProfilePhotoFailed(true)}
                />
              ) : initials}
            </div>
            {PROFILE_UPLOADS_ENABLED && <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white text-green-700 text-xs font-semibold shadow cursor-pointer hover:bg-green-50 whitespace-nowrap" title="Upload profile photo">
              <Camera className="w-4 h-4" />
              {uploadingPhoto ? 'Uploading...' : 'Upload profile photo'}
              <input type="file" accept="image/*" className="sr-only" onChange={handlePhotoUpload} disabled={uploadingPhoto} />
            </label>}
            {!PROFILE_UPLOADS_ENABLED && (
              <p className="text-xs text-white/90">Photo uploads are disabled on temporary storage.</p>
            )}
          </div>
          <div>
            <h3 className="text-xl font-bold">{form.full_name}</h3>
            <p className="text-sm opacity-90">{form.farm_name}</p>
            <div className="flex items-center gap-1.5 mt-1">
              <MapPin className="w-3.5 h-3.5 opacity-80" />
              <span className="text-sm opacity-90">{form.location}</span>
            </div>
          </div>
        </div>
        {photoError && <p className="relative mt-3 text-sm text-red-100">{photoError}</p>}
      </div>

      {/* Farm Information Fields */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6">
        <h3 className="text-sm font-semibold text-stone-700 mb-4">{t('profile.farmInfo')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

          <Field label={t('auth.fullName')}           icon={<Sprout className="w-4 h-4" />}  value={form.full_name}           editing={editing} onChange={(v) => setForm({ ...form, full_name: v })} />
          <Field label={t('auth.farmName')}           icon={<Tractor className="w-4 h-4" />} value={form.farm_name}           editing={editing} onChange={(v) => setForm({ ...form, farm_name: v })} />
          <Field label={t('auth.location')}            icon={<MapPin className="w-4 h-4" />}  value={form.location}            editing={editing} onChange={(v) => setForm({ ...form, location: v })} />
          <Field label={t('auth.phone')}               icon={<Phone className="w-4 h-4" />}   value={form.phone}               editing={editing} onChange={(v) => setForm({ ...form, phone: v })} />
          <Field label={t('common.email')}               icon={<Mail className="w-4 h-4" />}    value={form.email}               editing={editing} onChange={(v) => setForm({ ...form, email: v })} />
          <Field label={t('auth.farmSize')}   icon={<MapPin className="w-4 h-4" />}  value={String(form.farm_size_acres)}     editing={editing} type="number" onChange={(v) => setForm({ ...form, farm_size_acres: Number(v) })} />
          <Field label={t('auth.experience')} icon={<Award className="w-4 h-4" />}   value={String(form.years_of_experience)} editing={editing} type="number" onChange={(v) => setForm({ ...form, years_of_experience: Number(v) })} />

          {/* Member Since — not editable */}
          {farmer && (
            <div className="flex flex-col gap-1.5 py-2">
              <span className="text-xs font-medium text-stone-400 flex items-center gap-1.5">
                <Calendar className="w-4 h-4" /> {t('profile.memberSince')}
              </span>
              <p className="text-sm font-semibold text-stone-700">
                {new Date(farmer.created_at).toLocaleDateString(i18n.language, { year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
          )}

        </div>
      </div>

      {/* IoT Hardware */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6">
        <h3 className="text-sm font-semibold text-stone-700 mb-4">{t('profile.hardware')}</h3>
        <div className="space-y-2">
          <div className="flex items-center justify-between border-b border-stone-100 py-2.5">
            <span className="text-sm text-stone-600">{t('profile.esp')}</span>
            <DeviceStatusIndicator
              status={deviceStatus.status}
              hasError={deviceStatus.hasError}
              compact
            />
          </div>
          <DeviceRow name={t('profile.soil')}  status={t('common.active')} />
          <DeviceRow name={t('profile.dht')} status={t('common.active')} />
          <DeviceRow name={t('profile.mq')}                    status={t('common.active')} />
          <DeviceRow name={t('profile.wifi')}                       status={t('profile.wifiStatus')} />
        </div>
      </div>

    </div>
  );
}

interface FieldProps {
  label: string;
  icon: React.ReactNode;
  value: string;
  editing: boolean;
  onChange: (value: string) => void;
  type?: string;
}

function Field({ label, icon, value, editing, onChange, type = 'text' }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5 py-2">
      <label className="text-xs font-medium text-stone-400 flex items-center gap-1.5">
        {icon} {label}
      </label>
      {editing ? (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="px-3 py-2 rounded-lg border border-stone-200 text-sm font-medium text-stone-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
        />
      ) : (
        <p className="text-sm font-semibold text-stone-700">{value || '—'}</p>
      )}
    </div>
  );
}

interface DeviceRowProps {
  name: string;
  status: string;
}

function DeviceRow({ name, status }: DeviceRowProps) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-stone-100 last:border-0">
      <span className="text-sm text-stone-600">{name}</span>
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse-slow" />
        <span className="text-sm font-medium text-green-600">{status}</span>
      </div>
    </div>
  );
}