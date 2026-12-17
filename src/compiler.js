import { tokenize } from './lexer.js';
import { parse } from './parser.js';
import { generateTAC } from './tacGenerator.js';
import { optimizeTAC } from './optimizer.js';
import {
  formatTAC,
  toQuadruples,
  toTriples,
  toIndirectTriples,
  buildBasicBlocks,
} from './representations.js';

/**
 * Compiles Mini-C source code through Lexer -> Parser -> TAC Generator -> Representations.
 * @param {string} source
 * @param {{ optimize?: boolean }} [options={}]
 */
export function compile(source, options = {}) {
  const { optimize = false } = options;
  const tokens = tokenize(source);
  const ast = parse(tokens);
  const rawTac = generateTAC(ast);
  const tac = optimize ? optimizeTAC(rawTac) : rawTac;

  return {
    tokens,
    ast,
    rawTac,
    tac,
    formattedTac: formatTAC(tac),
    quadruples: toQuadruples(tac),
    triples: toTriples(tac),
    indirectTriples: toIndirectTriples(tac),
    basicBlocks: buildBasicBlocks(tac),
  };
}
