import { CompilerError } from './errors.js';
import { TokenType, TYPE_KEYWORDS } from './lexer.js';

const COMPOUND_ASSIGN_OPS = new Map([
  [TokenType.PLUS_ASSIGN, '+'],
  [TokenType.MINUS_ASSIGN, '-'],
  [TokenType.STAR_ASSIGN, '*'],
  [TokenType.SLASH_ASSIGN, '/'],
  [TokenType.PERCENT_ASSIGN, '%'],
]);

/**
 * Recursive-descent parser for C / Mini-C source code.
 */
export class Parser {
  /**
   * @param {Array<{type: string, value: string, line: number, column: number}>} tokens
   */
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  peek(offset = 0) {
    return this.tokens[this.pos + offset] ?? this.tokens[this.tokens.length - 1];
  }

  advance() {
    const token = this.peek();
    if (token.type !== TokenType.EOF) {
      this.pos++;
    }
    return token;
  }

  check(type) {
    return this.peek().type === type;
  }

  match(...types) {
    for (const type of types) {
      if (this.check(type)) {
        return this.advance();
      }
    }
    return null;
  }

  expect(type, message) {
    if (this.check(type)) {
      return this.advance();
    }
    const tok = this.peek();
    throw new CompilerError('Parser', `${message} (got '${tok.value || tok.type}')`, tok.line, tok.column);
  }

  isTypeStart(offset = 0) {
    return TYPE_KEYWORDS.has(this.peek(offset).type);
  }

  /**
   * Consumes one or more C type keywords/qualifiers (e.g. `unsigned long int`, `const char`)
   * plus optional pointer stars `*`.
   */
  parseTypeSpec() {
    const parts = [];
    while (this.isTypeStart()) {
      parts.push(this.advance().value);
    }
    while (this.match(TokenType.STAR)) {
      parts.push('*');
    }
    return parts.join(' ');
  }

  /**
   * Checks if the current position starts a C function declaration: `<type> <ident> ( ... )`.
   */
  looksLikeCFunction() {
    let idx = 0;
    if (!this.isTypeStart(idx)) return false;
    while (this.isTypeStart(idx)) idx++;
    while (this.peek(idx).type === TokenType.STAR) idx++;
    if (this.peek(idx).type !== TokenType.IDENTIFIER) return false;
    return this.peek(idx + 1).type === TokenType.LPAREN;
  }

  parse() {
    const body = [];
    while (!this.check(TokenType.EOF)) {
      const node = this.parseTopLevel();
      if (node) body.push(node);
    }
    return { type: 'Program', body };
  }

  parseTopLevel() {
    if (this.check(TokenType.FUNC)) {
      return this.parseFuncKeywordDecl();
    }
    if (this.looksLikeCFunction()) {
      return this.parseCFunctionDecl();
    }
    return this.parseStatement();
  }

  parseFuncKeywordDecl() {
    const fnTok = this.expect(TokenType.FUNC, "Expected 'func'");
    const nameTok = this.expect(TokenType.IDENTIFIER, 'Expected function name');
    const params = this.parseParamList();
    const body = this.parseBlock();
    return {
      type: 'FunctionDecl',
      returnType: 'auto',
      name: nameTok.value,
      params,
      body,
      line: fnTok.line,
      column: fnTok.column,
    };
  }

  parseCFunctionDecl() {
    const startTok = this.peek();
    const returnType = this.parseTypeSpec();
    const nameTok = this.expect(TokenType.IDENTIFIER, 'Expected function name');
    const params = this.parseParamList();

    // Forward declaration / prototype: `int add(int a, int b);`
    if (this.match(TokenType.SEMICOLON)) {
      return null;
    }

    const body = this.parseBlock();
    return {
      type: 'FunctionDecl',
      returnType,
      name: nameTok.value,
      params,
      body,
      line: startTok.line,
      column: startTok.column,
    };
  }

