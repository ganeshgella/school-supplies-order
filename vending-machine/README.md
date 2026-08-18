# Vending Machine

A browser-based vending machine simulator. Insert coins, pick a slot (e.g.
`A1`), and select to dispense — the machine tracks balance, stock, and
returns change automatically.

## Run it

Open `index.html` directly in a browser, or serve the folder:

```
cd vending-machine
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## How it works

- Click a product tile, or use the keypad (letter + number, e.g. `A` then
  `1`) to select a slot.
- Insert coins/bills with the coin buttons to build up balance.
- Press **SELECT** to purchase: if balance covers the price and the item is
  in stock, it drops into the tray, stock decrements, and any leftover
  balance is shown as change.
- **RETURN COINS** refunds the current balance.
- Stock levels persist in `localStorage` across page reloads.

## Files

```
index.html   Markup: display, product grid, coin/keypad controls, tray
style.css    Vending-machine cabinet styling
app.js       Product data, purchase logic, state persistence
```
