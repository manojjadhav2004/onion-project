import { AlertCircle, CheckCircle2, Lightbulb, TrendingDown, Activity, Cpu, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SensorReading} from '../lib/mockData';
import { SpoilagePrediction} from '../lib/mockData';
import { useTranslation } from 'react-i18next';
import { API_BASE } from '../lib/api';

export default function SpoilagePage() {
  const { t, i18n } = useTranslation();
  // ── Live sensor reading state (replaces mockReadings) ────────────────────
  const [history, setHistory] = useState<
  { prediction: SpoilagePrediction; reading: SensorReading | null }[]
>([]);
  const [reading, setReading] = useState<SensorReading | null>(null);
  const [pred, setPrediction] = useState<SpoilagePrediction | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError]     = useState<string>('');

  // ── Fetch the latest reading on mount, then poll every 5 seconds ─────────
 useEffect(() => {
    loadAll();
    const interval = setInterval(loadAll, 5000);
    return () => clearInterval(interval);
  }, []);

  async function loadAll() {
    await Promise.all([loadReading(), loadPrediction()]);
    setLoading(false);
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

  // ── Prediction still comes from mock data (next step will replace this) ──


  //  const history: { prediction: SpoilagePrediction; reading: SensorReading | null }[] = mockPredictions.map((pred) => ({
  // prediction: pred,
  //  reading, // using the same live reading for each history row for now
  // }));
 async function loadPrediction() {
  try {
    const res = await fetch(`${API_BASE}/predictions`, { credentials: 'include' });
    if (!res.ok) return;

    const json = await res.json();
    const predictions = json.data || [];

    if (predictions.length > 0) {
      setPrediction(predictions[predictions.length - 1]);

      setHistory(
        predictions.map((prediction: SpoilagePrediction) => ({
          prediction,
          reading,
        }))
      );
    }
  } catch (err) {
    console.error('loadPrediction failed:', err);
  }
}

  // ── Loading state ─────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin" />
        <p className="text-sm text-stone-500">{t('common.loading')}</p>
      </div>
    );
  }

  // ── Error state ──────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-red-600 font-semibold">{error}</p>
        <button onClick={loadReading} className="px-4 py-2 bg-green-600 text-white rounded-xl">
          {t('common.tryAgain')}
        </button>
      </div>
    );
  }

  // ── No prediction yet ─────────────────────────────────────────────────
  if (!pred) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <AlertCircle className="w-12 h-12 text-stone-300 mb-3" />
        <p className="text-stone-500">{t('spoilage.noPrediction')}</p>
      </div>
    );
  }




  const riskStyles = {
    HIGH: {
      bg: 'from-red-500 to-rose-600',
      ring: 'border-red-200 bg-red-50 text-red-700',
      icon: AlertCircle,
      iconColor: 'text-red-500',
    },
    MEDIUM: {
      bg: 'from-amber-500 to-orange-600',
      ring: 'border-amber-200 bg-amber-50 text-amber-700',
      icon: AlertCircle,
      iconColor: 'text-amber-500',
    },
    LOW: {
      bg: 'from-green-500 to-lime-500',
      ring: 'border-green-200 bg-green-50 text-green-700',
      icon: CheckCircle2,
      iconColor: 'text-green-500',
    },
  };
  const riskLevel = pred.spoilage_risk_level;
  const style = riskStyles[riskLevel as keyof typeof riskStyles] || riskStyles.LOW;
  const RiskIcon = style.icon;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold text-stone-800">{t('spoilage.title')}</h2>
        <p className="text-sm text-stone-500 mt-1">
          {t('spoilage.subtitle')}
        </p>
      </div>

      {/* Main prediction card */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
        <div className={`bg-gradient-to-r ${style.bg} px-6 py-5 text-white`}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur">
                <Cpu className="w-7 h-7" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider opacity-80 font-medium">{t('spoilage.predictedShelf')}</p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-4xl font-bold">{pred.predicted_shelf_life_days}</span>
                  <span className="text-base opacity-90">{t('common.daysRemaining')}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="bg-white/20 backdrop-blur rounded-xl px-4 py-2">
                <p className="text-xs opacity-80">{t('common.batch')}</p>
                <p className="text-sm font-bold">{pred.batch_id}</p>
              </div>
              <div className="bg-white/20 backdrop-blur rounded-xl px-4 py-2">
                <p className="text-xs opacity-80">{t('common.model')}</p>
                <p className="text-sm font-bold">onion-spoiler-v1</p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className={`rounded-xl border p-4 ${style.ring}`}>
            <div className="flex items-center gap-2 mb-2">
              <RiskIcon className={`w-5 h-5 ${style.iconColor}`} />
              <span className="text-xs font-semibold uppercase tracking-wide">{t('spoilage.riskLevel')}</span>
            </div>
            <p className="text-2xl font-bold">{t(`spoilage.${pred.spoilage_risk_level.toLowerCase()}`)}</p>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingDown className="w-5 h-5 text-stone-500" />
              <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t('spoilage.probability')}</span>
            </div>
            <p className="text-2xl font-bold text-stone-800">{(pred.spoilage_probability * 10).toFixed(0)}%</p>
            <div className="mt-2 w-full h-2 bg-stone-200 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-red-500 transition-all duration-700"
                style={{ width: `${pred.spoilage_probability * 100}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="w-5 h-5 text-stone-500" />
              <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t('spoilage.modelConfidence')}</span>
            </div>
            <p className="text-2xl font-bold text-stone-800">{(pred.confidence_score * 100).toFixed(0)}%</p>
            <div className="mt-2 w-full h-2 bg-stone-200 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-green-400 to-lime-400 transition-all duration-700"
                style={{ width: `${pred.confidence_score*100}%` }}
              />
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {reading && (
            <div className="rounded-xl border border-stone-200 p-4">
              <h4 className="text-sm font-semibold text-stone-700 mb-3">{t('spoilage.inputs')}</h4>
              <div className="grid grid-cols-2 gap-3">
                <InputRow label={t('common.moisture')} value={`${reading.moisture_percent}%`} />
                <InputRow label={t('common.temperature')} value={`${reading.temperature_celsius.toFixed(1)} °C`} />
                <InputRow label={t('common.gas')} value={`${reading.gas_ppm.toFixed(0)} ppm`} />
                <InputRow label={t('common.humidity')} value={`${reading.humidity_percent.toFixed(1)}%`} />
              </div>
              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-stone-100">
                <Clock className="w-4 h-4 text-stone-400" />
                <span className="text-xs text-stone-500">
                  {t('spoilage.readingTaken', { date: new Date(reading.created_at).toLocaleString(i18n.language) })}
                </span>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-green-200 bg-green-50 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb className="w-5 h-5 text-green-600" />
              <h4 className="text-sm font-semibold text-green-800">{t('spoilage.recommendation')}</h4>
            </div>
            <p className="text-sm text-green-700 leading-relaxed">
              {pred.recommendation?.trim() || t('spoilage.recommendationUnavailable')}
            </p>
          </div>
        </div>
      </div>

      {history.length > 1 && (
        <div className="bg-white rounded-2xl border border-stone-200 p-6">
          <h3 className="text-sm font-semibold text-stone-700 mb-4">{t('spoilage.history')}</h3>
          <ShelfLifeChart history={history} />
        </div>
      )}
    </div>
  );
}

function InputRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 py-1">
      <span className="text-xs text-stone-400">{label}</span>
      <span className="text-sm font-semibold text-stone-700 tabular-nums">{value}</span>
    </div>
  );
}

function ShelfLifeChart({ history }: { history: { prediction: SpoilagePrediction; reading: SensorReading | null }[] }) {
  const { i18n } = useTranslation();
  const maxDays = Math.max(...history.map((h) => h.prediction.predicted_shelf_life_days));
  const minDays = 0;

  return (
    <div className="flex items-end justify-between gap-2 h-48 px-2">
      {history.map((item, i) => {
        const heightPct = ((item.prediction.predicted_shelf_life_days - minDays) / (maxDays - minDays)) * 100;
        const risk = item.prediction.spoilage_risk_level;
        const barColor =
          risk === 'HIGH' ? 'from-red-400 to-red-500' : risk === 'MEDIUM' ? 'from-amber-400 to-orange-500' : 'from-green-400 to-lime-500';
        return (
          <div key={i} className="flex flex-col items-center gap-2 flex-1 group">
            <span className="text-xs font-bold text-stone-700 opacity-0 group-hover:opacity-100 transition-opacity">
              {item.prediction.predicted_shelf_life_days}d
            </span>
            <div className="w-full flex items-end h-32">
              <div
                className={`w-full rounded-t-lg bg-gradient-to-t ${barColor} transition-all duration-500 hover:opacity-80`}
                style={{ height: `${Math.max(8, heightPct)}%` }}
              />
            </div>
            <span className="text-[10px] text-stone-400">
              {new Date(item.prediction.created_at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        );
      })}
    </div>
  );
}