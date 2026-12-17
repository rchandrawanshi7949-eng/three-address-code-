/**
 * Formats a single TAC instruction into human-readable Three-Address Code text.
 * @param {object} instr
 * @returns {string}
 */
export function formatInstruction(instr) {
  switch (instr.kind) {
    case 'assign':
      return `    ${instr.result} = ${instr.arg1}`;
    case 'binary':
      return `    ${instr.result} = ${instr.arg1} ${instr.op} ${instr.arg2}`;
    case 'unary':
      return `    ${instr.result} = ${instr.op}${instr.arg1}`;
    case 'cast':
      return `    ${instr.result} = (${instr.targetType}) ${instr.arg1}`;
    case 'derefStore':
      return `    *${instr.target} = ${instr.value}`;
    case 'label':
      return `${instr.label}:`;
    case 'goto':
      return `    goto ${instr.target}`;
    case 'ifFalse':
      return `    ifFalse ${instr.cond} goto ${instr.target}`;
    case 'ifTrue':
      return `    ifTrue ${instr.cond} goto ${instr.target}`;
    case 'param':
      return `    param ${instr.arg1}`;
    case 'call':
      return instr.result
        ? `    ${instr.result} = call ${instr.callee}, ${instr.argCount}`
        : `    call ${instr.callee}, ${instr.argCount}`;
    case 'return':
      return instr.arg1 !== null ? `    return ${instr.arg1}` : '    return';
    case 'arrayLoad':
      return `    ${instr.result} = ${instr.array}[${instr.index}]`;
    case 'arrayStore':
      return `    ${instr.array}[${instr.index}] = ${instr.value}`;
    case 'alloc':
      return `    alloc ${instr.result}, ${instr.size}`;
    case 'funcBegin':
      return `func begin ${instr.name}(${instr.params.join(', ')})`;
    case 'funcEnd':
      return `func end ${instr.name}`;
    default:
      return `    ; unknown instruction`;
  }
}

/**
 * Formats an array of TAC instructions into a multi-line string.
 * @param {Array<object>} instructions
 * @returns {string}
 */
export function formatTAC(instructions) {
  return instructions.map(formatInstruction).join('\n');
}

/**
 * Converts TAC instructions into Quadruples: (op, arg1, arg2, result).
 * @param {Array<object>} instructions
 * @returns {Array<{index: number, op: string, arg1: string, arg2: string, result: string}>}
 */
export function toQuadruples(instructions) {
  return instructions.map((instr, index) => {
    switch (instr.kind) {
      case 'assign':
        return { index, op: '=', arg1: instr.arg1, arg2: '-', result: instr.result };
      case 'binary':
        return { index, op: instr.op, arg1: instr.arg1, arg2: instr.arg2, result: instr.result };
      case 'unary':
        return {
          index,
          op: instr.op === '-' ? 'uminus' : instr.op,
          arg1: instr.arg1,
          arg2: '-',
          result: instr.result,
        };
      case 'cast':
        return {
          index,
          op: `(${instr.targetType})`,
          arg1: instr.arg1,
          arg2: '-',
          result: instr.result,
        };
      case 'derefStore':
        return {
          index,
          op: '*=',
          arg1: instr.value,
          arg2: '-',
          result: `*${instr.target}`,
        };
      case 'label':
        return { index, op: 'label', arg1: '-', arg2: '-', result: instr.label };
      case 'goto':
        return { index, op: 'goto', arg1: '-', arg2: '-', result: instr.target };
      case 'ifFalse':
        return { index, op: 'ifFalse', arg1: instr.cond, arg2: '-', result: instr.target };
      case 'ifTrue':
        return { index, op: 'ifTrue', arg1: instr.cond, arg2: '-', result: instr.target };
      case 'param':
        return { index, op: 'param', arg1: instr.arg1, arg2: '-', result: '-' };
      case 'call':
        return {
          index,
          op: 'call',
          arg1: instr.callee,
          arg2: String(instr.argCount),
          result: instr.result ?? '-',
        };
      case 'return':
        return { index, op: 'return', arg1: instr.arg1 ?? '-', arg2: '-', result: '-' };
      case 'arrayLoad':
        return { index, op: '=[]', arg1: instr.array, arg2: instr.index, result: instr.result };
      case 'arrayStore':
        return { index, op: '[]=', arg1: instr.index, arg2: instr.value, result: instr.array };
      case 'alloc':
        return { index, op: 'alloc', arg1: instr.size, arg2: '-', result: instr.result };
      case 'funcBegin':
        return {
          index,
          op: 'funcBegin',
          arg1: instr.name,
          arg2: String(instr.params.length),
          result: '-',
        };
      case 'funcEnd':
        return { index, op: 'funcEnd', arg1: instr.name, arg2: '-', result: '-' };
      default:
        return { index, op: instr.kind, arg1: '-', arg2: '-', result: '-' };
    }
  });
}