  parseParamList() {
    this.expect(TokenType.LPAREN, "Expected '(' after function name");
    const params = [];

    if (!this.check(TokenType.RPAREN)) {
      // Handle `int main(void)`
      if (this.peek().type === TokenType.VOID && this.peek(1).type === TokenType.RPAREN) {
        this.advance();
      } else {
        do {
          if (this.isTypeStart()) {
            this.parseTypeSpec();
          }
          // Parameter name is optional in prototypes (e.g. `int foo(int, float);`)
          if (this.check(TokenType.IDENTIFIER)) {
            const paramTok = this.advance();
            params.push(paramTok.value);
            // Handle array parameter syntax `char *argv[]`
            while (this.match(TokenType.LBRACKET)) {
              if (!this.check(TokenType.RBRACKET)) {
                this.parseExpression();
              }
              this.expect(TokenType.RBRACKET, "Expected ']'");
            }
          }
        } while (this.match(TokenType.COMMA));
      }
    }

    this.expect(TokenType.RPAREN, "Expected ')' after parameters");
    return params;
  }

  parseStatement() {
    if (this.isTypeStart()) {
      return this.parseVarDecl(true);
    }
    if (this.check(TokenType.IF)) return this.parseIf();
    if (this.check(TokenType.WHILE)) return this.parseWhile();
    if (this.check(TokenType.DO)) return this.parseDoWhile();
    if (this.check(TokenType.FOR)) return this.parseFor();
    if (this.check(TokenType.SWITCH)) return this.parseSwitch();
    if (this.check(TokenType.BREAK)) return this.parseBreak();
    if (this.check(TokenType.CONTINUE)) return this.parseContinue();
    if (this.check(TokenType.RETURN)) return this.parseReturn();
    if (this.check(TokenType.LBRACE)) return this.parseBlock();
    if (this.match(TokenType.SEMICOLON)) {
      return { type: 'BlockStmt', statements: [], line: this.peek().line, column: this.peek().column };
    }
    return this.parseAssignmentOrExpr(true);
  }

  parseVarDecl(consumeSemicolon = true) {
    const startTok = this.peek();
    const baseType = this.parseTypeSpec();
    const declarators = [];

    do {
      while (this.match(TokenType.STAR)) {
        // pointer declarator like `int *p = &x;`
      }
      const nameTok = this.expect(TokenType.IDENTIFIER, 'Expected variable name');

      let arraySize = null;
      let isArray = false;
      if (this.match(TokenType.LBRACKET)) {
        isArray = true;
        if (!this.check(TokenType.RBRACKET)) {
          arraySize = this.parseExpression();
        }
        this.expect(TokenType.RBRACKET, "Expected ']' after array size");
      }

      let init = null;
      let arrayInit = null;
      if (this.match(TokenType.ASSIGN)) {
        if (this.match(TokenType.LBRACE)) {
          arrayInit = [];
          if (!this.check(TokenType.RBRACE)) {
            do {
              arrayInit.push(this.parseExpression());
            } while (this.match(TokenType.COMMA) && !this.check(TokenType.RBRACE));
          }
          this.expect(TokenType.RBRACE, "Expected '}' after array initializer");
          if (isArray && !arraySize) {
            arraySize = {
              type: 'NumberLiteral',
              value: arrayInit.length,
              raw: String(arrayInit.length),
              line: nameTok.line,
              column: nameTok.column,
            };
          }
        } else {
          init = this.parseExpression();
        }
      }

      declarators.push({
        type: 'VarDecl',
        varType: baseType,
        name: nameTok.value,
        arraySize,
        arrayInit,
        init,
        line: nameTok.line,
        column: nameTok.column,
      });
    } while (this.match(TokenType.COMMA));

    if (consumeSemicolon) {
      this.expect(TokenType.SEMICOLON, "Expected ';' after variable declaration");
    }

    if (declarators.length === 1) {
      return declarators[0];
    }
    return {
      type: 'BlockStmt',
      statements: declarators,
      line: startTok.line,
      column: startTok.column,
    };
  }

  parseBlock() {
    const open = this.expect(TokenType.LBRACE, "Expected '{'");
    const statements = [];
    while (!this.check(TokenType.RBRACE) && !this.check(TokenType.EOF)) {
      statements.push(this.parseStatement());
    }
    this.expect(TokenType.RBRACE, "Expected '}'");
    return {
      type: 'BlockStmt',
      statements,
      line: open.line,
      column: open.column,
    };
  }

  parseIf() {
    const ifTok = this.expect(TokenType.IF, "Expected 'if'");
    this.expect(TokenType.LPAREN, "Expected '(' after 'if'");
    const condition = this.parseExpression();
    this.expect(TokenType.RPAREN, "Expected ')' after if condition");
    const consequent = this.parseStatement();
    let alternate = null;
    if (this.match(TokenType.ELSE)) {
      alternate = this.parseStatement();
    }
    return {
      type: 'IfStmt',
      condition,
      consequent,
      alternate,
      line: ifTok.line,
      column: ifTok.column,
    };
  }

