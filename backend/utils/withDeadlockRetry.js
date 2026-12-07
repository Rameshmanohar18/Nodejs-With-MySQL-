/**
 * Retries a database operation when MySQL reports a transient deadlock (ER_LOCK_DEADLOCK).
 */
async function withDeadlockRetry(operation, maxRetries = 2) {
  let attempt = 0;
  while (true) {
    try {
      return await operation();
    } catch (err) {
      if (err && (err.code === 'ER_LOCK_DEADLOCK' || err.errno === 1213) && attempt < maxRetries) {
        attempt += 1;
        await new Promise((resolve) => setTimeout(resolve, 25 * attempt));
        continue;
      }
      throw err;
    }
  }
}

module.exports = withDeadlockRetry;
