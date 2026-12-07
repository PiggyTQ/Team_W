const sqlError = code => Object.assign(new Error(code), {code});

export function runLocalSql(query, seed) {
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = new Worker(new URL('./skill-bank-sql-worker.js', import.meta.url), {type: 'module'});
    } catch {
      reject(sqlError('SQL_EXECUTION_UNAVAILABLE'));
      return;
    }

    const timer = setTimeout(() => finish(reject, sqlError('QUERY_LIMIT')), 3000);
    function finish(settle, value) {
      clearTimeout(timer);
      worker.terminate();
      settle(value);
    }

    worker.onmessage = ({data}) => {
      if (data.ok) finish(resolve, data);
      else finish(reject, sqlError(data.code || 'SQL_QUERY_ERROR'));
    };
    worker.onerror = () => finish(reject, sqlError('SQL_EXECUTION_UNAVAILABLE'));
    worker.postMessage({query, seed});
  });
}
