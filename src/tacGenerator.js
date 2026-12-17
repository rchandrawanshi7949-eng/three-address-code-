import { CompilerError } from './errors.js';

/**
 * Generates Three-Address Code (TAC) instructions from a C / Mini-C AST.
 */
export class TACGenerator {
  constructor() {
    this.tempCount = 0;
    this.labelCount = 0;
    this.instructions = [];
    this.breakStack = [];
    this.continueStack = [];
  }

  newTemp() {
    return `t${this.tempCount++}`;
  }

  newLabel(prefix = 'L') {
    return `${prefix}${this.labelCount++}`;
  }

  emit(instr) {
    this.instructions.push(instr);
  }

  /**
   * Generates TAC for a full Program AST.
   * @param {object} program
   * @returns {Array<object>}
   */
  generate(program) {
    this.tempCount = 0;
    this.labelCount = 0;
    this.instructions = [];
    this.breakStack = [];
    this.continueStack = [];

    for (const stmt of program.body) {
      this.genStatement(stmt);
    }
    return this.instructions;
  }

  genStatement(node) {
    switch (node.type) {
      case 'FunctionDecl': {
        this.emit({ kind: 'funcBegin', name: node.name, params: node.params });
        this.genStatement(node.body);
        this.emit({ kind: 'funcEnd', name: node.name });
        break;
      }

      case 'BlockStmt': {
        for (const stmt of node.statements) {
          this.genStatement(stmt);
        }
        break;
      }

      case 'VarDecl': {
        if (node.arraySize) {
          const sizeVal = this.genExpression(node.arraySize);
          this.emit({ kind: 'alloc', result: node.name, size: sizeVal });
        }
        if (node.arrayInit) {
          node.arrayInit.forEach((elemNode, idx) => {
            const val = this.genExpression(elemNode);
            this.emit({ kind: 'arrayStore', array: node.name, index: String(idx), value: val });
          });
        } else if (node.init) {
          const rhs = this.genExpression(node.init);
          this.emit({ kind: 'assign', result: node.name, arg1: rhs });
        }
        break;
      }

      case 'AssignStmt': {
        const rhs = this.genExpression(node.value);
        this.emitStore(node.target, rhs);
        break;
      }

      case 'CompoundAssignStmt': {
        const curVal = this.genLValueRead(node.target);
        const rhs = this.genExpression(node.value);
        const temp = this.newTemp();
        this.emit({ kind: 'binary', op: node.operator, result: temp, arg1: curVal, arg2: rhs });
        this.emitStore(node.target, temp);
        break;
      }

      case 'IfStmt': {
        const cond = this.genExpression(node.condition);
        if (node.alternate) {
          const elseLabel = this.newLabel();
          const endLabel = this.newLabel();
          this.emit({ kind: 'ifFalse', cond, target: elseLabel });
          this.genStatement(node.consequent);
          this.emit({ kind: 'goto', target: endLabel });
          this.emit({ kind: 'label', label: elseLabel });
          this.genStatement(node.alternate);
          this.emit({ kind: 'label', label: endLabel });
        } else {
          const endLabel = this.newLabel();
          this.emit({ kind: 'ifFalse', cond, target: endLabel });
          this.genStatement(node.consequent);
          this.emit({ kind: 'label', label: endLabel });
        }
        break;
      }

      case 'WhileStmt': {
        const startLabel = this.newLabel();
        const endLabel = this.newLabel();
        this.breakStack.push(endLabel);
        this.continueStack.push(startLabel);

        this.emit({ kind: 'label', label: startLabel });
        const cond = this.genExpression(node.condition);
        this.emit({ kind: 'ifFalse', cond, target: endLabel });
        this.genStatement(node.body);
        this.emit({ kind: 'goto', target: startLabel });
        this.emit({ kind: 'label', label: endLabel });

        this.breakStack.pop();
        this.continueStack.pop();
        break;
      }

      case 'DoWhileStmt': {
        const startLabel = this.newLabel();
        const condLabel = this.newLabel();
        const endLabel = this.newLabel();
        this.breakStack.push(endLabel);
        this.continueStack.push(condLabel);

        this.emit({ kind: 'label', label: startLabel });
        this.genStatement(node.body);
        this.emit({ kind: 'label', label: condLabel });
        const cond = this.genExpression(node.condition);
        this.emit({ kind: 'ifTrue', cond, target: startLabel });
        this.emit({ kind: 'label', label: endLabel });

        this.breakStack.pop();
        this.continueStack.pop();
        break;
      }

      case 'ForStmt': {
        if (node.init) {
          this.genStatement(node.init);
        }
        const startLabel = this.newLabel();
        const continueLabel = node.update ? this.newLabel() : startLabel;
        const endLabel = this.newLabel();

        this.breakStack.push(endLabel);
        this.continueStack.push(continueLabel);

        this.emit({ kind: 'label', label: startLabel });
        if (node.condition) {
          const cond = this.genExpression(node.condition);
          this.emit({ kind: 'ifFalse', cond, target: endLabel });
        }
        this.genStatement(node.body);
        if (node.update) {
          this.emit({ kind: 'label', label: continueLabel });
          this.genStatement(node.update);
        }
        this.emit({ kind: 'goto', target: startLabel });
        this.emit({ kind: 'label', label: endLabel });

        this.breakStack.pop();
        this.continueStack.pop();
        break;
      }

      case 'SwitchStmt': {
        const disc = this.genExpression(node.discriminant);
        const endLabel = this.newLabel();
        const caseLabels = node.cases.map(() => this.newLabel());
        let defaultIdx = -1;

        for (let i = 0; i < node.cases.length; i++) {
          const c = node.cases[i];
          if (c.test === null) {
            defaultIdx = i;
          } else {
            const val = this.genExpression(c.test);
            const cmp = this.newTemp();
            this.emit({ kind: 'binary', op: '==', result: cmp, arg1: disc, arg2: val });
            this.emit({ kind: 'ifTrue', cond: cmp, target: caseLabels[i] });
          }
        }

        if (defaultIdx !== -1) {
          this.emit({ kind: 'goto', target: caseLabels[defaultIdx] });
        } else {
          this.emit({ kind: 'goto', target: endLabel });
        }

        this.breakStack.push(endLabel);
        for (let i = 0; i < node.cases.length; i++) {
          this.emit({ kind: 'label', label: caseLabels[i] });
          for (const stmt of node.cases[i].consequent) {
            this.genStatement(stmt);
          }
        }
        this.emit({ kind: 'label', label: endLabel });
        this.breakStack.pop();
        break;
      }

      case 'BreakStmt': {
        if (this.breakStack.length === 0) {
          throw new CompilerError('TACGenerator', "'break' used outside of loop or switch", node.line, node.column);
        }
        this.emit({ kind: 'goto', target: this.breakStack[this.breakStack.length - 1] });
        break;
      }

      case 'ContinueStmt': {
        if (this.continueStack.length === 0) {
          throw new CompilerError('TACGenerator', "'continue' used outside of loop", node.line, node.column);
        }
        this.emit({ kind: 'goto', target: this.continueStack[this.continueStack.length - 1] });
        break;
      }

      case 'ReturnStmt': {
        const val = node.value ? this.genExpression(node.value) : null;
        this.emit({ kind: 'return', arg1: val });
        break;
      }

      case 'ExprStmt': {
        this.genExpression(node.expression, true);
        break;
      }

      default:
        throw new CompilerError(
          'TACGenerator',
          `Unsupported statement type '${node.type}'`,
          node.line,
          node.column,
        );
    }
  }

