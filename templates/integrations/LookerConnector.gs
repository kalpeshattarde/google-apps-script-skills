/**
 * LookerConnector.gs — Looker Studio (formerly Google Data Studio) Community Connector.
 * Exposes the app's Sheet data models (Customers, Members, Payments, Tasks, Orders)
 * directly to Looker Studio BI reports without third-party ETL tools or rebuilding charts.
 *
 * Four required Community Connector functions (documented: lookerConnectors — research/sources.md):
 *   - getAuthType()        → authentication configuration (NONE or KEY)
 *   - getConfig(request)   → connector configuration UI (table selector)
 *   - getSchema(request)   → data schema and semantic types (dimensions & metrics)
 *   - getData(request)     → executes queries over Db, returns matching rows
 *
 * Security & Governance:
 *   - Tables are allowlisted via LOOKER_TABLES (or public tables in SCHEMAS).
 *   - Internal tables starting with "_" (_Users, _Logs, _Jobs, _Inbox) are NEVER exposed.
 *   - Authentication: if Script Property LOOKER_API_KEY is set, callers must supply the matching key.
 *     Otherwise getAuthType() answers NONE (accessible to anyone with connector access).
 *   - Reads run through Db.all() with cell sanitization.
 *
 * Script Properties: SPREADSHEET_ID (required in standalone script context), optional LOOKER_API_KEY.
 */

const LOOKER_DEFAULT_TABLES = ['Customers', 'Members', 'Payments', 'Tasks', 'Orders', 'Events'];

// ------------------------------------------------------------ Community Connector callbacks

/**
 * 1. getAuthType() — tells Looker Studio how users authenticate with this connector.
 */
function getAuthType() {
  const key = getSetting_('LOOKER_API_KEY', '');
  if (key) {
    if (typeof DataStudioApp !== 'undefined') {
      const cc = DataStudioApp.createCommunityConnector();
      return cc.newGetAuthTypeResponse().setAuthType(cc.AuthType.KEY).setHelpUrl('https://developers.google.com/looker-studio/connector/auth').build();
    }
    return { type: 'KEY' };
  }

  if (typeof DataStudioApp !== 'undefined') {
    const cc = DataStudioApp.createCommunityConnector();
    return cc.newGetAuthTypeResponse().setAuthType(cc.AuthType.NONE).build();
  }
  return { type: 'NONE' };
}

/**
 * Validates the API key if LOOKER_API_KEY is configured.
 */
function isAuthValid() {
  const expected = getSetting_('LOOKER_API_KEY', '');
  if (!expected) return true;
  const userKey = getSetting_('dsUserKey', '');
  return safeEqual_(userKey, expected);
}

/**
 * Sets user credentials when auth type is KEY.
 */
function setCredentials(request) {
  const key = (request && request.key) || '';
  const expected = getSetting_('LOOKER_API_KEY', '');
  if (expected && !safeEqual_(key, expected)) {
    return { errorCode: 'INVALID_CREDENTIALS' };
  }
  PropertiesService.getUserProperties().setProperty('dsUserKey', key);
  return { errorCode: 'NONE' };
}

/**
 * Resets user credentials on logout.
 */
function resetAuth() {
  PropertiesService.getUserProperties().deleteProperty('dsUserKey');
}

/**
 * 2. getConfig(request) — user configuration interface in Looker Studio.
 */
function getConfig(request) {
  const tables = getLookerTables_();
  const app = appName_();

  if (typeof DataStudioApp !== 'undefined') {
    const cc = DataStudioApp.createCommunityConnector();
    const config = cc.getConfig();

    config.newInfo()
      .setId('instructions')
      .setText('Select a table from ' + app + ' to visualize in Looker Studio.');

    const select = config.newSelectSingle()
      .setId('table')
      .setName('Table')
      .setHelpText('Choose which table to connect')
      .setAllowOverride(false);

    tables.forEach(t => select.addOption(config.newOptionBuilder().setLabel(t).setValue(t)));
    return config.build();
  }

  return {
    configParams: [
      {
        type: 'INFO',
        name: 'instructions',
        text: 'Select a table from ' + app + ' to visualize in Looker Studio.'
      },
      {
        type: 'SELECT_SINGLE',
        name: 'table',
        displayName: 'Table',
        helpText: 'Choose which table to connect',
        options: tables.map(t => ({ label: t, value: t }))
      }
    ]
  };
}

