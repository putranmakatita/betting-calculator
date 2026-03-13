const $ = id => document.getElementById(id);
function safeNum(v) { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; }
function formatMoney(amount, currency, rate) {
    rate = rate || 15000;
    if (currency === 'usd') {
        return '$' + (amount / rate).toFixed(2);
    } else {
        const val = Math.round(amount);
        return 'Rp ' + val.toLocaleString('id-ID');
    }
}

// Kelly
function calcKelly(bankroll, p, odds, frac = 1) {
    const b = odds - 1;
    const q = 1 - p;
    if (b <= 0) {
        return { error: 'Odds must be > 1.0 (decimal odds).' };
    }
    const raw = (b * p - q) / b; // raw Kelly fraction
    const f = raw * frac;
    const bet = Math.max(0, bankroll * f);
    return { rawKelly: raw, fraction: f, bet: bet, b: b };
}

// EV (per unit stake)
function calcEVUnit(p, odds) {
    const b = odds - 1;
    const q = 1 - p;
    return p * b - q; // EV per unit stake
}

// Martingale table
function calcMartingale(bankroll, startBet, rounds) {
    const base = startBet > 0 ? startBet : Math.max(1, Math.round(bankroll * 0.02));
    const rows = [];
    let cumulative = 0;
    for (let i = 0; i < rounds; i++) {
        const bet = Math.round(base * Math.pow(2, i));
        cumulative += bet;
        rows.push({ round: i + 1, bet: bet, cumulative: cumulative });
    }
    return { base, rows };
}


function showField(id, show) {
    $(id).style.display = show ? 'block' : 'none';
}

function updateFieldsForStrategy() {
    const strat = $('strategy').value;
    // default show/hide
    // Bankroll is shown for Kelly & Martingale; EV uses Stake (but can still show Bankroll as reference)
    showField('field-bankroll', strat !== 'ev' ? true : true); // keep bankroll visible for reference
    showField('field-prob', strat !== 'martingale' ? true : true); // show prob for Kelly/EV, optional for martingale
    showField('field-odds', strat !== 'martingale' ? true : false); // odds used by Kelly & EV
    showField('field-kelly', strat === 'kelly');
    showField('field-ev-stake', strat === 'ev');
    showField('field-martingale', strat === 'martingale');

    // update description text / formula / guide
    if (strat === 'kelly') {
        $('descTitle').innerText = 'Kelly Criterion';
        $('descTag').innerText = 'Mathematical';
        $('descText').innerText = 'Kelly finds the optimal fraction of your bankroll to maximize long-term growth (requires estimated win probability and odds).';
        $('formulaBox').innerHTML = 'f* = (b·p − q) / b<br>where b = odds − 1, p = win prob (0–1), q = 1 − p.';
        $('howTo').innerHTML = `
      <strong>How to use Kelly (step-by-step):</strong>
      <ol>
        <li><strong>Bankroll</strong>: enter total capital you can risk (e.g., Rp 5,000,000).</li>
        <li><strong>Win Probability (%)</strong>: estimate your probability of winning (e.g., 55 → 0.55).</li>
        <li><strong>Decimal Odds</strong>: enter bookmaker odds (e.g., 2.00).</li>
        <li><strong>Fractional Kelly</strong>: choose fraction to reduce volatility (0.5 = half-Kelly).</li>
        <li>Press <em>Calculate</em>. The result shows <em>recommended stake</em> = bankroll × (fractional Kelly).</li>
      </ol>
      <div class="muted">Interpretation: If raw Kelly ≤ 0, there is no positive edge → do not bet. Fractional Kelly reduces drawdown risk.</div>
    `;
        $('details').innerHTML = '';
    }

    else if (strat === 'ev') {
        $('descTitle').innerText = 'Expected Value (EV)';
        $('descTag').innerText = 'Statistical';
        $('descText').innerText = 'EV measures average profit per unit stake. Positive EV → profitable in long run.';
        $('formulaBox').innerHTML = 'EV per unit stake = p·(odds−1) − (1−p)<br>EV for stake S = EV_unit × S';
        $('howTo').innerHTML = `
      <strong>How to use EV (step-by-step):</strong>
      <ol>
        <li><strong>Win Probability (%)</strong>: estimate probability of winning.</li>
        <li><strong>Decimal Odds</strong>: enter bookmaker odds (e.g., 2.00).</li>
        <li><strong>Stake</strong>: enter the stake amount to evaluate (or leave blank to use suggested 1% of bankroll).</li>
        <li>Press <em>Calculate</em>. The result shows expected profit (or loss) for that stake.</li>
      </ol>
      <div class="muted">Interpretation: EV > 0 means favorable on average. EV alone does not tell how much to stake — combine with Kelly or bankroll rules.</div>
    `;
        $('details').innerHTML = '';
    }

    else { // martingale
        $('descTitle').innerText = 'Martingale System';
        $('descTag').innerText = 'Progression';
        $('descText').innerText = 'Martingale doubles the stake after each loss to try to recover losses plus win initial stake. High tail risk.';
        $('formulaBox').innerHTML = 'Bet sequence: B, 2B, 4B, 8B, ...<br>Required bankroll for n losses: B × (2^{n+1} − 1)';
        $('howTo').innerHTML = `
      <strong>How to use Martingale (step-by-step):</strong>
      <ol>
        <li><strong>Bankroll</strong>: enter total capital available.</li>
        <li><strong>Starting Bet</strong>: set base stake (leave blank → 2% bankroll recommended).</li>
        <li><strong>Max Rounds</strong>: number of doublings to consider (each round doubles stake).</li>
        <li>Press <em>Calculate</em>. The app shows the doubling table and cumulative requirements.</li>
      </ol>
      <div class="muted">Warning: a long losing streak requires exponentially larger bets and can exhaust bankroll quickly. Martingale is high-risk.</div>
    `;
        $('details').innerHTML = '';
    }
}

