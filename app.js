(() => {
  "use strict";

  const STORAGE_KEY = "budgeteer_app_state_v1";
  const DONUT_RADIUS = 68;
  const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

  const VIEW_META = {
    dashboard: {
      title: "Overview",
      subtitle: "Your paycheck. Your priorities. Your peace of mind.",
    },
    "split-rules": {
      title: "Auto-Split Rules",
      subtitle: "Configure how every paycheck splits automatically before spending starts.",
    },
    bills: {
      title: "Fixed Bills",
      subtitle: "Essential obligations protected inside your Fixed Expenses vault.",
    },
    goals: {
      title: "Savings & Perks",
      subtitle: "Automated safety nets, goal vaults, and zero-fee milestone rewards.",
    },
    employer: {
      title: "Employer HR Portal",
      subtitle: "Manage your company’s $3/employee/month B2B2C payroll benefit.",
    },
  };

  const DEFAULT_STATE = {
    activeView: "dashboard",
    paycheck: 950,
    frequency: "weekly",
    periodsPerYear: 52,
    employerSponsored: true,
    allocations: { fixed: 50, savings: 20, spending: 30 },
    balances: {
      fixed: 1245.0,
      savings: 1180.0,
      spending: 415.0,
    },
    paydayStreak: 3,
    bills: [
      { id: "b1", name: "Apartment Rent", amount: 720, due: "1st of month", paid: false },
      { id: "b2", name: "Weekly Groceries", amount: 135, due: "Every Sunday", paid: false },
      { id: "b3", name: "Electric & Water", amount: 78, due: "12th of month", paid: false },
      { id: "b4", name: "Phone & Transit Pass", amount: 52, due: "18th of month", paid: true },
    ],
    goals: [
      { id: "g1", title: "3-Month Emergency Safety Net", saved: 820, target: 1500 },
      { id: "g2", title: "Car Maintenance & Tires", saved: 240, target: 500 },
      { id: "g3", title: "Holiday Travel Fund", saved: 120, target: 400 },
    ],
    activity: [
      {
        id: "a1",
        type: "paycheck",
        title: "Payroll Auto-Split Deposited",
        meta: "Weekly Deposit • $475 Fixed / $190 Savings / $285 Spending",
        amount: 950,
        sign: "+",
      },
      {
        id: "a2",
        type: "bill",
        title: "Phone & Transit Pass",
        meta: "Paid from Fixed Expenses Vault",
        amount: 52,
        sign: "-",
      },
      {
        id: "a3",
        type: "spending",
        title: "Harbor Coffee & Lunch",
        meta: "Spending Money Card • Essentials untouched",
        amount: 18.5,
        sign: "-",
      },
      {
        id: "a4",
        type: "reward",
        title: "Early Adopter Crypto Boost",
        meta: "First 10,000 Users Milestone • $0 fee",
        amount: 10,
        sign: "+",
      },
    ],
    employer: {
      companyName: "Harbor Grill & Co.",
      seats: 42,
      roster: [
        { name: "Maya Santos", role: "Lead Server • Weekly Split", status: "Active ($0/mo)" },
        { name: "Carlos Vega", role: "Line Cook • Weekly Split", status: "Active ($0/mo)" },
        { name: "Elena Brooks", role: "Shift Supervisor • Bi-Weekly", status: "Active ($0/mo)" },
        { name: "Devon Patel", role: "Host & Support • Weekly Split", status: "Active ($0/mo)" },
      ],
    },
  };

  let appState = loadState();
  // Draft state for Auto-Split Rules editor before clicking Save
  let draftRules = cloneSafe({
    paycheck: appState.paycheck,
    frequency: appState.frequency,
    periodsPerYear: appState.periodsPerYear,
    employerSponsored: appState.employerSponsored,
    allocations: appState.allocations,
  });

  function cloneSafe(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneSafe(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.balances || !parsed.allocations) {
        return cloneSafe(DEFAULT_STATE);
      }
      return parsed;
    } catch {
      return cloneSafe(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch {
      // Ignore storage errors gracefully
    }
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function formatMoney(amount, decimals = 2) {
    const safe = Number.isFinite(amount) ? amount : 0;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(safe);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  let toastTimer = null;
  function showToast(message, isWarn = false) {
    const banner = document.getElementById("toastBanner");
    if (!banner) return;
    banner.textContent = message;
    banner.className = isWarn ? "toast-banner warn" : "toast-banner";
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      banner.classList.add("hidden");
    }, 4500);
  }

  // =====================================
  // View Switching & Navigation
  // =====================================
  function switchView(viewId) {
    if (!VIEW_META[viewId]) viewId = "dashboard";
    appState.activeView = viewId;
    saveState();

    document.querySelectorAll(".app-view").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${viewId}`);
    });
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewId);
    });

    const pageTitle = document.getElementById("pageTitle");
    const pageSubtitle = document.getElementById("pageSubtitle");
    if (pageTitle) pageTitle.textContent = VIEW_META[viewId].title;
    if (pageSubtitle) pageSubtitle.textContent = VIEW_META[viewId].subtitle;

    const sidebar = document.getElementById("sidebar");
    const mobileBtn = document.getElementById("mobileMenuBtn");
    if (sidebar) sidebar.classList.remove("open");
    if (mobileBtn) mobileBtn.setAttribute("aria-expanded", "false");
  }

  // =====================================
  // Dashboard & Topbar Rendering
  // =====================================
  function renderTopbarAndSidebar() {
    const freqLabels = {
      weekly: "Weekly Payroll • Next: Fri",
      biweekly: "Bi-Weekly Payroll • Next: Fri",
      semimonthly: "Semi-Monthly Payroll • 1st & 15th",
      monthly: "Monthly Payroll • 1st",
    };

    const payBadge = document.getElementById("payScheduleBadge");
    const topAmt = document.getElementById("topPaycheckAmount");
    const sidebarCost = document.getElementById("sidebarUserCost");
    const sidebarEmp = document.getElementById("sidebarEmployerName");

    if (payBadge) payBadge.textContent = freqLabels[appState.frequency] || "Weekly Payroll";
    if (topAmt) topAmt.textContent = formatMoney(appState.paycheck, 0);
    if (sidebarCost) sidebarCost.textContent = appState.employerSponsored ? "$0.00/mo" : "$10.00/mo";
    if (sidebarEmp) sidebarEmp.textContent = appState.employer.companyName;
  }

  function renderDashboard() {
    const { fixed, savings, spending } = appState.balances;
    const total = fixed + savings + spending;
    const pct = appState.allocations;

    const fixedSplit = (appState.paycheck * pct.fixed) / 100;
    const savingsSplit = (appState.paycheck * pct.savings) / 100;
    const spendingSplit = (appState.paycheck * pct.spending) / 100;

    const totalEl = document.getElementById("totalBalanceDisplay");
    const protBadge = document.getElementById("payrollProtectionBadge");
    const flowSummary = document.getElementById("payrollFlowSummary");

    if (totalEl) totalEl.textContent = formatMoney(total, 2);
    if (protBadge) {
      protBadge.textContent = appState.employerSponsored
        ? "Payroll Pre-Split Active • $0/mo Fee"
        : "Manual Mode • $10/mo Direct Plan";
    }
    if (flowSummary) {
      flowSummary.innerHTML = `Every paycheck, <strong>${formatMoney(appState.paycheck, 2)}</strong> is split automatically: <strong>${formatMoney(fixedSplit, 2)}</strong> Fixed, <strong>${formatMoney(savingsSplit, 2)}</strong> Savings, <strong>${formatMoney(spendingSplit, 2)}</strong> Spending.`;
    }

    const dashFixedPct = document.getElementById("dashFixedPct");
    const dashSavingsPct = document.getElementById("dashSavingsPct");
    const dashSpendingPct = document.getElementById("dashSpendingPct");
    const dashFixedBal = document.getElementById("dashFixedBalance");
    const dashSavingsBal = document.getElementById("dashSavingsBalance");
    const dashSpendingBal = document.getElementById("dashSpendingBalance");

    if (dashFixedPct) dashFixedPct.textContent = `${pct.fixed}%`;
    if (dashSavingsPct) dashSavingsPct.textContent = `${pct.savings}%`;
    if (dashSpendingPct) dashSpendingPct.textContent = `${pct.spending}%`;
    if (dashFixedBal) dashFixedBal.textContent = formatMoney(fixed, 2);
    if (dashSavingsBal) dashSavingsBal.textContent = formatMoney(savings, 2);
    if (dashSpendingBal) dashSpendingBal.textContent = formatMoney(spending, 2);

    const unpaidBillsTotal = appState.bills
      .filter((b) => !b.paid)
      .reduce((sum, b) => sum + b.amount, 0);
    const upcomingBillsSum = document.getElementById("upcomingBillsSum");
    if (upcomingBillsSum) {
      upcomingBillsSum.textContent = `Upcoming bills: ${formatMoney(unpaidBillsTotal, 2)}`;
    }

    const barF = document.getElementById("dashBarFixed");
    const barSa = document.getElementById("dashBarSavings");
    const barSp = document.getElementById("dashBarSpending");
    if (barF) {
      barF.style.width = `${pct.fixed}%`;
      barF.textContent = `${pct.fixed}% Fixed`;
    }
    if (barSa) {
      barSa.style.width = `${pct.savings}%`;
      barSa.textContent = `${pct.savings}% Save`;
    }
    if (barSp) {
      barSp.style.width = `${pct.spending}%`;
      barSp.textContent = `${pct.spending}% Spend`;
    }

    const breakdownList = document.getElementById("dashBreakdownList");
    if (breakdownList) {
      breakdownList.innerHTML = `
        <div class="breakdown-row">
          <span class="breakdown-left"><span class="dot dot-navy"></span>Fixed Expenses (${pct.fixed}%)</span>
          <strong>${formatMoney(fixedSplit, 2)} / deposit</strong>
        </div>
        <div class="breakdown-row">
          <span class="breakdown-left"><span class="dot dot-emerald"></span>Savings &amp; Safety Net (${pct.savings}%)</span>
          <strong>${formatMoney(savingsSplit, 2)} / deposit</strong>
        </div>
        <div class="breakdown-row">
          <span class="breakdown-left"><span class="dot dot-mint"></span>Spending Money (${pct.spending}%)</span>
          <strong>${formatMoney(spendingSplit, 2)} / deposit</strong>
        </div>
      `;
    }

    renderActivityLedger();
  }

  function renderActivityLedger() {
    const list = document.getElementById("activityList");
    const filterEl = document.getElementById("ledgerFilter");
    if (!list) return;

    const filter = filterEl ? filterEl.value : "all";
    const items = appState.activity.filter((item) => filter === "all" || item.type === filter);

    if (items.length === 0) {
      list.innerHTML = '<li class="activity-item"><span class="activity-meta">No transactions in this category yet.</span></li>';
      return;
    }

    list.innerHTML = items
      .slice(0, 20)
      .map((item) => {
        const isPos = item.sign === "+";
        return `
          <li class="activity-item">
            <div>
              <span class="activity-title">${escapeHtml(item.title)}</span>
              <span class="activity-meta">${escapeHtml(item.meta)}</span>
            </div>
            <span class="activity-amount ${isPos ? "positive" : "negative"}">
              ${item.sign}${formatMoney(item.amount, 2)}
            </span>
          </li>
        `;
      })
      .join("");
  }

  // =====================================
  // Actions: Receive Paycheck & Spend
  // =====================================
  function receivePaycheckDeposit() {
    const { fixed, savings, spending } = appState.allocations;
    const paycheck = appState.paycheck;

    const addFixed = Number(((paycheck * fixed) / 100).toFixed(2));
    const addSavings = Number(((paycheck * savings) / 100).toFixed(2));
    const addSpending = Number((paycheck - addFixed - addSavings).toFixed(2));

    appState.balances.fixed = Number((appState.balances.fixed + addFixed).toFixed(2));
    appState.balances.savings = Number((appState.balances.savings + addSavings).toFixed(2));
    appState.balances.spending = Number((appState.balances.spending + addSpending).toFixed(2));
    appState.paydayStreak += 1;

    appState.activity.unshift({
      id: `a-${Date.now()}`,
      type: "paycheck",
      title: "Payroll Auto-Split Deposited",
      meta: `${formatMoney(addFixed, 2)} Fixed • ${formatMoney(addSavings, 2)} Savings • ${formatMoney(addSpending, 2)} Spending`,
      amount: paycheck,
      sign: "+",
    });

    if (appState.paydayStreak % 5 === 0) {
      appState.balances.savings = Number((appState.balances.savings + 5).toFixed(2));
      appState.activity.unshift({
        id: `m-${Date.now()}`,
        type: "reward",
        title: `${appState.paydayStreak}-Paycheck Streak Milestone!`,
        meta: "Congratulatory Savings Milestone Bonus credited",
        amount: 5,
        sign: "+",
      });
      showToast(`Paycheck deposited & split! Plus you hit a ${appState.paydayStreak}-payday streak (+$5 milestone bonus)!`);
    } else {
      showToast(`Paycheck of ${formatMoney(paycheck, 2)} auto-split into Fixed (${formatMoney(addFixed, 2)}), Savings (${formatMoney(addSavings, 2)}), and Spending (${formatMoney(addSpending, 2)}).`);
    }

    saveState();
    renderAll();
  }

  function handleQuickSpend(merchant, amount) {
    if (!merchant || !Number.isFinite(amount) || amount <= 0) {
      showToast("Enter a valid merchant name and positive purchase amount.", true);
      return;
    }

    if (amount > appState.balances.spending) {
      showToast(
        `Blocked to protect rent & savings! Spending balance is ${formatMoney(appState.balances.spending, 2)} — Fixed Expenses (${formatMoney(appState.balances.fixed, 2)}) cannot be touched.`,
        true
      );
      return;
    }

    appState.balances.spending = Number((appState.balances.spending - amount).toFixed(2));
    appState.activity.unshift({
      id: `s-${Date.now()}`,
      type: "spending",
      title: merchant,
      meta: "Spending Money Card • Fixed & Savings untouched",
      amount,
      sign: "-",
    });

    saveState();
    renderAll();
    showToast(`Spent ${formatMoney(amount, 2)} at ${merchant}. Rent & savings remain 100% protected.`);
  }

  // =====================================
  // View 2: Auto-Split Rules Editor
  // =====================================
  function rebalanceDraftAllocations(changedKey, newValue) {
    const bounds = {
      fixed: { min: 10, max: 85 },
      savings: { min: 5, max: 70 },
      spending: { min: 5, max: 70 },
    };

    const otherKeys = ["fixed", "savings", "spending"].filter((k) => k !== changedKey);
    const maxAllowed = 100 - bounds[otherKeys[0]].min - bounds[otherKeys[1]].min;
    const target = clamp(Math.round(newValue), bounds[changedKey].min, Math.min(bounds[changedKey].max, maxAllowed));

    const remaining = 100 - target;
    const prevSum = draftRules.allocations[otherKeys[0]] + draftRules.allocations[otherKeys[1]];
    let first = prevSum <= 0 ? Math.round(remaining / 2) : Math.round((draftRules.allocations[otherKeys[0]] / prevSum) * remaining);

    first = clamp(first, bounds[otherKeys[0]].min, remaining - bounds[otherKeys[1]].min);
    let second = remaining - first;

    if (second > bounds[otherKeys[1]].max) {
      second = bounds[otherKeys[1]].max;
      first = remaining - second;
    }

    draftRules.allocations[changedKey] = target;
    draftRules.allocations[otherKeys[0]] = first;
    draftRules.allocations[otherKeys[1]] = second;
  }

  function renderSplitRulesView() {
    const badge = document.getElementById("rulePaycheckBadge");
    const range = document.getElementById("rulePaycheckRange");
    const input = document.getElementById("rulePaycheckInput");
    const sponsorToggle = document.getElementById("ruleSponsorToggle");
    const sponsorBox = document.getElementById("ruleSponsorBox");
    const sponsorDesc = document.getElementById("ruleSponsorDesc");

    const fSlider = document.getElementById("ruleFixedSlider");
    const saSlider = document.getElementById("ruleSavingsSlider");
    const spSlider = document.getElementById("ruleSpendingSlider");

    const fPct = document.getElementById("ruleFixedPct");
    const saPct = document.getElementById("ruleSavingsPct");
    const spPct = document.getElementById("ruleSpendingPct");

    const { fixed, savings, spending } = draftRules.allocations;
    const paycheck = draftRules.paycheck;
    const periods = draftRules.periodsPerYear;

    if (badge) badge.textContent = formatMoney(paycheck, 2);
    if (range) range.value = String(clamp(paycheck, 150, 5000));
    if (input && document.activeElement !== input) input.value = String(paycheck);
    if (sponsorToggle) sponsorToggle.checked = draftRules.employerSponsored;

    if (sponsorBox) sponsorBox.classList.toggle("inactive", !draftRules.employerSponsored);
    if (sponsorDesc) {
      sponsorDesc.innerHTML = draftRules.employerSponsored
        ? 'Splits execute automatically on payroll deposit. Worker fee: <strong>$0/mo</strong> (employer covers $3/emp/mo).'
        : 'Manual post-deposit mode. Paycheck lands in one account first; direct subscription benchmark: <strong>$10/mo</strong>.';
    }

    document.querySelectorAll("#ruleFreqPills .freq-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.freq === draftRules.frequency);
    });

    if (fSlider) fSlider.value = String(fixed);
    if (saSlider) saSlider.value = String(savings);
    if (spSlider) spSlider.value = String(spending);

    if (fPct) fPct.textContent = `${fixed}%`;
    if (saPct) saPct.textContent = `${savings}%`;
    if (spPct) spPct.textContent = `${spending}%`;

    // Donut geometry
    const fLen = (fixed / 100) * DONUT_CIRCUMFERENCE;
    const saLen = (savings / 100) * DONUT_CIRCUMFERENCE;
    const spLen = (spending / 100) * DONUT_CIRCUMFERENCE;

    const dF = document.getElementById("ruleDonutFixed");
    const dSa = document.getElementById("ruleDonutSavings");
    const dSp = document.getElementById("ruleDonutSpending");
    const dCenter = document.getElementById("ruleDonutCenter");

    if (dF) {
      dF.setAttribute("stroke-dasharray", `${fLen} ${DONUT_CIRCUMFERENCE}`);
      dF.setAttribute("stroke-dashoffset", "0");
    }
    if (dSa) {
      dSa.setAttribute("stroke-dasharray", `${saLen} ${DONUT_CIRCUMFERENCE}`);
      dSa.setAttribute("stroke-dashoffset", String(-fLen));
    }
    if (dSp) {
      dSp.setAttribute("stroke-dasharray", `${spLen} ${DONUT_CIRCUMFERENCE}`);
      dSp.setAttribute("stroke-dashoffset", String(-(fLen + saLen)));
    }
    if (dCenter) dCenter.textContent = formatMoney(paycheck, 0);

    const fixedAmt = (paycheck * fixed) / 100;
    const savingsAmt = (paycheck * savings) / 100;
    const spendingAmt = (paycheck * spending) / 100;

    const projCards = document.getElementById("ruleProjectionCards");
    if (projCards) {
      projCards.innerHTML = `
        <div class="proj-card">
          <span>Fixed Expenses (${fixed}%)</span>
          <strong>${formatMoney(fixedAmt, 2)}</strong>
        </div>
        <div class="proj-card emerald">
          <span>Savings &amp; Safety Net (${savings}%)</span>
          <strong>${formatMoney(savingsAmt, 2)}</strong>
        </div>
        <div class="proj-card mint">
          <span>Spending Money (${spending}%)</span>
          <strong>${formatMoney(spendingAmt, 2)}</strong>
        </div>
      `;
    }

    const annIncome = document.getElementById("ruleAnnualIncome");
    const annSaved = document.getElementById("ruleAnnualSaved");
    const workerFee = document.getElementById("ruleWorkerFee");
    const modeBadge = document.getElementById("ruleModeBadge");

    if (annIncome) annIncome.textContent = formatMoney(paycheck * periods, 0);
    if (annSaved) annSaved.textContent = formatMoney(savingsAmt * periods, 0);
    if (workerFee) workerFee.textContent = draftRules.employerSponsored ? "$0.00/mo" : "$10.00/mo";
    if (modeBadge) {
      modeBadge.textContent = draftRules.employerSponsored ? "Pre-Split Active" : "Manual Post-Deposit";
    }
  }

  // =====================================
  // View 3: Fixed Bills
  // =====================================
  function renderBillsView() {
    const pill = document.getElementById("billsBucketPill");
    const list = document.getElementById("billsList");
    if (pill) pill.textContent = `Bucket: ${formatMoney(appState.balances.fixed, 2)}`;
    if (!list) return;

    list.innerHTML = appState.bills
      .map((bill) => {
        return `
          <div class="bill-row">
            <div class="bill-info">
              <strong>${escapeHtml(bill.name)}</strong>
              <span>Due: ${escapeHtml(bill.due)}</span>
            </div>
            <div class="bill-actions">
              <strong>${formatMoney(bill.amount, 2)}</strong>
              ${
                bill.paid
                  ? '<span class="paid-pill">Paid</span>'
                  : `<button type="button" class="btn btn-primary btn-compact pay-bill-btn" data-bill-id="${bill.id}">Pay from Fixed</button>`
              }
            </div>
          </div>
        `;
      })
      .join("");

    list.querySelectorAll(".pay-bill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bill = appState.bills.find((b) => b.id === btn.dataset.billId);
        if (!bill || bill.paid) return;
        if (bill.amount > appState.balances.fixed) {
          showToast(
            `Fixed Expenses bucket (${formatMoney(appState.balances.fixed, 2)}) needs more funds to pay ${bill.name} (${formatMoney(bill.amount, 2)}).`,
            true
          );
          return;
        }
        bill.paid = true;
        appState.balances.fixed = Number((appState.balances.fixed - bill.amount).toFixed(2));
        appState.activity.unshift({
          id: `bill-${Date.now()}`,
          type: "bill",
          title: bill.name,
          meta: "Paid from Fixed Expenses Vault",
          amount: bill.amount,
          sign: "-",
        });
        saveState();
        renderAll();
        showToast(`Paid ${bill.name} (${formatMoney(bill.amount, 2)}) from your protected Fixed Expenses bucket.`);
      });
    });
  }

  // =====================================
  // View 4: Savings Goals & Perks
  // =====================================
  function renderGoalsView() {
    const pill = document.getElementById("goalsBucketPill");
    const list = document.getElementById("goalsList");
    const streakBadge = document.getElementById("streakBadge");

    if (pill) pill.textContent = `Savings Vault: ${formatMoney(appState.balances.savings, 2)}`;
    if (streakBadge) streakBadge.textContent = `Payday Streak: ${appState.paydayStreak}`;
    if (!list) return;

    list.innerHTML = appState.goals
      .map((goal) => {
        const pct = clamp(Math.round((goal.saved / goal.target) * 100), 0, 100);
        const completed = goal.saved >= goal.target;
        return `
          <div class="goal-card">
            <div class="goal-top">
              <strong>${escapeHtml(goal.title)}</strong>
              <span>${pct}% Funded</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%;"></div>
            </div>
            <div class="goal-foot">
              <span>${formatMoney(goal.saved, 0)} of ${formatMoney(goal.target, 0)}</span>
              ${
                completed
                  ? '<span class="paid-pill">Goal Reached!</span>'
                  : `<button type="button" class="btn btn-emerald-soft btn-compact boost-goal-btn" data-goal-id="${goal.id}">+ Allocate $25</button>`
              }
            </div>
          </div>
        `;
      })
      .join("");

    list.querySelectorAll(".boost-goal-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const goal = appState.goals.find((g) => g.id === btn.dataset.goalId);
        if (!goal) return;
        if (appState.balances.savings < 25) {
          showToast("Receive another paycheck deposit to add funds to your Savings vault.", true);
          return;
        }
        const addAmt = Math.min(25, goal.target - goal.saved);
        goal.saved += addAmt;
        appState.balances.savings = Number((appState.balances.savings - addAmt).toFixed(2));
        appState.activity.unshift({
          id: `goal-${Date.now()}`,
          type: "reward",
          title: `Goal Allocated: ${goal.title}`,
          meta: "Moved within Savings & Safety Net Vault",
          amount: addAmt,
          sign: "+",
        });
        saveState();
        renderAll();
        if (goal.saved >= goal.target) {
          showToast(`Congratulations! You reached 100% of your "${goal.title}" goal!`);
        } else {
          showToast(`Allocated ${formatMoney(addAmt, 0)} toward "${goal.title}".`);
        }
      });
    });
  }

  // =====================================
  // View 5: Employer HR Portal
  // =====================================
  function renderEmployerView() {
    const seats = appState.employer.seats;
    const seatCountEl = document.getElementById("empSeatCount");
    const monthlyCostEl = document.getElementById("empMonthlyCost");
    const seatSlider = document.getElementById("empSeatSlider");
    const seatBadge = document.getElementById("empSeatBadge");
    const summaryEl = document.getElementById("empSavingsSummary");
    const rosterEl = document.getElementById("rosterList");

    const monthlyTotal = seats * 3;
    const ynabAnnualComparison = seats * 9.08 * 12;
    const budgeteerAnnual = monthlyTotal * 12;

    if (seatCountEl) seatCountEl.textContent = String(seats);
    if (monthlyCostEl) monthlyCostEl.textContent = `${formatMoney(monthlyTotal, 0)}/mo`;
    if (seatSlider) seatSlider.value = String(clamp(seats, 5, 500));
    if (seatBadge) seatBadge.textContent = `${seats} employees`;

    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="emp-summary-row">
          <span>Budgeteer Employer Rate</span>
          <strong class="text-emerald">$3.00 / employee / mo (${formatMoney(monthlyTotal, 0)}/mo)</strong>
        </div>
        <div class="emp-summary-row">
          <span>Employee Out-of-Pocket Fee</span>
          <strong class="text-emerald">$0.00 / mo</strong>
        </div>
        <div class="emp-summary-row">
          <span>Workforce Savings vs. Individual YNAB/Monarch Plans</span>
          <strong>${formatMoney(ynabAnnualComparison - budgeteerAnnual, 0)}/yr saved</strong>
        </div>
      `;
    }

    if (rosterEl) {
      rosterEl.innerHTML = appState.employer.roster
        .map(
          (emp) => `
          <li class="roster-row">
            <div class="roster-info">
              <strong>${escapeHtml(emp.name)}</strong>
              <span>${escapeHtml(emp.role)}</span>
            </div>
            <span class="paid-pill">${escapeHtml(emp.status)}</span>
          </li>
        `
        )
        .join("");
    }
  }

  function renderAll() {
    renderTopbarAndSidebar();
    renderDashboard();
    renderSplitRulesView();
    renderBillsView();
    renderGoalsView();
    renderEmployerView();
  }

  // =====================================
  // Event Binding
  // =====================================
  function bindEvents() {
    const mobileBtn = document.getElementById("mobileMenuBtn");
    const sidebar = document.getElementById("sidebar");
    if (mobileBtn && sidebar) {
      mobileBtn.addEventListener("click", () => {
        const open = sidebar.classList.toggle("open");
        mobileBtn.setAttribute("aria-expanded", String(open));
      });
    }

    document.querySelectorAll(".nav-item, [data-jump-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const view = btn.dataset.view || btn.dataset.jumpView;
        if (view) switchView(view);
      });
    });

    const runPaydayBtn = document.getElementById("runPaydayBtn");
    if (runPaydayBtn) runPaydayBtn.addEventListener("click", receivePaycheckDeposit);

    const openSpendBtn = document.getElementById("openSpendModalBtn");
    const quickSpendLink = document.getElementById("quickSpendLink");
    const focusSpendInput = () => {
      const inp = document.getElementById("spendMerchantInput");
      if (inp) {
        inp.focus();
        inp.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    };
    if (openSpendBtn) openSpendBtn.addEventListener("click", focusSpendInput);
    if (quickSpendLink) quickSpendLink.addEventListener("click", focusSpendInput);

    const quickSpendForm = document.getElementById("quickSpendForm");
    if (quickSpendForm) {
      quickSpendForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const merchInput = document.getElementById("spendMerchantInput");
        const amtInput = document.getElementById("spendAmountInput");
        const merch = merchInput ? merchInput.value.trim() : "";
        const amt = amtInput ? parseFloat(amtInput.value) : NaN;
        handleQuickSpend(merch, amt);
        if (merchInput && amt <= appState.balances.spending) {
          merchInput.value = "";
          if (amtInput) amtInput.value = "";
        }
      });
    }

    const ledgerFilter = document.getElementById("ledgerFilter");
    if (ledgerFilter) ledgerFilter.addEventListener("change", renderActivityLedger);

    // Split Rules Events
    const rRange = document.getElementById("rulePaycheckRange");
    const rInput = document.getElementById("rulePaycheckInput");
    if (rRange) {
      rRange.addEventListener("input", (e) => {
        draftRules.paycheck = clamp(Number(e.target.value) || 150, 50, 25000);
        renderSplitRulesView();
      });
    }
    if (rInput) {
      rInput.addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        if (!Number.isNaN(val)) {
          draftRules.paycheck = clamp(val, 50, 25000);
          renderSplitRulesView();
        }
      });
    }

    document.querySelectorAll("#ruleFreqPills .freq-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        draftRules.frequency = btn.dataset.freq || "weekly";
        draftRules.periodsPerYear = Number(btn.dataset.periods) || 52;
        renderSplitRulesView();
      });
    });

    const sponsorToggle = document.getElementById("ruleSponsorToggle");
    if (sponsorToggle) {
      sponsorToggle.addEventListener("change", (e) => {
        draftRules.employerSponsored = Boolean(e.target.checked);
        renderSplitRulesView();
      });
    }

    const fSlider = document.getElementById("ruleFixedSlider");
    const saSlider = document.getElementById("ruleSavingsSlider");
    const spSlider = document.getElementById("ruleSpendingSlider");
    if (fSlider) {
      fSlider.addEventListener("input", (e) => {
        rebalanceDraftAllocations("fixed", Number(e.target.value));
        renderSplitRulesView();
      });
    }
    if (saSlider) {
      saSlider.addEventListener("input", (e) => {
        rebalanceDraftAllocations("savings", Number(e.target.value));
        renderSplitRulesView();
      });
    }
    if (spSlider) {
      spSlider.addEventListener("input", (e) => {
        rebalanceDraftAllocations("spending", Number(e.target.value));
        renderSplitRulesView();
      });
    }

    document.querySelectorAll(".preset-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const parts = (chip.dataset.preset || "50,20,30").split(",").map(Number);
        if (parts.length === 3 && parts.every(Number.isFinite)) {
          draftRules.allocations = { fixed: parts[0], savings: parts[1], spending: parts[2] };
          renderSplitRulesView();
        }
      });
    });

    const resetRulesBtn = document.getElementById("resetSplitRulesBtn");
    if (resetRulesBtn) {
      resetRulesBtn.addEventListener("click", () => {
        draftRules = {
          paycheck: 950,
          frequency: "weekly",
          periodsPerYear: 52,
          employerSponsored: true,
          allocations: { fixed: 50, savings: 20, spending: 30 },
        };
        renderSplitRulesView();
      });
    }

    const saveRulesBtn = document.getElementById("saveSplitRulesBtn");
    if (saveRulesBtn) {
      saveRulesBtn.addEventListener("click", () => {
        appState.paycheck = draftRules.paycheck;
        appState.frequency = draftRules.frequency;
        appState.periodsPerYear = draftRules.periodsPerYear;
        appState.employerSponsored = draftRules.employerSponsored;
        appState.allocations = cloneSafe(draftRules.allocations);
        saveState();
        renderAll();
        showToast(
          `Saved! Every ${appState.frequency} paycheck (${formatMoney(appState.paycheck, 2)}) will now split ${appState.allocations.fixed}% / ${appState.allocations.savings}% / ${appState.allocations.spending}%.`
        );
      });
    }

    // Add Bill
    const addBillForm = document.getElementById("addBillForm");
    if (addBillForm) {
      addBillForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("billNameInput").value.trim();
        const amt = parseFloat(document.getElementById("billAmountInput").value);
        const due = document.getElementById("billDueInput").value.trim();
        if (!name || !due || !Number.isFinite(amt) || amt <= 0) return;

        appState.bills.push({ id: `b-${Date.now()}`, name, amount: amt, due, paid: false });
        addBillForm.reset();
        saveState();
        renderAll();
        showToast(`Added "${name}" (${formatMoney(amt, 2)}) to Fixed Bills.`);
      });
    }

    // Add Goal
    const addGoalForm = document.getElementById("addGoalForm");
    if (addGoalForm) {
      addGoalForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = document.getElementById("goalTitleInput").value.trim();
        const target = parseFloat(document.getElementById("goalTargetInput").value);
        if (!title || !Number.isFinite(target) || target < 50) return;

        appState.goals.push({ id: `g-${Date.now()}`, title, saved: 0, target });
        addGoalForm.reset();
        saveState();
        renderAll();
        showToast(`Created savings goal "${title}" (${formatMoney(target, 0)} target).`);
      });
    }

    // Milestone Claim Simulation
    const claimBtn = document.getElementById("claimMilestoneBtn");
    if (claimBtn) {
      claimBtn.addEventListener("click", () => {
        appState.balances.savings = Number((appState.balances.savings + 5).toFixed(2));
        appState.paydayStreak += 1;
        appState.activity.unshift({
          id: `mile-${Date.now()}`,
          type: "reward",
          title: "Congratulatory Stock & Savings Milestone",
          meta: "Automated Consistency Reward (+$5.00)",
          amount: 5,
          sign: "+",
        });
        saveState();
        renderAll();
        showToast("Milestone unlocked! +$5.00 added to your Savings & Safety Net vault.");
      });
    }

    // Employer Portal
    const seatSlider = document.getElementById("empSeatSlider");
    if (seatSlider) {
      seatSlider.addEventListener("input", (e) => {
        appState.employer.seats = clamp(Number(e.target.value) || 5, 5, 500);
        saveState();
        renderEmployerView();
      });
    }

    const inviteForm = document.getElementById("inviteEmployeeForm");
    if (inviteForm) {
      inviteForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("inviteNameInput").value.trim();
        const role = document.getElementById("inviteRoleInput").value.trim();
        if (!name || !role) return;

        appState.employer.roster.unshift({
          name,
          role: `${role} • Auto-Split`,
          status: "Active ($0/mo)",
        });
        appState.employer.seats += 1;
        inviteForm.reset();
        saveState();
        renderEmployerView();
        showToast(`Enrolled ${name} into ${appState.employer.companyName}'s Budgeteer benefit ($3/mo employer-paid).`);
      });
    }

    // Reset Demo Wallet
    const resetDemoBtn = document.getElementById("resetDemoDataBtn");
    if (resetDemoBtn) {
      resetDemoBtn.addEventListener("click", () => {
        appState = cloneSafe(DEFAULT_STATE);
        draftRules = cloneSafe({
          paycheck: appState.paycheck,
          frequency: appState.frequency,
          periodsPerYear: appState.periodsPerYear,
          employerSponsored: appState.employerSponsored,
          allocations: appState.allocations,
        });
        saveState();
        switchView("dashboard");
        renderAll();
        showToast("Demo wallet reset to default balances and settings.");
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    switchView(appState.activeView || "dashboard");
    renderAll();
  });
})();
