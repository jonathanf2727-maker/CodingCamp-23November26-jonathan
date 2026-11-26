/**
 * Expense & Budget Visualizer
 * Vanilla JS — no frameworks
 */

// ─── Constants ──────────────────────────────────────────────────────────────

const STORAGE_KEY = 'expense_visualizer_transactions';

const CATEGORY_CONFIG = {
  Food:      { emoji: '🍔', color: '#f97316' },
  Transport: { emoji: '🚌', color: '#3b82f6' },
  Fun:       { emoji: '🎉', color: '#a855f7' },
};

// ─── State ───────────────────────────────────────────────────────────────────

let transactions = loadFromStorage();
let chartInstance = null;

// ─── DOM References ──────────────────────────────────────────────────────────

const form            = document.getElementById('expenseForm');
const itemNameInput   = document.getElementById('itemName');
const amountInput     = document.getElementById('amount');
const categorySelect  = document.getElementById('category');
const totalBalanceEl  = document.getElementById('totalBalance');
const transactionList = document.getElementById('transactionList');
const transactionCount= document.getElementById('transactionCount');
const emptyState      = document.getElementById('emptyState');
const chartWrapper    = document.getElementById('chartWrapper');
const chartEmptyState = document.getElementById('chartEmptyState');
const chartLegend     = document.getElementById('chartLegend');

// Error elements
const nameError     = document.getElementById('nameError');
const amountError   = document.getElementById('amountError');
const categoryError = document.getElementById('categoryError');

// ─── Storage ─────────────────────────────────────────────────────────────────

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

// ─── Validation ──────────────────────────────────────────────────────────────

function validateField(input, errorEl, condition) {
  if (condition) {
    input.classList.remove('invalid');
    errorEl.classList.remove('visible');
    return true;
  } else {
    input.classList.add('invalid');
    errorEl.classList.add('visible');
    return false;
  }
}

function validateForm() {
  const nameOk     = validateField(itemNameInput,  nameError,     itemNameInput.value.trim() !== '');
  const amountOk   = validateField(amountInput,    amountError,   parseFloat(amountInput.value) > 0);
  const categoryOk = validateField(categorySelect, categoryError, categorySelect.value !== '');
  return nameOk && amountOk && categoryOk;
}

// Clear a field's error on user input
[itemNameInput, amountInput, categorySelect].forEach(el => {
  el.addEventListener('input', () => {
    el.classList.remove('invalid');
    const errorId = el.id.replace('itemName', 'name').replace('amount', 'amount').replace('category', 'category') + 'Error';
    const err = document.getElementById(
      el === itemNameInput  ? 'nameError' :
      el === amountInput    ? 'amountError' :
                              'categoryError'
    );
    if (err) err.classList.remove('visible');
  });
});

// ─── Add Transaction ─────────────────────────────────────────────────────────

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!validateForm()) return;

  const transaction = {
    id:       Date.now(),
    name:     itemNameInput.value.trim(),
    amount:   parseFloat(parseFloat(amountInput.value).toFixed(2)),
    category: categorySelect.value,
  };

  transactions.unshift(transaction); // newest first
  saveToStorage();
  renderAll();

  // Reset form
  form.reset();
  itemNameInput.focus();
});

// ─── Delete Transaction ───────────────────────────────────────────────────────

function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  saveToStorage();
  renderAll();
}

// ─── Render: Transaction List ────────────────────────────────────────────────

function renderList() {
  transactionList.innerHTML = '';

  if (transactions.length === 0) {
    emptyState.classList.add('visible');
    transactionCount.textContent = '0 items';
    return;
  }

  emptyState.classList.remove('visible');
  transactionCount.textContent = `${transactions.length} item${transactions.length !== 1 ? 's' : ''}`;

  transactions.forEach(t => {
    const cfg = CATEGORY_CONFIG[t.category] || {};
    const li  = document.createElement('li');
    li.className = 'transaction-item';
    li.dataset.id = t.id;

    li.innerHTML = `
      <span class="category-dot ${t.category.toLowerCase()}" title="${t.category}"></span>
      <div class="item-info">
        <div class="item-name">${escapeHtml(t.name)}</div>
        <div class="item-category">${cfg.emoji ?? ''} ${t.category}</div>
      </div>
      <span class="item-amount">$${t.amount.toFixed(2)}</span>
      <button class="btn-delete" aria-label="Delete ${escapeHtml(t.name)}" title="Delete">✕</button>
    `;

    li.querySelector('.btn-delete').addEventListener('click', () => deleteTransaction(t.id));
    transactionList.appendChild(li);
  });
}

// ─── Render: Total Balance ────────────────────────────────────────────────────

function renderBalance() {
  const total = transactions.reduce((sum, t) => sum + t.amount, 0);
  totalBalanceEl.textContent = `$${total.toFixed(2)}`;
}

// ─── Render: Pie Chart ────────────────────────────────────────────────────────

function getCategoryTotals() {
  const totals = {};
  transactions.forEach(t => {
    totals[t.category] = (totals[t.category] || 0) + t.amount;
  });
  return totals;
}

function renderChart() {
  const totals = getCategoryTotals();
  const categories = Object.keys(totals);

  if (categories.length === 0) {
    chartWrapper.classList.remove('visible');
    chartEmptyState.classList.remove('hidden');
    chartLegend.innerHTML = '';
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    return;
  }

  chartWrapper.classList.add('visible');
  chartEmptyState.classList.add('hidden');

  const labels  = categories;
  const data    = categories.map(c => totals[c]);
  const colors  = categories.map(c => CATEGORY_CONFIG[c]?.color ?? '#94a3b8');
  const total   = data.reduce((s, v) => s + v, 0);

  if (chartInstance) {
    // Update existing chart in-place (no flicker)
    chartInstance.data.labels          = labels;
    chartInstance.data.datasets[0].data   = data;
    chartInstance.data.datasets[0].backgroundColor = colors;
    chartInstance.update('active');
  } else {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    chartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderColor: '#ffffff',
          borderWidth: 3,
          hoverOffset: 10,
        }],
      },
      options: {
        cutout: '62%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const val = ctx.parsed;
                const pct = ((val / total) * 100).toFixed(1);
                return ` $${val.toFixed(2)} (${pct}%)`;
              },
            },
          },
        },
        animation: { duration: 400 },
      },
    });
  }

  // Custom legend
  chartLegend.innerHTML = '';
  categories.forEach(cat => {
    const val = totals[cat];
    const pct = ((val / total) * 100).toFixed(1);
    const cfg = CATEGORY_CONFIG[cat] || {};
    const li  = document.createElement('li');
    li.className = 'legend-item';
    li.innerHTML = `
      <span class="legend-swatch" style="background:${cfg.color ?? '#94a3b8'}"></span>
      <span class="legend-label">${cfg.emoji ?? ''} ${cat}</span>
      <span class="legend-pct">${pct}%</span>
      <span class="legend-value">$${val.toFixed(2)}</span>
    `;
    chartLegend.appendChild(li);
  });
}

// ─── Render: All ─────────────────────────────────────────────────────────────

function renderAll() {
  renderList();
  renderBalance();
  renderChart();
}

// ─── Utility ─────────────────────────────────────────────────────────────────

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ─── Init ─────────────────────────────────────────────────────────────────────

renderAll();
