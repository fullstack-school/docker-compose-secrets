import { readFileSync } from 'node:fs';
import { table } from '../src/results.ts';

console.log(table(JSON.parse(readFileSync('results/2026-12-30/leaks.json', 'utf8'))));
