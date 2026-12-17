import { CompilerError } from './errors.js';

export const TokenType = Object.freeze({
  // Literals & Identifiers
  NUMBER: 'NUMBER',
  STRING: 'STRING',
  CHAR: 'CHAR',
  IDENTIFIER: 'IDENTIFIER',
  BOOLEAN: 'BOOLEAN',

  // Types & Keywords
  INT: 'INT',
  FLOAT: 'FLOAT',
  DOUBLE: 'DOUBLE',
  CHAR_KW: 'CHAR_KW',
  VOID: 'VOID',
  LONG: 'LONG',
  SHORT: 'SHORT',
  UNSIGNED: 'UNSIGNED',
  SIGNED: 'SIGNED',
  CONST: 'CONST',
  BOOL: 'BOOL',
  IF: 'IF',
  ELSE: 'ELSE',
  WHILE: 'WHILE',
  DO: 'DO',
  FOR: 'FOR',
  SWITCH: 'SWITCH',
  CASE: 'CASE',
  DEFAULT: 'DEFAULT',
  BREAK: 'BREAK',
  CONTINUE: 'CONTINUE',
  FUNC: 'FUNC',
  RETURN: 'RETURN',

  // Arithmetic & Bitwise Operators
  PLUS: 'PLUS',
  MINUS: 'MINUS',
  STAR: 'STAR',
  SLASH: 'SLASH',
  PERCENT: 'PERCENT',
  INC: 'INC',
  DEC: 'DEC',
  AMP: 'AMP',
  PIPE: 'PIPE',
  CARET: 'CARET',
  TILDE: 'TILDE',
  SHL: 'SHL',
  SHR: 'SHR',

  // Assignment Operators
  ASSIGN: 'ASSIGN',
  PLUS_ASSIGN: 'PLUS_ASSIGN',
  MINUS_ASSIGN: 'MINUS_ASSIGN',
  STAR_ASSIGN: 'STAR_ASSIGN',
  SLASH_ASSIGN: 'SLASH_ASSIGN',
  PERCENT_ASSIGN: 'PERCENT_ASSIGN',

  // Relational & Logical Operators
  EQ: 'EQ',
  NEQ: 'NEQ',
  LT: 'LT',
  LTE: 'LTE',
  GT: 'GT',
  GTE: 'GTE',
  AND: 'AND',
  OR: 'OR',
  NOT: 'NOT',

  // Delimiters
  LPAREN: 'LPAREN',
  RPAREN: 'RPAREN',
  LBRACE: 'LBRACE',
  RBRACE: 'RBRACE',
  LBRACKET: 'LBRACKET',
  RBRACKET: 'RBRACKET',
  SEMICOLON: 'SEMICOLON',
  COMMA: 'COMMA',
  QUESTION: 'QUESTION',
  COLON: 'COLON',

  EOF: 'EOF',
});

export const TYPE_KEYWORDS = new Set([
  TokenType.INT,
  TokenType.FLOAT,
  TokenType.DOUBLE,
  TokenType.CHAR_KW,
  TokenType.VOID,
  TokenType.LONG,
  TokenType.SHORT,
  TokenType.UNSIGNED,
  TokenType.SIGNED,
  TokenType.CONST,
  TokenType.BOOL,
]);

const KEYWORDS = new Map([
  ['int', TokenType.INT],
  ['float', TokenType.FLOAT],
  ['double', TokenType.DOUBLE],
  ['char', TokenType.CHAR_KW],
  ['void', TokenType.VOID],
  ['long', TokenType.LONG],
  ['short', TokenType.SHORT],
  ['unsigned', TokenType.UNSIGNED],
  ['signed', TokenType.SIGNED],
  ['const', TokenType.CONST],
  ['bool', TokenType.BOOL],
  ['if', TokenType.IF],
  ['else', TokenType.ELSE],
  ['while', TokenType.WHILE],
  ['do', TokenType.DO],
  ['for', TokenType.FOR],
  ['switch', TokenType.SWITCH],
  ['case', TokenType.CASE],
  ['default', TokenType.DEFAULT],
  ['break', TokenType.BREAK],
  ['continue', TokenType.CONTINUE],
  ['func', TokenType.FUNC],
  ['return', TokenType.RETURN],
  ['true', TokenType.BOOLEAN],
  ['false', TokenType.BOOLEAN],
]);