  emitStore(target, value) {
    if (target.type === 'Identifier') {
      this.emit({ kind: 'assign', result: target.name, arg1: value });
    } else if (target.type === 'ArrayAccess') {
      const arrName = this.resolveArrayName(target.array);
      const idx = this.genExpression(target.index);
      this.emit({ kind: 'arrayStore', array: arrName, index: idx, value });
    } else if (target.type === 'UnaryExpr' && target.operator === '*') {
      const ptr = this.genExpression(target.operand);
      this.emit({ kind: 'derefStore', target: ptr, value });
    }
  }

  genLValueRead(target) {
    if (target.type === 'Identifier') {
      return target.name;
    }
    if (target.type === 'ArrayAccess') {
      const arrName = this.resolveArrayName(target.array);
      const idx = this.genExpression(target.index);
      const temp = this.newTemp();
      this.emit({ kind: 'arrayLoad', result: temp, array: arrName, index: idx });
      return temp;
    }
    if (target.type === 'UnaryExpr' && target.operator === '*') {
      const ptr = this.genExpression(target.operand);
      const temp = this.newTemp();
      this.emit({ kind: 'unary', op: '*', result: temp, arg1: ptr });
      return temp;
    }
    throw new CompilerError('TACGenerator', 'Invalid lvalue', target.line, target.column);
  }

  resolveArrayName(expr) {
    if (expr.type === 'Identifier') {
      return expr.name;
    }
    throw new CompilerError(
      'TACGenerator',
      'Multidimensional or computed array bases are not supported',
      expr.line,
      expr.column,
    );
  }

