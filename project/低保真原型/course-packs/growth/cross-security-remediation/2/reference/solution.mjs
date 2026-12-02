// Compare a fixed set of synthetic observations against an offline policy table.
export function solve({rules, observations}) {
  const rows = observations.map(({id, role, action, classification, recorded}) => {
    const rule = rules.find(entry =>
      entry.role === role && entry.action === action && entry.classification === classification
    );
    const expected = rule?.decision ?? 'denied';
    return {id, rule:rule?.id ?? 'default-deny', expected, recorded, matches:recorded === expected};
  });
  return {rows, review:rows.every(row => row.matches) ? 'ready' : 'needs-review'};
}
