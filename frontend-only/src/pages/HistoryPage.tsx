import { useState } from 'react';
import { Droplets, Thermometer, Wind, LineChart as LineChartIcon } from 'lucide-react';
import {type SensorReading } from '../lib/mockData';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { API_BASE } from '../lib/api';

type MetricKey = 'moisture' | 'temperature' | 'gas';

export default function HistoryPage() {
  const { t } = useTranslation();
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [activeMetric, setActiveMetric] =
    useState<MetricKey>("moisture");

  useEffect(() => {
    const fetchReadings = async () => {
      try {
        const response = await fetch(
          `${API_BASE}/readings`,
          {
            credentials: "include",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to fetch readings");
        }

        const data = await response.json();
        setReadings(data.data); // or setReadings(data)
      } catch (err) {
        console.error(err);
      }
    };

    fetchReadings();

    const interval = setInterval(fetchReadings, 5000);

    return () => clearInterval(interval);
  }, []);

  // rest of your code...


  const metrics: Record<MetricKey, {
    label: string;
    unit: string;
    min: number;
    max: number;
    color: string;
    icon: typeof Droplets;
    bg: string;
    values: number[];
  }> = {
    moisture: {
      label: t('common.moisture'),
      unit: '%',
      min: 0,
      max: 100,
      color: '#0ea5e9',
      icon: Droplets,
      bg: 'bg-sky-50 text-sky-600',
      values: readings.map((r) => r.moisture_percent),
    },
    temperature: {
      label: t('common.temperature'),
      unit: '°C',
      min: 15,
      max: 40,
      color: '#f97316',
      icon: Thermometer,
      bg: 'bg-orange-50 text-orange-600',
      values: readings.map((r) => r.temperature_celsius),
    },
    gas: {
      label: t('common.gas'),
      unit: 'ppm',
      min: 300,
      max: 800,
      color: '#a855f7',
      icon: Wind,
      bg: 'bg-purple-50 text-purple-600',
      values: readings.map((r) => r.gas_ppm),
    },
  };

  const currentMetric = metrics[activeMetric];
  const avg = currentMetric.values.reduce((a, b) => a + b, 0) / Math.max(1, currentMetric.values.length);
  const maxVal = Math.max(...currentMetric.values);
  const minVal = Math.min(...currentMetric.values);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-stone-800">{t('history.title')}</h2>
        <p className="text-sm text-stone-500 mt-1">{t('history.subtitle', { count: readings.length })}</p>
      </div>

      {/* Metric selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {(Object.keys(metrics) as MetricKey[]).map((key) => {
          const m = metrics[key];
          const Icon = m.icon;
          const isActive = activeMetric === key;
          const latest = m.values[m.values.length - 1] || 0;
          return (
            <button
              key={key}
              onClick={() => setActiveMetric(key)}
              className={`flex items-center gap-4 p-4 rounded-2xl border transition-all text-left ${
                isActive
                  ? 'border-stone-800 bg-white shadow-md'
                  : 'border-stone-200 bg-white hover:border-stone-300'
              }`}
            >
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${m.bg}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-stone-500">{m.label}</p>
                <p className="text-lg font-bold text-stone-800 tabular-nums">
                  {latest.toFixed(1)} <span className="text-xs font-normal text-stone-400">{m.unit}</span>
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main chart */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <LineChartIcon className="w-5 h-5 text-stone-500" />
            <h3 className="text-sm font-semibold text-stone-700">{t('history.trend', { metric: currentMetric.label })}</h3>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <div className="text-center">
              <p className="text-stone-400">{t('history.avg')}</p>
              <p className="font-bold text-stone-700 tabular-nums">{avg.toFixed(1)}</p>
            </div>
            <div className="text-center">
              <p className="text-stone-400">{t('history.max')}</p>
              <p className="font-bold text-stone-700 tabular-nums">{maxVal.toFixed(1)}</p>
            </div>
            <div className="text-center">
              <p className="text-stone-400">{t('history.min')}</p>
              <p className="font-bold text-stone-700 tabular-nums">{minVal.toFixed(1)}</p>
            </div>
          </div>
        </div>
        <LineChart readings={readings} metric={activeMetric} config={currentMetric} />
      </div>

      {/* Comparison chart */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6">
        <h3 className="text-sm font-semibold text-stone-700 mb-4">{t('history.comparison')}</h3>
        <NormalizedComparison readings={readings} />
      </div>
    </div>
  );


function LineChart({
  readings,
  metric,
  config,
}: {
  readings: SensorReading[];
  metric: MetricKey;
  config: { values: number[]; min: number; max: number; color: string; unit: string };
}) {
  const { t, i18n } = useTranslation();
  if (readings.length === 0) {
    return <p className="text-sm text-stone-400 py-8 text-center">{t('common.noData')}</p>;
  }

  const width = 800;
  const height = 320;
  const padding = { top: 20, right: 20, bottom: 35, left: 45 };

  const values = readings.map((r) => {
    if (metric === 'moisture') return r.moisture_percent;
    if (metric === 'temperature') return r.temperature_celsius;
    return r.gas_ppm;
  });

  const stepX = (width - padding.left - padding.right) / Math.max(1, values.length - 1);
  const range = config.max - config.min;

  const points = values.map((val, i) => {
    const x = padding.left + i * stepX;
    const y = height - padding.bottom - ((val - config.min) / range) * (height - padding.top - padding.bottom);
    return { x, y, val };
  });

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const firstX = padding.left;
  const lastX = padding.left + (values.length - 1) * stepX;
  const areaD = `${pathD} L${lastX.toFixed(1)},${height - padding.bottom} L${firstX.toFixed(1)},${height - padding.bottom} Z`;

  const yTicks = 5;
  const tickValues = Array.from({ length: yTicks + 1 }, (_, i) => config.min + (range * i) / yTicks);

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[600px] h-72">
        <defs>
          <linearGradient id={`area-${metric}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={config.color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={config.color} stopOpacity={0} />
          </linearGradient>
        </defs>

        {tickValues.map((tv, i) => {
          const y = height - padding.bottom - ((tv - config.min) / range) * (height - padding.top - padding.bottom);
          return (
            <g key={i}>
              <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#f5f5f4" strokeWidth={1} />
              <text x={padding.left - 8} y={y + 4} fill="#a8a29e" fontSize={10} textAnchor="end">
                {tv.toFixed(0)}
              </text>
            </g>
          );
        })}

        <path d={areaD} fill={`url(#area-${metric})`} />
        <path d={pathD} fill="none" stroke={config.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />

        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={3} fill="white" stroke={config.color} strokeWidth={2} />
            {i % 4 === 0 && (
              <text x={p.x} y={height - padding.bottom + 16} fill="#a8a29e" fontSize={9} textAnchor="middle">
                {new Date(readings[i].created_at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function NormalizedComparison({ readings }: { readings: SensorReading[] }) {
  const { t } = useTranslation();
  if (readings.length === 0) {
    return <p className="text-sm text-stone-400 py-8 text-center">{t('common.noData')}</p>;
  }

  const width = 800;
  const height = 280;
  const padding = { top: 20, right: 20, bottom: 35, left: 20 };

  const normalize = (val: number, min: number, max: number) => (val - min) / (max - min);
  const stepX = (width - padding.left - padding.right) / Math.max(1, readings.length - 1);
  const plotH = height - padding.top - padding.bottom;

  const buildPath = (values: number[], min: number, max: number) =>
    values
      .map((val, i) => {
        const x = padding.left + i * stepX;
        const y = padding.top + (1 - normalize(val, min, max)) * plotH;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[600px] h-64">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <line
            key={t}
            x1={padding.left}
            y1={padding.top + t * plotH}
            x2={width - padding.right}
            y2={padding.top + t * plotH}
            stroke="#f5f5f4"
            strokeWidth={1}
          />
        ))}
        <path d={buildPath(readings.map((r) => r.moisture_percent), 40, 80)} fill="none" stroke="#0ea5e9" strokeWidth={2.5} strokeLinejoin="round" />
        <path d={buildPath(readings.map((r) => r.temperature_celsius), 20, 38)} fill="none" stroke="#f97316" strokeWidth={2.5} strokeLinejoin="round" />
        <path d={buildPath(readings.map((r) => r.gas_ppm), 300, 800)} fill="none" stroke="#a855f7" strokeWidth={2.5} strokeLinejoin="round" />
        <text x={padding.left} y={height - 8} fill="#a8a29e" fontSize={10}>
          {new Date(readings[0].created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
        </text>
        <text x={width - padding.right} y={height - 8} fill="#a8a29e" fontSize={10} textAnchor="end">
          {new Date(readings[readings.length - 1].created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
        </text>
      </svg>
      <div className="flex flex-wrap items-center gap-4 mt-2 px-2">
        <LegendItem color="#0ea5e9" label="Moisture %" />
        <LegendItem color="#f97316" label="Temperature °C" />
        <LegendItem color="#a855f7" label="Gas ppm" />
      </div>
    </div>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-3 h-0.5 rounded-full" style={{ backgroundColor: color }} />
      <span className="text-xs text-stone-500 font-medium">{label}</span>
    </div>
  );
}
}
