(() => {
  const $ = selector => document.querySelector(selector);
  const fmt = new Intl.DateTimeFormat("ja-JP", {year:"numeric", month:"long", day:"numeric", weekday:"short"});
  const today = () => localDateValue(new Date());
  const calendar = $("#picker");
  const list = $("#picker-options");
  const days = $("#picker-days");
  const prev = $("#picker-prev");
  const todayButton = $("#picker-today");
  let active = null;
  let panel;
  let month;
  let hoverOnly = false;
  let timer;
  let anchorX;

  function field(input) {
    return input.closest("label") || input;
  }

  function position() {
    if (!active) return;
    const rect = field(active).getBoundingClientRect();
    if (!rect.height || rect.bottom < 0 || rect.top > innerHeight) return close();
    if (panel === list) list.style.width = `${Math.min(rect.width, innerWidth - 16)}px`;
    const below = innerHeight - rect.bottom;
    const height = panel === list ? Math.min(list.scrollHeight, 296) : panel.scrollHeight;
    const above = below < height + 18 && rect.top > below;
    const space = (above ? rect.top : below) - 14;
    const touch = matchMedia("(pointer: coarse)").matches;
    const limit = touch ? innerHeight - 16 : space;
    panel.style.maxHeight = `${panel === list ? Math.min(296, limit) : limit}px`;
    const top = above ? rect.top - panel.offsetHeight - 6 : rect.bottom + 6;
    const left = panel === list ? rect.left : Math.max(rect.left, anchorX - panel.offsetWidth / 2);
    panel.style.top = `${Math.max(8, Math.min(top, innerHeight - panel.offsetHeight - 8))}px`;
    panel.style.left = `${Math.max(8, Math.min(left, innerWidth - panel.offsetWidth - 8))}px`;
  }

  function close(restoreFocus = false) {
    clearTimeout(timer);
    if (!active) return;
    observer.disconnect();
    if (restoreFocus) active.focus({preventScroll:true});
    active.setAttribute("aria-expanded", "false");
    active.removeAttribute("aria-activedescendant");
    active = null;
    panel.hidden = true;
  }

  function choose(value) {
    const input = active;
    close(true);
    if (value === input.value) return;
    input.value = value;
    input.dispatchEvent(new Event("input", {bubbles:true}));
    input.dispatchEvent(new Event("change", {bubbles:true}));
  }

  // 口座・対象月は同期や絞り込みで変わるため、常に元の select から取得する。
  const observer = new MutationObserver(drawOptions);
  let highlightIndex;

  function highlight(index) {
    const option = list.children[index];
    if (!option) return;
    list.children[highlightIndex]?.classList.remove("highlight");
    highlightIndex = index;
    option.classList.add("highlight");
    active.setAttribute("aria-activedescendant", option.id);
    if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
    if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
    }
  }

  function drawOptions() {
    const items = Array.from(active.options, option => {
      const item = document.createElement("div");
      item.id = "picker-option-" + option.index;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", option.selected);
      item.dataset.value = option.value;
      item.textContent = option.label;
      return item;
    });
    list.replaceChildren(...items);
    position();
    if (active) highlight(Math.max(0, active.selectedIndex));
  }

  list.onclick = e => {
    const item = e.target.closest('[role="option"]');
    if (item) choose(item.dataset.value);
  };

  function navigateOptions(e) {
    const key = e.key;
    if (!["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(key)) return;
    e.preventDefault();
    const input = e.currentTarget;
    const confirm = key === "Enter" || key === " ";
    if (confirm && active === input && list.children[highlightIndex]) {
      choose(list.children[highlightIndex].dataset.value);
      return;
    }
    open(input);
    const last = list.children.length - 1;
    if (key === "Home") highlight(0);
    if (key === "End") highlight(last);
    if (key === "ArrowDown") highlight(Math.min(last, highlightIndex + 1));
    if (key === "ArrowUp") highlight(Math.max(0, highlightIndex - 1));
  }

  function draw(focusValue) {
    const year = month.getFullYear(), m = month.getMonth();
    const now = today();
    $("#picker-month").textContent = `${year}年 ${m + 1}月`;
    days.replaceChildren();
    const last = new Date(year, m + 1, 0).getDate();
    for (let day = 1; day <= last; day++) {
      const date = new Date(year, m, day);
      const value = localDateValue(date);
      const holiday = JAPAN_HOLIDAYS[value];
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.dataset.date = value;
      button.textContent = day;
      button.setAttribute("aria-label", fmt.format(date) + (holiday ? " " + holiday : ""));
      button.setAttribute("aria-pressed", value === active.value);
      if (day === 1) button.style.gridColumnStart = date.getDay() + 1;
      if (value === now) button.setAttribute("aria-current", "date");
      if (holiday) button.title = holiday;
      if (holiday || date.getDay() === 0) button.className = "sun";
      else if (date.getDay() === 6) button.className = "sat";
      days.append(button);
    }
    const target = days.querySelector(`[data-date="${focusValue || active.value}"]`) || days.firstElementChild;
    target.tabIndex = 0;
    if (focusValue) target.focus();
  }

  function open(input, hover = false, x = 0) {
    clearTimeout(timer);
    if (input === active) {
      if (!hover) hoverOnly = false;
      return;
    }
    close();
    active = input;
    panel = input instanceof HTMLSelectElement ? list : calendar;
    anchorX = x;
    hoverOnly = hover;
    input.setAttribute("aria-expanded", "true");
    panel.hidden = false;
    panel.scrollTop = 0;
    if (panel === list) {
      list.setAttribute("aria-label", input.getAttribute("aria-label") || input.labels[0].firstChild.textContent.trim());
      drawOptions();
      observer.observe(input, {childList:true, subtree:true});
    } else {
      month = new Date((input.value || today()) + "T00:00:00");
      month.setDate(1);
      draw();
      position();
    }
  }

  prev.onclick = () => { month.setMonth(month.getMonth() - 1); draw(); };
  $("#picker-next").onclick = () => { month.setMonth(month.getMonth() + 1); draw(); };
  todayButton.onclick = () => choose(today());
  $("#picker-cancel").onclick = () => close(true);
  days.onclick = e => {
    if (e.target.dataset.date) choose(e.target.dataset.date);
  };
  days.onkeydown = e => {
    const step = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7}[e.key];
    if (!step) return;
    e.preventDefault();
    month = new Date(e.target.dataset.date + "T00:00:00");
    month.setDate(month.getDate() + step);
    const next = localDateValue(month);
    month.setDate(1);
    draw(next);
  };

  // 選択欄とパネルのすき間を通ってもすぐに閉じない。
  function leave() {
    clearTimeout(timer);
    if (hoverOnly) timer = setTimeout(close, 240);
  }
  for (const popup of [calendar, list]) {
    popup.onpointerenter = () => clearTimeout(timer);
    popup.onpointerleave = leave;
    popup.onpointerdown = () => { hoverOnly = false; };
  }
  document.querySelectorAll('input[type="date"], select').forEach(input => {
    const label = field(input);
    const isSelect = input instanceof HTMLSelectElement;
    // ブラウザ標準の選択パネルとの二重表示を防ぐ。
    if (isSelect) {
      input.onmousedown = e => { if (e.button === 0) e.preventDefault(); };
      input.addEventListener("change", () => { if (active === input) close(); });
    } else {
      input.readOnly = true;
    }
    input.setAttribute("aria-haspopup", isSelect ? "listbox" : "dialog");
    input.setAttribute("aria-controls", isSelect ? list.id : calendar.id);
    input.setAttribute("aria-expanded", "false");
    // パネルを閉じた直後、下にある欄で自動的に開き直さない。
    label.onpointermove = e => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(timer);
      if (active !== input) timer = setTimeout(() => open(input, true, e.clientX), 130);
    };
    label.onpointerleave = leave;
    label.onclick = e => {
      e.preventDefault();
      open(input, false, e.clientX);
      input.focus({preventScroll:true});
    };
    input.onfocus = () => {
      if (input !== active && input.matches(":focus-visible")) open(input);
    };
    input.onkeydown = isSelect ? navigateOptions : e => {
      if (!["Enter", " ", "ArrowDown"].includes(e.key)) return;
      e.preventDefault();
      open(input);
      days.querySelector('[tabindex="0"]').focus();
    };
  });

  function dismissOutside(e) {
    if (active && !field(active).contains(e.target) && !panel.contains(e.target)) close();
  }
  document.addEventListener("pointerdown", dismissOutside);
  document.addEventListener("focusin", dismissOutside);
  document.addEventListener("keydown", e => {
    if (active && e.key === "Escape") {
      e.preventDefault();
      close(!hoverOnly);
    }
  });
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position);
  $("#edit-modal .modal").addEventListener("scroll", position);
})();
