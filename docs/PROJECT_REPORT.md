# B.TECH CSE PROJECT REPORT

## THREE-ADDRESS CODE (TAC) GENERATOR FOR C IN COMPILER DESIGN

---

## Preliminary Pages

### Cover Page
- **Project Title:** Three-Address Code (TAC) Generator for C in Compiler Design
- **Repository:** `https://github.com/rchandrawanshi7949-eng/three-address-code-`
- **Student Name(s):** Rupesh Kumar Rawani
- **Student Code / Roll Number:** BWU/BTS/24/388
- **Department:** Department of Computer Science & Engineering
- **University / Institute Name:** `<Enter University / College Name>`
- **Academic Year:** `2026–2027`

---

### Certificate
This is to certify that the project entitled **"Three-Address Code (TAC) Generator for C in Compiler Design"** is a bonafide work carried out by **Rupesh Kumar Rawani** (`BWU/BTS/24/388`) in partial fulfillment of the requirements for the award of the degree of **Bachelor of Technology (B.Tech) in Computer Science & Engineering** during the academic year `2026–2027`.

| Supervisor / Guide | Head of Department |
|---|---|
| `<Guide Name>` | `<HOD Name>` |
| Department of CSE | Department of CSE |

---

### Declaration
I hereby declare that the project work entitled **"Three-Address Code (TAC) Generator for C in Compiler Design"** submitted to `<University Name>` is an original work carried out by me under the guidance of `<Guide Name>`. The work reported herein has not been submitted in whole or in part for any other degree or diploma.

**Date:** `<Date>`  
**Place:** `<Place>`  
**Signature of Student:** Rupesh Kumar Rawani (`BWU/BTS/24/388`)

---

### Acknowledgement
I express my sincere gratitude to `<Guide Name>`, Department of Computer Science & Engineering, for their continuous guidance, valuable feedback, and encouragement throughout this project. I also thank the Head of the Department and faculty members for providing the academic environment and resources to complete this Compiler Design project.

---

### Abstract
Intermediate Code Generation (ICG) is a critical phase in modern compiler design that bridges the front-end (lexical analysis, syntax analysis) and the back-end (optimization and target machine code generation). **Three-Address Code (TAC)** is a widely used linearized intermediate representation in which each instruction contains at most one operator and up to three addresses (operands and result).

This project implements a complete, zero-dependency **Three-Address Code Generator** for C programs—supporting `#include` and `#define` preprocessor directives, `int main()` through `return 0;`, arithmetic/bitwise/relational/logical expressions, short-circuit boolean evaluation, control-flow constructs (`if`/`else`, `while`, `do-while`, `for`, `switch`/`case`, `break`, `continue`), 1D arrays, pointers (`&`, `*`), type casts, and function calls (`printf`, `scanf`, user-defined functions). In addition to human-readable TAC, the system generates **Quadruples**, **Triples**, **Indirect Triples**, **Basic Blocks** with Control-Flow Graph (CFG) successors, and applies an iterative **local optimizer** (constant folding, algebraic identity simplification, temporary copy propagation, and dead temporary elimination). The project provides both a Command-Line Interface (CLI) and an interactive web visualizer, verified by an automated unit test suite (`10/10` passing tests).

---

