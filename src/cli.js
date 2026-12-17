#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { compile } from './compiler.js';

function printUsage() {
  console.log(`Three-Address Code (TAC) Generator CLI

Usage:
  node src/cli.js --file <path> [--optimize] [--json] [--all]
  node src/cli.js --expr "<code>" [--optimize] [--json] [--all]

Options:
  -f, --file <path>   Compile a Mini-C source file
  -e, --expr <code>   Compile an inline code snippet
  -O, --optimize      Apply local TAC optimizations (constant folding, algebraic identities)
  -a, --all           Show Tokens, AST, Quadruples, Triples, and Basic Blocks
  -j, --json          Output full compilation result as JSON
  -h, --help          Show this help message
`);
}

function formatTable(headers, rows) {
  const widths = headers.map((h, idx) =>
    Math.max(h.length, ...rows.map((r) => String(r[idx]).length)),
  );
  const sep = widths.map((w) => '-'.repeat(w)).join('-+-');
  const formatRow = (cols) =>
    cols.map((c, idx) => String(c).padEnd(widths[idx])).join(' | ');
  return [formatRow(headers), sep, ...rows.map(formatRow)].join('\n');
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
    printUsage();
    process.exit(0);
  }

  let source = null;
  let optimize = false;
  let showAll = false;
  let jsonOutput = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-f' || arg === '--file') {
      const filePath = args[++i];
      if (!filePath) {
        console.error('Error: --file requires a path');
        process.exit(1);
      }
      source = fs.readFileSync(path.resolve(filePath), 'utf8');
    } else if (arg === '-e' || arg === '--expr') {
      source = args[++i];
      if (source === undefined) {
        console.error('Error: --expr requires a code string');
        process.exit(1);
      }
    } else if (arg === '-O' || arg === '--optimize') {
      optimize = true;
    } else if (arg === '-a' || arg === '--all') {
      showAll = true;
    } else if (arg === '-j' || arg === '--json') {
      jsonOutput = true;
    }
  }

  if (source === null) {
    console.error('Error: provide either --file <path> or --expr "<code>"');
    process.exit(1);
  }

  try {
    const result = compile(source, { optimize });

    if (jsonOutput) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    console.log('=== THREE-ADDRESS CODE ===');
    console.log(result.formattedTac || '(empty)');

    if (showAll) {
      console.log('\n=== QUADRUPLES ===');
      console.log(
        formatTable(
          ['#', 'op', 'arg1', 'arg2', 'result'],
          result.quadruples.map((q) => [q.index, q.op, q.arg1, q.arg2, q.result]),
        ),
      );

      console.log('\n=== TRIPLES ===');
      console.log(
        formatTable(
          ['#', 'op', 'arg1', 'arg2'],
          result.triples.map((t) => [t.index, t.op, t.arg1, t.arg2]),
        ),
      );

      console.log('\n=== BASIC BLOCKS ===');
      for (const block of result.basicBlocks) {
        const succ = block.successors.length > 0 ? block.successors.join(', ') : 'EXIT';
        console.log(`[${block.id}] (lines ${block.startIndex}-${block.endIndex}) -> ${succ}`);
        for (const line of block.instructions) {
          console.log(`  ${line}`);
        }
      }
    }
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

main();