/**
 * Converts TAC instructions into Triples: (op, arg1, arg2),
 * replacing compiler-generated temporary names with `(k)` references.
 * @param {Array<object>} instructions
 * @returns {Array<{index: number, op: string, arg1: string, arg2: string}>}
 */
export function toTriples(instructions) {
  const tempToIndex = new Map();
  const resolveArg = (arg) => {
    if (arg == null) return '-';
    return tempToIndex.has(arg) ? `(${tempToIndex.get(arg)})` : arg;
  };

  return instructions.map((instr, index) => {
    let row;
    switch (instr.kind) {
      case 'assign':
        row = { index, op: '=', arg1: resolveArg(instr.result), arg2: resolveArg(instr.arg1) };
        break;
      case 'binary':
        row = { index, op: instr.op, arg1: resolveArg(instr.arg1), arg2: resolveArg(instr.arg2) };
        break;
      case 'unary':
        row = {
          index,
          op: instr.op === '-' ? 'uminus' : instr.op,
          arg1: resolveArg(instr.arg1),
          arg2: '-',
        };
        break;
      case 'cast':
        row = {
          index,
          op: `(${instr.targetType})`,
          arg1: resolveArg(instr.arg1),
          arg2: '-',
        };
        break;
      case 'derefStore':
        row = {
          index,
          op: '*=',
          arg1: `*${resolveArg(instr.target)}`,
          arg2: resolveArg(instr.value),
        };
        break;
      case 'label':
        row = { index, op: 'label', arg1: instr.label, arg2: '-' };
        break;
      case 'goto':
        row = { index, op: 'goto', arg1: instr.target, arg2: '-' };
        break;
      case 'ifFalse':
        row = { index, op: 'ifFalse', arg1: resolveArg(instr.cond), arg2: instr.target };
        break;
      case 'ifTrue':
        row = { index, op: 'ifTrue', arg1: resolveArg(instr.cond), arg2: instr.target };
        break;
      case 'param':
        row = { index, op: 'param', arg1: resolveArg(instr.arg1), arg2: '-' };
        break;
      case 'call':
        row = { index, op: 'call', arg1: instr.callee, arg2: String(instr.argCount) };
        break;
      case 'return':
        row = { index, op: 'return', arg1: resolveArg(instr.arg1), arg2: '-' };
        break;
      case 'arrayLoad':
        row = { index, op: '=[]', arg1: instr.array, arg2: resolveArg(instr.index) };
        break;
      case 'arrayStore':
        row = {
          index,
          op: '[]=',
          arg1: `${instr.array}[${resolveArg(instr.index)}]`,
          arg2: resolveArg(instr.value),
        };
        break;
      case 'alloc':
        row = { index, op: 'alloc', arg1: instr.result, arg2: resolveArg(instr.size) };
        break;
      case 'funcBegin':
        row = { index, op: 'funcBegin', arg1: instr.name, arg2: String(instr.params.length) };
        break;
      case 'funcEnd':
        row = { index, op: 'funcEnd', arg1: instr.name, arg2: '-' };
        break;
      default:
        row = { index, op: instr.kind, arg1: '-', arg2: '-' };
    }

    if (instr.result && /^t\d+$/.test(instr.result)) {
      tempToIndex.set(instr.result, index);
    }
    return row;
  });
}