  parseWhile() {
    const whileTok = this.expect(TokenType.WHILE, "Expected 'while'");
    this.expect(TokenType.LPAREN, "Expected '(' after 'while'");
    const condition = this.parseExpression();
    this.expect(TokenType.RPAREN, "Expected ')' after while condition");
    const body = this.parseStatement();
    return {
      type: 'WhileStmt',
      condition,
      body,
      line: whileTok.line,
      column: whileTok.column,
    };
  }

  parseDoWhile() {
    const doTok = this.expect(TokenType.DO, "Expected 'do'");
    const body = this.parseStatement();
    this.expect(TokenType.WHILE, "Expected 'while' after do-body");
    this.expect(TokenType.LPAREN, "Expected '(' after 'while'");
    const condition = this.parseExpression();
    this.expect(TokenType.RPAREN, "Expected ')' after do-while condition");
    this.expect(TokenType.SEMICOLON, "Expected ';' after do-while statement");
    return {
      type: 'DoWhileStmt',
      body,
      condition,
      line: doTok.line,
      column: doTok.column,
    };
  }

  parseFor() {
    const forTok = this.expect(TokenType.FOR, "Expected 'for'");
    this.expect(TokenType.LPAREN, "Expected '(' after 'for'");

    let init = null;
    if (!this.check(TokenType.SEMICOLON)) {
      init = this.isTypeStart() ? this.parseVarDecl(false) : this.parseAssignmentOrExpr(false);
    }
    this.expect(TokenType.SEMICOLON, "Expected ';' after for-loop initializer");

    let condition = null;
    if (!this.check(TokenType.SEMICOLON)) {
      condition = this.parseExpression();
    }
    this.expect(TokenType.SEMICOLON, "Expected ';' after for-loop condition");

    let update = null;
    if (!this.check(TokenType.RPAREN)) {
      update = this.parseAssignmentOrExpr(false);
    }
    this.expect(TokenType.RPAREN, "Expected ')' after for-loop clauses");

    const body = this.parseStatement();
    return {
      type: 'ForStmt',
      init,
      condition,
      update,
      body,
      line: forTok.line,
      column: forTok.column,
    };
  }

  parseSwitch() {
    const swTok = this.expect(TokenType.SWITCH, "Expected 'switch'");
    this.expect(TokenType.LPAREN, "Expected '(' after 'switch'");
    const discriminant = this.parseExpression();
    this.expect(TokenType.RPAREN, "Expected ')' after switch expression");
    this.expect(TokenType.LBRACE, "Expected '{' for switch body");

    const cases = [];
    while (!this.check(TokenType.RBRACE) && !this.check(TokenType.EOF)) {
      if (this.match(TokenType.CASE)) {
        const test = this.parseExpression();
        this.expect(TokenType.COLON, "Expected ':' after case value");
        const consequent = [];
        while (
          !this.check(TokenType.CASE) &&
          !this.check(TokenType.DEFAULT) &&
          !this.check(TokenType.RBRACE) &&
          !this.check(TokenType.EOF)
        ) {
          consequent.push(this.parseStatement());
        }
        cases.push({ test, consequent });
      } else if (this.match(TokenType.DEFAULT)) {
        this.expect(TokenType.COLON, "Expected ':' after default");
        const consequent = [];
        while (
          !this.check(TokenType.CASE) &&
          !this.check(TokenType.DEFAULT) &&
          !this.check(TokenType.RBRACE) &&
          !this.check(TokenType.EOF)
        ) {
          consequent.push(this.parseStatement());
        }
        cases.push({ test: null, consequent });
      } else {
        const tok = this.peek();
        throw new CompilerError('Parser', "Expected 'case' or 'default' inside switch", tok.line, tok.column);
      }
    }

    this.expect(TokenType.RBRACE, "Expected '}' after switch body");
    return {
      type: 'SwitchStmt',
      discriminant,
      cases,
      line: swTok.line,
      column: swTok.column,
    };
  }

  parseBreak() {
    const tok = this.expect(TokenType.BREAK, "Expected 'break'");
    this.expect(TokenType.SEMICOLON, "Expected ';' after break");
    return { type: 'BreakStmt', line: tok.line, column: tok.column };
  }

