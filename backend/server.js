require('dotenv').config();
const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const { v4: uuidv4 } = require('uuid');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

// Database setup
const adapter = new FileSync(process.env.DB_PATH || path.join(__dirname, 'data.json'));
const db = low(adapter);
db.defaults({ expenses: [], budgets: [] }).write();

// Optional Claude client
let anthropic = null;
if (process.env.ANTHROPIC_API_KEY) {
  try {
    const Anthropic = require('@anthropic-ai/sdk');
    anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    console.log('✓ Claude AI enabled');
  } catch (e) {
    console.log('Claude AI not available, using rule-based fallback');
  }
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend/dist')));

// ── Helpers ──────────────────────────────────────────────────────────────────
const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Health', 'Bills', 'Other'];

const CATEGORY_KEYWORDS = {
  Food: ['food', 'lunch', 'dinner', 'breakfast', 'coffee', 'tea', 'snack', 'restaurant', 'cafe', 'pizza', 'burger', 'groceries', 'grocery', 'zomato', 'swiggy', 'eat', 'meal', 'dmart', 'bigbasket', 'vegetables', 'fruits'],
  Transport: ['uber', 'ola', 'taxi', 'cab', 'bus', 'metro', 'train', 'fuel', 'petrol', 'diesel', 'auto', 'rickshaw', 'flight', 'airline', 'travel'],
  Shopping: ['shopping', 'amazon', 'flipkart', 'clothes', 'shirt', 'shoes', 'dress', 'electronics', 'mobile', 'laptop', 'buy', 'purchase', 'myntra'],
  Entertainment: ['movie', 'cinema', 'netflix', 'spotify', 'game', 'entertainment', 'concert', 'show', 'theatre', 'hotstar', 'prime'],
  Health: ['doctor', 'medicine', 'pharmacy', 'hospital', 'gym', 'medical', 'clinic', 'health', 'medicine', 'vitamin'],
  Bills: ['bill', 'electricity', 'water', 'gas', 'internet', 'rent', 'emi', 'insurance', 'mobile recharge', 'recharge', 'subscription'],
};

function guessCategory(text) {
  const lower = text.toLowerCase();
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some(k => lower.includes(k))) return cat;
  }
  return 'Other';
}

function parseExpenseText(text) {
  // Extract amount — supports ₹500, Rs 500, 500 rs, $50, 500, etc.
  const amountMatch = text.match(/(?:₹|rs\.?\s*|inr\s*|\$\s*)?(\d+(?:\.\d{1,2})?)\s*(?:rs|inr|rupees?)?/i);
  const amount = amountMatch ? parseFloat(amountMatch[1]) : 0;

  // Extract date keywords
  let date = new Date().toISOString().split('T')[0];
  if (/yesterday/i.test(text)) {
    const d = new Date(); d.setDate(d.getDate() - 1);
    date = d.toISOString().split('T')[0];
  }

  // Clean description (remove amount)
  const desc = text
    .replace(/(?:₹|rs\.?\s*|inr\s*|\$\s*)?\d+(?:\.\d{1,2})?\s*(?:rs|inr|rupees?)?/gi, '')
    .replace(/\b(spent|paid|bought|purchased|on|for|yesterday|today|last|this)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || text.trim();

  const category = guessCategory(text);

  return { amount, category, description: desc.charAt(0).toUpperCase() + desc.slice(1), date };
}

function getMonthExpenses(month, year) {
  return db.get('expenses')
    .filter(e => {
      const d = new Date(e.date);
      return d.getMonth() + 1 === parseInt(month) && d.getFullYear() === parseInt(year);
    })
    .value();
}

function computeInsights(expenses) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});

  const sorted = Object.entries(byCategory).sort(([, a], [, b]) => b - a);
  const topCat = sorted[0];
  const insights = [];

  if (topCat) {
    const pct = Math.round(topCat[1] / total * 100);
    insights.push({
      title: `Top spend: ${topCat[0]}`,
      insight: `${topCat[0]} accounts for ${pct}% of your spending this month (₹${topCat[1].toFixed(0)}). ${pct > 40 ? 'Consider reviewing if this aligns with your priorities.' : 'This looks balanced.'}`
    });
  }

  const dailyAvg = total / new Date().getDate();
  const monthlyProjection = dailyAvg * 30;
  insights.push({
    title: 'Monthly projection',
    insight: `At your current rate of ₹${dailyAvg.toFixed(0)}/day, you will spend approximately ₹${monthlyProjection.toFixed(0)} this month.`
  });

  if (byCategory['Food']) {
    const foodPct = Math.round(byCategory['Food'] / total * 100);
    insights.push({
      title: 'Food spending',
      insight: `Food is ${foodPct}% of your budget. ${foodPct > 35 ? 'Try cooking at home more often to reduce this.' : 'Your food spending looks reasonable.'}`
    });
  }

  if (expenses.length > 0) {
    const avg = total / expenses.length;
    insights.push({
      title: 'Average transaction',
      insight: `Your average expense is ₹${avg.toFixed(0)} across ${expenses.length} transactions. Track smaller recurring costs — they add up quickly.`
    });
  }

  return insights;
}