### Table of Contents
1. [Chapter 1: Introduction](#chapter-1-introduction)
2. [Chapter 2: Literature Review](#chapter-2-literature-review)
3. [Chapter 3: System Analysis and Requirements](#chapter-3-system-analysis-and-requirements)
4. [Chapter 4: System Design and Architecture](#chapter-4-system-design-and-architecture)
5. [Chapter 5: Methodology and Implementation](#chapter-5-methodology-and-implementation)
6. [Chapter 6: Results and Discussion](#chapter-6-results-and-discussion)
7. [Chapter 7: Conclusion and Future Scope](#chapter-7-conclusion-and-future-scope)
8. [Final Pages: References & Appendix](#final-pages)

---

### List of Figures
- **Figure 4.1:** System Architecture Diagram
- **Figure 4.2:** Level-0 & Level-1 Data Flow Diagram (DFD)
- **Figure 4.3:** Use Case Diagram
- **Figure 4.4:** TAC Generation Flowchart
- **Figure 6.1:** Web Visualizer — Full C Program (`#include <stdio.h>` to `return 0;`) 3-Address Code Output
- **Figure 6.2:** Quadruples Representation Table
- **Figure 6.3:** Triples Representation Table with `(k)` Index References
- **Figure 6.4:** Basic Blocks and Control-Flow Successors (`if-else` & Short-Circuit Logic)
- **Figure 6.5:** Optimized 3-Address Code Output (`Loops, ++ & Arrays` with `Optimize IR` enabled)

### List of Tables
- **Table 3.1:** Hardware Requirements
- **Table 3.2:** Software Requirements
- **Table 5.1:** Supported Three-Address Code Instruction Set
- **Table 5.2:** Tools and Technologies Used
- **Table 6.1:** Automated Test Suite Verification Results

### List of Abbreviations
- **AST:** Abstract Syntax Tree
- **CFG:** Control Flow Graph
- **CLI:** Command-Line Interface
- **DFD:** Data Flow Diagram
- **ICG:** Intermediate Code Generation
- **IR:** Intermediate Representation
- **TAC:** Three-Address Code

---

## Chapter 1: Introduction

### 1.1 Introduction to the Project
A compiler translates high-level source code (such as C) into target machine code. Rather than translating directly from source syntax to assembly for every target CPU, compilers introduce an **Intermediate Representation (IR)**—most classically **Three-Address Code (TAC)**. This project implements an end-to-end C compiler front-end and TAC generator with an interactive web visualizer and CLI.

### 1.2 Background of the Project
In compiler theory (Aho, Lam, Sethi, and Ullman — *Compilers: Principles, Techniques, and Tools*), intermediate code generation decouples language-specific parsing from machine-specific code generation. Three-address code represents complex nested expressions and structured control flow as a flat sequence of simple instructions with compiler-generated temporaries (`t0`, `t1`, ...) and labels (`L0`, `L1`, ...).

### 1.3 Problem Statement
Students and developers studying compiler design often struggle to visualize how high-level C constructs—such as operator precedence, short-circuit boolean logic (`&&`, `||`), `for`/`while`/`do-while` loops, `switch-case`, array indexing, and function calls—lower into Three-Address Code, Quadruples, Triples, Indirect Triples, and Basic Blocks. Existing production compilers (like GCC or Clang) emit complex SSA/LLVM IR that is difficult for beginners to trace.

### 1.4 Objectives of the Project
1. Build a complete **Lexical Analyzer** and **Recursive-Descent Parser** supporting standard C programs from `#include` to `return 0;`.
2. Implement a **TAC Generator** producing temporaries, labels, jumps, array loads/stores, and function call sequences.
3. Convert TAC into **Quadruples**, **Triples**, **Indirect Triples**, and **Basic Blocks**.
4. Implement an **iterative local optimizer** for constant folding, algebraic simplification, copy propagation, and dead temporary elimination.
5. Deliver an interactive **Web Visualizer** and **CLI**, backed by automated unit tests.

### 1.5 Scope of the Project
The project covers C preprocessing (`#include`, `#define`), primitive types, expressions, control flow (`if/else`, `while`, `do-while`, `for`, `switch/case`, `break`, `continue`), 1D arrays, basic pointer operations (`&`, `*`), type casts, and functions (`printf`, `scanf`, user-defined functions). It focuses on intermediate code generation and local optimization rather than x86/ARM assembly emission.

### 1.6 Motivation
Providing an immediate, zero-setup visual tool that shows Tokens, AST, TAC, Quadruples, Triples, Indirect Triples, and Basic Blocks side by side makes compiler internals concrete and easy to verify.

---

## Chapter 2: Literature Review

### 2.1 Overview of Existing Research
Intermediate representations have evolved from classic Three-Address Code and Quadruples/Triples (Aho et al.) to Static Single Assignment (SSA) form used in LLVM and GCC. For pedagogical and front-end lowering clarity, linear TAC with explicit temporaries remains the foundational model taught in Computer Science curricula.

### 2.2 Review of Related Projects and Research Papers
- **Aho, Lam, Sethi, Ullman (2006):** *Compilers: Principles, Techniques, and Tools* (Dragon Book) — defines TAC instruction forms, backpatching/short-circuit boolean translation, Quadruples, Triples, Indirect Triples, and the Basic Block leader algorithm.
- **Compiler Explorer (Godbolt):** Demonstrates live compilation from C to assembly, motivating the side-by-side interactive UI pattern used in this project.

### 2.3 Existing System
Traditional classroom exercises require manually tracing expressions on paper or running heavy command-line toolchains (`flex`/`bison`/`gcc -fdump-tree-gimple`) that require native C build environments and produce verbose compiler-internal dumps.

### 2.4 Limitations of the Existing System
- Paper-based translation is error-prone for nested loops, `switch-case`, and short-circuit boolean logic.
- Production compiler IR dumps are overwhelming and do not display Quadruples, Triples, or Indirect Triples tables.

### 2.5 Proposed System
The proposed system runs in pure Node.js ES Modules (and directly in the browser) with zero external dependencies. It compiles full C programs live as the user types, displaying TAC, Quadruples, Triples, Indirect Triples, Basic Blocks, AST, and Tokens in real time.

---

## Chapter 3: System Analysis and Requirements

### 3.1 Functional Requirements
- **FR1:** Preprocess `#include` and expand `#define` object-like macros.
- **FR2:** Tokenize C source code with accurate line and column tracking.
- **FR3:** Parse C declarations, expressions, control-flow statements, arrays, and functions into an AST.
- **FR4:** Generate Three-Address Code instructions with temporaries and labels.
- **FR5:** Transform TAC into Quadruples, Triples, Indirect Triples, and Basic Blocks.
- **FR6:** Apply optional local IR optimizations (constant folding, algebraic identities, copy propagation, dead temp removal).
- **FR7:** Provide both CLI and interactive Web UI access.

### 3.2 Non-Functional Requirements
- **Performance:** Instant compilation (< 20 ms for typical C programs) enabling live-as-you-type updates.
- **Portability:** Runs on Windows, macOS, and Linux via Node.js ES Modules and any modern browser.
- **Reliability:** Graceful `CompilerError` reporting with exact phase, line, and column.

### 3.3 Hardware Requirements
| Component | Minimum Requirement |
|---|---|
| Processor | Dual-core 1.6 GHz or higher |
| RAM | 2 GB minimum (4 GB recommended) |
| Storage | 50 MB free disk space |
| Display | 1280 × 720 resolution or higher |

### 3.4 Software Requirements
| Software | Specification |
|---|---|
| Operating System | Windows 10/11, Linux, or macOS |
| Runtime | Node.js v18+ (tested on v24.13.1) |
| Browser | Chrome, Edge, or Firefox (ES Modules support) |
| Version Control | Git |

### 3.5 Feasibility Study
- **Technical Feasibility:** Pure JavaScript ES Modules require no external native compilers or packages.
- **Operational Feasibility:** Single-command execution (`node server.js` or `node src/cli.js`).
- **Economic Feasibility:** 100% open-source tooling with zero licensing cost.

---

## Chapter 4: System Design and Architecture

### 4.1 System Architecture
The compiler follows a modular multi-stage pipeline:
`C Source` → `Preprocessor & Lexer` → `Recursive-Descent Parser` → `TAC Generator` → `Local Optimizer (Optional)` → `IR Representations (Quadruples, Triples, Indirect Triples, Basic Blocks)`.

### 4.2 Proposed System Architecture Diagram
```mermaid
flowchart LR
    A["C Source Code"] --> B["Preprocessor & Lexer (lexer.js)"]
    B -->|Tokens| C["Recursive-Descent Parser (parser.js)"]
    C -->|AST| D["TAC Generator (tacGenerator.js)"]
    D -->|Raw TAC| E["Local Optimizer (optimizer.js)"]
    D -->|Raw TAC| F["Representations (representations.js)"]
    E -->|Optimized TAC| F
    F --> G["3AC / Quadruples / Triples / Basic Blocks"]
```

### 4.3 Data Flow Diagram (DFD)
```mermaid
flowchart TD
    U["User (Web UI / CLI)"] -->|C Source + Optimize Flag| P1["1.0 Lexical Analysis"]
    P1 -->|Token Stream| P2["2.0 Syntax Analysis"]
    P2 -->|AST| P3["3.0 TAC Generation"]
    P3 -->|TAC Instructions| P4["4.0 Optimization & Formatting"]
    P4 -->|Formatted IR & Tables| U
    P1 -.->|Lexical Error| ERR["Error Reporter"]
    P2 -.->|Syntax Error| ERR
    ERR -->|Line:Col Message| U
```

### 4.4 Use Case Diagram
```mermaid
flowchart LR
    User(("Student / Developer"))
    User --> UC1["Write or Select C Program"]
    User --> UC2["Toggle IR Optimization"]
    User --> UC3["Inspect 3-Address Code"]
    User --> UC4["Inspect Quadruples & Triples"]
    User --> UC5["Inspect Basic Blocks & CFG"]
    User --> UC6["Run CLI & Automated Tests"]
```

### 4.5 Flowchart (TAC Generation for Statements & Expressions)
```mermaid
flowchart TD
    S["Start: Visit AST Node"] --> K{"Node Type?"}
    K -->|Binary / Unary| E1["Generate Left & Right Operands"]
    E1 --> E2["Allocate Temp t_k & Emit Op"]
    K -->|If / Loop / Switch| C1["Generate Condition Temp"]
    C1 --> C2["Emit Labels & Conditional Jumps"]
    K -->|Call| F1["Emit param for Each Arg"]
    F1 --> F2["Emit call fn, argc"]
    E2 --> END["Return Operand / Next Stmt"]
    C2 --> END
    F2 --> END
```

### 4.6 Module Description
- `src/errors.js`: Defines `CompilerError` with phase, line, and column metadata.
- `src/lexer.js`: Preprocesses `#include` / `#define` and produces typed tokens.
- `src/parser.js`: Parses C grammar into a structured AST.
- `src/tacGenerator.js`: Lowers AST nodes into linear Three-Address Code instructions.
- `src/optimizer.js`: Performs iterative constant folding, algebraic simplification, copy propagation, and dead temp elimination.
- `src/representations.js`: Formats TAC and builds Quadruples, Triples, Indirect Triples, and Basic Blocks.
- `src/compiler.js`: Exposes `compile(source, options)`.
- `src/cli.js` & `server.js` / `public/`: Provide CLI and interactive browser interfaces.

---

## Chapter 5: Methodology and Implementation

### 5.1 Methodology
An incremental compiler-construction methodology was followed:
1. Define the C token specification and operator precedence hierarchy.
2. Implement a deterministic recursive-descent parser without backtracking ambiguity.
3. Implement syntax-directed translation from AST nodes to Three-Address Code.
4. Derive tabular IRs (Quadruples, Triples, Indirect Triples) and Basic Blocks from the TAC instruction list.
5. Verify every stage with automated unit tests.

### 5.2 Grammar and Language Subset
The compiler supports C programs with `#include`, `#define`, C function signatures (`int main()`, `void fn(...)`), variable declarations with optional array sizes/initializers, compound assignments, `++`/`--`, ternary `?:`, `if/else`, `while`, `do-while`, `for`, `switch/case/default`, `break`, `continue`, and `return`.

### 5.3 Supported Three-Address Code Instruction Set
| Form | Example | Description |
|---|---|---|
| Assignment | `x = t1` | Copy value to variable |
| Binary Op | `t0 = a + b` | Arithmetic, bitwise, or relational op |
| Unary Op | `t0 = -c` | Negation, `!`, `~`, `&`, `*` |
| Type Cast | `t0 = (int) 10.5` | Explicit C type cast |
| Conditional Jump | `ifFalse t0 goto L1` / `ifTrue t0 goto L0` | Branch on condition |
| Unconditional Jump | `goto L2` | Direct jump to label |
| Array Load / Store | `t0 = arr[i]` / `arr[i] = val` | Indexed memory access |
| Function Call | `param x` / `t0 = call fn, 2` | Argument passing and call |
| Function Frame | `func begin main()` ... `func end main` | Function boundaries |

### 5.4 Algorithm Used (Basic Block Leader Algorithm & Short-Circuiting)
- **Short-Circuit Boolean Evaluation:** `a && b` and `a || b` emit conditional jumps (`ifFalse` / `ifTrue`) so the right-hand side is skipped when the outcome is already determined.
- **Basic Block Partitioning:** Identifies leaders (instruction `0`, any `label` or `funcBegin`, and any instruction immediately following `goto`, `ifFalse`, `ifTrue`, `return`, or `funcEnd`), then links successor edges to form the CFG.
- **Local Optimizer:** Runs up to 5 fixed-point passes per basic block for constant folding, algebraic identities (`x + 0`, `x * 1`, `x * 0`), temporary propagation, and dead temporary removal.

### 5.5 Tools and Technologies Used
| Category | Tool / Technology |
|---|---|
| Language & Runtime | JavaScript (ES Modules), Node.js v24.13.1 |
| Frontend UI | HTML5, CSS3 (Grid/Flexbox), Vanilla JS |
| Testing | Node.js built-in `node:test` & `node:assert/strict` |
| Version Control | Git & GitHub |

---

## Chapter 6: Results and Discussion

### 6.1 Experimental Setup
All tests and visualizations were executed on Windows using Node.js `v24.13.1` and the built-in HTTP server (`node server.js` on `http://localhost:3000`).

### 6.2 Output Screenshots

![Full C Program Three-Address Code Output](screenshots/01_tac_full_c.png)
*Figure 6.1: Live Web Visualizer compiling a full C program (`#include <stdio.h>` to `return 0;`) into Three-Address Code.*

![Quadruples Representation Table](screenshots/02_quadruples.png)
*Figure 6.2: Quadruples representation `(op, arg1, arg2, result)` for the compiled C program.*

![Triples Representation Table](screenshots/03_triples.png)
*Figure 6.3: Triples representation `(op, arg1, arg2)` replacing temporary names with `(index)` references.*

![Basic Blocks and CFG Successors](screenshots/04_basic_blocks.png)
*Figure 6.4: Basic Blocks and Control-Flow Graph successors for `if-else`, ternary, and `switch-case`.*

![Optimized Three-Address Code Output](screenshots/05_optimized_loops.png)
*Figure 6.5: Optimized 3-Address Code output for `Loops, ++ & Arrays` with `Optimize IR` enabled.*

### 6.3 Automated Test Suite Evaluation
| Test Case | Scope Verified | Status |
|---|---|---|
| Arithmetic & Precedence | Unary minus, `*` before `+`, Quadruples, Triples | Pass |
| `if-else` Branching | Labels, `ifFalse`, `goto`, Basic Block successors | Pass |
| `while` & `for` Loops | Loop entry labels, condition jumps, update blocks | Pass |
| Short-Circuit `&&` / `\|\|` | Early branch on first operand | Pass |
| Arrays & Function Calls | `alloc`, `arr[0] = ...`, `param`, `call` | Pass |
| Local Optimizer | Constant folding (`2 + 3 * 4` → `14`), `a * 1 + 0` → `a` | Pass |
| Indirect Triples | Execution pointer mapping | Pass |
| Error Reporting | Accurate phase, line, and column diagnostics | Pass |
| Full C Program | `#include`, `#define`, `int main()`, `printf`, `scanf`, `return 0` | Pass |
| `do-while`, `switch`, `cast` | Post-test loop, `case`/`break`, `(int) 10.5` | Pass |

**Total:** `10/10` tests passing (`node --test tests/tac.test.js`).

### 6.4 Result Analysis and Discussion
The generated TAC preserves exact C operator precedence and control-flow semantics. Enabling the local optimizer reduces redundant temporary assignments and folds constant expressions at compile time without altering program behavior.

---

## Chapter 7: Conclusion and Future Scope

### 7.1 Conclusion
This project successfully implements a complete, interactive Three-Address Code Generator for C programs in Compiler Design. It bridges theory and practice by transforming full C source code (`#include` to `return 0;`) into TAC, Quadruples, Triples, Indirect Triples, and Basic Blocks, validated by 10 passing automated tests.

### 7.2 Limitations
- Supports 1D arrays and basic pointer dereferencing; `struct`/`union` and multidimensional arrays are not yet supported.
- Optimizations are local (within basic blocks) rather than global data-flow optimizations.

### 7.3 Future Enhancements
1. Add global data-flow analysis (liveness analysis, reaching definitions, and SSA construction).
2. Add target code generation (x86-64 or RISC-V assembly) from the generated TAC.
3. Support `struct`, `typedef`, and multidimensional arrays.

---

## Final Pages

### References / Bibliography
1. A. V. Aho, M. S. Lam, R. Sethi, and J. D. Ullman, *Compilers: Principles, Techniques, and Tools*, 2nd ed., Pearson Education, 2006.
2. K. D. Cooper and L. Torczon, *Engineering a Compiler*, 2nd ed., Morgan Kaufmann, 2011.
3. ISO/IEC 9899:1999 (C99 Programming Language Standard).

### Appendix: Project Repository Structure
- Source Code: `https://github.com/rchandrawanshi7949-eng/three-address-code-`
- Key Modules: `src/lexer.js`, `src/parser.js`, `src/tacGenerator.js`, `src/optimizer.js`, `src/representations.js`, `src/compiler.js`, `src/cli.js`, `server.js`, `public/`, `tests/tac.test.js`.