/**
 * 3. getSchema(request) — returns field schemas and semantic types.
 */
function getSchema(request) {
  lookerVerifyAuth_(request);
  const table = lookerValidateTable_(request);
  const schema = (typeof SCHEMAS !== 'undefined' && SCHEMAS[table]) || null;
  if (!schema) throw new AppError('NOT_FOUND', 'Table not found in schemas: ' + table);

  if (typeof DataStudioApp !== 'undefined') {
    const cc = DataStudioApp.createCommunityConnector();
    const fields = cc.getFields();
    buildLookerFields_(fields, cc, schema);
    return { schema: fields.build() };
  }

  return {
    schema: buildLookerPlainSchema_(schema)
  };
}

/**
 * 4. getData(request) — queries Db and returns requested row values.
 */
function getData(request) {
  lookerVerifyAuth_(request);
  const table = lookerValidateTable_(request);
  const schema = (typeof SCHEMAS !== 'undefined' && SCHEMAS[table]) || null;
  if (!schema) throw new AppError('NOT_FOUND', 'Table not found: ' + table);

  const reqFields = (request && request.fields) || [];
  if (!reqFields.length) throw new AppError('VALIDATION', 'No fields requested.');

  // Validate all requested fields exist in the schema
  const fieldNames = reqFields.map(f => f.name || f);
  fieldNames.forEach(fn => {
    if (fn !== 'id' && fn !== 'createdAt' && fn !== 'updatedAt' && !schema.fields[fn]) {
      throw new AppError('VALIDATION', 'Unknown field: ' + fn + ' in table ' + table);
    }
  });

  // Query records through Db
  const records = Db.all(table, { role: 'viewer' });

  // Map records to rows matching requested field order
  const rows = records.map(record => {
    const values = fieldNames.map(name => {
      const fieldDef = schema.fields[name] || { type: 'string' };
      return formatLookerValue_(record[name], fieldDef.type);
    });
    return { values: values };
  });

  // Return schema and rows
  if (typeof DataStudioApp !== 'undefined') {
    const cc = DataStudioApp.createCommunityConnector();
    const allFields = cc.getFields();
    buildLookerFields_(allFields, cc, schema);
    const requestedFields = cc.getFields();
    fieldNames.forEach(fn => {
      const match = allFields.getFieldById(fn);
      if (match) requestedFields.newDimension().setId(fn).setName(match.getName()).setType(match.getType());
    });
    return {
      schema: requestedFields.build(),
      rows: rows
    };
  }

  const plainSchema = buildLookerPlainSchema_(schema).filter(f => fieldNames.includes(f.name));
  return {
    schema: plainSchema,
    rows: rows
  };
}

// ------------------------------------------------------------ helpers

/**
 * Allowlisted tables available to Looker Studio.
 */
function getLookerTables_() {
  const candidates = typeof LOOKER_TABLES !== 'undefined' ? LOOKER_TABLES : LOOKER_DEFAULT_TABLES;
  if (typeof SCHEMAS === 'undefined') return candidates;
  return candidates.filter(name => {
    if (String(name).startsWith('_')) return false;
    return Object.prototype.hasOwnProperty.call(SCHEMAS, name);
  });
}

function lookerValidateTable_(request) {
  const params = (request && request.configParams) || {};
  const table = String(params.table || '').trim();
  if (!table) throw new AppError('VALIDATION', 'Configuration parameter "table" is required.');
  const allowed = getLookerTables_();
  if (!allowed.includes(table) || table.startsWith('_')) {
    throw new AppError('FORBIDDEN', 'Access to table "' + table + '" is not permitted.');
  }
  return table;
}

