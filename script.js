"use strict";

// ===== UTILITIES =====

function fmt(n, decimals = 0) {
  if (!isFinite(n)) return "—";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtCurrency(n, decimals = 0) {
  if (!isFinite(n)) return "—";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  return sign + "$" + abs.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtPct(n, decimals = 2) {
  if (!isFinite(n)) return "—";
  return n.toFixed(decimals) + "%";
}

// ===== MORTGAGE CALCULATOR =====
// Standard amortization: M = P * [r(1+r)^n] / [(1+r)^n - 1]

function monthlyMortgagePayment(principal, annualRatePct, termYears) {
  if (annualRatePct === 0) return principal / (termYears * 12);
  const r = annualRatePct / 100 / 12;
  const n = termYears * 12;
  return principal * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

// ===== CORE CALCULATIONS =====

function calculate(inputs) {
  const {
    purchasePrice,
    downPaymentPct,
    loanRate,
    loanTerm,
    monthlyRent,
    vacancyRatePct,
    propertyTaxAnnual,
    insuranceAnnual,
    hoaMonthly,
    maintenanceAnnual,
    managementFeePct,
    utilitiesMonthly,
    closingCostsPct,         // estimated closing costs as % of purchase
    appreciationRatePct,     // annual appreciation assumption
    landValuePct,            // land as % of purchase price
  } = inputs;

  // --- Purchase Structure ---
  const downPayment = purchasePrice * (downPaymentPct / 100);
  const loanAmount = purchasePrice - downPayment;
  const closingCosts = purchasePrice * (closingCostsPct / 100);
  const totalCashInvested = downPayment + closingCosts;

  // --- Income ---
  const annualGrossRent = monthlyRent * 12;
  const effectiveGrossIncome = annualGrossRent * (1 - vacancyRatePct / 100);

  // --- Operating Expenses (excluding mortgage) ---
  const managementFeeAnnual = effectiveGrossIncome * (managementFeePct / 100);
  const hoaAnnual = hoaMonthly * 12;
  const utilitiesAnnual = utilitiesMonthly * 12;
  const totalOperatingExpenses =
    propertyTaxAnnual +
    insuranceAnnual +
    hoaAnnual +
    maintenanceAnnual +
    managementFeeAnnual +
    utilitiesAnnual;

  // --- NOI ---
  // NOI = Effective Gross Income - Operating Expenses (mortgage excluded)
  const noi = effectiveGrossIncome - totalOperatingExpenses;

  // --- Mortgage ---
  const monthlyMortgage = monthlyMortgagePayment(loanAmount, loanRate, loanTerm);
  const annualMortgage = monthlyMortgage * 12;

  // --- Cash Flow ---
  const annualCashFlow = noi - annualMortgage;
  const monthlyCashFlow = annualCashFlow / 12;

  // --- Key Ratios ---
  // GRM = Purchase Price / Annual Gross Rent (lower is better; 4-8 typical)
  const grm = annualGrossRent > 0 ? purchasePrice / annualGrossRent : Infinity;

  // Cap Rate = NOI / Purchase Price * 100
  const capRate = purchasePrice > 0 ? (noi / purchasePrice) * 100 : 0;

  // Cash-on-Cash = Annual Pre-Tax Cash Flow / Total Cash Invested * 100
  const cashOnCash = totalCashInvested > 0 ? (annualCashFlow / totalCashInvested) * 100 : 0;

  // --- Depreciation (IRS 27.5 year residential) ---
  // Land is not depreciable. Typical land value = 15-25% of purchase price.
  const landValue = purchasePrice * (landValuePct / 100);
  const depreciableBase = purchasePrice - landValue;
  const annualDepreciation = depreciableBase / 27.5;

  // --- Total ROI (cash flow + appreciation / total cash invested) ---
  const annualAppreciation = purchasePrice * (appreciationRatePct / 100);
  const totalAnnualReturn = annualCashFlow + annualAppreciation;
  const totalROI = totalCashInvested > 0 ? (totalAnnualReturn / totalCashInvested) * 100 : 0;

  // --- Break-Even Analysis ---
  // Minimum rent to break even on cash flow (cover mortgage + operating expenses)
  const annualCostToBreakEven = annualMortgage + totalOperatingExpenses;
  // Since management fee is % of effective gross income, we need to solve:
  // rent * 12 * (1 - vacancy%) * (1 - mgmt%) - (fixed opex) - mortgage = 0
  const fixedOpex =
    propertyTaxAnnual +
    insuranceAnnual +
    hoaAnnual +
    maintenanceAnnual +
    utilitiesAnnual;
  const breakEvenAnnualRent =
    (fixedOpex + annualMortgage) /
    ((1 - vacancyRatePct / 100) * (1 - managementFeePct / 100));
  const breakEvenMonthlyRent = breakEvenAnnualRent / 12;

  // Months to recoup cash invested from cash flow alone
  const monthsToBreakEven =
    annualCashFlow > 0
      ? (totalCashInvested / annualCashFlow) * 12
      : Infinity;

  // Gross yield
  const grossYield = purchasePrice > 0 ? (annualGrossRent / purchasePrice) * 100 : 0;

  // Expense ratio
  const expenseRatio =
    effectiveGrossIncome > 0
      ? (totalOperatingExpenses / effectiveGrossIncome) * 100
      : 0;

  // Debt coverage ratio (DCR) — lender benchmark >= 1.25
  const dcr = annualMortgage > 0 ? noi / annualMortgage : Infinity;

  // Price per door (single unit = purchase price)
  const pricePerUnit = purchasePrice;

  return {
    // Inputs echoed
    purchasePrice,
    downPayment,
    loanAmount,
    closingCosts,
    totalCashInvested,
    loanRate,
    loanTerm,

    // Income
    annualGrossRent,
    effectiveGrossIncome,
    vacancyLoss: annualGrossRent - effectiveGrossIncome,

    // Expenses
    propertyTaxAnnual,
    insuranceAnnual,
    hoaAnnual,
    maintenanceAnnual,
    managementFeeAnnual,
    utilitiesAnnual,
    totalOperatingExpenses,

    // Mortgage
    monthlyMortgage,
    annualMortgage,

    // Core metrics
    noi,
    annualCashFlow,
    monthlyCashFlow,

    // Ratios
    grm,
    capRate,
    cashOnCash,
    grossYield,
    expenseRatio,
    dcr,

    // Depreciation
    landValue,
    depreciableBase,
    annualDepreciation,

    // ROI
    annualAppreciation,
    totalAnnualReturn,
    totalROI,

    // Break-even
    breakEvenMonthlyRent,
    monthsToBreakEven,

    // Other
    pricePerUnit,
  };
}

// ===== RATING HELPERS =====

function grmRating(grm) {
  if (grm <= 5) return { label: "Excellent", cls: "rating-excellent" };
  if (grm <= 8) return { label: "Good", cls: "rating-good" };
  if (grm <= 12) return { label: "Fair", cls: "rating-fair" };
  return { label: "Poor", cls: "rating-poor" };
}

function capRateRating(cr) {
  if (cr >= 8) return { label: "Excellent", cls: "rating-excellent" };
  if (cr >= 5) return { label: "Good", cls: "rating-good" };
  if (cr >= 3) return { label: "Fair", cls: "rating-fair" };
  return { label: "Poor", cls: "rating-poor" };
}

function cocRating(coc) {
  if (coc >= 10) return { label: "Excellent", cls: "rating-excellent" };
  if (coc >= 6) return { label: "Good", cls: "rating-good" };
  if (coc >= 2) return { label: "Fair", cls: "rating-fair" };
  return { label: "Poor", cls: "rating-poor" };
}

function dcrRating(dcr) {
  if (!isFinite(dcr)) return { label: "Free & Clear", cls: "rating-excellent" };
  if (dcr >= 1.5) return { label: "Excellent", cls: "rating-excellent" };
  if (dcr >= 1.25) return { label: "Good", cls: "rating-good" };
  if (dcr >= 1.0) return { label: "Neutral", cls: "rating-fair" };
  return { label: "Negative DCR", cls: "rating-poor" };
}

function cashFlowClass(cf) {
  if (cf > 0) return "green";
  if (cf === 0) return "";
  return "red";
}

function ratingBadge(rating) {
  return `<span class="rating-badge ${rating.cls}">${rating.label}</span>`;
}

// ===== DOM RENDERING =====

function renderResults(r) {
  const container = document.getElementById("results-output");
  container.innerHTML = "";
  container.classList.add("animate-in");

  // --- Primary Metrics Grid ---
  const cfClass = cashFlowClass(r.monthlyCashFlow);
  const cfCardClass =
    r.monthlyCashFlow > 0 ? "positive" : r.monthlyCashFlow < 0 ? "negative" : "";
  const grmR = grmRating(r.grm);
  const capR = capRateRating(r.capRate);
  const cocR = cocRating(r.cashOnCash);
  const dcrR = dcrRating(r.dcr);

  const primaryGrid = document.createElement("div");
  primaryGrid.className = "metrics-grid";
  primaryGrid.innerHTML = `
    <div class="metric-card ${cfCardClass}">
      <div class="metric-label">Monthly Cash Flow</div>
      <div class="metric-value ${cfClass}">${fmtCurrency(r.monthlyCashFlow)}</div>
      <div class="metric-sub">${fmtCurrency(r.annualCashFlow)} / year</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Net Operating Income</div>
      <div class="metric-value blue">${fmtCurrency(r.noi)}</div>
      <div class="metric-sub">Annual NOI</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Cap Rate</div>
      <div class="metric-value ${r.capRate >= 5 ? "green" : r.capRate >= 3 ? "yellow" : "red"}">${fmtPct(r.capRate)}</div>
      <div class="metric-sub">${ratingBadge(capR)}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Cash-on-Cash Return</div>
      <div class="metric-value ${r.cashOnCash >= 6 ? "green" : r.cashOnCash >= 2 ? "yellow" : "red"}">${fmtPct(r.cashOnCash)}</div>
      <div class="metric-sub">${ratingBadge(cocR)}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Gross Rent Multiplier</div>
      <div class="metric-value ${r.grm <= 8 ? "green" : r.grm <= 12 ? "yellow" : "red"}">${fmt(r.grm, 1)}x</div>
      <div class="metric-sub">${ratingBadge(grmR)}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Gross Yield</div>
      <div class="metric-value orange">${fmtPct(r.grossYield)}</div>
      <div class="metric-sub">Rent / Purchase Price</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Total ROI (w/ Appreciation)</div>
      <div class="metric-value ${r.totalROI >= 8 ? "green" : r.totalROI >= 4 ? "yellow" : "red"}">${fmtPct(r.totalROI)}</div>
      <div class="metric-sub">${fmtCurrency(r.totalAnnualReturn)} / year</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Debt Coverage Ratio</div>
      <div class="metric-value ${r.dcr >= 1.25 ? "green" : r.dcr >= 1.0 ? "yellow" : "red"}">${isFinite(r.dcr) ? fmt(r.dcr, 2) : "N/A"}</div>
      <div class="metric-sub">${ratingBadge(dcrR)}</div>
    </div>
  `;
  container.appendChild(primaryGrid);

  // --- Depreciation Metric ---
  const deprCard = document.createElement("div");
  deprCard.className = "metric-card highlight";
  deprCard.style.marginTop = "0.75rem";
  deprCard.innerHTML = `
    <div class="metric-label">Annual Depreciation Deduction (IRS 27.5yr)</div>
    <div class="metric-value purple">${fmtCurrency(r.annualDepreciation)}</div>
    <div class="metric-sub">
      Depreciable base: ${fmtCurrency(r.depreciableBase)} &nbsp;|&nbsp; Land (~${fmt(100 - (r.depreciableBase / r.purchasePrice) * 100, 0)}%): ${fmtCurrency(r.landValue)}
    </div>
    <div class="depreciation-note">
      Residential rental property depreciates over 27.5 years (IRS §168). Only the structure is depreciable — land value is excluded. This deduction reduces taxable rental income. Consult a CPA for your actual tax situation.
    </div>
  `;
  container.appendChild(deprCard);

  // --- Income & Expense Breakdown ---
  const breakdown = document.createElement("div");
  breakdown.className = "breakdown-card";
  breakdown.innerHTML = `
    <div class="breakdown-title">Income & Expense Breakdown</div>
    <div class="breakdown-row">
      <span class="label">Gross Annual Rent</span>
      <span class="amount plus">${fmtCurrency(r.annualGrossRent)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Vacancy Loss (${fmt(r.vacancyLoss / r.annualGrossRent * 100, 1)}%)</span>
      <span class="amount minus">- ${fmtCurrency(r.vacancyLoss)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Effective Gross Income</span>
      <span class="amount">${fmtCurrency(r.effectiveGrossIncome)}</span>
    </div>
    <div class="section-divider"></div>
    <div class="breakdown-row">
      <span class="label">Property Tax</span>
      <span class="amount minus">- ${fmtCurrency(r.propertyTaxAnnual)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Insurance</span>
      <span class="amount minus">- ${fmtCurrency(r.insuranceAnnual)}</span>
    </div>
    ${r.hoaAnnual > 0 ? `
    <div class="breakdown-row">
      <span class="label">HOA</span>
      <span class="amount minus">- ${fmtCurrency(r.hoaAnnual)}</span>
    </div>` : ""}
    <div class="breakdown-row">
      <span class="label">Maintenance</span>
      <span class="amount minus">- ${fmtCurrency(r.maintenanceAnnual)}</span>
    </div>
    ${r.managementFeeAnnual > 0 ? `
    <div class="breakdown-row">
      <span class="label">Management Fee</span>
      <span class="amount minus">- ${fmtCurrency(r.managementFeeAnnual)}</span>
    </div>` : ""}
    ${r.utilitiesAnnual > 0 ? `
    <div class="breakdown-row">
      <span class="label">Utilities</span>
      <span class="amount minus">- ${fmtCurrency(r.utilitiesAnnual)}</span>
    </div>` : ""}
    <div class="breakdown-row total">
      <span class="label">Net Operating Income (NOI)</span>
      <span class="amount total-val">${fmtCurrency(r.noi)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Annual Mortgage (P&I)</span>
      <span class="amount minus">- ${fmtCurrency(r.annualMortgage)}</span>
    </div>
    <div class="breakdown-row total">
      <span class="label">Annual Cash Flow</span>
      <span class="amount ${r.annualCashFlow >= 0 ? "plus" : "minus"}">${fmtCurrency(r.annualCashFlow)}</span>
    </div>
  `;
  container.appendChild(breakdown);

  // --- Investment Summary ---
  const investment = document.createElement("div");
  investment.className = "breakdown-card";
  investment.innerHTML = `
    <div class="breakdown-title">Investment Summary</div>
    <div class="breakdown-row">
      <span class="label">Purchase Price</span>
      <span class="amount">${fmtCurrency(r.purchasePrice)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Down Payment</span>
      <span class="amount">${fmtCurrency(r.downPayment)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Loan Amount</span>
      <span class="amount">${fmtCurrency(r.loanAmount)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Estimated Closing Costs</span>
      <span class="amount">${fmtCurrency(r.closingCosts)}</span>
    </div>
    <div class="breakdown-row total">
      <span class="label">Total Cash Invested</span>
      <span class="amount total-val">${fmtCurrency(r.totalCashInvested)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Monthly Mortgage (P&I)</span>
      <span class="amount">${fmtCurrency(r.monthlyMortgage)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Annual Appreciation (est.)</span>
      <span class="amount plus">${fmtCurrency(r.annualAppreciation)}</span>
    </div>
    <div class="breakdown-row">
      <span class="label">Expense Ratio</span>
      <span class="amount">${fmtPct(r.expenseRatio)}</span>
    </div>
  `;
  container.appendChild(investment);

  // --- Break-Even ---
  const beCard = document.createElement("div");
  beCard.className = "breakeven-card";
  beCard.innerHTML = `
    <div class="breakeven-title">Break-Even Analysis</div>
    <div class="breakeven-grid">
      <div class="breakeven-item">
        <div class="be-label">Min. Monthly Rent to Break Even</div>
        <div class="be-value">${fmtCurrency(r.breakEvenMonthlyRent)}</div>
      </div>
      <div class="breakeven-item">
        <div class="be-label">Your Rent vs. Break-Even</div>
        <div class="be-value" style="color: ${r.monthlyCashFlow >= 0 ? "var(--accent-green)" : "var(--accent-red)"}">
          ${r.monthlyCashFlow >= 0 ? "+" : ""}${fmtCurrency(r.monthlyCashFlow)} / mo
        </div>
      </div>
      <div class="breakeven-item">
        <div class="be-label">Months to Recoup Cash Invested</div>
        <div class="be-value">
          ${isFinite(r.monthsToBreakEven) ? fmt(r.monthsToBreakEven, 0) + " mo" : "∞"}
        </div>
      </div>
      <div class="breakeven-item">
        <div class="be-label">Years to Recoup</div>
        <div class="be-value">
          ${isFinite(r.monthsToBreakEven) ? fmt(r.monthsToBreakEven / 12, 1) + " yrs" : "N/A"}
        </div>
      </div>
    </div>
  `;
  container.appendChild(beCard);

  // --- Benchmarks ---
  const bench = document.createElement("div");
  bench.className = "benchmarks-card";
  bench.innerHTML = `
    <div class="benchmarks-title">US Market Benchmarks (2025)</div>
    <table class="benchmarks-table">
      <thead>
        <tr>
          <th>Metric</th>
          <th>Your Value</th>
          <th>Good Target</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>GRM</td>
          <td>${fmt(r.grm, 1)}x</td>
          <td>4 – 8x</td>
          <td class="${r.grm <= 8 ? "bench-good" : r.grm <= 12 ? "bench-fair" : "bench-poor"}">${r.grm <= 8 ? "Good" : r.grm <= 12 ? "Fair" : "High"}</td>
        </tr>
        <tr>
          <td>Cap Rate</td>
          <td>${fmtPct(r.capRate)}</td>
          <td>5% – 10%</td>
          <td class="${r.capRate >= 5 ? "bench-good" : r.capRate >= 3 ? "bench-fair" : "bench-poor"}">${r.capRate >= 5 ? "Good" : r.capRate >= 3 ? "Fair" : "Low"}</td>
        </tr>
        <tr>
          <td>Cash-on-Cash</td>
          <td>${fmtPct(r.cashOnCash)}</td>
          <td>6% – 12%</td>
          <td class="${r.cashOnCash >= 6 ? "bench-good" : r.cashOnCash >= 2 ? "bench-fair" : "bench-poor"}">${r.cashOnCash >= 6 ? "Good" : r.cashOnCash >= 2 ? "Fair" : "Low"}</td>
        </tr>
        <tr>
          <td>Gross Yield</td>
          <td>${fmtPct(r.grossYield)}</td>
          <td>6% – 10%+</td>
          <td class="${r.grossYield >= 6 ? "bench-good" : r.grossYield >= 4 ? "bench-fair" : "bench-poor"}">${r.grossYield >= 6 ? "Good" : r.grossYield >= 4 ? "Fair" : "Low"}</td>
        </tr>
        <tr>
          <td>DCR</td>
          <td>${isFinite(r.dcr) ? fmt(r.dcr, 2) : "N/A"}</td>
          <td>≥ 1.25</td>
          <td class="${r.dcr >= 1.25 ? "bench-good" : r.dcr >= 1.0 ? "bench-fair" : "bench-poor"}">${r.dcr >= 1.25 ? "Good" : r.dcr >= 1.0 ? "Fair" : "Low"}</td>
        </tr>
        <tr>
          <td>Expense Ratio</td>
          <td>${fmtPct(r.expenseRatio)}</td>
          <td>35% – 50%</td>
          <td class="${r.expenseRatio <= 50 ? "bench-good" : r.expenseRatio <= 60 ? "bench-fair" : "bench-poor"}">${r.expenseRatio <= 50 ? "Good" : r.expenseRatio <= 60 ? "Fair" : "High"}</td>
        </tr>
      </tbody>
    </table>
  `;
  container.appendChild(bench);
}

// ===== FORM LOGIC =====

function getInputs() {
  const v = (id) => parseFloat(document.getElementById(id).value) || 0;
  return {
    purchasePrice: v("purchase-price"),
    downPaymentPct: v("down-payment-pct"),
    loanRate: v("loan-rate"),
    loanTerm: v("loan-term"),
    monthlyRent: v("monthly-rent"),
    vacancyRatePct: v("vacancy-rate"),
    propertyTaxAnnual: v("property-tax"),
    insuranceAnnual: v("insurance"),
    hoaMonthly: v("hoa-monthly"),
    maintenanceAnnual: v("maintenance"),
    managementFeePct: v("management-fee"),
    utilitiesMonthly: v("utilities-monthly"),
    closingCostsPct: v("closing-costs-pct"),
    appreciationRatePct: v("appreciation-rate"),
    landValuePct: v("land-value-pct"),
  };
}

function validateInputs(inputs) {
  if (inputs.purchasePrice <= 0) {
    alert("Please enter a valid purchase price.");
    return false;
  }
  if (inputs.monthlyRent <= 0) {
    alert("Please enter a valid monthly rent.");
    return false;
  }
  if (inputs.downPaymentPct < 0 || inputs.downPaymentPct >= 100) {
    alert("Down payment must be between 0% and 99%.");
    return false;
  }
  if (inputs.loanRate < 0 || inputs.loanRate > 30) {
    alert("Loan rate must be between 0% and 30%.");
    return false;
  }
  if (inputs.loanTerm <= 0 || inputs.loanTerm > 50) {
    alert("Loan term must be between 1 and 50 years.");
    return false;
  }
  return true;
}

function handleCalculate() {
  const inputs = getInputs();
  if (!validateInputs(inputs)) return;
  const results = calculate(inputs);
  renderResults(results);
  document.getElementById("results-section").scrollIntoView({ behavior: "smooth", block: "start" });
}

function handleReset() {
  document.getElementById("calculator-form").reset();
  setDefaults();
  const container = document.getElementById("results-output");
  container.innerHTML = `
    <div class="result-placeholder">
      <div class="placeholder-icon">📊</div>
      <p>Enter your property details and click<br><strong>Calculate Returns</strong> to see results.</p>
    </div>
  `;
}

function setDefaults() {
  const defaults = {
    "purchase-price": 350000,
    "down-payment-pct": 20,
    "loan-rate": 7.25,
    "loan-term": 30,
    "monthly-rent": 2400,
    "vacancy-rate": 5,
    "property-tax": 4200,
    "insurance": 1500,
    "hoa-monthly": 0,
    "maintenance": 2100,
    "management-fee": 8,
    "utilities-monthly": 0,
    "closing-costs-pct": 3,
    "appreciation-rate": 3,
    "land-value-pct": 20,
  };
  for (const [id, val] of Object.entries(defaults)) {
    const el = document.getElementById(id);
    if (el) el.value = val;
  }
}

// ===== CLIPBOARD (donate addresses) =====

function setupDonateClick() {
  document.querySelectorAll(".donate-address").forEach((el) => {
    el.addEventListener("click", () => {
      const addr = el.dataset.address;
      if (!addr) return;
      navigator.clipboard.writeText(addr).then(() => {
        el.classList.add("copied");
        const original = el.innerHTML;
        el.innerHTML = `<span class="coin-label">✓ Copied!</span>`;
        setTimeout(() => {
          el.innerHTML = original;
          el.classList.remove("copied");
        }, 1800);
      });
    });
  });
}

// ===== INIT =====

document.addEventListener("DOMContentLoaded", () => {
  setDefaults();
  setupDonateClick();

  document.getElementById("btn-calculate").addEventListener("click", handleCalculate);
  document.getElementById("btn-reset").addEventListener("click", handleReset);

  // Allow Enter key to trigger calculation from any input
  document.getElementById("calculator-form").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleCalculate();
    }
  });
});
