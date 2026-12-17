import { compile } from '/src/compiler.js';

const PRESETS = {
  full_c: `#include <stdio.h>
#define MAX 5

int main() {
    int a = 10, b = 20;
    int sum = a + b * MAX;
    printf("Sum = %d\\n", sum);
    return 0;
}`,

  control_flow: `#include <stdio.h>

int main() {
    int x = 5, y = 12;
    int max = (x > 0 && y > x) ? y : x;

    switch (max) {
        case 12:
            printf("Max is 12\\n");
            break;
        default:
            printf("Other\\n");
    }
    return 0;
}`,

  loops_arrays: `#include <stdio.h>

int main() {
    int arr[] = {10, 20, 30, 40};
    int sum = 0;

    for (int i = 0; i < 4; i++) {
        if (i == 2) continue;
        sum += arr[i];
    }

    printf("Total = %d\\n", sum);
    return 0;
}`,

  functions: `#include <stdio.h>

int square(int n);

int square(int n) {
    return n * n;
}

int main(void) {
    int n;
    scanf("%d", &n);
    int ans = square(n + 1);
    printf("Result = %d\\n", ans);
    return 0;
}`,
};

const sourceInput = document.getElementById('sourceInput');
const presetSelect = document.getElementById('presetSelect');
const optimizeToggle = document.getElementById('optimizeToggle');
const statusBadge = document.getElementById('statusBadge');
const errorBanner = document.getElementById('errorBanner');
const outputContainer = document.getElementById('outputContainer');
const tabs = Array.from(document.querySelectorAll('.tab'));

let activeTab = 'tac';
let lastResult = null;

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function renderTable(headers, rows) {
  const ths = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const trs = rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`,
    )
    .join('');
  return `<table class="ir-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
}

function renderOutput() {
  if (!lastResult) return;

  switch (activeTab) {
    case 'tac':
      outputContainer.innerHTML = `<pre class="code-out">${escapeHtml(
        lastResult.formattedTac || '(no instructions generated)',
      )}</pre>`;
      break;

    case 'quadruples':
      outputContainer.innerHTML = renderTable(
        ['#', 'op', 'arg1', 'arg2', 'result'],
        lastResult.quadruples.map((q) => [q.index, q.op, q.arg1, q.arg2, q.result]),
      );
      break;

    case 'triples':
      outputContainer.innerHTML = renderTable(
        ['#', 'op', 'arg1', 'arg2'],
        lastResult.triples.map((t) => [t.index, t.op, t.arg1, t.arg2]),
      );
      break;

    case 'indirect': {
      const ptrTable = renderTable(
        ['Exec #', 'Triple Ref'],
        lastResult.indirectTriples.pointers.map((p) => [p.execOrder, `(${p.tripleRef})`]),
      );
      const triTable = renderTable(
        ['#', 'op', 'arg1', 'arg2'],
        lastResult.indirectTriples.triples.map((t) => [t.index, t.op, t.arg1, t.arg2]),
      );
      outputContainer.innerHTML = `<div class="split-tables"><div>${ptrTable}</div><div>${triTable}</div></div>`;
      break;
    }

    case 'blocks':
      outputContainer.innerHTML = lastResult.basicBlocks
        .map((b) => {
          const succ = b.successors.length ? b.successors.join(', ') : 'EXIT';
          return `<div class="block-card">
            <header><span>${escapeHtml(b.id)} (TAC ${b.startIndex}..${b.endIndex})</span><span>Next: ${escapeHtml(succ)}</span></header>
            <pre class="code-out">${escapeHtml(b.instructions.join('\n'))}</pre>
          </div>`;
        })
        .join('');
      break;

    case 'ast':
      outputContainer.innerHTML = `<pre class="code-out">${escapeHtml(
        JSON.stringify(lastResult.ast, null, 2),
      )}</pre>`;
      break;

    case 'tokens':
      outputContainer.innerHTML = renderTable(
        ['Line:Col', 'Type', 'Value'],
        lastResult.tokens.map((t) => [`${t.line}:${t.column}`, t.type, t.value || 'EOF']),
      );
      break;
  }
}

function runCompile() {
  try {
    lastResult = compile(sourceInput.value, { optimize: optimizeToggle.checked });
    errorBanner.hidden = true;
    statusBadge.textContent = `Compiled (${lastResult.tac.length} TAC instrs)`;
    statusBadge.className = 'status-ok';
    renderOutput();
  } catch (err) {
    statusBadge.textContent = 'Error';
    statusBadge.className = 'status-err';
    errorBanner.textContent = err.message;
    errorBanner.hidden = false;
  }
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabs.forEach((t) => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    activeTab = tab.dataset.tab;
    renderOutput();
  });
});

presetSelect.addEventListener('change', () => {
  sourceInput.value = PRESETS[presetSelect.value];
  runCompile();
});

optimizeToggle.addEventListener('change', runCompile);
sourceInput.addEventListener('input', runCompile);

// Initialize from URL query parameters if provided
const params = new URLSearchParams(window.location.search);
const initialPreset = params.get('preset');
const initialTab = params.get('tab');
const initialOpt = params.get('opt');

if (initialPreset && PRESETS[initialPreset]) {
  presetSelect.value = initialPreset;
  sourceInput.value = PRESETS[initialPreset];
} else {
  sourceInput.value = PRESETS.full_c;
}

if (initialOpt === '1' || initialOpt === 'true') {
  optimizeToggle.checked = true;
}

if (initialTab && tabs.some((t) => t.dataset.tab === initialTab)) {
  activeTab = initialTab;
  tabs.forEach((t) => {
    const isMatch = t.dataset.tab === initialTab;
    t.classList.toggle('active', isMatch);
    t.setAttribute('aria-selected', String(isMatch));
  });
}

runCompile();