/**
 * Converts TAC instructions into Indirect Triples (execution pointer array + triples table).
 * @param {Array<object>} instructions
 * @returns {{pointers: Array<{execOrder: number, tripleRef: number}>, triples: Array<object>}}
 */
export function toIndirectTriples(instructions) {
  const triples = toTriples(instructions);
  const pointers = triples.map((t, execOrder) => ({
    execOrder,
    tripleRef: t.index,
  }));
  return { pointers, triples };
}

/**
 * Partitions TAC instructions into Basic Blocks using the Dragon Book leader algorithm.
 * @param {Array<object>} instructions
 * @returns {Array<{id: string, startIndex: number, endIndex: number, instructions: Array<string>, successors: Array<string>}>}
 */
export function buildBasicBlocks(instructions) {
  if (instructions.length === 0) return [];

  const leaders = new Set([0]);
  const labelToIndex = new Map();

  instructions.forEach((instr, idx) => {
    if (instr.kind === 'label' || instr.kind === 'funcBegin') {
      if (instr.kind === 'label') labelToIndex.set(instr.label, idx);
      leaders.add(idx);
    }
    if (
      instr.kind === 'goto' ||
      instr.kind === 'ifFalse' ||
      instr.kind === 'ifTrue' ||
      instr.kind === 'return' ||
      instr.kind === 'funcEnd'
    ) {
      if (idx + 1 < instructions.length) {
        leaders.add(idx + 1);
      }
    }
  });

  // Ensure every jump target is also a leader
  for (const instr of instructions) {
    if (instr.target && labelToIndex.has(instr.target)) {
      leaders.add(labelToIndex.get(instr.target));
    }
  }

  const sortedLeaders = [...leaders].sort((a, b) => a - b);
  const indexToBlockId = new Map();
  const rawBlocks = sortedLeaders.map((startIndex, i) => {
    const endIndex =
      i + 1 < sortedLeaders.length ? sortedLeaders[i + 1] - 1 : instructions.length - 1;
    const id = `B${i}`;
    indexToBlockId.set(startIndex, id);
    return {
      id,
      startIndex,
      endIndex,
      rawInstructions: instructions.slice(startIndex, endIndex + 1),
      instructions: instructions.slice(startIndex, endIndex + 1).map(formatInstruction),
      successors: [],
    };
  });

  // Compute CFG successor edges
  for (let i = 0; i < rawBlocks.length; i++) {
    const block = rawBlocks[i];
    const last = block.rawInstructions[block.rawInstructions.length - 1];
    const nextBlock = rawBlocks[i + 1];

    if (last.kind === 'goto') {
      const targetIdx = labelToIndex.get(last.target);
      if (targetIdx !== undefined && indexToBlockId.has(targetIdx)) {
        block.successors.push(indexToBlockId.get(targetIdx));
      }
    } else if (last.kind === 'ifFalse' || last.kind === 'ifTrue') {
      const targetIdx = labelToIndex.get(last.target);
      if (targetIdx !== undefined && indexToBlockId.has(targetIdx)) {
        block.successors.push(indexToBlockId.get(targetIdx));
      }
      if (nextBlock) {
        block.successors.push(nextBlock.id);
      }
    } else if (last.kind !== 'return' && last.kind !== 'funcEnd') {
      if (nextBlock) {
        block.successors.push(nextBlock.id);
      }
    }
    delete block.rawInstructions;
  }

  return rawBlocks;
}