  parseContinue() {
    const tok = this.expect(TokenType.CONTINUE, "Expected 'continue'");
    this.expect(TokenType.SEMICOLON, "Expected ';' after continue");
    return { type: 'ContinueStmt', line: tok.line, column: tok.column };
  }

  parseReturn() {
    const retTok = this.expect(TokenType.RETURN, "Expected 'return'");
    let value = null;
    if (!this.check(TokenType.SEMICOLON)) {
      value = this.parseExpression();
    }
    this.expect(TokenType.SEMICOLON, "Expected ';' after return statement");
    return {
      type: 'ReturnStmt',
      value,
      line: retTok.line,
      column: retTok.column,
    };
  }

  parseAssignmentOrExpr(consumeSemicolon) {
    const expr = this.parseExpression();

    const compoundTok = this.match(...COMPOUND_ASSIGN_OPS.keys());
    if (compoundTok) {
      this.validateLValue(expr);
      const rhs = this.parseExpression();
      if (consumeSemicolon) {
        this.expect(TokenType.SEMICOLON, "Expected ';' after assignment");
      }
      return {
        type: 'CompoundAssignStmt',
        operator: COMPOUND_ASSIGN_OPS.get(compoundTok.type),
        target: expr,
        value: rhs,
        line: expr.line,
        column: expr.column,
      };
    }

    if (this.match(TokenType.ASSIGN)) {
      this.validateLValue(expr);
      const value = this.parseExpression();
      if (consumeSemicolon) {
        this.expect(TokenType.SEMICOLON, "Expected ';' after assignment");
      }
      return {
        type: 'AssignStmt',
        target: expr,
        value,
        line: expr.line,
        column: expr.column,
      };
    }

    if (consumeSemicolon) {
      this.expect(TokenType.SEMICOLON, "Expected ';' after expression");
    }
    return {
      type: 'ExprStmt',
      expression: expr,
      line: expr.line,
      column: expr.column,
    };
  }

  validateLValue(expr) {
    if (
      expr.type !== 'Identifier' &&
      expr.type !== 'ArrayAccess' &&
      !(expr.type === 'UnaryExpr' && expr.operator === '*')
    ) {
      throw new CompilerError(
        'Parser',
        'Invalid assignment target (must be a variable, array element, or dereferenced pointer)',
        expr.line,
        expr.column,
      );
    }
  }

  parseExpression() {
    return this.parseTernary();
  }

  parseTernary() {
    const cond = this.parseLogicalOr();
    if (this.match(TokenType.QUESTION)) {
      const consequent = this.parseExpression();
      this.expect(TokenType.COLON, "Expected ':' in ternary expression");
      const alternate = this.parseTernary();
      return {
        type: 'TernaryExpr',
        condition: cond,
        consequent,
        alternate,
        line: cond.line,
        column: cond.column,
      };
    }
    return cond;
  }

  parseBinary(nextFn, ...types) {
    let left = nextFn.call(this);
    while (this.match(...types)) {
      const opTok = this.tokens[this.pos - 1];
      const right = nextFn.call(this);
      left = {
        type: 'BinaryExpr',
        operator: opTok.value,
        left,
        right,
        line: opTok.line,
        column: opTok.column,
      };
    }
    return left;
  }

  parseLogicalOr() {
    return this.parseBinary(this.parseLogicalAnd, TokenType.OR);
  }

  parseLogicalAnd() {
    return this.parseBinary(this.parseBitwiseOr, TokenType.AND);
  }

  parseBitwiseOr() {
    return this.parseBinary(this.parseBitwiseXor, TokenType.PIPE);
  }

  parseBitwiseXor() {
    return this.parseBinary(this.parseBitwiseAnd, TokenType.CARET);
  }

  parseBitwiseAnd() {
    return this.parseBinary(this.parseEquality, TokenType.AMP);
  }

  parseEquality() {
    return this.parseBinary(this.parseRelational, TokenType.EQ, TokenType.NEQ);
  }

  parseRelational() {
    return this.parseBinary(this.parseShift, TokenType.LT, TokenType.LTE, TokenType.GT, TokenType.GTE);
  }

  parseShift() {
    return this.parseBinary(this.parseAdditive, TokenType.SHL, TokenType.SHR);
  }