// ── Routes ───────────────────────────────────────────────────────────────────

// Parse natural language expense
app.post('/api/parse', async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'text required' });

  // Use Claude if available, otherwise rule-based
  if (anthropic) {
    try {
      const today = new Date().toISOString().split('T')[0];
      const msg = await anthropic.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 300,
        system: `Parse expense from natural language. Today is ${today}.
Return ONLY valid JSON: { "amount": number, "category": "Food|Transport|Shopping|Entertainment|Health|Bills|Other", "description": "string", "date": "YYYY-MM-DD" }`,
        messages: [{ role: 'user', content: text }]
      });
      return res.json(JSON.parse(msg.content[0].text.trim()));
    } catch (err) {
      console.error('Claude parse failed, using fallback:', err.message);
    }
  }

  // Rule-based fallback
  res.json(parseExpenseText(text));
});

// Add expense
app.post('/api/expenses', (req, res) => {
  const { amount, category, description, date } = req.body;
  if (!amount || !category || !description) {
    return res.status(400).json({ error: 'amount, category, description required' });
  }
  const expense = {
    id: uuidv4(),
    amount: parseFloat(amount),
    category: CATEGORIES.includes(category) ? category : 'Other',
    description: description.trim(),
    date: date || new Date().toISOString().split('T')[0],
    createdAt: new Date().toISOString()
  };
  db.get('expenses').push(expense).write();
  io.emit('expense-added', expense);
  res.status(201).json(expense);
});

// Get expenses (with optional month/year filter)
app.get('/api/expenses', (req, res) => {
  const { month, year } = req.query;
  let expenses = db.get('expenses').value();
  if (month && year) expenses = getMonthExpenses(month, year);
  expenses = [...expenses].sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json(expenses);
});

// Delete expense
app.delete('/api/expenses/:id', (req, res) => {
  const { id } = req.params;
  db.get('expenses').remove({ id }).write();
  io.emit('expense-deleted', { id });
  res.json({ success: true });
});

// Monthly summary
app.get('/api/summary', (req, res) => {
  const expenses = db.get('expenses').value();
  const monthMap = {};
  expenses.forEach(e => {
    const key = e.date.substring(0, 7);
    if (!monthMap[key]) monthMap[key] = { month: key, total: 0, count: 0 };
    monthMap[key].total += e.amount;
    monthMap[key].count += 1;
  });
  const summary = Object.values(monthMap)
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 12);
  res.json(summary);
});

// Insights (Claude if available, otherwise computed)
app.get('/api/insights', async (req, res) => {
  const { month, year } = req.query;
  const now = new Date();
  const m = month || (now.getMonth() + 1);
  const y = year || now.getFullYear();
  const expenses = getMonthExpenses(m, y);

  if (expenses.length === 0) {
    return res.json({
      insights: [{ title: 'No data yet', insight: 'Add some expenses to get personalized insights about your spending habits!' }],
      total: 0,
      byCategory: {}
    });
  }

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});

  if (anthropic) {
    try {
      const msg = await anthropic.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 800,
        system: 'You are a smart personal finance advisor. Return ONLY a JSON array: [{"title":"4-6 words","insight":"1-2 sentences actionable advice"}]. No markdown.',
        messages: [{
          role: 'user',
          content: `Analyze: Total ₹${total.toFixed(0)}, By category: ${JSON.stringify(byCategory)}, ${expenses.length} transactions. Give 4 insights.`
        }]
      });
      const insights = JSON.parse(msg.content[0].text.trim().match(/\[[\s\S]*\]/)?.[0] || '[]');
      return res.json({ insights, total, byCategory });
    } catch (err) {
      console.error('Claude insights failed, using computed:', err.message);
    }
  }

  res.json({ insights: computeInsights(expenses), total, byCategory });
});

// Get/set budgets
app.get('/api/budgets', (req, res) => res.json(db.get('budgets').value()));

app.post('/api/budgets', (req, res) => {
  const { category, limit } = req.body;
  const existing = db.get('budgets').find({ category }).value();
  if (existing) {
    db.get('budgets').find({ category }).assign({ limit: parseFloat(limit) }).write();
  } else {
    db.get('budgets').push({ id: uuidv4(), category, limit: parseFloat(limit) }).write();
  }
  res.json(db.get('budgets').find({ category }).value());
});

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', ai: !!anthropic, time: new Date().toISOString() }));

// Serve frontend
app.get('*', (req, res) => {
  const indexPath = path.join(__dirname, '../frontend/dist/index.html');
  res.sendFile(indexPath, err => {
    if (err) res.json({ message: 'Expense Agent API running. Build the frontend first.' });
  });
});

io.on('connection', socket => {
  console.log('Client connected:', socket.id);
  socket.on('disconnect', () => console.log('Client disconnected:', socket.id));
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`\n🚀 Expense Agent → http://localhost:${PORT}`);
  console.log(`   AI parsing: ${anthropic ? 'Claude-powered' : 'Rule-based (no API key)'}`);
});
