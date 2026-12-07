/**
 * SIDI-CAM — Simulateur budgétaire de chantier en FCFA
 * Master Design SARL
 */
(function (global) {
  'use strict';

  function calculate() {
    const { SIMULATOR_CONFIG } = global.SIDICAM.data;
    const { t, formatFCFA } = global.SIDICAM.i18n;

    const surface = Number(document.getElementById('simSurfaceRange').value) || 120;
    const type = document.getElementById('simTypeSelect').value;
    const system = document.getElementById('simSystemSelect').value;
    const location = document.getElementById('simLocationSelect').value;

    document.getElementById('simSurfaceBadge').textContent = `${surface} m²`;

    const baseRate = SIMULATOR_CONFIG.baseRatePerSqm[type] || 215000;
    const sysMult = SIMULATOR_CONFIG.systemMultiplier[system] || 1;
    const locMult = SIMULATOR_CONFIG.locationMultiplier[location] || 1;

    const ratePerSqm = Math.round((baseRate * sysMult * locMult) / 100) * 100;
    const totalCost = ratePerSqm * surface;

    document.getElementById('simTotalCost').textContent = formatFCFA(totalCost);
    document.getElementById('simPerSqmCost').textContent = `${formatFCFA(ratePerSqm)} / m²`;

    const shares = SIMULATOR_CONFIG.breakdownShares[system] || SIMULATOR_CONFIG.breakdownShares.parpaing;
    const grosCost = Math.round(totalCost * shares.gros);
    const mursCost = Math.round(totalCost * shares.murs);
    const secondCost = totalCost - grosCost - mursCost;

    document.getElementById('barSegGros').style.width = `${Math.round(shares.gros * 100)}%`;
    document.getElementById('barSegMurs').style.width = `${Math.round(shares.murs * 100)}%`;
    document.getElementById('barSegSecond').style.width = `${Math.round(shares.second * 100)}%`;

    document.getElementById('simBreakdownList').innerHTML = `
      <div class="sim-breakdown-item">
        <span><span class="sim-legend-dot" style="background:var(--md-anthracite-blue);"></span>${t('sim.post.gros')} (${Math.round(shares.gros * 100)}%)</span>
        <strong>${formatFCFA(grosCost)}</strong>
      </div>
      <div class="sim-breakdown-item">
        <span><span class="sim-legend-dot" style="background:var(--md-dark-cyan);"></span>${t('sim.post.murs')} (${Math.round(shares.murs * 100)}%)</span>
        <strong>${formatFCFA(mursCost)}</strong>
      </div>
      <div class="sim-breakdown-item">
        <span><span class="sim-legend-dot" style="background:var(--md-warm-anthracite);"></span>${t('sim.post.second')} (${Math.round(shares.second * 100)}%)</span>
        <strong>${formatFCFA(secondCost)}</strong>
      </div>
    `;

    const insightEl = document.getElementById('simBtcInsight');
    insightEl.style.display = system === 'btc' ? 'block' : 'none';
  }

  function init() {
    ['simSurfaceRange', 'simTypeSelect', 'simSystemSelect', 'simLocationSelect'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', calculate);
      if (el) el.addEventListener('change', calculate);
    });

    document.getElementById('simMatchPlansBtn').addEventListener('click', () => {
      const surface = Number(document.getElementById('simSurfaceRange').value) || 120;
      global.SIDICAM.catalog.filterBySurfaceCeiling(surface);
    });

    calculate();
  }

  global.SIDICAM = global.SIDICAM || {};
  global.SIDICAM.simulator = { init, calculate };
})(window);