  parseAdditive() {
    return this.parseBinary(this.parseMultiplicative, TokenType.PLUS, TokenType.MINUS);
  }

  parseMultiplicative() {
    return this.parseBinary(this.parseUnary, TokenType.STAR, TokenType.SLASH, TokenType.PERCENT);
  }

  parseUnary() {
    // C-style cast: `(int)x`, `(float *)ptr`
    if (this.check(TokenType.LPAREN) && this.isTypeStart(1)) {
      const openTok = this.advance();
      const targetType = this.parseTypeSpec();
      this.expect(TokenType.RPAREN, "Expected ')' after cast type");
      const operand = this.parseUnary();
      return {
        type: 'CastExpr',
        targetType,
        operand,
        line: openTok.line,
        column: openTok.column,
      };
    }

    const incDecTok = this.match(TokenType.INC, TokenType.DEC);
    if (incDecTok) {
      const operand = this.parseUnary();
      return {
        type: 'UpdateExpr',
        operator: incDecTok.value,
        prefix: true,
        operand,
        line: incDecTok.line,
        column: incDecTok.column,
      };
    }

    const opTok = this.match(
      TokenType.MINUS,
      TokenType.PLUS,
      TokenType.NOT,
      TokenType.TILDE,
      TokenType.AMP,
      TokenType.STAR,
    );
    if (opTok) {
      const operand = this.parseUnary();
      return {
        type: 'UnaryExpr',
        operator: opTok.value,
        operand,
        line: opTok.line,
        column: opTok.column,
      };
    }
    return this.parsePostfix();
  }

  parsePostfix() {
    let expr = this.parsePrimary();
    while (true) {
      if (this.match(TokenType.LPAREN)) {
        if (expr.type !== 'Identifier') {
          throw new CompilerError('Parser', 'Only named functions can be called', expr.line, expr.column);
        }
        const args = [];
        if (!this.check(TokenType.RPAREN)) {
          do {
            args.push(this.parseExpression());
          } while (this.match(TokenType.COMMA));
        }
        this.expect(TokenType.RPAREN, "Expected ')' after function arguments");
        expr = {
          type: 'CallExpr',
          callee: expr.name,
          args,
          line: expr.line,
          column: expr.column,
        };
      } else if (this.match(TokenType.LBRACKET)) {
        const index = this.parseExpression();
        this.expect(TokenType.RBRACKET, "Expected ']' after array index");
        expr = {
          type: 'ArrayAccess',
          array: expr,
          index,
          line: expr.line,
          column: expr.column,
        };
      } else if (this.check(TokenType.INC) || this.check(TokenType.DEC)) {
        const opTok = this.advance();
        expr = {
          type: 'UpdateExpr',
          operator: opTok.value,
          prefix: false,
          operand: expr,
          line: opTok.line,
          column: opTok.column,
        };
      } else {
        break;
      }
    }
    return expr;
  }

  parsePrimary() {
    const tok = this.peek();
    if (this.match(TokenType.NUMBER)) {
      return {
        type: 'NumberLiteral',
        value: Number(tok.value),
        raw: tok.value,
        line: tok.line,
        column: tok.column,
      };
    }
    if (this.match(TokenType.STRING)) {
      return {
        type: 'StringLiteral',
        raw: tok.value,
        line: tok.line,
        column: tok.column,
      };
    }
    if (this.match(TokenType.CHAR)) {
      return {
        type: 'CharLiteral',
        raw: tok.value,
        line: tok.line,
        column: tok.column,
      };
    }
    if (this.match(TokenType.BOOLEAN)) {
      return {
        type: 'BooleanLiteral',
        value: tok.value === 'true',
        raw: tok.value,
        line: tok.line,
        column: tok.column,
      };
    }
    if (this.match(TokenType.IDENTIFIER)) {
      return {
        type: 'Identifier',
        name: tok.value,
        line: tok.line,
        column: tok.column,
      };
    }
    if (this.match(TokenType.LPAREN)) {
      const expr = this.parseExpression();
      this.expect(TokenType.RPAREN, "Expected ')' after expression");
      return expr;
    }

    throw new CompilerError('Parser', `Unexpected token '${tok.value || tok.type}'`, tok.line, tok.column);
  }
}

/**
 * Convenience function to parse tokens into an AST.
 * @param {Array} tokens
 */
export function parse(tokens) {
  return new Parser(tokens).parse();
}
