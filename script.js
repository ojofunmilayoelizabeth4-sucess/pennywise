const STORAGE_KEY = "pennywise-transactions";

const form = document.querySelector("#transaction-form");
const descriptionInput = document.querySelector("#description");
const amountInput = document.querySelector("#amount");
const categoryInput = document.querySelector("#category");
const dateInput = document.querySelector("#date");
const transactionList = document.querySelector("#transaction-list");
const emptyState = document.querySelector("#empty-state");
const searchInput = document.querySelector("#search-input");
const filterButtons = document.querySelectorAll(".filter-tab");
const typeOptions = document.querySelectorAll(".type-option");

let transactions = loadTransactions();
let activeFilter = "all";

const today = new Date();
const localDate = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
  String(today.getDate()).padStart(2, "0")
].join("-");

dateInput.value = localDate;
dateInput.max = localDate;
document.querySelector("#today-label").textContent = new Intl.DateTimeFormat("en", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric"
}).format(today);

const currencyFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function formatMoney(value) {
  return currencyFormatter.format(value);
}

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    return saved.filter(item =>
      item &&
      typeof item.id === "string" &&
      typeof item.description === "string" &&
      Number.isFinite(item.amount) &&
      item.amount > 0 &&
      (item.type === "income" || item.type === "expense") &&
      typeof item.category === "string" &&
      typeof item.date === "string"
    );
  } catch {
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch {
    alert("Your browser could not save this transaction. Check your available storage.");
  }
}

function makeId() {
  return (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function updateSummary() {
  const income = transactions
    .filter(item => item.type === "income")
    .reduce((sum, item) => sum + item.amount, 0);
  const expenses = transactions
    .filter(item => item.type === "expense")
    .reduce((sum, item) => sum + item.amount, 0);

  document.querySelector("#income-amount").textContent = formatMoney(income);
  document.querySelector("#expense-amount").textContent = formatMoney(expenses);
  document.querySelector("#balance-amount").textContent = formatMoney(income - expenses);
  document.querySelector("#transaction-count").textContent = transactions.length;
}

function formatDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateString;
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(date);
}

const categorySymbols = {
  Salary: "₦", Business: "▣", Gift: "♡", Food: "⌂",
  Transport: "↗", Shopping: "◇", Bills: "▤", Health: "+",
  Education: "▱", Entertainment: "♫", Other: "✦"
};

function getVisibleTransactions() {
  const query = searchInput.value.trim().toLowerCase();

  return transactions
    .filter(item => activeFilter === "all" || item.type === activeFilter)
    .filter(item =>
      item.description.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query)
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

function createTransactionRow(transaction) {
  const row = document.createElement("article");
  row.className = "transaction-row";

  const icon = document.createElement("div");
  icon.className = `category-icon${transaction.type === "expense" ? " expense" : ""}`;
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = categorySymbols[transaction.category] || "✦";

  const info = document.createElement("div");
  info.className = "transaction-info";

  const name = document.createElement("div");
  name.className = "transaction-name";
  name.textContent = transaction.description;

  const meta = document.createElement("div");
  meta.className = "transaction-meta";
  meta.textContent = `${transaction.category} · ${formatDate(transaction.date)}`;

  info.append(name, meta);

  const right = document.createElement("div");
  right.className = "transaction-right";

  const amount = document.createElement("span");
  amount.className = `transaction-amount${transaction.type === "expense" ? " expense" : ""}`;
  amount.textContent = `${transaction.type === "income" ? "+" : "−"}${formatMoney(transaction.amount)}`;

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-transaction";
  deleteButton.type = "button";
  deleteButton.textContent = "×";
  deleteButton.setAttribute("aria-label", `Delete ${transaction.description}`);
  deleteButton.addEventListener("click", () => deleteTransaction(transaction.id));

  right.append(amount, deleteButton);
  row.append(icon, info, right);
  return row;
}

function renderTransactions() {
  transactionList.replaceChildren();
  const visible = getVisibleTransactions();

  visible.forEach(item => transactionList.append(createTransactionRow(item)));

  const hasResults = visible.length > 0;
  transactionList.hidden = !hasResults;
  emptyState.hidden = hasResults;

  const heading = emptyState.querySelector("h3");
  const message = emptyState.querySelector("p");

  if (transactions.length === 0) {
    heading.textContent = "No transactions yet";
    message.textContent = "Add your first income or expense to get started.";
  } else if (visible.length === 0) {
    heading.textContent = "No matching transactions";
    message.textContent = "Try another search or choose a different filter.";
  }

  filterButtons.forEach(button => {
    const selected = button.dataset.filter === activeFilter;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });

  updateSummary();
}

function addTransaction(transaction) {
  transactions.push(transaction);
  saveTransactions();
  renderTransactions();
}

function deleteTransaction(id) {
  transactions = transactions.filter(item => item.id !== id);
  saveTransactions();
  renderTransactions();
}

form.addEventListener("submit", event => {
  event.preventDefault();

  const description = descriptionInput.value.trim();
  const amount = Number(amountInput.value);
  const type = form.elements.type.value;
  const category = categoryInput.value;
  const date = dateInput.value;

  if (!description || !Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000_000 || !date || date > localDate) {
    alert("Please enter a valid description, amount and date (today or earlier).");
    return;
  }

  addTransaction({
    id: makeId(),
    description,
    amount: Math.round((amount + Number.EPSILON) * 100) / 100,
    type,
    category,
    date,
    createdAt: Date.now()
  });

  form.reset();
  dateInput.value = localDate;
  dateInput.max = localDate;
  document.querySelector('input[name="type"][value="income"]').checked = true;
  updateTypeStyles();
  descriptionInput.focus();
});

function updateTypeStyles() {
  typeOptions.forEach(option => {
    const radio = option.querySelector("input");
    option.classList.toggle("selected", radio.checked);
  });
  const selectedType = form.elements.type.value;
  const categoryOptions = {
    income: ["Salary", "Business", "Gift", "Other"],
    expense: ["Food", "Transport", "Shopping", "Bills", "Health", "Education", "Entertainment", "Other"]
  };
  const currentCategory = categoryInput.value;
  categoryInput.replaceChildren();
  categoryOptions[selectedType].forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categoryInput.append(option);
  });
  if (categoryOptions[selectedType].includes(currentCategory)) {
    categoryInput.value = currentCategory;
  }
}

typeOptions.forEach(option => {
  option.querySelector("input").addEventListener("change", updateTypeStyles);
});

filterButtons.forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    renderTransactions();
  });
});

searchInput.addEventListener("input", renderTransactions);

document.querySelector("#clear-all").addEventListener("click", () => {
  if (transactions.length === 0) return;
  const confirmed = window.confirm("Delete all transactions? This cannot be undone.");
  if (!confirmed) return;
  transactions = [];
  saveTransactions();
  renderTransactions();
});

updateTypeStyles();
renderTransactions();
