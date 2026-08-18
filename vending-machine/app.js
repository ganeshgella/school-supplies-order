const DEFAULT_PRODUCTS = [
  { code: "A1", name: "Potato Chips", price: 1.5, stock: 5, icon: "🍟" },
  { code: "A2", name: "Pretzels", price: 1.25, stock: 5, icon: "🥨" },
  { code: "A3", name: "Chocolate Bar", price: 1.75, stock: 5, icon: "🍫" },
  { code: "A4", name: "Gummy Bears", price: 1.5, stock: 5, icon: "🐻" },
  { code: "B1", name: "Cola", price: 2.0, stock: 5, icon: "🥤" },
  { code: "B2", name: "Water", price: 1.5, stock: 5, icon: "💧" },
  { code: "B3", name: "Orange Juice", price: 2.25, stock: 5, icon: "🧃" },
  { code: "B4", name: "Iced Tea", price: 2.0, stock: 5, icon: "🧋" },
  { code: "C1", name: "Granola Bar", price: 1.75, stock: 5, icon: "🍫" },
  { code: "C2", name: "Apple", price: 1.0, stock: 5, icon: "🍎" },
  { code: "C3", name: "Sandwich", price: 3.5, stock: 5, icon: "🥪" },
  { code: "C4", name: "Donut", price: 2.5, stock: 5, icon: "🍩" },
];

const STORAGE_KEY = "vending-machine-state";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { products: DEFAULT_PRODUCTS };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.products)) return { products: DEFAULT_PRODUCTS };
    return parsed;
  } catch {
    return { products: DEFAULT_PRODUCTS };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ products }));
}

let { products } = loadState();
let balance = 0;
let enteredCode = "";
let selectedCode = null;

const displayEl = document.getElementById("display");
const balanceEl = document.getElementById("balance");
const productsEl = document.getElementById("products");
const keypadEl = document.getElementById("keypad");
const keypadEntryEl = document.getElementById("keypadEntry");
const trayEl = document.getElementById("tray");

const money = (n) => `$${n.toFixed(2)}`;

function setDisplay(text) {
  displayEl.textContent = text;
}

function findProduct(code) {
  return products.find((p) => p.code === code);
}

function renderBalance() {
  balanceEl.textContent = money(balance);
}

function renderProducts() {
  productsEl.innerHTML = "";
  for (const p of products) {
    const el = document.createElement("div");
    el.className = "product" + (p.stock <= 0 ? " sold-out" : "");
    if (p.code === selectedCode) el.classList.add("selected");
    el.innerHTML = `
      <div class="slot-code">${p.code}</div>
      <div class="icon">${p.icon}</div>
      <div class="name">${p.name}</div>
      <div class="price">${money(p.price)}</div>
      <div class="stock">${p.stock > 0 ? p.stock + " left" : "SOLD OUT"}</div>
    `;
    el.addEventListener("click", () => selectCode(p.code));
    productsEl.appendChild(el);
  }
}

function renderKeypad() {
  keypadEl.innerHTML = "";
  const keys = ["A", "B", "C", "D", "1", "2", "3", "4", "CLR"];
  for (const key of keys) {
    const btn = document.createElement("button");
    btn.className = "key-btn";
    btn.textContent = key;
    btn.addEventListener("click", () => onKeyPress(key));
    keypadEl.appendChild(btn);
  }
}

function onKeyPress(key) {
  if (key === "CLR") {
    enteredCode = "";
  } else if (/[A-D]/.test(key)) {
    enteredCode = key;
  } else if (/[0-9]/.test(key) && enteredCode.length === 1) {
    enteredCode += key;
  }
  keypadEntryEl.textContent = enteredCode || " ";
  selectCode(enteredCode || null);
}

function selectCode(code) {
  selectedCode = code;
  enteredCode = code || "";
  keypadEntryEl.textContent = enteredCode || " ";
  renderProducts();
  const p = code ? findProduct(code) : null;
  if (!code) {
    setDisplay(balance > 0 ? `BALANCE ${money(balance)}` : "INSERT COINS");
  } else if (!p) {
    setDisplay("INVALID SLOT");
  } else if (p.stock <= 0) {
    setDisplay(`${p.code} SOLD OUT`);
  } else {
    setDisplay(`${p.code} ${p.name} ${money(p.price)}`);
  }
}

function insertCoin(value) {
  balance += value;
  renderBalance();
  setDisplay(`BALANCE ${money(balance)}`);
}

function dispense(product) {
  const item = document.createElement("div");
  item.className = "dropped-item";
  item.textContent = product.icon;
  trayEl.appendChild(item);
  setTimeout(() => item.remove(), 4000);
}

function purchase() {
  const code = selectedCode;
  if (!code) {
    setDisplay("SELECT A SLOT");
    return;
  }
  const product = findProduct(code);
  if (!product) {
    setDisplay("INVALID SLOT");
    return;
  }
  if (product.stock <= 0) {
    setDisplay(`${product.code} SOLD OUT`);
    return;
  }
  if (balance < product.price) {
    const remaining = product.price - balance;
    setDisplay(`INSERT ${money(remaining)} MORE`);
    return;
  }

  const change = balance - product.price;
  product.stock -= 1;
  balance = 0;
  saveState();
  renderBalance();
  renderProducts();
  dispense(product);

  setDisplay(
    change > 0
      ? `ENJOY! CHANGE: ${money(change)}`
      : "ENJOY YOUR SNACK!"
  );

  selectedCode = null;
  enteredCode = "";
  keypadEntryEl.textContent = " ";

  setTimeout(() => {
    if (balance === 0) setDisplay("INSERT COINS");
  }, 3000);
}

function returnCoins() {
  if (balance <= 0) return;
  setDisplay(`COIN RETURN: ${money(balance)}`);
  balance = 0;
  renderBalance();
  setTimeout(() => setDisplay("INSERT COINS"), 2000);
}

document.querySelectorAll(".coin-btn").forEach((btn) => {
  btn.addEventListener("click", () => insertCoin(parseFloat(btn.dataset.value)));
});

document.getElementById("selectBtn").addEventListener("click", purchase);
document.getElementById("returnBtn").addEventListener("click", returnCoins);

renderKeypad();
renderProducts();
renderBalance();
setDisplay("INSERT COINS");