function lookerVerifyAuth_(request) {
  const expected = getSetting_('LOOKER_API_KEY', '');
  if (!expected) return; // No key required
  const provided = (request && request.key) || (request && request.configParams && request.configParams.key) || getSetting_('dsUserKey', '');
  if (!provided || !safeEqual_(provided, expected)) {
    throw new AppError('UNAUTHENTICATED', 'Invalid or missing Looker Studio connector API key.');
  }
}

/**
 * Builds Looker Studio fields using DataStudioApp builder.
 */
function buildLookerFields_(fields, cc, schema) {
  const addField = (name, label, type) => {
    const isMetric = type === 'number' || type === 'integer' || type === 'currency' || type === 'money';
    const builder = isMetric ? fields.newMetric() : fields.newDimension();
    builder.setId(name).setName(label || name);

    switch (type) {
      case 'number':
      case 'integer':
        builder.setType(cc.FieldType.NUMBER);
        break;
      case 'currency':
      case 'money':
        builder.setType(cc.FieldType.CURRENCY_INR);
        break;
      case 'boolean':
        builder.setType(cc.FieldType.BOOLEAN);
        break;
      case 'date':
        builder.setType(cc.FieldType.YEAR_MONTH_DAY);
        break;
      case 'datetime':
        builder.setType(cc.FieldType.YEAR_MONTH_DAY_SECOND);
        break;
      default:
        builder.setType(cc.FieldType.STRING);
        break;
    }
  };

  addField('id', 'ID', 'string');
  Object.keys(schema.fields || {}).forEach(name => {
    const f = schema.fields[name];
    addField(name, f.label || name, f.type);
  });
  if (schema.timestamps) {
    addField('createdAt', 'Created At', 'datetime');
    addField('updatedAt', 'Updated At', 'datetime');
  }
}

/**
 * Builds plain JSON schema representation when DataStudioApp is unavailable.
 */
function buildLookerPlainSchema_(schema) {
  const list = [];
  const mapType = (type) => {
    switch (type) {
      case 'number':
      case 'integer':
      case 'currency':
      case 'money':
        return 'NUMBER';
      case 'boolean': return 'BOOLEAN';
      case 'date': return 'YEAR_MONTH_DAY';
      case 'datetime': return 'YEAR_MONTH_DAY_SECOND';
      default: return 'STRING';
    }
  };

  list.push({ name: 'id', label: 'ID', dataType: 'STRING', semantics: { conceptType: 'DIMENSION' } });

  Object.keys(schema.fields || {}).forEach(name => {
    const f = schema.fields[name];
    const isMetric = f.type === 'number' || f.type === 'integer' || f.type === 'currency' || f.type === 'money';
    list.push({
      name: name,
      label: f.label || name,
      dataType: mapType(f.type),
      semantics: { conceptType: isMetric ? 'METRIC' : 'DIMENSION' }
    });
  });

  if (schema.timestamps) {
    list.push({ name: 'createdAt', label: 'Created At', dataType: 'YEAR_MONTH_DAY_SECOND', semantics: { conceptType: 'DIMENSION' } });
    list.push({ name: 'updatedAt', label: 'Updated At', dataType: 'YEAR_MONTH_DAY_SECOND', semantics: { conceptType: 'DIMENSION' } });
  }

  return list;
}

/**
 * Formats a value for Looker Studio rows.
 */
function formatLookerValue_(val, type) {
  if (val === null || val === undefined) return '';
  if (type === 'number' || type === 'integer' || type === 'currency' || type === 'money') {
    const num = Number(val);
    return isNaN(num) ? 0 : num;
  }
  if (type === 'boolean') {
    return Boolean(val);
  }
  if (type === 'date' || type === 'datetime') {
    if (val instanceof Date) return val.toISOString().replace(/[-:T]/g, '').slice(0, 8);
    const s = String(val).replace(/[-:T]/g, '');
    return s.slice(0, type === 'date' ? 8 : 14);
  }
  return String(val);
}