  /**
   * Generates TAC for an expression and returns the operand (variable, literal, or temp).
   * @param {object} node
   * @param {boolean} [isStandalone=false]
   * @returns {string}
   */
  genExpression(node, isStandalone = false) {
    switch (node.type) {
      case 'NumberLiteral':
      case 'StringLiteral':
      case 'CharLiteral':
      case 'BooleanLiteral':
        return node.raw;

      case 'Identifier':
        return node.name;

      case 'UnaryExpr': {
        if (node.operator === '+') {
          return this.genExpression(node.operand);
        }
        const operand = this.genExpression(node.operand);
        const temp = this.newTemp();
        this.emit({ kind: 'unary', op: node.operator, result: temp, arg1: operand });
        return temp;
      }

      case 'CastExpr': {
        const operand = this.genExpression(node.operand);
        const temp = this.newTemp();
        this.emit({ kind: 'cast', targetType: node.targetType, result: temp, arg1: operand });
        return temp;
      }

      case 'UpdateExpr': {
        const op = node.operator === '++' ? '+' : '-';
        if (node.operand.type !== 'Identifier') {
          throw new CompilerError('TACGenerator', '++/-- only supported on identifiers', node.line, node.column);
        }
        const name = node.operand.name;
        if (isStandalone) {
          const nextVal = this.newTemp();
          this.emit({ kind: 'binary', op, result: nextVal, arg1: name, arg2: '1' });
          this.emit({ kind: 'assign', result: name, arg1: nextVal });
          return name;
        }
        if (node.prefix) {
          const nextVal = this.newTemp();
          this.emit({ kind: 'binary', op, result: nextVal, arg1: name, arg2: '1' });
          this.emit({ kind: 'assign', result: name, arg1: nextVal });
          return name;
        }
        // Postfix: capture old value first
        const oldVal = this.newTemp();
        this.emit({ kind: 'assign', result: oldVal, arg1: name });
        const nextVal = this.newTemp();
        this.emit({ kind: 'binary', op, result: nextVal, arg1: name, arg2: '1' });
        this.emit({ kind: 'assign', result: name, arg1: nextVal });
        return oldVal;
      }

      case 'TernaryExpr': {
        const cond = this.genExpression(node.condition);
        const falseLabel = this.newLabel();
        const endLabel = this.newLabel();
        const temp = this.newTemp();

        this.emit({ kind: 'ifFalse', cond, target: falseLabel });
        const tVal = this.genExpression(node.consequent);
        this.emit({ kind: 'assign', result: temp, arg1: tVal });
        this.emit({ kind: 'goto', target: endLabel });
        this.emit({ kind: 'label', label: falseLabel });
        const fVal = this.genExpression(node.alternate);
        this.emit({ kind: 'assign', result: temp, arg1: fVal });
        this.emit({ kind: 'label', label: endLabel });
        return temp;
      }

      case 'BinaryExpr': {
        if (node.operator === '&&') {
          return this.genShortCircuitAnd(node.left, node.right);
        }
        if (node.operator === '||') {
          return this.genShortCircuitOr(node.left, node.right);
        }
        const left = this.genExpression(node.left);
        const right = this.genExpression(node.right);
        const temp = this.newTemp();
        this.emit({ kind: 'binary', op: node.operator, result: temp, arg1: left, arg2: right });
        return temp;
      }

      case 'ArrayAccess': {
        const arrName = this.resolveArrayName(node.array);
        const idx = this.genExpression(node.index);
        const temp = this.newTemp();
        this.emit({ kind: 'arrayLoad', result: temp, array: arrName, index: idx });
        return temp;
      }

      case 'CallExpr': {
        const argOperands = node.args.map((arg) => this.genExpression(arg));
        for (const argOp of argOperands) {
          this.emit({ kind: 'param', arg1: argOp });
        }
        const result = isStandalone ? null : this.newTemp();
        this.emit({
          kind: 'call',
          result,
          callee: node.callee,
          argCount: argOperands.length,
        });
        return result ?? '';
      }

      default:
        throw new CompilerError(
          'TACGenerator',
          `Unsupported expression type '${node.type}'`,
          node.line,
          node.column,
        );
    }
  }

  genShortCircuitAnd(leftNode, rightNode) {
    const falseLabel = this.newLabel();
    const endLabel = this.newLabel();
    const temp = this.newTemp();

    const left = this.genExpression(leftNode);
    this.emit({ kind: 'ifFalse', cond: left, target: falseLabel });
    const right = this.genExpression(rightNode);
    this.emit({ kind: 'ifFalse', cond: right, target: falseLabel });
    this.emit({ kind: 'assign', result: temp, arg1: 'true' });
    this.emit({ kind: 'goto', target: endLabel });
    this.emit({ kind: 'label', label: falseLabel });
    this.emit({ kind: 'assign', result: temp, arg1: 'false' });
    this.emit({ kind: 'label', label: endLabel });
    return temp;
  }

  genShortCircuitOr(leftNode, rightNode) {
    const trueLabel = this.newLabel();
    const endLabel = this.newLabel();
    const temp = this.newTemp();

    const left = this.genExpression(leftNode);
    this.emit({ kind: 'ifTrue', cond: left, target: trueLabel });
    const right = this.genExpression(rightNode);
    this.emit({ kind: 'ifTrue', cond: right, target: trueLabel });
    this.emit({ kind: 'assign', result: temp, arg1: 'false' });
    this.emit({ kind: 'goto', target: endLabel });
    this.emit({ kind: 'label', label: trueLabel });
    this.emit({ kind: 'assign', result: temp, arg1: 'true' });
    this.emit({ kind: 'label', label: endLabel });
    return temp;
  }
}

/**
 * Convenience function to generate TAC from an AST.
 * @param {object} ast
 * @returns {Array<object>}
 */
export function generateTAC(ast) {
  return new TACGenerator().generate(ast);
}
