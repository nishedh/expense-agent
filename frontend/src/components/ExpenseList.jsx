import { useState } from 'react';
import { Trash2, Search, Filter } from 'lucide-react';
import { toast } from 'react-hot-toast';

const CAT_COLORS = {
  Food: 'bg-amber-500/20 text-amber-300',
  Transport: 'bg-blue-500/20 text-blue-300',
  Shopping: 'bg-purple-500/20 text-purple-300',
  Entertainment: 'bg-pink-500/20 text-pink-300',
  Health: 'bg-emerald-500/20 text-emerald-300',
  Bills: 'bg-red-500/20 text-red-300',
  Other: 'bg-slate-500/20 text-slate-300',
};

const fmt = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

export default function ExpenseList({ expenses, onDelete, monthLabel }) {
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('All');
  const [deleting, setDeleting] = useState(null);

  const CATEGORIES = ['All', 'Food', 'Transport', 'Shopping', 'Entertainment', 'Health', 'Bills', 'Other'];

  const filtered = expenses.filter(e => {
    const matchSearch = e.description.toLowerCase().includes(search.toLowerCase());
    const matchCat = filterCat === 'All' || e.category === filterCat;
    return matchSearch && matchCat;
  });

  const handleDelete = async (id) => {
    if (!confirm('Delete this expense?')) return;
    setDeleting(id);
    await onDelete(id);
    toast.success('Expense deleted');
    setDeleting(null);
  };

  const grouped = filtered.reduce((acc, e) => {
    const date = new Date(e.date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
    if (!acc[e.date]) acc[e.date] = { label: date, items: [] };
    acc[e.date].items.push(e);
    return acc;
  }, {});

  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search expenses..."
            className="w-full bg-card border border-border rounded-xl pl-9 pr-4 py-2.5 text-white placeholder-muted focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-sm"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setFilterCat(cat)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                filterCat === cat
                  ? 'bg-indigo-500 text-white'
                  : 'bg-card border border-border text-muted hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Summary bar */}
      <div className="flex items-center justify-between text-sm px-1">
        <span className="text-muted">{filtered.length} transactions in {monthLabel}</span>
        <span className="text-white font-semibold">
          {fmt(filtered.reduce((s, e) => s + e.amount, 0))}
        </span>
      </div>

      {/* Expense groups */}
      {sortedDates.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center text-muted">
          <p className="text-lg mb-1">No expenses found</p>
          <p className="text-sm">Try adjusting your filters or add some expenses above.</p>
        </div>
      ) : (
        sortedDates.map(date => (
          <div key={date} className="glass rounded-2xl overflow-hidden">
            <div className="px-4 py-2.5 bg-white/5 border-b border-border flex items-center justify-between">
              <span className="text-xs font-medium text-muted">{grouped[date].label}</span>
              <span className="text-xs text-white font-medium">
                {fmt(grouped[date].items.reduce((s, e) => s + e.amount, 0))}
              </span>
            </div>
            <div className="divide-y divide-border/50">
              {grouped[date].items.map(e => (
                <div key={e.id} className="flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-colors slide-in">
                  <div className={`px-2 py-0.5 rounded-md text-xs font-medium ${CAT_COLORS[e.category] || CAT_COLORS.Other} flex-shrink-0`}>
                    {e.category}
                  </div>
                  <p className="text-sm text-white flex-1 min-w-0 truncate">{e.description}</p>
                  <span className="text-sm font-bold text-white flex-shrink-0">{fmt(e.amount)}</span>
                  <button
                    onClick={() => handleDelete(e.id)}
                    disabled={deleting === e.id}
                    className="text-muted hover:text-red-400 transition-colors p-1 flex-shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
