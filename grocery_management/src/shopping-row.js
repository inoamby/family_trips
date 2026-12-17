function toSafeViewTransitionName(rawId) {
  return "item-" + String(rawId || "").replace(/[^a-zA-Z0-9_-]/g, "_");
}

export function createShoppingRow(item, { onCheck, onStep, onEdit, onDelete }) {
  const rootEl = document.createElement("div");
  rootEl.dataset.id = item.id;
  rootEl.className = "shopping-row";
  rootEl.style.viewTransitionName = toSafeViewTransitionName(item.id);

  // 1. Checkbox (Rightmost in RTL)
  const checkboxWrap = document.createElement("label");
  checkboxWrap.className = "checkbox-touch-box";
  const checkboxEl = document.createElement("input");
  checkboxEl.type = "checkbox";
  checkboxEl.className = "row-checkbox";
  checkboxEl.setAttribute("aria-label", "סמן פריט כנקנה");
  checkboxEl.addEventListener("change", () => {
    onCheck(item.id, checkboxEl.checked);
  });
  checkboxWrap.appendChild(checkboxEl);

  // 2. Quantity Stepper (+ on right, value in center, - on left)
  const qtyGroupEl = document.createElement("div");
  qtyGroupEl.className = "row-qty-stepper";

  const plusBtn = document.createElement("button");
  plusBtn.type = "button";
  plusBtn.textContent = "+";
  plusBtn.setAttribute("aria-label", "הגדל כמות");
  plusBtn.className = "row-qty-btn row-qty-plus";
  plusBtn.addEventListener("click", () => onStep(item.id, 1));

  const qtyValueEl = document.createElement("span");
  qtyValueEl.className = "row-qty-val tabular-nums";

  const minusBtn = document.createElement("button");
  minusBtn.type = "button";
  minusBtn.textContent = "−";
  minusBtn.setAttribute("aria-label", "הקטן כמות");
  minusBtn.className = "row-qty-btn row-qty-minus";
  minusBtn.addEventListener("click", () => onStep(item.id, -1));

  qtyGroupEl.append(plusBtn, qtyValueEl, minusBtn);

  // 3 & 4. Item Name + Note
  const textWrapEl = document.createElement("div");
  textWrapEl.className = "row-text-wrap";

  const nameEl = document.createElement("span");
  nameEl.className = "row-item-name";

  const noteEl = document.createElement("span");
  noteEl.className = "row-item-note hidden";

  textWrapEl.append(nameEl, noteEl);

  // 5. Edit & Delete Buttons (Leftmost in RTL)
  const actionsEl = document.createElement("div");
  actionsEl.className = "row-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.setAttribute("aria-label", "ערוך שורה");
  editBtn.className = "icon-action-btn icon-action-edit";
  editBtn.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
    </svg>`;
  editBtn.addEventListener("click", () => onEdit(item.id));

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.setAttribute("aria-label", "מחק שורה");
  deleteBtn.className = "icon-action-btn icon-action-delete";
  deleteBtn.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
    </svg>`;
  deleteBtn.addEventListener("click", () => onDelete(item.id));

  actionsEl.append(editBtn, deleteBtn);

  rootEl.append(checkboxWrap, qtyGroupEl, textWrapEl, actionsEl);
  return { rootEl, checkboxEl, qtyValueEl, nameEl, noteEl };
}

export function applyRowVisualState(entry, item) {
  const isChecked = Boolean(item.checked);
  entry.checkboxEl.checked = isChecked;
  entry.rootEl.dataset.checked = isChecked ? "true" : "false";
  entry.nameEl.textContent = item.name;

  if (item.quantity && item.quantity.trim() !== "") {
    entry.qtyValueEl.textContent = item.quantity;
    entry.qtyValueEl.classList.remove("is-empty");
  } else {
    entry.qtyValueEl.textContent = "—";
    entry.qtyValueEl.classList.add("is-empty");
  }

  if (item.note && item.note.trim() !== "") {
    entry.noteEl.textContent = item.note;
    entry.noteEl.classList.remove("hidden");
  } else {
    entry.noteEl.textContent = "";
    entry.noteEl.classList.add("hidden");
  }
}