const TWO_CHAR_OPS = new Map([
  ['==', TokenType.EQ],
  ['!=', TokenType.NEQ],
  ['<=', TokenType.LTE],
  ['>=', TokenType.GTE],
  ['&&', TokenType.AND],
  ['||', TokenType.OR],
  ['++', TokenType.INC],
  ['--', TokenType.DEC],
  ['+=', TokenType.PLUS_ASSIGN],
  ['-=', TokenType.MINUS_ASSIGN],
  ['*=', TokenType.STAR_ASSIGN],
  ['/=', TokenType.SLASH_ASSIGN],
  ['%=', TokenType.PERCENT_ASSIGN],
  ['<<', TokenType.SHL],
  ['>>', TokenType.SHR],
]);

const SINGLE_CHAR_TOKENS = new Map([
  ['+', TokenType.PLUS],
  ['-', TokenType.MINUS],
  ['*', TokenType.STAR],
  ['/', TokenType.SLASH],
  ['%', TokenType.PERCENT],
  ['=', TokenType.ASSIGN],
  ['<', TokenType.LT],
  ['>', TokenType.GT],
  ['!', TokenType.NOT],
  ['&', TokenType.AMP],
  ['|', TokenType.PIPE],
  ['^', TokenType.CARET],
  ['~', TokenType.TILDE],
  ['(', TokenType.LPAREN],
  [')', TokenType.RPAREN],
  ['{', TokenType.LBRACE],
  ['}', TokenType.RBRACE],
  ['[', TokenType.LBRACKET],
  [']', TokenType.RBRACKET],
  [';', TokenType.SEMICOLON],
  [',', TokenType.COMMA],
  ['?', TokenType.QUESTION],
  [':', TokenType.COLON],
]);

/**
 * Strips C preprocessor directives (#include, #define, #pragma, etc.) while
 * collecting simple `#define NAME VALUE` object-like macros and preserving line numbers.
 * @param {string} source
 * @returns {{ cleanSource: string, macros: Map<string, string> }}
 */
function preprocess(source) {
  const macros = new Map();
  const lines = source.split(/\r?\n/);
  const outLines = lines.map((rawLine) => {
    const trimmed = rawLine.trim();
    if (!trimmed.startsWith('#')) {
      return rawLine;
    }
    const defineMatch = /^#\s*define\s+([A-Za-z_]\w*)\s+(.+)$/.exec(trimmed);
    if (defineMatch) {
      macros.set(defineMatch[1], defineMatch[2].trim());
    }
    // Preserve line count for accurate error reporting
    return '';
  });
  return { cleanSource: outLines.join('\n'), macros };
}

/**
 * Tokenizes C source code into a stream of typed tokens with source locations.
 * @param {string} source
 * @returns {Array<{type: string, value: string, line: number, column: number}>}
 */
