import { useState ,useEffect} from 'react';
import { Droplets, Thermometer, Wind, Cpu, Bell, Check, AlertTriangle, Info } from 'lucide-react';

import { Alert,SensorReading} from '../lib/mockData';
import { useTranslation } from 'react-i18next';
import { API_BASE } from '../lib/api';

// receve the prop from the 
type Props = {
  alerts: Alert[];
  setAlerts: React.Dispatch<React.SetStateAction<Alert[]>>;
};

export default function AlertsPage({
    alerts,
    setAlerts
}: Props) {
  const { t, i18n } = useTranslation();


    const [reading, setReading] = useState<SensorReading | null>(null);
      const [error, setError]     = useState<string>('');
      const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
 
  function handleMarkAsRead(id: string) {
   
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, is_read: true } : a)));
  }

    async function loadReading() {
    try {
      const res = await fetch(`${API_BASE}/readings`, { credentials: 'include' });
      if (!res.ok) {
        setError(t('errors.readings'));
        setLoading(false);
        return;
      }
      const json = await res.json();
      const allReadings = json.data || [];

      // "4 live readings" = the most recent reading object, which itself
      // holds moisture, temperature, gas, and humidity as its 4 fields
      const latest = allReadings[allReadings.length - 1] ?? null;
      setReading(latest);
      setError('');
      setLoading(false);
    } catch (err) {
      console.error('loadReading failed:', err);
      setError(t('errors.connection'));
      setLoading(false);
    }
  }
//create the alertes 
useEffect(() => {
    loadReading();

    const interval = setInterval(loadReading, 5000);

    return () => clearInterval(interval);
}, []);

