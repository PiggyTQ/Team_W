const words = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', {granularity:'word'}) : null;
// The rewrite endpoint accepts 4,000 UTF-16 units per field. Even if each
// unit is a separate token, the direction table stays within 16 MB.
const maxComparisonCells = 4000 * 4000;
const sameToken = 0;
const deleteToken = 1;
const insertToken = 2;

function tokenize(text) {
  return words
    ? Array.from(words.segment(text), ({segment}) => segment)
    : text.match(/[\p{Script=Latin}\p{N}\p{M}_]+|\r\n|[^\S\r\n]+|./gsu) || [];
}

function record(parts, kind, text) {
  if (!text) return;
  const previous = parts.at(-1);
  if (previous?.kind === kind) previous.text += text;
  else parts.push({kind, text});
}

function compareMiddle(original, revised, parts) {
  if (!original.length || !revised.length || original.length * revised.length > maxComparisonCells) {
    record(parts, 'removed', original.join(''));
    record(parts, 'added', revised.join(''));
    return;
  }

  // Find a longest common subsequence with a single row of scores and a
  // byte per decision. Ties choose deletion so repeated text is stable.
  const width = revised.length;
  const directions = new Uint8Array(original.length * width);
  const scores = new Uint16Array(width + 1);
  for (let i = original.length - 1; i >= 0; i--) {
    const row = i * width;
    let diagonal = 0;
    for (let j = width - 1; j >= 0; j--) {
      const below = scores[j];
      if (original[i] === revised[j]) {
        scores[j] = diagonal + 1;
      } else if (below >= scores[j + 1]) {
        directions[row + j] = deleteToken;
      } else {
        scores[j] = scores[j + 1];
        directions[row + j] = insertToken;
      }
      diagonal = below;
    }
  }

  let i = 0, j = 0;
  let removed = '', added = '';
  function emitReplacement() {
    record(parts, 'removed', removed);
    record(parts, 'added', added);
    removed = '';
    added = '';
  }
  while (i < original.length && j < width) {
    const direction = directions[i * width + j];
    if (direction === sameToken) {
      emitReplacement();
      record(parts, 'equal', original[i++]);
      j++;
    } else if (direction === deleteToken) {
      removed += original[i++];
    } else {
      added += revised[j++];
    }
  }
  removed += original.slice(i).join('');
  added += revised.slice(j).join('');
  emitReplacement();
}

/** Compare complete drafts without trimming, normalizing, or dropping text. */
export function diffResumeText(original, revised) {
  if (original === revised) return original ? [{kind:'equal', text:original}] : [];
  const before = tokenize(original), after = tokenize(revised);
  const parts = [];
  let start = 0, beforeEnd = before.length, afterEnd = after.length;
  while (start < beforeEnd && start < afterEnd && before[start] === after[start]) start++;
  while (beforeEnd > start && afterEnd > start && before[beforeEnd - 1] === after[afterEnd - 1]) {
    beforeEnd--;
    afterEnd--;
  }
  record(parts, 'equal', before.slice(0, start).join(''));
  compareMiddle(before.slice(start, beforeEnd), after.slice(start, afterEnd), parts);
  record(parts, 'equal', before.slice(beforeEnd).join(''));
  return parts;
}
