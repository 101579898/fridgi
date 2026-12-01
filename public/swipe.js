/* Swipe a food row to the right to delete it (AR list and My Fridge), with Undo.
   Loaded after the main script; uses its Store, $, esc and openARList. */
(function () {
  "use strict";

  // Demo mode: put a deleted item back. (The Firebase module replaces this on the live site.)
  Store.restore = function (item) {
    if (!this.s.items.some((i) => i.id === item.id)) this.s.items.push(item);
    this.log(`put the <b>${esc(item.name)}</b> back`);
    this.save();
  };

  let bar = null, barTimer = 0;
  function offerUndo(item) {
    if (bar) bar.remove();
    clearTimeout(barTimer);
    bar = document.createElement("div");
    bar.className = "undobar";
    bar.setAttribute("role", "status");
    bar.innerHTML = `<span>Deleted ${esc(item.name)}</span><button type="button">Undo</button>`;
    const mine = bar;
    mine.querySelector("button").addEventListener("click", () => { mine.remove(); Store.restore(item); });
    document.getElementById("phone").appendChild(mine);
    barTimer = setTimeout(() => mine.remove(), 6000);
  }
  function remove(id) {
    const item = Store.s.items.find((i) => i.id === id);
    if (!item) return;
    const copy = { ...item };
    Store.toss(id);
    offerUndo(copy);
  }

  let drag = null, swallowClick = false;
  const settle = (row) => {
    row.style.transition = "transform .2s ease";
    row.style.transform = "";
    setTimeout(() => { row.classList.remove("swiping", "armed"); row.style.transition = ""; }, 210);
  };
  document.addEventListener("pointerdown", (e) => {
    swallowClick = false;
    const row = e.target.closest(".irow[data-open]");
    if (!row || !e.isPrimary || e.button > 0) return;
    drag = { row, x: e.clientX, y: e.clientY, dx: 0, on: false, pid: e.pointerId };
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; } // scrolling
      if (dx < 10 || dx < Math.abs(dy) * 1.4) return;
      drag.on = true;
      drag.row.classList.add("swiping");
      try { drag.row.setPointerCapture(drag.pid); } catch (err) {}
    }
    drag.dx = Math.max(0, dx);
    drag.row.style.transform = `translateX(${drag.dx}px)`;
    drag.row.classList.toggle("armed", drag.dx > threshold(drag.row));
  });
  const threshold = (row) => Math.min(130, row.offsetWidth * 0.4);
  function end(e, cancelled) {
    if (!drag || e.pointerId !== drag.pid) return;
    const { row, dx, on } = drag;
    drag = null;
    if (!on) return;
    swallowClick = true; // a swipe must not also open the item
    if (!cancelled && dx > threshold(row)) {
      row.style.transition = "transform .18s ease";
      row.style.transform = "translateX(110%)";
      setTimeout(() => remove(row.dataset.open), 180);
    } else settle(row);
  }
  document.addEventListener("pointerup", (e) => end(e, false));
  document.addEventListener("pointercancel", (e) => end(e, true));
  window.addEventListener("click", (e) => {
    if (swallowClick && e.target.closest(".irow")) { e.stopPropagation(); e.preventDefault(); }
    swallowClick = false;
  }, true);

  // Keep the AR list up to date while it is open.
  Store.subs.push(() => {
    const sheet = document.getElementById("sheet");
    if (sheet.classList.contains("on") && sheet.querySelector("[data-arlist]")) {
      const top = sheet.scrollTop;
      openARList();
      sheet.scrollTop = top;
    }
  });
})();
