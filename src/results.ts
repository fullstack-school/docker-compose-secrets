export type Leaks = Record<string, boolean>;

const ways: Record<string, string> = {
  env: '.env file',
  file: 'file secret',
  environment: 'environment secret',
  export: 'exported by a wrapper',
};

/** A Markdown table: one row per place, one column per way of passing the value. */
export function table(found: Record<string, Leaks>) {
  const names = Object.keys(ways);
  const lines = [`| Where | ${names.map((n) => ways[n]).join(' | ')} |`, '|---|---|---|---|---|'];
  for (const place of Object.keys(found.env ?? {})) {
    const cells = names.map((n) => (found[n]?.[place] ? 'shows' : '-'));
    lines.push(`| ${place} | ${cells.join(' | ')} |`);
  }
  return lines.join('\n');
}
