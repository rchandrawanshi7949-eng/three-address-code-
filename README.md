# Three-Address Code (TAC) Generator

A complete **Compiler Design** project implementing a **Three-Address Code (TAC) Generator** for a Mini-C language subset, built with zero external dependencies in modern ES Modules (Node.js).

## Features

- **Lexical Analyzer (`src/lexer.js`)**: Tokenizes numbers, booleans, identifiers, keywords (`int`, `float`, `bool`, `if`, `else`, `while`, `for`, `func`, `return`), arithmetic/relational/logical operators, and comments (`//`, `/* ... */`) with line/column tracking.
- **Recursive-Descent Parser (`src/parser.js`)**: Builds a structured Abstract Syntax Tree (AST) respecting full C-style operator precedence (`||`, `&&`, `==`/`!=`, `<`/`<=`/`>`/`>=`, `+`/`-`, `*`/`/`/`%`, unary `!`/`-`/`+`, array indexing, and function calls).
- **Three-Address Code Generator (`src/tacGenerator.js`)**:
  - Generates temporaries (`t0`, `t1`, ...) and labels (`L0`, `L1`, ...).
  - Supports arithmetic & unary expressions, assignments, `if`/`else`, `while`, `for`, short-circuit `&&` and `||`, 1D arrays (`alloc`, `=[]`, `[]=`), and functions (`func begin`, `param`, `call`, `return`, `func end`).
- **IR Representations & CFG (`src/representations.js`)**:
  - Human-readable **Three-Address Code**
  - **Quadruples** `(op, arg1, arg2, result)`
  - **Triples** `(op, arg1, arg2)` with `(k)` index references
  - **Indirect Triples** (execution pointer table + triples table)
  - **Basic Blocks & Control-Flow Successors** (Dragon Book leader algorithm)
- **Local Optimizer (`src/optimizer.js`)**: Constant folding, algebraic identity simplification (`x + 0`, `x * 1`, `x * 0`), and single-use temporary copy elimination.
- **CLI (`src/cli.js`) & Interactive Web Visualizer (`public/`)**.

## Quick Start

### Run Unit Tests
```bash
npm test
```

### Run CLI
Compile an example file with all representations:
```bash
node src/cli.js --file examples/control_flow.cmm --all
```

Compile an inline snippet with optimization enabled:
```bash
node src/cli.js --expr "int x = (2 + 3) * a + 0;" --optimize --all
```

### Launch Interactive Web Visualizer
```bash
npm run serve
```
Then open `http://localhost:3000` in your browser.

## Project Structure

```
├── src/
│   ├── errors.js           # CompilerError with phase, line, column
│   ├── lexer.js            # Tokenizer
│   ├── parser.js           # Recursive-descent AST parser
│   ├── tacGenerator.js     # AST -> Three-Address Code
│   ├── representations.js  # Quadruples, Triples, Indirect Triples, Basic Blocks
│   ├── optimizer.js        # Peephole & local TAC optimizations
│   ├── compiler.js         # Unified compile() pipeline
│   └── cli.js              # Command-line interface
├── public/
│   ├── index.html          # Web UI
│   ├── styles.css          # Dark-mode IDE-style theme
│   └── app.js              # Client-side live compiler & visualizer
├── examples/               # Sample Mini-C programs
├── tests/
│   └── tac.test.js         # Node built-in test suite
├── server.js               # Zero-dependency static dev server
└── package.json
```
