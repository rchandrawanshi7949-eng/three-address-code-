const isNumeric = (s) => typeof s === 'string' && /^-?\d+(\.\d+)?$/.test(s);
const isBool = (s) => s === 'true' || s === 'false';
const isTemp = (s) => typeof s === 'string' && /^t\d+$/.test(s);

function evalBinary(op, aStr, bStr) {
  if (isNumeric(aStr) && isNumeric(bStr)) {
    const a = Number(aStr);
    const b = Number(bStr);
    switch (op) {
      case '+': return String(a + b);
      case '-': return String(a - b);
      case '*': return String(a * b);
      case '/': return b !== 0 ? String(a / b) : null;
      case '%': return b !== 0 ? String(a % b) : null;
      case '<': return String(a < b);
      case '<=': return String(a <= b);
      case '>': return String(a > b);
      case '>=': return String(a >= b);
      case '==': return String(a === b);
      case '!=': return String(a !== b);
      default: return null;
    }
  }
  if (isBool(aStr) && isBool(bStr)) {
    const a = aStr === 'true';
    const b = bStr === 'true';
    if (op === '==') return String(a === b);
    if (op === '!=') return String(a !== b);
  }
  return null;
}

function simplifyAlgebraic(instr) {
  if (instr.kind !== 'binary') return instr;
  const { op, result, arg1, arg2 } = instr;

  if (op === '+' && arg2 === '0') return { kind: 'assign', result, arg1 };
  if (op === '+' && arg1 === '0') return { kind: 'assign', result, arg1: arg2 };
  if (op === '-' && arg2 === '0') return { kind: 'assign', result, arg1 };
  if (op === '*' && arg2 === '1') return { kind: 'assign', result, arg1 };
  if (op === '*' && arg1 === '1') return { kind: 'assign', result, arg1: arg2 };
  if (op === '*' && (arg1 === '0' || arg2 === '0')) return { kind: 'assign', result, arg1: '0' };
  if (op === '/' && arg2 === '1') return { kind: 'assign', result, arg1 };

  return instr;
}

function countTempUses(instructions, tempName) {
  let count = 0;
  for (const instr of instructions) {
    if (instr.arg1 === tempName) count++;
    if (instr.arg2 === tempName) count++;
    if (instr.cond === tempName) count++;
    if (instr.index === tempName) count++;
    if (instr.value === tempName) count++;
    if (instr.size === tempName) count++;
  }
  return count;
}

/**
 * Applies iterative local optimizations (constant folding, constant/copy propagation
 * for temporaries, algebraic identities, and dead temporary elimination) to TAC instructions.
 * @param {Array<object>} instructions
 * @returns {Array<object>}
 */
export function optimizeTAC(instructions) {
  let current = instructions.map((instr) => ({ ...instr }));

  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    const tempValues = new Map();

    const subst = (val) => (val && tempValues.has(val) ? tempValues.get(val) : val);

    // Pass A: Propagate temp values within basic blocks & fold constants / identities
    current = current.map((instr) => {
      // Reset propagation map at control-flow boundaries
      if (
        instr.kind === 'label' ||
        instr.kind === 'goto' ||
        instr.kind === 'ifFalse' ||
        instr.kind === 'ifTrue' ||
        instr.kind === 'funcBegin' ||
        instr.kind === 'funcEnd'
      ) {
        if (instr.cond) {
          const newCond = subst(instr.cond);
          if (newCond !== instr.cond) {
            changed = true;
            tempValues.clear();
            return { ...instr, cond: newCond };
          }
        }
        tempValues.clear();
        return instr;
      }

      const next = { ...instr };
      if (next.arg1 !== undefined && next.arg1 !== null) {
        const s = subst(next.arg1);
        if (s !== next.arg1) {
          next.arg1 = s;
          changed = true;
        }
      }
      if (next.arg2 !== undefined && next.arg2 !== null) {
        const s = subst(next.arg2);
        if (s !== next.arg2) {
          next.arg2 = s;
          changed = true;
        }
      }
      if (next.index !== undefined) {
        const s = subst(next.index);
        if (s !== next.index) {
          next.index = s;
          changed = true;
        }
      }
      if (next.value !== undefined) {
        const s = subst(next.value);
        if (s !== next.value) {
          next.value = s;
          changed = true;
        }
      }

      if (next.kind === 'binary') {
        const folded = evalBinary(next.op, next.arg1, next.arg2);
        if (folded !== null) {
          changed = true;
          const assigned = { kind: 'assign', result: next.result, arg1: folded };
          if (isTemp(assigned.result)) tempValues.set(assigned.result, assigned.arg1);
          return assigned;
        }
        const simplified = simplifyAlgebraic(next);
        if (simplified !== next) {
          changed = true;
          if (simplified.kind === 'assign' && isTemp(simplified.result)) {
            tempValues.set(simplified.result, simplified.arg1);
          }
          return simplified;
        }
      }

      if (next.kind === 'unary') {
        if (next.op === '-' && isNumeric(next.arg1)) {
          changed = true;
          const assigned = { kind: 'assign', result: next.result, arg1: String(-Number(next.arg1)) };
          if (isTemp(assigned.result)) tempValues.set(assigned.result, assigned.arg1);
          return assigned;
        }
        if (next.op === '!' && isBool(next.arg1)) {
          changed = true;
          const assigned = { kind: 'assign', result: next.result, arg1: String(next.arg1 !== 'true') };
          if (isTemp(assigned.result)) tempValues.set(assigned.result, assigned.arg1);
          return assigned;
        }
      }

      if (next.kind === 'assign' && isTemp(next.result)) {
        tempValues.set(next.result, next.arg1);
      }

      // If a user variable is reassigned, invalidate any temp that aliases it
      if (next.result && !isTemp(next.result)) {
        for (const [k, v] of tempValues.entries()) {
          if (v === next.result) tempValues.delete(k);
        }
      }

      return next;
    });

    // Pass B: Collapse `t0 = <expr>; x = t0` when `t0` is a single-use temporary
    const collapsed = [];
    for (let i = 0; i < current.length; i++) {
      const curr = current[i];
      const next = current[i + 1];
      if (
        next &&
        next.kind === 'assign' &&
        isTemp(curr.result) &&
        next.arg1 === curr.result &&
        (curr.kind === 'assign' ||
          curr.kind === 'binary' ||
          curr.kind === 'unary' ||
          curr.kind === 'arrayLoad' ||
          curr.kind === 'call') &&
        countTempUses(current, curr.result) === 1
      ) {
        collapsed.push({ ...curr, result: next.result });
        changed = true;
        i++;
      } else {
        collapsed.push(curr);
      }
    }

    // Pass C: Dead temporary elimination (temp assigned a pure value and never read)
    const pruned = collapsed.filter((instr) => {
      if (
        isTemp(instr.result) &&
        (instr.kind === 'assign' || instr.kind === 'binary' || instr.kind === 'unary') &&
        countTempUses(collapsed, instr.result) === 0
      ) {
        changed = true;
        return false;
      }
      return true;
    });

    current = pruned;
    if (!changed) break;
  }

  return current;
}
