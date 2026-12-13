import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CalendarDays, MapPin, RefreshCw, Search, Store, TrendingUp } from 'lucide-react';

const API_URL = 'http://localhost:8080/api/market-prices';

interface MarketPrice {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  arrival_date: string;
  min_price: string;
  max_price: string;
  modal_price: string;
}

const formatRupees = (value: string | number) => {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
    : '—';
};

export default function MarketPricePage() {
  const [records, setRecords] = useState<MarketPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  async function loadPrices() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(API_URL);
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Market prices could not be loaded.');
      setRecords(Array.isArray(result.records) ? result.records : []);
      setUpdatedAt(new Date());
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Market prices could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPrices();
  }, []);

  const visibleRecords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return records.filter((record) =>
      [record.state, record.district, record.market, record.variety]
        .some((value) => value?.toLocaleLowerCase().includes(query)),
    );
  }, [records, search]);

  const modalPrices = visibleRecords
    .map((record) => Number(record.modal_price))
    .filter((price) => Number.isFinite(price) && price > 0);
  const averagePrice = modalPrices.length
    ? modalPrices.reduce((sum, price) => sum + price, 0) / modalPrices.length
    : null;
  const marketCount = new Set(visibleRecords.map((record) => record.market)).size;

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-5 rounded-2xl bg-[#163d2b] p-6 text-white sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-lime-200">
            <Store className="h-4 w-4" />
            <span>AGMARKNET • INDIA</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Onion market prices</h1>
          <p className="mt-2 max-w-xl text-sm text-green-100">
            Daily mandi arrivals and wholesale rates, sourced from government market data.
          </p>
        </div>
        <button
          onClick={() => void loadPrices()}
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-lime-300 px-4 py-2.5 text-sm font-semibold text-green-950 transition hover:bg-lime-200 disabled:cursor-wait disabled:opacity-70"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh prices
        </button>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Market price overview">
        <SummaryCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="Average modal price"
          value={averagePrice === null ? '—' : formatRupees(averagePrice)}
          detail="per quintal across results"
          color="green"
        />
        <SummaryCard
          icon={<Store className="h-5 w-5" />}
          label="Markets reporting"
          value={loading ? '—' : marketCount.toLocaleString('en-IN')}
          detail="with onion arrivals"
          color="amber"
        />
        <SummaryCard
          icon={<CalendarDays className="h-5 w-5" />}
          label="Last checked"
          value={updatedAt ? updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
          detail={updatedAt ? updatedAt.toLocaleDateString() : 'waiting for market data'}
          color="blue"
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-stone-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-stone-800">Latest mandi rates</h2>
            <p className="mt-1 text-sm text-stone-500">Wholesale prices in Indian rupees per quintal</p>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search state, district, market"
              className="w-full rounded-lg border border-stone-300 py-2.5 pl-9 pr-3 text-sm text-stone-800 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/15"
            />
          </label>
        </div>

        {error ? (
          <div className="m-5 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
            <p className="font-semibold">Market prices unavailable</p>
            <p className="mt-1">{error}</p>
            {error.includes('DATA_GOV_IN_API_KEY') && (
              <p className="mt-3 text-amber-800">
                Add your data.gov.in key as <code className="rounded bg-amber-100 px-1.5 py-0.5">DATA_GOV_IN_API_KEY</code> in <code className="rounded bg-amber-100 px-1.5 py-0.5">backend/.env</code>, then restart the backend.
              </p>
            )}
          </div>
        ) : loading ? (
          <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-stone-500">
            <RefreshCw className="h-4 w-4 animate-spin text-green-700" />
            Loading current mandi prices…
          </div>
        ) : visibleRecords.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-5 text-center">
            <MapPin className="mb-3 h-6 w-6 text-stone-400" />
            <p className="font-medium text-stone-700">No matching market records</p>
            <p className="mt-1 text-sm text-stone-500">Try another state, district, or market name.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Market / district</th>
                  <th className="px-5 py-3 font-semibold">State</th>
                  <th className="px-5 py-3 font-semibold">Variety</th>
                  <th className="px-5 py-3 font-semibold">Arrival date</th>
                  <th className="px-5 py-3 text-right font-semibold">Min</th>
                  <th className="px-5 py-3 text-right font-semibold">Modal</th>
                  <th className="px-5 py-3 text-right font-semibold">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {visibleRecords.map((record, index) => (
                  <tr key={`${record.state}-${record.market}-${record.arrival_date}-${index}`} className="transition hover:bg-green-50/50">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-stone-800">{record.market || '—'}</div>
                      <div className="mt-0.5 text-xs text-stone-500">{record.district || '—'}</div>
                    </td>
                    <td className="px-5 py-4 text-stone-600">{record.state || '—'}</td>
                    <td className="px-5 py-4 text-stone-600">{record.variety || '—'}</td>
                    <td className="px-5 py-4 text-stone-600">{record.arrival_date || '—'}</td>
                    <td className="px-5 py-4 text-right text-stone-600">{formatRupees(record.min_price)}</td>
                    <td className="px-5 py-4 text-right font-bold text-green-800">{formatRupees(record.modal_price)}</td>
                    <td className="px-5 py-4 text-right text-stone-600">{formatRupees(record.max_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!error && !loading && visibleRecords.length > 0 && (
          <div className="flex items-center justify-between border-t border-stone-200 px-5 py-3 text-xs text-stone-500">
            <span>{visibleRecords.length.toLocaleString('en-IN')} records shown</span>
            <a
              href="https://data.gov.in/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-green-800 hover:text-green-950"
            >
              Government data source <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </section>

      <p className="text-xs leading-relaxed text-stone-500">
        Rates are reported by local markets and may not reflect the final price you receive. Confirm with your mandi before making a sale.
      </p>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  detail,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  color: 'green' | 'amber' | 'blue';
}) {
  const styles = {
    green: 'bg-green-50 text-green-700',
    amber: 'bg-amber-50 text-amber-700',
    blue: 'bg-sky-50 text-sky-700',
  };

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${styles[color]}`}>{icon}</span>
        <p className="text-sm font-medium text-stone-600">{label}</p>
      </div>
      <p className="mt-4 text-2xl font-bold text-stone-900">{value}</p>
      <p className="mt-1 text-xs text-stone-500">{detail}</p>
    </div>
  );
}