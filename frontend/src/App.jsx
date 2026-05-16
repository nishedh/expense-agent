import { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import { Toaster, toast } from 'react-hot-toast';
import AddExpense from './components/AddExpense';
import Dashboard from './components/Dashboard';
import ExpenseList from './components/ExpenseList';
import InsightsPanel from './components/InsightsPanel';
import { Wallet, LayoutDashboard, List, Lightbulb, Wifi, WifiOff } from 'lucide-react';

const socket = io(window.location.origin.includes('localhost') ? 'http://localhost:3001' : window.location.origin);

const TABS = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'expenses', label: 'Expenses', Icon: List },
  { id: 'insights', label: 'AI Insights', Icon: Lightbulb },
];

export default function App() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState([]);
  const [connected, setConnected] = useState(false);
  const [tab, setTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);

  const fetchExpenses = useCallback(async () => {
    const res = await fetch(`/api/expenses?month=${month}&year=${year}`);
    const data = await res.json();
    setExpenses(data);
  }, [month, year]);

  const fetchSummary = async () => {
    const res = await fetch('/api/summary');
    setSummary(await res.json());
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchExpenses(), fetchSummary()]).finally(() => setLoading(false));
  }, [fetchExpenses]);

  useEffect(() => {
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('expense-added', (expense) => {
      const d = new Date(expense.date);
      if (d.getMonth() + 1 === month && d.getFullYear() === year) {
        setExpenses(prev => [expense, ...prev]);
        toast.success(`Added: ${expense.description} — ₹${expense.amount}`);
      }
      fetchSummary();
    });

    socket.on('expense-deleted', ({ id }) => {
      setExpenses(prev => prev.filter(e => e.id !== id));
      fetchSummary();
    });

    return () => socket.off();
  }, [month, year]);

  const handleAdd = async (expense) => {
    setExpenses(prev => [expense, ...prev]);
    fetchSummary();
  };

  const handleDelete = async (id) => {
    await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
  };

  const monthLabel = new Date(year, month - 1).toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <div className="min-h-screen bg-surface">
      <Toaster position="top-right" toastOptions={{
        style: { background: '#1e293b', color: '#e2e8f0', border: '1px solid #334155' }
      }} />

      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white leading-none">Expense Agent</h1>
              <p className="text-xs text-muted">AI-Powered Finance Tracker</p>
            </div>
          </div>

          {/* Month selector */}
          <div className="flex items-center gap-2">
            <select
              className="bg-card border border-border text-white text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              value={`${year}-${month}`}
              onChange={e => {
                const [y, m] = e.target.value.split('-');
                setYear(parseInt(y)); setMonth(parseInt(m));
              }}
            >
              {Array.from({ length: 12 }, (_, i) => {
                const d = new Date(); d.setMonth(d.getMonth() - i);
                const y = d.getFullYear(); const m = d.getMonth() + 1;
                return (
                  <option key={i} value={`${y}-${m}`}>
                    {d.toLocaleString('default', { month: 'short', year: 'numeric' })}
                  </option>
                );
              })}
            </select>

            <div className={`flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-lg ${connected ? 'text-emerald-400 bg-emerald-400/10' : 'text-red-400 bg-red-400/10'}`}>
              {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {connected ? 'Live' : 'Offline'}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-6xl mx-auto px-4 flex gap-1 pb-2">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                tab === id
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                  : 'text-muted hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Add Expense — always visible */}
        <AddExpense onAdd={handleAdd} currentMonth={month} currentYear={year} />

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {tab === 'dashboard' && (
              <Dashboard expenses={expenses} summary={summary} monthLabel={monthLabel} />
            )}
            {tab === 'expenses' && (
              <ExpenseList expenses={expenses} onDelete={handleDelete} monthLabel={monthLabel} />
            )}
            {tab === 'insights' && (
              <InsightsPanel month={month} year={year} monthLabel={monthLabel} expenses={expenses} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