function updateKellyPctLabel() {
    const v = parseFloat($('kellyFrac').value);
    $('kellyPct').innerText = Math.round(v * 100) + '%';
}

/* ---------- Event wiring ---------- */
$('strategy').addEventListener('change', () => {
    updateFieldsForStrategy();
    clearResult();
});
$('kellyFrac').addEventListener('input', updateKellyPctLabel);
$('resetBtn').addEventListener('click', () => {
    // reset defaults
    $('strategy').value = 'kelly';
    $('currency').value = 'idr';
    $('rate').value = 15000;
    $('bankroll').value = 5000000;
    $('prob').value = 55;
    $('odds').value = 2.00;
    $('kellyFrac').value = 1; updateKellyPctLabel();
    $('evStake').value = '';
    $('martStart').value = '';
    $('martRounds').value = 10;
    $('warning').style.display = 'none';
    updateFieldsForStrategy();
    clearResult();
});

/* ---------- Clear result ---------- */
function clearResult() {
    $('resultMain').innerText = '—';
    $('resultSub').innerText = 'Fill inputs and click Calculate';
    $('details').innerHTML = '';
}

/* ---------- Main Calculate ---------- */
$('calculateBtn').addEventListener('click', () => {
    $('warning').style.display = 'none';
    const strat = $('strategy').value;
    const currency = $('currency').value;
    const rate = Math.max(1, safeNum($('rate').value) || 15000);

    const bankroll = Math.max(0, safeNum($('bankroll').value));
    const probPct = safeNum($('prob').value);
    const p = Math.max(0, Math.min(1, probPct / 100));
    const odds = Math.max(1.01, safeNum($('odds').value));
    const frac = Math.max(0, Math.min(1, safeNum($('kellyFrac').value)));

    // basic validation
    if (bankroll <= 0) { $('warning').style.display = 'block'; $('warning').innerText = 'Please enter a positive Bankroll.'; return; }
    if (strat !== 'martingale' && (isNaN(p) || p < 0 || p > 1)) { $('warning').style.display = 'block'; $('warning').innerText = 'Win Probability must be between 0 and 100.'; return; }
    if ((strat === 'kelly' || strat === 'ev') && odds <= 1) { $('warning').style.display = 'block'; $('warning').innerText = 'Decimal odds must be greater than 1.0.'; return; }

    // RUN chosen strategy
    if (strat === 'kelly') {
        const res = calcKelly(bankroll, p, odds, frac);
        if (res.error) {
            $('resultMain').innerText = 'Invalid odds';
            $('resultSub').innerText = res.error;
            return;
        }
        const rawPerc = Math.round(res.rawKelly * 10000) / 100; // raw % with 2 decimals
        const finalPerc = Math.round(res.fraction * 10000) / 100;
        const bet = Math.round(res.bet);
        const betFmt = formatMoney(bet, currency, rate);
        if (res.rawKelly <= 0) {
            $('resultMain').innerText = 'No bet (no positive edge)';
            $('resultSub').innerText = `Raw Kelly f* = ${rawPerc}% → edge non-positive.`;
            $('details').innerHTML = `<div class="muted">b (odds−1) = ${res.b.toFixed(3)}. Raw Kelly ≤ 0 ( (${res.b.toFixed(3)} × ${p}) − ${(1 - p).toFixed(3)}) ≤ 0 ).</div>`;
        } else {
            $('resultMain').innerText = betFmt;
            $('resultSub').innerText = `Recommended stake (${finalPerc}% of bankroll) — raw Kelly f* = ${rawPerc}% (fraction applied: ${Math.round(frac * 10000) / 100}%).`;
            $('details').innerHTML = `
        <table>
          <tr><th>Bankroll</th><td>${formatMoney(bankroll, currency, rate)}</td></tr>
          <tr><th>Odds (decimal)</th><td>${odds.toFixed(2)}</td></tr>
          <tr><th>Win Prob</th><td>${(p * 100).toFixed(2)}%</td></tr>
          <tr><th>Raw Kelly f*</th><td>${rawPerc}%</td></tr>
          <tr><th>Applied fraction</th><td>${(Math.round(frac * 10000) / 100)}%</td></tr>
          <tr><th>Final fraction</th><td>${finalPerc}%</td></tr>
          <tr><th>Recommended stake</th><td><strong>${betFmt}</strong></td></tr>
        </table>
        <div class="muted" style="margin-top:8px">Interpretation: Kelly maximizes geometric growth. Consider fractional Kelly to reduce variance. This calculation assumes your probability estimate is accurate.</div>
      `;
        }
    }

    else if (strat === 'ev') {
        // stake
        let stake = Math.max(0, safeNum($('evStake').value));
        if (stake <= 0) stake = Math.max(1, Math.round(bankroll * 0.01)); // suggest 1% of bankroll if blank
        const evUnit = calcEVUnit(p, odds); // per unit stake
        const ev = evUnit * stake;
        const evFmt = formatMoney(ev, currency, rate);
        $('resultMain').innerText = evFmt;
        $('resultSub').innerText = `EV for stake ${formatMoney(stake, currency, rate)} (EV/unit = ${evUnit.toFixed(4)})`;
        let advice = '';
        if (evUnit > 0) advice = 'Positive EV → favorable bet on average.';
        else if (evUnit === 0) advice = 'Zero EV → fair bet.';
        else advice = 'Negative EV → unfavorable on average; consider avoiding or lowering stake.';
        $('details').innerHTML = `
      <table>
        <tr><th>Stake</th><td>${formatMoney(stake, currency, rate)}</td></tr>
        <tr><th>Odds (decimal)</th><td>${odds.toFixed(2)}</td></tr>
        <tr><th>Win Prob</th><td>${(p * 100).toFixed(2)}%</td></tr>
        <tr><th>EV per unit</th><td>${evUnit.toFixed(6)}</td></tr>
        <tr><th>Expected Value</th><td><strong>${evFmt}</strong></td></tr>
      </table>
      <div class="muted" style="margin-top:8px">${advice} Formula: EV = stake × (p·(odds−1) − (1−p)).</div>
    `;
    }

    else if (strat === 'martingale') {
        const rounds = Math.min(20, Math.max(1, Math.round(safeNum($('martRounds').value) || 10)));
        let start = Math.round(safeNum($('martStart').value));
        if (start <= 0) start = Math.max(1, Math.round(bankroll * 0.02)); // default 2%
        const mart = calcMartingale(bankroll, start, rounds);
        // prepare table
        let rowsHTML = `<table><thead><tr><th>Round</th><th>Bet</th><th>Cumulative stake</th><th>Required bankroll</th></tr></thead><tbody>`;
        mart.rows.forEach(r => {
            rowsHTML += `<tr><td>${r.round}</td><td>${formatMoney(r.bet, currency, rate)}</td><td>${formatMoney(r.cumulative, currency, rate)}</td><td>${formatMoney(r.cumulative, currency, rate)}</td></tr>`;
        });
        rowsHTML += `</tbody></table>`;
        $('resultMain').innerText = formatMoney(mart.base, currency, rate) + ' (start)';
        $('resultSub').innerText = `Doubling for ${rounds} rounds — required to survive ${rounds} losses = ${formatMoney(mart.rows[mart.rows.length - 1].cumulative, currency, rate)}`;
        $('details').innerHTML = rowsHTML + `<div class="muted" style="margin-top:8px">Interpretation: Martingale gives small wins often but can cause catastrophic loss if consecutive losses exceed capacity. Required bankroll grows ~2^{n}.</div>`;
    }

});

/* initialize UI */
updateFieldsForStrategy();
updateKellyPctLabel();
clearResult();