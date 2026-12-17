/**
 * Custom error class for lexical, syntax, and semantic/TAC errors.
 */
export class CompilerError extends Error {
  /**
   * @param {string} phase - Compiler phase ('Lexer' | 'Parser' | 'TACGenerator')
   * @param {string} message - Human-readable error description
   * @param {number} [line=1] - 1-based line number
   * @param {number} [column=1] - 1-based column number
   */
  constructor(phase, message, line = 1, column = 1) {
    super(`[${phase} Error at ${line}:${column}] ${message}`);
    this.name = 'CompilerError';
    this.phase = phase;
    this.line = line;
    this.column = column;
    this.rawMessage = message;
  }
}
