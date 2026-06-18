/* ╔══════════════════════════════════════════╗
   ║  CALCULATOR – SCRIPT.JS                ║
   ╚══════════════════════════════════════════╝ */

(function () {
  'use strict';

  /* ═══════════════════════════════════════════
     1. DOM REFERENCES
     ═══════════════════════════════════════════ */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const loader          = $('#loader');
  const displayExpr     = $('#display-expr');
  const displayResult   = $('#display-result');
  const btnGrid         = $('#btn-grid');
  const sciGrid         = $('#sci-grid');
  const calcPanel       = $('#panel-calculator');
  const converterPanel  = $('#panel-converter');
  const historyPanel    = $('#panel-history');
  const historyList     = $('#history-list');
  const historyEmpty    = $('#history-empty');

  const btnHistoryTog   = $('#btn-history-toggle');
  const btnClearHistory = $('#btn-clear-history');

  const convFromSelect  = $('#conv-from-select');
  const convToSelect    = $('#conv-to-select');
  const convInput       = $('#conv-input');
  const convResult      = $('#conv-result');
  const convSwap        = $('#conv-swap');

  const modeTabs        = $$('.mode-tab');
  const convCatTabs     = $$('.conv-tab');


  /* ═══════════════════════════════════════════
     2. STATE
     ═══════════════════════════════════════════ */
  let expression     = '';
  let lastResult     = '';
  let openParens     = 0;
  let isNewResult    = false;
  let currentMode    = 'standard';   // standard | scientific | converter
  let historyVisible = false;
  let history        = [];


  /* ═══════════════════════════════════════════
     3. LOADING SCREEN
     ═══════════════════════════════════════════ */
  window.addEventListener('load', () => {
    setTimeout(() => loader.classList.add('done'), 800);
  });


  /* ═══════════════════════════════════════════
     4. RIPPLE EFFECT
     ═══════════════════════════════════════════ */
  function addRipple(btn, e) {
    const rect = btn.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    btn.style.setProperty('--ripple-x', x + '%');
    btn.style.setProperty('--ripple-y', y + '%');
    btn.classList.remove('ripple');
    void btn.offsetWidth;
    btn.classList.add('ripple');
    setTimeout(() => btn.classList.remove('ripple'), 550);
  }


  /* ═══════════════════════════════════════════
     5. CALCULATOR ENGINE
     ═══════════════════════════════════════════ */

  function updateDisplay() {
    displayExpr.textContent = expression || '';
    /* Format result for display */
    let disp = lastResult || '0';
    if (disp.length > 16) disp = parseFloat(disp).toPrecision(12);
    displayResult.textContent = disp;
  }

  function flashResult() {
    displayResult.classList.remove('flash');
    void displayResult.offsetWidth;
    displayResult.classList.add('flash');
  }

  function pulseEquals() {
    const eq = $('#btn-equals');
    eq.classList.remove('pulse');
    void eq.offsetWidth;
    eq.classList.add('pulse');
  }

  /* Factorial helper */
  function factorial(n) {
    n = Math.round(n);
    if (n < 0) return NaN;
    if (n === 0 || n === 1) return 1;
    if (n > 170) return Infinity;
    let result = 1;
    for (let i = 2; i <= n; i++) result *= i;
    return result;
  }

  /* Safe evaluate: convert display expression to JS-evaluable expression */
  function safeEvaluate(expr) {
    if (!expr) return '';
    let e = expr;

    /* Replace display symbols with JS operators */
    e = e.replace(/×/g, '*');
    e = e.replace(/÷/g, '/');
    e = e.replace(/−/g, '-');

    /* Replace functions */
    e = e.replace(/sin\(/g, 'Math.sin((Math.PI/180)*');
    e = e.replace(/cos\(/g, 'Math.cos((Math.PI/180)*');
    e = e.replace(/tan\(/g, 'Math.tan((Math.PI/180)*');
    e = e.replace(/log\(/g, 'Math.log10(');
    e = e.replace(/ln\(/g, 'Math.log(');
    e = e.replace(/sqrt\(/g, 'Math.sqrt(');
    e = e.replace(/abs\(/g, 'Math.abs(');
    e = e.replace(/exp\(/g, 'Math.exp(');

    /* Replace π and e constants */
    e = e.replace(/π/g, 'Math.PI');
    /* Only replace standalone 'e' that is the math constant (preceded by nothing or operator) */
    e = e.replace(/(?<![a-zA-Z])E(?![a-zA-Z(xp])/g, 'Math.E');

    /* Factorials: match number then ! */
    e = e.replace(/([\d.]+)!/g, 'factorial($1)');

    /* Power */
    e = e.replace(/\^/g, '**');

    /* Close unclosed parens */
    let opens = (e.match(/\(/g) || []).length;
    let closes = (e.match(/\)/g) || []).length;
    while (closes < opens) { e += ')'; closes++; }

    try {
      /* Only allow safe characters */
      if (/[^0-9+\-*/.()%,Mathsincolgqrtabexpfactorialw\s^!PIE]/.test(e.replace(/Math\.\w+/g, ''))) {
        return 'Error';
      }
      // eslint-disable-next-line no-eval
      let result = Function('"use strict"; return (' + e + ')')();
      if (result === undefined || result === null) return 'Error';
      if (typeof result === 'number' && !isFinite(result)) {
        return result === Infinity ? '∞' : result === -Infinity ? '-∞' : 'Error';
      }
      /* Round to avoid floating point noise */
      if (typeof result === 'number') {
        result = parseFloat(result.toPrecision(14));
      }
      return String(result);
    } catch (err) {
      return 'Error';
    }
  }

  /* ── Input handling ── */
  function handleInput(action) {

    /* If we just computed a result and user presses a number, start fresh */
    if (isNewResult && /^[0-9.]$/.test(action)) {
      expression = '';
      lastResult = '';
      isNewResult = false;
    }
    /* If we just computed and user presses an operator, continue from result */
    if (isNewResult && /^[+\-×÷^]$/.test(action)) {
      expression = lastResult;
      isNewResult = false;
    }

    switch (action) {
      /* ── Clear ── */
      case 'clear':
        expression = '';
        lastResult = '';
        openParens = 0;
        isNewResult = false;
        break;

      /* ── Backspace ── */
      case 'backspace':
        if (isNewResult) {
          expression = '';
          lastResult = '';
          isNewResult = false;
        } else {
          const removed = expression.slice(-1);
          if (removed === '(') openParens--;
          if (removed === ')') openParens++;
          expression = expression.slice(0, -1);
        }
        break;

      /* ── Equals ── */
      case '=': {
        if (!expression) break;
        const result = safeEvaluate(expression);
        if (result !== 'Error') {
          addHistory(expression, result);
          lastResult = result;
          isNewResult = true;
          pulseEquals();
          flashResult();
        } else {
          lastResult = 'Error';
          isNewResult = true;
        }
        updateDisplay();
        return;
      }

      /* ── Percentage (standard mode) ── */
      case 'pct-std':
        if (expression) {
          const result = safeEvaluate(expression);
          if (result !== 'Error') {
            lastResult = String(parseFloat(result) / 100);
            expression = lastResult;
          }
        }
        break;

      /* ── Operators ── */
      case '+': case '-': case '×': case '÷':
        isNewResult = false;
        if (expression && /[+\-×÷]$/.test(expression)) {
          expression = expression.slice(0, -1) + action;
        } else if (expression || action === '-') {
          expression += action;
        }
        break;

      /* ── Scientific functions ── */
      case 'sin': case 'cos': case 'tan':
      case 'log': case 'ln': case 'sqrt':
      case 'abs': case 'exp':
        isNewResult = false;
        expression += action + '(';
        openParens++;
        break;

      case 'pow':
        isNewResult = false;
        expression += '^';
        break;

      case 'factorial':
        isNewResult = false;
        expression += '!';
        break;

      case 'pi':
        isNewResult = false;
        expression += 'π';
        break;

      case 'e':
        isNewResult = false;
        expression += 'E';
        break;

      case 'pct':
        if (expression) {
          const result = safeEvaluate(expression);
          if (result !== 'Error') {
            lastResult = String(parseFloat(result) / 100);
            expression = lastResult;
          }
        }
        break;

      case 'open-paren':
        isNewResult = false;
        expression += '(';
        openParens++;
        break;

      case 'close-paren':
        if (openParens > 0) {
          isNewResult = false;
          expression += ')';
          openParens--;
        }
        break;

      case 'inv':
        if (expression) {
          const result = safeEvaluate(expression);
          if (result !== 'Error' && parseFloat(result) !== 0) {
            lastResult = String(1 / parseFloat(result));
            expression = lastResult;
            isNewResult = true;
            flashResult();
          }
        }
        break;

      /* ── Decimal ── */
      case '.': {
        isNewResult = false;
        /* Prevent duplicate decimals in current number */
        const parts = expression.split(/[+\-×÷^(]/);
        const lastPart = parts[parts.length - 1];
        if (!lastPart.includes('.')) expression += '.';
        break;
      }

      /* ── Numbers ── */
      default:
        if (/^[0-9]$/.test(action)) {
          isNewResult = false;
          expression += action;
        }
        break;
    }

    /* Live preview result */
    if (expression && !/^[+\-×÷]$/.test(action)) {
      const preview = safeEvaluate(expression);
      if (preview !== 'Error' && preview !== '') {
        lastResult = preview;
      }
    }

    updateDisplay();
  }


  /* ═══════════════════════════════════════════
     6. BUTTON CLICK HANDLING
     ═══════════════════════════════════════════ */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn');
    if (!btn) return;
    const action = btn.dataset.action;
    if (!action) return;
    addRipple(btn, e);
    handleInput(action);
  });


  /* ═══════════════════════════════════════════
     7. KEYBOARD SUPPORT
     ═══════════════════════════════════════════ */
  document.addEventListener('keydown', (e) => {
    if (currentMode === 'converter') return; /* Ignore when converter is active */

    const key = e.key;
    let action = null;

    if (/^[0-9]$/.test(key)) action = key;
    else if (key === '.') action = '.';
    else if (key === '+') action = '+';
    else if (key === '-') action = '-';
    else if (key === '*') action = '×';
    else if (key === '/') { e.preventDefault(); action = '÷'; }
    else if (key === '%') action = 'pct-std';
    else if (key === '^') action = 'pow';
    else if (key === '(') action = 'open-paren';
    else if (key === ')') action = 'close-paren';
    else if (key === '!' ) action = 'factorial';
    else if (key === 'Enter' || key === '=') { e.preventDefault(); action = '='; }
    else if (key === 'Backspace') action = 'backspace';
    else if (key === 'Escape') action = 'clear';
    else if (key === 'Delete') action = 'clear';

    if (action) {
      handleInput(action);
      /* Visual feedback on grid button */
      const btn = document.querySelector(`.btn[data-action="${action}"]`);
      if (btn) {
        btn.classList.add('ripple');
        setTimeout(() => btn.classList.remove('ripple'), 400);
      }
    }
  });


  /* ═══════════════════════════════════════════
     8. MODE SWITCHING
     ═══════════════════════════════════════════ */
  modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.mode;
      if (mode === currentMode) return;

      modeTabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      });

      currentMode = mode;

      /* Show / hide panels */
      if (mode === 'standard') {
        calcPanel.classList.remove('hidden');
        converterPanel.classList.add('hidden');
        sciGrid.classList.remove('open');
        calcPanel.classList.remove('sci-active');
      } else if (mode === 'scientific') {
        calcPanel.classList.remove('hidden');
        converterPanel.classList.add('hidden');
        sciGrid.classList.add('open');
        calcPanel.classList.add('sci-active');
      } else if (mode === 'converter') {
        calcPanel.classList.add('hidden');
        converterPanel.classList.remove('hidden');
        sciGrid.classList.remove('open');
      }
    });
  });


  /* ═══════════════════════════════════════════
     9. HISTORY
     ═══════════════════════════════════════════ */
  function addHistory(expr, result) {
    const entry = {
      expr,
      result,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    history.unshift(entry);
    if (history.length > 50) history.pop();
    renderHistory();
  }

  function renderHistory() {
    historyList.innerHTML = '';
    if (history.length === 0) {
      historyEmpty.style.display = '';
      return;
    }
    historyEmpty.style.display = 'none';

    history.forEach((entry, i) => {
      const li = document.createElement('li');
      li.className = 'history-item';
      li.innerHTML = `
        <div class="history-expr">${escapeHtml(entry.expr)}</div>
        <div class="history-ans">= ${escapeHtml(entry.result)}</div>
        <div class="history-time">${escapeHtml(entry.time)}</div>
      `;
      li.addEventListener('click', () => {
        expression = entry.result;
        lastResult = entry.result;
        isNewResult = true;
        updateDisplay();
        /* Switch to calc if needed */
        if (currentMode === 'converter') {
          document.querySelector('[data-mode="standard"]').click();
        }
      });
      historyList.appendChild(li);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /* Toggle history panel */
  btnHistoryTog.addEventListener('click', () => {
    historyVisible = !historyVisible;
    historyPanel.classList.toggle('hidden', !historyVisible);
    btnHistoryTog.classList.toggle('active-toggle', historyVisible);
  });

  /* Clear history */
  btnClearHistory.addEventListener('click', () => {
    history = [];
    renderHistory();
  });


  /* ═══════════════════════════════════════════
     10. UNIT CONVERTER
     ═══════════════════════════════════════════ */
  const conversions = {
    length: {
      units: ['Meter', 'Centimeter', 'Kilometer', 'Millimeter', 'Inch', 'Feet'],
      /* Everything relative to Meter */
      toBase: { Meter: 1, Centimeter: 0.01, Kilometer: 1000, Millimeter: 0.001, Inch: 0.0254, Feet: 0.3048 },
    },
    weight: {
      units: ['Kilogram', 'Gram', 'Pound'],
      toBase: { Kilogram: 1, Gram: 0.001, Pound: 0.453592 },
    },
    temperature: {
      units: ['Celsius', 'Fahrenheit'],
      special: true,
      convert(val, from, to) {
        if (from === to) return val;
        if (from === 'Celsius' && to === 'Fahrenheit') return val * 9 / 5 + 32;
        if (from === 'Fahrenheit' && to === 'Celsius') return (val - 32) * 5 / 9;
        return val;
      },
    },
    time: {
      units: ['Seconds', 'Minutes', 'Hours'],
      toBase: { Seconds: 1, Minutes: 60, Hours: 3600 },
    },
  };

  let currentConvCategory = 'length';

  function populateConvDropdowns() {
    const cat = conversions[currentConvCategory];
    const units = cat.units;
    convFromSelect.innerHTML = '';
    convToSelect.innerHTML = '';
    units.forEach((u, i) => {
      convFromSelect.add(new Option(u, u));
      convToSelect.add(new Option(u, u));
    });
    if (units.length > 1) convToSelect.selectedIndex = 1;
    doConvert();
  }

  function doConvert() {
    const val = parseFloat(convInput.value);
    if (isNaN(val)) { convResult.textContent = '—'; return; }

    const from = convFromSelect.value;
    const to   = convToSelect.value;
    const cat  = conversions[currentConvCategory];

    let result;
    if (cat.special) {
      result = cat.convert(val, from, to);
    } else {
      result = val * cat.toBase[from] / cat.toBase[to];
    }

    /* Format nicely */
    result = parseFloat(result.toPrecision(10));
    convResult.textContent = `${result} ${to}`;
  }

  /* Category tabs */
  convCatTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      convCatTabs.forEach((t) => t.classList.toggle('active', t === tab));
      currentConvCategory = tab.dataset.cat;
      populateConvDropdowns();
    });
  });

  /* Live conversion */
  convInput.addEventListener('input', doConvert);
  convFromSelect.addEventListener('change', doConvert);
  convToSelect.addEventListener('change', doConvert);

  /* Swap */
  convSwap.addEventListener('click', () => {
    const temp = convFromSelect.value;
    convFromSelect.value = convToSelect.value;
    convToSelect.value = temp;
    doConvert();
  });

  /* Init converter */
  populateConvDropdowns();


  /* ═══════════════════════════════════════════
     11. MAGNETIC HOVER EFFECT
     ═══════════════════════════════════════════ */
  const magnetStrength = 4;
  document.addEventListener('mousemove', (e) => {
    const btns = document.querySelectorAll('.btn');
    btns.forEach((btn) => {
      const rect = btn.getBoundingClientRect();
      const bx = rect.left + rect.width / 2;
      const by = rect.top + rect.height / 2;
      const dx = e.clientX - bx;
      const dy = e.clientY - by;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const threshold = 80;

      if (dist < threshold) {
        const pull = (1 - dist / threshold) * magnetStrength;
        btn.style.transform = `translate(${dx * pull / threshold}px, ${dy * pull / threshold}px)`;
      } else {
        btn.style.transform = '';
      }
    });
  });


  /* ═══════════════════════════════════════════
     12. INITIAL STATE
     ═══════════════════════════════════════════ */
  updateDisplay();

})();
