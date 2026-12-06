/**
 * DbSharding.gs — Multi-spreadsheet sharding and horizontal scaling for Google Apps Script.
 *
 * Why this is needed:
 *  - A single Google Sheet has a 10 million cell ceiling and experiences performance
 *    degradation as row counts exceed 50,000.
 *  - Multi-tenant applications (branch offices, client portals, franchise locations) and
 *    high-volume audit/invoice logs require partitioning data across distinct spreadsheets.
 *
 * How it works:
 *  - Maintains a `_Shards` catalog mapping shard keys (e.g. 'tenant_north', '2026')
 *    to dedicated external Google Spreadsheet IDs.
 *  - Routes CRUD operations (create, get, query) directly to the designated shard.
 *  - queryAll() fans out queries across all active shards, aggregating paginated results.
 */

const SHARDS_TABLE = 'Shards';

const DbSharding = {
  cache_: {},

  /**
   * Registers a new shard spreadsheet in the catalog.
   *
   * @param {string} shardKey unique identifier (e.g. 'tenant_acme', '2026')
   * @param {string} spreadsheetId Google Spreadsheet ID
   * @param {{description?: string, status?: string}} opts
   * @param {{role?: string}} ctx caller context (admin required)
   * @return {Object} created shard record
   */
  registerShard: function (shardKey, spreadsheetId, opts, ctx) {
    const key = String(shardKey || '').trim();
    const ssId = String(spreadsheetId || '').trim();
    if (!key || !ssId) {
      throw new AppError('VALIDATION', 'shardKey and spreadsheetId are required.');
    }

    const o = opts || {};
    return Db.withLock_(() => {
      // Check if shard key already registered
      const existing = Db.query(SHARDS_TABLE, { filters: { shardKey: key } }, ctx);
      if (existing.rows && existing.rows.length > 0) {
        throw new AppError('CONFLICT', 'Shard key "' + key + '" is already registered.');
      }

      const record = Db.create(SHARDS_TABLE, {
        shardKey: key,
        spreadsheetId: ssId,
        description: o.description ? String(o.description).slice(0, 200) : '',
        status: o.status || 'Active'
      }, ctx);

      delete this.cache_[key];
      return record;
    });
  },

  /**
   * Resolves and returns the Spreadsheet instance for a given shard.
   *
   * @param {string} shardKey shard identifier
   * @return {GoogleAppsScript.Spreadsheet.Spreadsheet} spreadsheet instance
   */
  getSpreadsheet: function (shardKey) {
    const key = String(shardKey || '').trim();
    if (this.cache_[key]) return this.cache_[key];

    const q = Db.query(SHARDS_TABLE, { filters: { shardKey: key } });
    const shard = (q.rows || [])[0];
    if (!shard) {
      throw new AppError('NOT_FOUND', 'Shard "' + key + '" not found in _Shards catalog.');
    }
    if (shard.status === 'Archived') {
      throw new AppError('FORBIDDEN', 'Shard "' + key + '" is archived.');
    }

    const ss = SpreadsheetApp.openById(shard.spreadsheetId);
    this.cache_[key] = ss;
    return ss;
  },

  /**
   * Inserts a record into a specific shard's table.
   */
  create: function (shardKey, tableName, record, ctx) {
    const ss = this.getSpreadsheet(shardKey);
    return this.withSpreadsheet_(ss, () => {
      return Db.create(tableName, record, ctx);
    });
  },

  /**
   * Fetches a record by ID from a specific shard's table.
   */
  get: function (shardKey, tableName, id, ctx) {
    const ss = this.getSpreadsheet(shardKey);
    return this.withSpreadsheet_(ss, () => {
      return Db.get(tableName, id, ctx);
    });
  },

  /**
   * Queries records within a single shard's table.
   */
  query: function (shardKey, tableName, queryParams, ctx) {
    const ss = this.getSpreadsheet(shardKey);
    return this.withSpreadsheet_(ss, () => {
      return Db.query(tableName, queryParams, ctx);
    });
  },

  /**
   * Queries and aggregates records across all active shards in the catalog.
   *
   * @param {string} tableName table to query across shards
   * @param {Object} queryParams search, filters, pageSize
   * @param {Object} ctx
   * @return {{rows: Array<Object>, total: number, shardCount: number}}
   */
  queryAll: function (tableName, queryParams, ctx) {
    const shardsResult = Db.query(SHARDS_TABLE, { filters: { status: 'Active' }, pageSize: 100 }, ctx);
    const activeShards = shardsResult.rows || [];

    let allRows = [];
    let total = 0;

    activeShards.forEach(s => {
      try {
        const ss = this.getSpreadsheet(s.shardKey);
        const res = this.withSpreadsheet_(ss, () => Db.query(tableName, queryParams, ctx));
        if (res && res.rows) {
          // Tag each row with its source shard key
          const tagged = res.rows.map(r => Object.assign({}, r, { _shardKey: s.shardKey }));
          allRows = allRows.concat(tagged);
          total += (res.total || res.rows.length);
        }
      } catch (err) {
        Log.warn('sharding', 'Failed querying shard ' + s.shardKey + ': ' + (err.message || String(err)));
      }
    });

    const limit = (queryParams && queryParams.pageSize) || 50;
    return {
      rows: allRows.slice(0, limit),
      total: total,
      shardCount: activeShards.length
    };
  },

  /**
   * Temporarily swaps the active spreadsheet reference during scoped operations.
   * @private
   */
  withSpreadsheet_: function (targetSs, fn) {
    const origCached = typeof SPREADSHEET_CACHE_ !== 'undefined' ? SPREADSHEET_CACHE_ : null;
    const origCache = Db.cache_;
    try {
      if (typeof SPREADSHEET_CACHE_ !== 'undefined') SPREADSHEET_CACHE_ = targetSs;
      Db.cache_ = {};
      return fn();
    } finally {
      if (typeof SPREADSHEET_CACHE_ !== 'undefined') SPREADSHEET_CACHE_ = origCached;
      Db.cache_ = origCache;
    }
  }
};