export function tokenize(source) {
  const { cleanSource, macros } = preprocess(source);
  const tokens = [];
  let i = 0;
  let line = 1;
  let column = 1;

  const advance = (count = 1) => {
    for (let k = 0; k < count; k++) {
      if (cleanSource[i] === '\n') {
        line++;
        column = 1;
      } else {
        column++;
      }
      i++;
    }
  };

  while (i < cleanSource.length) {
    const ch = cleanSource[i];

    // Whitespace
    if (/\s/.test(ch)) {
      advance();
      continue;
    }

    // Single-line comment
    if (ch === '/' && cleanSource[i + 1] === '/') {
      while (i < cleanSource.length && cleanSource[i] !== '\n') {
        advance();
      }
      continue;
    }

    // Multi-line comment
    if (ch === '/' && cleanSource[i + 1] === '*') {
      const startLine = line;
      const startCol = column;
      advance(2);
      while (i < cleanSource.length && !(cleanSource[i] === '*' && cleanSource[i + 1] === '/')) {
        advance();
      }
      if (i >= cleanSource.length) {
        throw new CompilerError('Lexer', 'Unterminated block comment', startLine, startCol);
      }
      advance(2);
      continue;
    }

    // String literal
    if (ch === '"') {
      const startLine = line;
      const startCol = column;
      let str = '"';
      advance();
      while (i < cleanSource.length && cleanSource[i] !== '"') {
        if (cleanSource[i] === '\n') {
          throw new CompilerError('Lexer', 'Unterminated string literal', startLine, startCol);
        }
        if (cleanSource[i] === '\\' && i + 1 < cleanSource.length) {
          str += cleanSource[i] + cleanSource[i + 1];
          advance(2);
        } else {
          str += cleanSource[i];
          advance();
        }
      }
      if (i >= cleanSource.length) {
        throw new CompilerError('Lexer', 'Unterminated string literal', startLine, startCol);
      }
      str += '"';
      advance();
      tokens.push({ type: TokenType.STRING, value: str, line: startLine, column: startCol });
      continue;
    }

    // Character literal
    if (ch === "'") {
      const startLine = line;
      const startCol = column;
      let chLit = "'";
      advance();
      while (i < cleanSource.length && cleanSource[i] !== "'") {
        if (cleanSource[i] === '\n') {
          throw new CompilerError('Lexer', 'Unterminated character literal', startLine, startCol);
        }
        if (cleanSource[i] === '\\' && i + 1 < cleanSource.length) {
          chLit += cleanSource[i] + cleanSource[i + 1];
          advance(2);
        } else {
          chLit += cleanSource[i];
          advance();
        }
      }
      if (i >= cleanSource.length) {
        throw new CompilerError('Lexer', 'Unterminated character literal', startLine, startCol);
      }
      chLit += "'";
      advance();
      tokens.push({ type: TokenType.CHAR, value: chLit, line: startLine, column: startCol });
      continue;
    }

    // Numbers (integer, float, hex, optional f/L suffix)
    if (/[0-9]/.test(ch)) {
      const startCol = column;
      let numStr = '';
      if (ch === '0' && (cleanSource[i + 1] === 'x' || cleanSource[i + 1] === 'X')) {
        numStr += cleanSource[i] + cleanSource[i + 1];
        advance(2);
        while (i < cleanSource.length && /[0-9a-fA-F]/.test(cleanSource[i])) {
          numStr += cleanSource[i];
          advance();
        }
      } else {
        let hasDot = false;
        while (
          i < cleanSource.length &&
          (/[0-9]/.test(cleanSource[i]) || (cleanSource[i] === '.' && !hasDot))
        ) {
          if (cleanSource[i] === '.') hasDot = true;
          numStr += cleanSource[i];
          advance();
        }
        if (i < cleanSource.length && /[fFlLuU]/.test(cleanSource[i])) {
          advance(); // strip C numeric suffix like 3.14f
        }
      }
      tokens.push({ type: TokenType.NUMBER, value: numStr, line, column: startCol });
      continue;
    }

    // Identifiers, keywords, and #define macro expansion
    if (/[a-zA-Z_]/.test(ch)) {
      const startCol = column;
      let ident = '';
      while (i < cleanSource.length && /[a-zA-Z0-9_]/.test(cleanSource[i])) {
        ident += cleanSource[i];
        advance();
      }
      if (macros.has(ident)) {
        const expanded = tokenize(macros.get(ident)).slice(0, -1); // exclude EOF
        for (const tok of expanded) {
          tokens.push({ ...tok, line, column: startCol });
        }
        continue;
      }
      const type = KEYWORDS.get(ident) ?? TokenType.IDENTIFIER;
      tokens.push({ type, value: ident, line, column: startCol });
      continue;
    }

    // Two-character operators
    const twoChar = cleanSource.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(twoChar)) {
      tokens.push({
        type: TWO_CHAR_OPS.get(twoChar),
        value: twoChar,
        line,
        column,
      });
      advance(2);
      continue;
    }

    // Single-character operators and delimiters
    if (SINGLE_CHAR_TOKENS.has(ch)) {
      tokens.push({
        type: SINGLE_CHAR_TOKENS.get(ch),
        value: ch,
        line,
        column,
      });
      advance();
      continue;
    }

    throw new CompilerError('Lexer', `Unexpected character '${ch}'`, line, column);
  }

  tokens.push({ type: TokenType.EOF, value: '', line, column });
  return tokens;
}
