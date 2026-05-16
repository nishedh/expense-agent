import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from 'recharts';
import { TrendingUp, TrendingDown, Receipt, Target } from 'lucide-react';

const CAT_COLORS = {
  Food: '#f59e0b', Transport: '#3b82f6', Shopping: '#8b5cf6',
  Entertainment: '#ec4899', Health: '#10b981', Bills: '#ef4444', Other: '#6b7280'
};

const fmt = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

export default function Dashboard({ expenses, summary, monthLabel }) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const avg = expenses.length ? total / expenses.length : 0;

  const byCategory = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});

  const pieData = Object.entries(byCategory).map(([name, value]) => ({ name, value }));

  // Daily trend (last 30 days of current month data)
  const byDay = expenses.reduce((acc, e) => {
    const day = e.date.split('-')[2];
    acc[day] = (acc[day] || 0) + e.amount;
    return acc;
  }, {});
  const trendData = Object.entries(byDay)
    .sort(([a], [b]) => parseInt(a) - parseInt(b))
    .map(([day, amount]) => ({ day: `${day}`, amount }));

  const topCat = pieData.sort((a, b) => b.value - a.value)[0];

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload?.length) {
      return (
        <div className="bg-card border border-border rounded-lg p-2 text-xs">
          <p className="text-white font-medium">{payload[0].name || payload[0].dataKey}</p>
          <p style={{ color: payload[0].color || '#6366f1' }}>{fmt(payload[0].value)}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-4">
      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total Spent', value: fmt(total), sub: monthLabel, Icon: TrendingUp, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
          { label: 'Transactions', value: expenses.length, sub: 'this month', Icon: Receipt, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
          { label: 'Avg per Expense', value: fmt(avg), sub: 'per transaction', Icon: Target, color: 'text-amber-400', bg: 'bg-amber-500/10' },
          { label: 'Top Category', value: topCat?.name || '—', sub: topCat ? fmt(topCat.value) : 'no data', Icon: TrendingDown, color: 'text-pink-400', bg: 'bg-pink-500/10' },
        ].map(({ label, value, sub, Icon, color, bg }) => (
          <div key={label} className="glass rounded-2xl p-4 flex items-start gap-3">
            <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center flex-shrink-0`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted">{label}</p>
              <p className="text-lg font-bold text-white truncate">{value}</p>
              <p className="text-xs text-muted truncate">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Category pie chart */}
        <div className="glass rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Spending by Category</h3>
          {pieData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-muted text-sm">No data yet</div>
          ) : (
            <div className="flex items-center gap-4">
              <ResponsiveContainer width={160} height={160}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={3} dataKey="value">
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={CAT_COLORS[entry.name] || '#6b7280'} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-2 flex-1 min-w-0">
                {pieData.map(({ name, value }) => (
                  <div key={name} className="flex items-center gap-2 min-w-0">
                    <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: CAT_COLORS[name] }} />
                    <span className="text-xs text-muted truncate flex-1">{name}</span>
                    <span className="text-xs text-white font-medium flex-shrink-0">{Math.round(value / total * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Daily trend */}
        <div className="glass rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Daily Spending Trend</h3>
          {trendData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-muted text-sm">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={170}>
              <BarChart data={trendData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${v}`} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="amount" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Monthly trend */}
      {summary.length > 1 && (
        <div className="glass rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Monthly Trend (Last 12 Months)</h3>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={[...summary].reverse()} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="total" stroke="#6366f1" strokeWidth={2} dot={{ fill: '#6366f1', r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
