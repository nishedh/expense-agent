import { useState, useEffect } from 'react';
import { Lightbulb, RefreshCw, TrendingUp, AlertCircle, CheckCircle2 } from 'lucide-react';

const fmt = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

const ICONS = [Lightbulb, TrendingUp, AlertCircle, CheckCircle2];
const COLORS = ['text-amber-400 bg-amber-400/10', 'text-indigo-400 bg-indigo-400/10', 'text-red-400 bg-red-400/10', 'text-emerald-400 bg-emerald-400/10'];

export default function InsightsPanel({ month, year, monthLabel, expenses }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchInsights = async () => {
    if (expenses.length === 0) {
      setData({ insights: [{ title: 'No expenses yet', insight: 'Start logging your expenses to get personalized AI insights about your spending habits.' }], total: 0, byCategory: {} });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/insights?month=${month}&year=${year}`);
      if (!res.ok) throw new Error('Failed to fetch insights');
      setData(await res.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchInsights(); }, [month, year]);

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-white font-semibold">AI Financial Insights</h2>
          <p className="text-xs text-muted mt-0.5">Powered by Claude — {monthLabel}</p>
        </div>
        <button
          onClick={fetchInsights}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 rounded-lg text-sm hover:bg-indigo-500/30 transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Analyzing...' : 'Refresh'}
        </button>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Object.entries(byCategory).sort(([,a],[,b]) => b-a).map(([cat, amt]) => (
          <div key={cat} className="glass rounded-xl p-3">
            <p className="text-xs text-muted">{cat}</p>
            <p className="text-lg font-bold text-white mt-0.5">{fmt(amt)}</p>
            <p className="text-xs text-muted">{Math.round(amt / total * 100)}% of total</p>
          </div>
        ))}
      </div>

      {/* Insights */}
      {error && (
        <div className="glass rounded-2xl p-5 border border-red-500/30">
          <p className="text-red-400 text-sm">Error: {error}</p>
          <p className="text-muted text-xs mt-1">Make sure your ANTHROPIC_API_KEY is set in .env</p>
        </div>
      )}

      {loading && (
        <div className="glass rounded-2xl p-8 flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-12 h-12 border-2 border-indigo-500/30 rounded-full" />
            <div className="w-12 h-12 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin absolute inset-0" />
          </div>
          <div className="text-center">
            <p className="text-white font-medium">Analyzing your spending...</p>
            <p className="text-muted text-sm mt-1">Claude is reviewing {expenses.length} transactions</p>
          </div>
        </div>
      )}

      {!loading && data?.insights && (
        <div className="grid md:grid-cols-2 gap-4">
          {data.insights.map((item, i) => {
            const Icon = ICONS[i % ICONS.length];
            const colorClass = COLORS[i % COLORS.length];
            return (
              <div key={i} className="glass rounded-2xl p-5 slide-in">
                <div className="flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${colorClass}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-white font-semibold text-sm">{item.title}</h4>
                    <p className="text-muted text-sm mt-1 leading-relaxed">{item.insight}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && expenses.length === 0 && (
        <div className="glass rounded-2xl p-12 text-center">
          <Lightbulb className="w-12 h-12 text-amber-400/30 mx-auto mb-4" />
          <p className="text-white font-medium">Start tracking to unlock insights</p>
          <p className="text-muted text-sm mt-2">Add your daily expenses and Claude will analyze your spending patterns.</p>
        </div>
      )}
    </div>
  );
}
