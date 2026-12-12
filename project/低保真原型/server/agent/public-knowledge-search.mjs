import { DatabaseSync } from 'node:sqlite';

// Pre-tokenize Chinese into bigrams and encode the tokens so SQLite keeps
// Chinese bigrams and Latin terms such as p95 intact.
const stop = new Set(('a about am an and are as at be by can could does do for from get how i if in is it me my of on or should tell than that the their them this to use was we what when where whether why will with would you your ' +
  '一下 一个 一些 一点 可以 怎么 怎样 如何 什么 是否 为什么 时候 一般 这样 那样 还是 有没有 想问 说说 告诉 它们 他们 我的 我们 这个 那个 这些 那些 之间 之后 用来 能否 比较 相关 需要 针对 帮我 解决 问题 方面 方法 请问').split(' '));
const encode = term => 't' + Buffer.from(term).toString('hex');

export function indexPublicChunks(chunks, tokenize) {
  const db = new DatabaseSync(':memory:');
  const terms = text => Array.from(tokenize(text ?? '')).filter(term => !stop.has(term));
  try {
    db.exec('CREATE VIRTUAL TABLE sources USING fts5(id UNINDEXED, career UNINDEXED, market UNINDEXED, language UNINDEXED, title, aliases, body)');
  } catch (error) {
    db.close();
    // Some custom SQLite builds omit FTS5.
    if (error.code === 'ERR_SQLITE_ERROR' && /no such module: fts5/u.test(error.message)) return null;
    throw error;
  }
  const lookup = new Map();
  const insert = db.prepare('INSERT INTO sources VALUES (?, ?, ?, ?, ?, ?, ?)');
  try {
    db.exec('BEGIN');
    for (const chunk of chunks) {
      const aliasText = chunk.aliases?.join(' ') ?? '';
      const titleTerms = terms(chunk.sourceTitle), aliasTerms = terms(aliasText), bodyTerms = terms(chunk.text);
      lookup.set(chunk.id, { chunk, named: new Set([...titleTerms, ...aliasTerms]), body: new Set(bodyTerms) });
      insert.run(chunk.id, chunk.career, chunk.market, chunk.language,
        titleTerms.map(encode).join(' '), aliasTerms.map(encode).join(' '), bodyTerms.map(encode).join(' '));
    }
    db.exec('COMMIT');
  } catch (error) {
    db.close();
    throw error;
  }
  // Scope in the SQL query, before top-k selection. Match syntax comes
  // exclusively from our token encoder and is still passed as a bound value.
  const rank = db.prepare(`SELECT id FROM sources WHERE sources MATCH ? AND (? = '*' OR career = ?) AND market = ? AND language = ?
    ORDER BY bm25(sources, 0, 0, 0, 0, 4, 2, 1), id`);
  return {
    close: () => db.close(),
    search({ query, career, market, language, limit }) {
      const queryTerms = terms(query).filter(term => term.length > 1).slice(0, 64);
      if (!queryTerms.length) return [];
      const matches = rank.all(queryTerms.map(encode).join(' OR '), career, career, market, language);
      const results = [];
      for (const { id } of matches) {
        const { chunk, named, body } = lookup.get(id);
        const hasTitleMatch = queryTerms.some(term => named.has(term));
        const bodyMatches = queryTerms.filter(term => body.has(term)).length;
        if (!hasTitleMatch && bodyMatches < 2) continue;
        results.push(chunk);
        if (results.length === limit) break;
      }
      return results;
    },
  };
}