useEffect(() => {
    if (!reading) return;

    const newAlerts = [];

    if (reading.temperature_celsius > 26) {
        newAlerts.push({
            id: Date.now() + "-temp",
            title: t('alerts.highTemperature'),
            message: t('alerts.temperatureMessage', { value: reading.temperature_celsius }),
            severity: "HIGH",
            alert_type: "TEMPERATURE",
            is_read: false,
            created_at: new Date().toISOString()
        });
    }

    if (reading.humidity_percent > 80) {
        newAlerts.push({
            id: Date.now() + "-hum",
            title: t('alerts.highHumidity'),
            message: t('alerts.humidityMessage', { value: reading.humidity_percent }),
            severity: "MEDIUM",
            alert_type: "HUMIDITY",
            is_read: false,
            created_at: new Date().toISOString()
        });
    }

    if (reading.gas_ppm > 50) {
        newAlerts.push({
            id: Date.now() + "-gas",
            title: t('alerts.highGas'),
            message: t('alerts.gasMessage', { value: reading.gas_ppm }),
            severity: "HIGH",
            alert_type: "GAS",
            is_read: false,
            created_at: new Date().toISOString()
        });
    }

    if (reading.moisture_percent > 70) {
        newAlerts.push({
            id: Date.now() + "-moist",
            title: t('alerts.highMoisture'),
            message: t('alerts.moistureMessage', { value: reading.moisture_percent }),
            severity: "MEDIUM",
            alert_type: "MOISTURE",
            is_read: false,
            created_at: new Date().toISOString()
        });
    }

    setAlerts(newAlerts);

  }, [reading, t]);


  function handleMarkAllRead() {
    const unreadIds = alerts.filter((a) => !a.is_read).map((a) => a.id);
    if (unreadIds.length === 0) return;
    
    setAlerts((prev) => prev.map((a) => ({ ...a, is_read: true })));
  }

  const filtered = filter === 'unread' ? alerts.filter((a) => !a.is_read) : alerts;
  const unreadCount = alerts.filter((a) => !a.is_read).length;

  if (loading) {
    return <div className="flex items-center justify-center h-96"><p className="text-sm text-stone-500">{t('common.loading')}</p></div>;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-red-600 font-semibold">{error}</p>
        <button onClick={loadReading} className="px-4 py-2 bg-green-600 text-white rounded-xl">{t('common.tryAgain')}</button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">{t('alerts.title')}</h2>
          <p className="text-sm text-stone-500 mt-1">{t('alerts.unreadSummary', { count: unreadCount })} {t('alerts.warehouse')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter(filter === 'all' ? 'unread' : 'all')}
            className="px-4 py-2 rounded-xl border border-stone-200 text-sm font-medium text-stone-600 hover:bg-stone-100 transition-colors"
          >
            {filter === 'all' ? t('alerts.showUnread') : t('alerts.showAll')}
          </button>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-medium hover:bg-green-700 transition-colors"
            >
              {t('alerts.markAll')}
            </button>
          )}
        </div>
      </div>

      {/* Alert summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <SummaryCard label={t('alerts.total')} count={alerts.length} icon={<Bell className="w-5 h-5" />} color="stone" />
        <SummaryCard label={t('alerts.unread')} count={unreadCount} icon={<AlertTriangle className="w-5 h-5" />} color="red" />
        <SummaryCard label={t('alerts.high')} count={alerts.filter((a) => a.severity === 'HIGH').length} icon={<AlertTriangle className="w-5 h-5" />} color="amber" />
        <SummaryCard label={t('alerts.lowInfo')} count={alerts.filter((a) => a.severity === 'LOW').length} icon={<Info className="w-5 h-5" />} color="green" />
      </div>

      {/* Alert list */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center">
            <Check className="w-12 h-12 text-green-400 mx-auto mb-3" />
            <p className="text-stone-600 font-medium">{t('alerts.caughtUp')}</p>
            <p className="text-sm text-stone-400 mt-1">{t('alerts.none', { kind: filter === 'unread' ? t('alerts.unreadKind') : '' })}</p>
          </div>
        ) : (
          filtered.map((alert) => {
            const config = getAlertConfig(alert);
            const Icon = config.icon;
            return (
              <div
                key={alert.id}
                className={`bg-white rounded-2xl border p-5 flex items-start gap-4 transition-all hover:shadow-md ${
                  alert.is_read ? 'border-stone-200' : `border-l-4 ${config.borderClass}`
                }`}
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${config.bgClass}`}>
                  <Icon className={`w-5 h-5 ${config.textClass}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-stone-800">{alert.title}</h3>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${config.severityBg}`}>
                      {alert.severity}
                    </span>
                    {!alert.is_read && (
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse-slow" />
                    )}
                  </div>
                  <p className="text-sm text-stone-500 mt-1 leading-relaxed">{alert.message}</p>
                  <p className="text-xs text-stone-400 mt-2">
                    {new Date(alert.created_at).toLocaleString(i18n.language, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                {!alert.is_read && (
                  <button
                    onClick={() => handleMarkAsRead(alert.id)}
                    className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium text-stone-500 hover:bg-stone-100 transition-colors"
                  >
                    {t('alerts.markRead')}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function SummaryCard({ label, count, icon, color }: { label: string; count: number; icon: React.ReactNode; color: 'stone' | 'red' | 'amber' | 'green' }) {
  const colors = {
    stone: 'bg-stone-50 text-stone-600',
    red: 'bg-red-50 text-red-600',
    amber: 'bg-amber-50 text-amber-600',
    green: 'bg-green-50 text-green-600',
  };
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colors[color]}`}>{icon}</div>
      </div>
      <p className="text-2xl font-bold text-stone-800">{count}</p>
      <p className="text-xs text-stone-500">{label}</p>
    </div>
  );
}

function getAlertConfig(alert: Alert) {
  const base = {
    HIGH: {
      bgClass: 'bg-red-50',
      textClass: 'text-red-600',
      borderClass: 'border-red-500',
      severityBg: 'bg-red-100 text-red-700',
    },
    MEDIUM: {
      bgClass: 'bg-amber-50',
      textClass: 'text-amber-600',
      borderClass: 'border-amber-500',
      severityBg: 'bg-amber-100 text-amber-700',
    },
    LOW: {
      bgClass: 'bg-green-50',
      textClass: 'text-green-600',
      borderClass: 'border-green-500',
      severityBg: 'bg-green-100 text-green-700',
    },
  };
  const sev = base[alert.severity as keyof typeof base] || base.LOW;

  const typeIcons: Record<string, { icon: typeof Droplets; bg: string; text: string; border: string }> = {
    MOISTURE: { icon: Droplets, bg: 'bg-sky-50', text: 'text-sky-600', border: 'border-sky-500' },
    TEMPERATURE: { icon: Thermometer, bg: 'bg-orange-50', text: 'text-orange-600', border: 'border-orange-500' },
    GAS: { icon: Wind, bg: 'bg-purple-50', text: 'text-purple-600', border: 'border-purple-500' },
    SPOILAGE: { icon: AlertTriangle, bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-500' },
    HUMIDITY: {
    icon: Droplets,
    bg: 'bg-cyan-50',
    text: 'text-cyan-600',
    border: 'border-cyan-500'
},
    SYSTEM: { icon: Cpu, bg: 'bg-stone-100', text: 'text-stone-600', border: 'border-stone-400' },
  };
  const typeConfig = typeIcons[alert.alert_type] || typeIcons.SYSTEM;

  return {
    icon: typeConfig.icon,
    bgClass: typeConfig.bg,
    textClass: typeConfig.text,
    borderClass: typeConfig.border,
    severityBg: sev.severityBg,
  };
}
