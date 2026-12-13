import { useState, useEffect } from 'react';
import { Droplets, Thermometer, Wind, Activity, Clock, TrendingUp } from 'lucide-react';
import GaugeCard from '../components/GaugeCard';
import { SensorReading } from '../lib/mockData';
import { useTranslation } from 'react-i18next';
import DeviceStatusIndicator from '../components/DeviceStatusIndicator';
import { useDeviceStatus } from '../lib/useDeviceStatus';

const API_URL = 'http://localhost:8080/api';
interface Farmer {
  farm_name: string;
}
export default function HomePage() {
  const { t, i18n } = useTranslation();
  const deviceStatus = useDeviceStatus();

  // ── Step 1: Create variables to store data ──────────────────────────────
const [readings, setReadings]     = useState<SensorReading[]>([]);
const [farmer, setFarmer]         = useState<Farmer | null>(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');

  // ── Step 2: Load data from backend when page opens, then keep polling ───
  useEffect(() => {
    loadData(); // initial load

    // Poll every 5 seconds to keep the dashboard "live" —
    // matches the ESP32's 5-second send interval
    const interval = setInterval(() => {
      loadData();
    }, 5000);

    // Cleanup: stop polling if the user navigates away from this page
    return () => clearInterval(interval);
  }, []);

  async function loadData() {
    setLoading(true);
    setError('');

    try {
      // Fetch sensor readings
     const readingsRes = await fetch(API_URL + '/readings', {
  credentials: 'include',
});
      if (!readingsRes.ok) {
        setError(t('errors.readings'));
        setLoading(false);
        return;
      }
      const readingsJson = await readingsRes.json();
      setReadings(readingsJson.data || []); // fallback to [] if data is ever missing

      // Fetch farmer profile
    const profileRes = await fetch(API_URL + '/profile', {
  credentials: 'include',
});
      if (!profileRes.ok) {
        setError(t('errors.profile'));
        setLoading(false);
        return;
      }
      const profileJson = await profileRes.json();
      setFarmer(profileJson.data || null);

      setLoading(false);

    } catch (err) {
      // Catches network errors, server-down, DNS failures, etc. —
      // anything where fetch() itself throws rather than returning a
      // non-200 response. Without this, loading would stay true forever
      // and the user would be stuck on the spinner with no error shown.
      console.error('loadData failed:', err);
      setError(t('errors.connection'));
      setLoading(false);
    }
  }

  // ── Step 3: Get the latest (most recent) reading ────────────────────────
  const latestReading = readings[readings.length - 1];

  // ── Step 4: Helper to format time ───────────────────────────────────────
  function formatTime(dateStr:string | null | undefined) {
    if (!dateStr) return '—';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '—'; // guards against showing "Invalid Date"
    return date.toLocaleTimeString(i18n.language, {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  // ── Show loading spinner ─────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin" />
        <p className="text-sm text-stone-500">{t('common.loading')}</p>
      </div>
    );
  }

  // ── Show error message ───────────────────────────────────────────────────
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-red-600 font-semibold">{error}</p>
        <button
          onClick={loadData}
          className="px-4 py-2 bg-green-600 text-white rounded-xl"
        >
          {t('common.tryAgain')}
        </button>
      </div>
    );
  }

  // ── Main page ────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 animate-fade-in">

      {/* ── Top Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">{t('dashboard.title')}</h2>
          <p className="text-sm text-stone-500 mt-1">
            {farmer ? farmer.farm_name : ''} — {t('dashboard.batch')} {latestReading ? latestReading.batch_id : 'BATCH-001'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 rounded-xl bg-stone-50 px-4 py-2">
            <span className="text-sm font-medium text-stone-700">{t('dashboard.node')}</span>
            <DeviceStatusIndicator
              status={deviceStatus.status}
              hasError={deviceStatus.hasError}
              compact
            />
          </div>
          {/* Last reading time */}
          {latestReading && (
            <div className="flex items-center gap-2 px-4 py-2 bg-stone-100 rounded-xl">
              <Clock className="w-4 h-4 text-stone-500" />
              <span className="text-sm font-medium text-stone-600">
                {formatTime(latestReading.created_at)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── No readings yet message ── */}
      {!latestReading && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-center">
          <p className="text-amber-700 font-medium">{t('dashboard.noReadings')}</p>
          <p className="text-sm text-amber-600 mt-1">
            {t('dashboard.noReadingsHelp')}
          </p>
        </div>
      )}

      {/* ── 3 Sensor Gauge Cards ── */}
      {latestReading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <GaugeCard
            title={t('dashboard.moistureLevel')}
            value={latestReading.moisture_percent}
            unit="%"
            min={0}
            max={100}
            optimalMax={65}
            colorClass="bg-sky-50 text-sky-600"
            icon={<Droplets className="w-6 h-6" />}
          />
          <GaugeCard
            title={t('common.temperature')}
            value={latestReading.temperature_celsius}
            unit="°C"
            min={0}
            max={50}
            optimalMax={28}
            colorClass="bg-orange-50 text-orange-600"
            icon={<Thermometer className="w-6 h-6" />}
          />
          <GaugeCard
            title={t('dashboard.gasConcentration')}
            value={latestReading.gas_ppm}
            unit="ppm"
            min={0}
            max={1000}
            optimalMax={550}
            colorClass="bg-purple-50 text-purple-600"
            icon={<Wind className="w-6 h-6" />}
          />
           <GaugeCard
           title={t('common.humidity')}
      value={latestReading.humidity_percent}
      unit="%"
      min={0}
      max={100}
      optimalMax={70}
      colorClass="bg-teal-50 text-teal-600"
      icon={<Droplets className="w-6 h-6" />}
    />
        </div>
      )}

      {/* ── Trend Chart + System Status ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Trend Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-stone-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-stone-700">{t('dashboard.trends')}</h3>
              <p className="text-xs text-stone-400">{t('dashboard.trendsHelp')}</p>
            </div>
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <TrendChart readings={readings.slice(-24)} />
        </div>

        {/* System Status */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-5 h-5 text-green-500" />
            <h3 className="text-sm font-semibold text-stone-700">{t('dashboard.system')}</h3>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-stone-100 py-2">
              <span className="text-sm text-stone-600">{t('dashboard.node')}</span>
              <DeviceStatusIndicator
                status={deviceStatus.status}
                hasError={deviceStatus.hasError}
                compact
              />
            </div>
            <StatusRow label={t('dashboard.moistureSensor')}    value={t('common.active')}    isGreen={true} />
            <StatusRow label={t('dashboard.temperatureSensor')} value={t('common.active')}    isGreen={true} />
            <StatusRow label={t('dashboard.gasSensor')}  value={t('common.active')}    isGreen={true} />
            <StatusRow label={t('dashboard.modelLink')}      value={t('common.online')}    isGreen={true} />
            <StatusRow
              label="Data Sync"
              value={latestReading ? formatTime(latestReading.created_at) : '—'}
              isGreen={false}
            />
          </div>
        </div>

      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// StatusRow — one row in the System Status card
// ─────────────────────────────────────────────────────────────────────────────
interface StatusRowProps {
  label: string;
  value: string;
  isGreen: boolean;
}

function StatusRow({ label, value, isGreen }: StatusRowProps) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0">
      <span className="text-sm text-stone-600">{label}</span>
      <div className="flex items-center gap-2">
        {isGreen && (
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse-slow" />
        )}
        <span className={`text-sm font-semibold ${isGreen ? 'text-green-600' : 'text-stone-600'}`}>
          {value}
        </span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TrendChart — draws 3 lines (moisture, temperature, gas) as SVG
// ─────────────────────────────────────────────────────────────────────────────

function TrendChart({ readings }: { readings: SensorReading[] }) {
  const { t, i18n } = useTranslation();

  // If no data, show a message
  if (readings.length === 0) {
    return <p className="text-sm text-stone-400 py-8 text-center">{t('common.noData')}</p>;
  }

  const width   = 600;
  const height  = 200;
  const padding = 30;

  // This function converts an array of numbers into an SVG path string
  // min and max are used to scale the values to fit inside the chart
  function buildPath(values: number[], min: number, max: number) {
    const stepX = (width - padding * 2) / (values.length - 1);
    let path = '';
    for (let i = 0; i < values.length; i++) {
      const x = padding + i * stepX;
      const y = height - padding - ((values[i] - min) / (max - min)) * (height - padding * 2);
      path += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
    }
    return path;
  }

  const moistureValues = readings.map(r => r.moisture_percent);
  const tempValues     = readings.map(r => r.temperature_celsius);
  const gasValues      = readings.map(r => r.gas_ppm);

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[500px] h-48">

        {/* Background grid lines */}
        <line x1={padding} y1={padding}                       x2={width - padding} y2={padding}                       stroke="#f0f0f0" strokeWidth={1} />
        <line x1={padding} y1={padding + (height - padding * 2) * 0.25} x2={width - padding} y2={padding + (height - padding * 2) * 0.25} stroke="#f0f0f0" strokeWidth={1} />
        <line x1={padding} y1={padding + (height - padding * 2) * 0.50} x2={width - padding} y2={padding + (height - padding * 2) * 0.50} stroke="#f0f0f0" strokeWidth={1} />
        <line x1={padding} y1={padding + (height - padding * 2) * 0.75} x2={width - padding} y2={padding + (height - padding * 2) * 0.75} stroke="#f0f0f0" strokeWidth={1} />
        <line x1={padding} y1={height - padding}              x2={width - padding} y2={height - padding}              stroke="#f0f0f0" strokeWidth={1} />

        {/* 3 sensor lines */}
        <path d={buildPath(moistureValues, 0, 100)}  fill="none" stroke="#0ea5e9" strokeWidth={2.5} strokeLinejoin="round" />
        <path d={buildPath(tempValues,     0, 50)}   fill="none" stroke="#f97316" strokeWidth={2.5} strokeLinejoin="round" />
        <path d={buildPath(gasValues,      0, 1000)} fill="none" stroke="#a855f7" strokeWidth={2.5} strokeLinejoin="round" />

        {/* Time labels at bottom */}
        <text x={padding}         y={height - 8} fill="#a8a29e" fontSize={10}>
          {new Date(readings[0].created_at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
        </text>
        <text x={width / 2}       y={height - 8} fill="#a8a29e" fontSize={10} textAnchor="middle">
          {new Date(readings[Math.floor(readings.length / 2)].created_at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
        </text>
        <text x={width - padding} y={height - 8} fill="#a8a29e" fontSize={10} textAnchor="end">
          {new Date(readings[readings.length - 1].created_at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
        </text>

      </svg>

      {/* Legend below the chart */}
      <div className="flex flex-wrap items-center gap-4 mt-2 px-2">
        <div className="flex items-center gap-2">
          <div className="w-3 h-0.5 rounded-full bg-sky-500" />
          <span className="text-xs text-stone-500">{t('dashboard.legendMoisture')}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-0.5 rounded-full bg-orange-500" />
          <span className="text-xs text-stone-500">{t('dashboard.legendTemperature')}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-0.5 rounded-full bg-purple-500" />
          <span className="text-xs text-stone-500">{t('dashboard.legendGas')}</span>
        </div>
      </div>
    </div>
  );
}