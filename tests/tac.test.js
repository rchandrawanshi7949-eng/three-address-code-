import test from 'node:test';
import assert from 'node:assert/strict';
import { compile } from '../src/compiler.js';
import { CompilerError } from '../src/errors.js';

test('arithmetic expression precedence and unary minus', () => {
  const { formattedTac, quadruples, triples } = compile('int x = a + b * -c;');
  const lines = formattedTac.split('\n').map((l) => l.trim());

  assert.deepEqual(lines, [
    't0 = -c',
    't1 = b * t0',
    't2 = a + t1',
    'x = t2',
  ]);

  assert.equal(quadruples.length, 4);
  assert.deepEqual(quadruples[0], { index: 0, op: 'uminus', arg1: 'c', arg2: '-', result: 't0' });
  assert.deepEqual(quadruples[1], { index: 1, op: '*', arg1: 'b', arg2: 't0', result: 't1' });

  // Triples replace temp names with (index) references
  assert.deepEqual(triples[1], { index: 1, op: '*', arg1: 'b', arg2: '(0)' });
  assert.deepEqual(triples[2], { index: 2, op: '+', arg1: 'a', arg2: '(1)' });
  assert.deepEqual(triples[3], { index: 3, op: '=', arg1: 'x', arg2: '(2)' });
});

test('if-else statement generates labels and conditional jumps', () => {
  const src = `
    if (a < b) {
      x = 1;
    } else {
      x = 2;
    }
  `;
  const { formattedTac, basicBlocks } = compile(src);
  const lines = formattedTac.split('\n').map((l) => l.trim());

  assert.deepEqual(lines, [
    't0 = a < b',
    'ifFalse t0 goto L0',
    'x = 1',
    'goto L1',
    'L0:',
    'x = 2',
    'L1:',
  ]);

  // Basic blocks should split at leaders and link successors
  assert.ok(basicBlocks.length >= 4);
  assert.deepEqual(basicBlocks[0].successors, ['B2', 'B1']);
});

test('while loop and for loop TAC generation', () => {
  const whileRes = compile('while (i < 10) { i = i + 1; }');
  assert.match(whileRes.formattedTac, /L0:/);
  assert.match(whileRes.formattedTac, /ifFalse t0 goto L1/);
  assert.match(whileRes.formattedTac, /goto L0/);
  assert.match(whileRes.formattedTac, /L1:/);

  const forRes = compile('for (int i = 0; i < 5; i = i + 1) { sum = sum + i; }');
  assert.match(forRes.formattedTac, /i = 0/);
  assert.match(forRes.formattedTac, /ifFalse t0 goto L2/);
  assert.match(forRes.formattedTac, /goto L0/);
});

test('short-circuit boolean operators && and ||', () => {
  const andRes = compile('bool ok = a > 0 && b > 0;');
  assert.match(andRes.formattedTac, /ifFalse t\d+ goto/);
  assert.match(andRes.formattedTac, /t\d+ = true/);
  assert.match(andRes.formattedTac, /t\d+ = false/);

  const orRes = compile('bool ok = a == 0 || b == 0;');
  assert.match(orRes.formattedTac, /ifTrue t\d+ goto/);
});

test('arrays and function calls', () => {
  const src = `
    func add(int a, int b) {
      return a + b;
    }
    int arr[4];
    arr[0] = add(2, 3);
  `;
  const { formattedTac } = compile(src);
  assert.match(formattedTac, /func begin add\(a, b\)/);
  assert.match(formattedTac, /return t0/);
  assert.match(formattedTac, /func end add/);
  assert.match(formattedTac, /alloc arr, 4/);
  assert.match(formattedTac, /param 2/);
  assert.match(formattedTac, /param 3/);
  assert.match(formattedTac, /t1 = call add, 2/);
  assert.match(formattedTac, /arr\[0\] = t1/);
});

test('optimizer performs constant folding, algebraic identities, and copy collapse', () => {
  const { formattedTac } = compile('int x = 2 + 3 * 4; int y = a * 1 + 0;', { optimize: true });
  const lines = formattedTac.split('\n').map((l) => l.trim());

  assert.ok(lines.includes('x = 14'), `Expected x = 14 in: ${lines.join('; ')}`);
  assert.ok(lines.includes('y = a'), `Expected y = a in: ${lines.join('; ')}`);
});

test('indirect triples match triples execution order', () => {
  const { indirectTriples } = compile('int z = x + y * 2;');
  assert.equal(indirectTriples.pointers.length, indirectTriples.triples.length);
  assert.deepEqual(indirectTriples.pointers[0], { execOrder: 0, tripleRef: 0 });
});

test('lexer and parser report accurate line/column errors', () => {
  assert.throws(
    () => compile('int x = @;'),
    (err) => err instanceof CompilerError && err.phase === 'Lexer' && err.line === 1,
  );
  assert.throws(
    () => compile('int x = 10'),
    (err) => err instanceof CompilerError && err.phase === 'Parser' && err.line === 1,
  );
});

test('full C program from #include to return 0', () => {
  const src = `
    #include <stdio.h>
    #define LIMIT 3

    int add(int a, int b);
    int add(int a, int b) {
      return a + b;
    }

    int main() {
      int x = 1, y = 2;
      int arr[] = {10, 20, 30};
      int sum = 0;
      for (int i = 0; i < LIMIT; i++) {
        if (i == 1) continue;
        sum += arr[i];
      }
      int ans = add(sum, x > 0 ? y : 0);
      scanf("%d", &x);
      printf("ans=%d\\n", ans);
      return 0;
    }
  `;
  const { formattedTac } = compile(src);
  assert.match(formattedTac, /func begin add\(a, b\)/);
  assert.match(formattedTac, /func begin main\(\)/);
  assert.match(formattedTac, /alloc arr, 3/);
  assert.match(formattedTac, /arr\[0\] = 10/);
  assert.match(formattedTac, /i < 3/);
  assert.match(formattedTac, /t\d+ = &x/);
  assert.match(formattedTac, /param "ans=%d\\n"/);
  assert.match(formattedTac, /call printf, 2/);
  assert.match(formattedTac, /return 0/);
  assert.match(formattedTac, /func end main/);
});

test('do-while, switch-case, break, and cast in C', () => {
  const src = `
    int main(void) {
      int i = 0;
      do {
        i++;
      } while (i < 3);

      switch (i) {
        case 3:
          i = (int) 10.5;
          break;
        default:
          i = 0;
      }
      return 0;
    }
  `;
  const { formattedTac } = compile(src);
  assert.match(formattedTac, /ifTrue t\d+ goto L0/);
  assert.match(formattedTac, /t\d+ = \(int\) 10\.5/);
  assert.match(formattedTac, /return 0/);
});
