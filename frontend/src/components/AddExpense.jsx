import { useState } from 'react';
import { Sparkles, Plus, Loader2, Mic } from 'lucide-react';
import { toast } from 'react-hot-toast';

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Health', 'Bills', 'Other'];
const CAT_COLORS = {
  Food: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  Transport: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  Shopping: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  Entertainment: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
  Health: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  Bills: 'bg-red-500/20 text-red-300 border-red-500/30',
  Other: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
};

const EXAMPLES = [
  'Spent ₹450 on lunch today',
  'Paid electricity bill ₹1200',
  'Uber ride to office ₹85',
  'Groceries at DMart ₹2300',
];

export default function AddExpense({ onAdd, currentMonth, currentYear }) {
  const [mode, setMode] = useState('ai'); // 'ai' | 'manual'
  const [aiText, setAiText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState(null);

  const [form, setForm] = useState({
    amount: '', category: 'Food', description: '',
    date: new Date().toISOString().split('T')[0]
  });
  const [saving, setSaving] = useState(false);
  const [exampleIdx, setExampleIdx] = useState(0);

  const handleParse = async () => {
    if (!aiText.trim()) return;
    setParsing(true);
    try {
      const res = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: aiText })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setParsed(data);
      toast.success('Expense parsed! Review and confirm.');
    } catch (err) {
      toast.error('Could not parse: ' + (err.message || 'Unknown error'));
    } finally {
      setParsing(false);
    }
  };

  const handleConfirmParsed = async () => {
    if (!parsed) return;
    setSaving(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed)
      });
      const saved = await res.json();
      onAdd(saved);
      setAiText('');
      setParsed(null);
      toast.success('Expense saved!');
    } catch (err) {
      toast.error('Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || !form.description) return;
    setSaving(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, amount: parseFloat(form.amount) })
      });
      const saved = await res.json();
      onAdd(saved);
      setForm({ amount: '', category: 'Food', description: '', date: new Date().toISOString().split('T')[0] });
      toast.success('Expense added!');
    } catch (err) {
      toast.error('Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="glass rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-white font-semibold flex items-center gap-2">
          <Plus className="w-5 h-5 text-indigo-400" />
          Add Expense
        </h2>
        <div className="flex bg-card rounded-lg p-1 gap-1">
          <button
            onClick={() => { setMode('ai'); setParsed(null); }}
            className={`px-3 py-1 text-xs rounded-md font-medium transition-all ${mode === 'ai' ? 'bg-indigo-500 text-white' : 'text-muted hover:text-white'}`}
          >
            <Sparkles className="w-3.5 h-3.5 inline mr-1" />
            AI Parse
          </button>
          <button
            onClick={() => { setMode('manual'); setParsed(null); }}
            className={`px-3 py-1 text-xs rounded-md font-medium transition-all ${mode === 'manual' ? 'bg-indigo-500 text-white' : 'text-muted hover:text-white'}`}
          >
            Manual
          </button>
        </div>
      </div>

      {mode === 'ai' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={aiText}
              onChange={e => { setAiText(e.target.value); setParsed(null); }}
              onKeyDown={e => e.key === 'Enter' && handleParse()}
              placeholder={EXAMPLES[exampleIdx % EXAMPLES.length]}
              onFocus={() => setExampleIdx(i => i + 1)}
              className="flex-1 bg-card border border-border rounded-xl px-4 py-3 text-white placeholder-muted focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 text-sm"
            />
            <button
              onClick={handleParse}
              disabled={parsing || !aiText.trim()}
              className="px-4 py-3 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-medium text-sm flex items-center gap-2 transition-all"
            >
              {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {parsing ? 'Parsing...' : 'Parse'}
            </button>
          </div>

          <p className="text-xs text-muted">
            Type in plain English — e.g. "Spent ₹500 on dinner with friends"
          </p>

          {parsed && (
            <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-4 slide-in">
              <p className="text-xs text-indigo-400 font-medium mb-3">Review parsed expense:</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted">Amount</label>
                  <input
                    type="number"
                    value={parsed.amount}
                    onChange={e => setParsed(p => ({ ...p, amount: parseFloat(e.target.value) }))}
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted">Category</label>
                  <select
                    value={parsed.category}
                    onChange={e => setParsed(p => ({ ...p, category: e.target.value }))}
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted">Description</label>
                  <input
                    type="text"
                    value={parsed.description}
                    onChange={e => setParsed(p => ({ ...p, description: e.target.value }))}
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted">Date</label>
                  <input
                    type="date"
                    value={parsed.date}
                    onChange={e => setParsed(p => ({ ...p, date: e.target.value }))}
                    className="w-full bg-card border border-border rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleConfirmParsed}
                  disabled={saving}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-lg py-2 text-sm font-medium transition-all flex items-center justify-center gap-2"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Confirm & Save
                </button>
                <button
                  onClick={() => { setParsed(null); setAiText(''); }}
                  className="px-4 py-2 text-sm text-muted hover:text-white border border-border rounded-lg transition-all"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'manual' && (
        <form onSubmit={handleManualSubmit} className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-muted mb-1 block">Amount (₹)</label>
            <input
              type="number" step="0.01" required
              value={form.amount}
              onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
              placeholder="0.00"
              className="w-full bg-card border border-border rounded-xl px-4 py-3 text-white placeholder-muted focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-muted mb-1 block">Category</label>
            <select
              value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
              className="w-full bg-card border border-border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-sm"
            >
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted mb-1 block">Description</label>
            <input
              type="text" required
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="What did you spend on?"
              className="w-full bg-card border border-border rounded-xl px-4 py-3 text-white placeholder-muted focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-muted mb-1 block">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
              className="w-full bg-card border border-border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-sm"
            />
          </div>
          <div className="col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white rounded-xl py-3 font-medium text-sm flex items-center justify-center gap-2 transition-all"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {saving ? 'Saving...' : 'Add Expense'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
