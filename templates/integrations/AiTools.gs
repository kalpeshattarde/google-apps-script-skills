/**
 * AiTools.gs — AI Agent Tool-Calling and Multimodal Extraction for Google Apps Script.
 *
 * Provides:
 *  1. Dynamic tool definitions for LLMs (Claude tool format and Gemini functionDeclaration format)
 *     auto-generated from SCHEMAS and AGENT_TABLES.
 *  2. Safe tool execution dispatcher with role and table allowlist enforcement.
 *  3. Natural-language sheet querying: translates plain English questions into structured Db queries.
 *  4. Multimodal document & invoice OCR: extracts structured line items, totals, and metadata
 *     from PDF or image receipts using multimodal LLMs.
 *
 * Apps Script constraints:
 *  - No Node SDKs. Calls Anthropic Messages API or Gemini via Vertex AI / UrlFetchApp.
 *  - Strict 6-minute execution limit: LLM calls are bounded with sensible timeouts and token caps.
 *  - Security: LLM never executes arbitrary code; all data mutations route through Db validation.
 *
 * Needs: core backend and AiClient.gs. Tables are open to the AI only when listed in the AGENT_TABLES
 * allowlist (defined in AgentApi.gs; without that file, declare it once in a file of your own).
 * Script Properties: ANTHROPIC_API_KEY (Claude), or GCP_PROJECT_ID / GCP_REGION for Gemini via Vertex AI.
 */

const AiTools = {
  /**
   * Generates tool definitions for Claude or Gemini based on allowlisted tables in SCHEMAS.
   *
   * @param {'claude'|'gemini'} format target model format ('claude' default)
   * @param {{tables?: Object, role?: string}} opts allowlisted tables mapping and caller role
   * @return {Array<Object>} tool definitions list
   */
  getToolsSchema: function (format, opts) {
    const o = opts || {};
    const schemas = typeof SCHEMAS !== 'undefined' ? SCHEMAS : {};
    const agentTables = o.tables || (typeof AGENT_TABLES !== 'undefined' ? AGENT_TABLES : {});
    const allowedTableNames = Object.keys(agentTables);
    const isGemini = format === 'gemini';

    const tools = [
      {
        name: 'describe_tables',
        description: 'Get schema definitions, fields, types, and read/write permissions for all available tables.',
        parameters: {
          type: 'object',
          properties: {},
          additionalProperties: false
        }
      },
      {
        name: 'query_records',
        description: 'Query records from an allowed table with optional filtering, sorting, and pagination.',
        parameters: {
          type: 'object',
          required: ['table'],
          additionalProperties: false,
          properties: {
            table: { type: 'string', enum: allowedTableNames, description: 'Table name to query' },
            filters: { type: 'object', description: 'Key-value pairs to filter by exact match or simple conditions' },
            search: { type: 'string', description: 'Full-text search keyword across searchable fields' },
            sortField: { type: 'string', description: 'Field name to sort results by' },
            sortAsc: { type: 'boolean', description: 'True for ascending, false for descending' },
            pageSize: { type: 'number', description: 'Maximum number of records to return (max 100)' }
          }
        }
      },
      {
        name: 'get_record',
        description: 'Fetch a single record by its unique ID or primary key.',
        parameters: {
          type: 'object',
          required: ['table', 'id'],
          additionalProperties: false,
          properties: {
            table: { type: 'string', enum: allowedTableNames, description: 'Table name' },
            id: { type: 'string', description: 'Unique identifier of the record' }
          }
        }
      },
      {
        name: 'create_record',
        description: 'Insert a new validated record into a writable table.',
        parameters: {
          type: 'object',
          required: ['table', 'record'],
          additionalProperties: false,
          properties: {
            table: { type: 'string', enum: allowedTableNames.filter(t => agentTables[t] && agentTables[t].write), description: 'Writable table name' },
            record: { type: 'object', description: 'Field values for the new record' }
          }
        }
      },
      {
        name: 'update_record',
        description: 'Update specific fields of an existing record in a writable table.',
        parameters: {
          type: 'object',
          required: ['table', 'id', 'patch'],
          additionalProperties: false,
          properties: {
            table: { type: 'string', enum: allowedTableNames.filter(t => agentTables[t] && agentTables[t].write), description: 'Writable table name' },
            id: { type: 'string', description: 'Unique identifier of the record to update' },
            patch: { type: 'object', description: 'Fields to update' }
          }
        }
      }
    ];

    if (!isGemini) {
      // Claude format: { name, description, input_schema }
      return tools.map(t => ({
        name: t.name,
        description: t.description,
        input_schema: t.parameters
      }));
    }

    // Gemini format: { name, description, parameters }
    return tools.map(t => ({
      name: t.name,
      description: t.description,
      parameters: {
        type: 'OBJECT',
        properties: t.parameters.properties,
        required: t.parameters.required || []
      }
    }));
  },

  /**
   * Safely dispatches an AI tool call with authorization and validation.
   *
   * @param {string} toolName name of the tool called by LLM
   * @param {Object} args parameters passed by LLM
   * @param {{email?: string, role?: string, tables?: Object}} ctx execution context
   * @return {{success: boolean, data?: any, error?: string, code?: string}}
   */
  dispatch: function (toolName, args, ctx) {
    const c = ctx || { email: 'ai-agent@local', role: 'viewer' };
    const agentTables = c.tables || (typeof AGENT_TABLES !== 'undefined' ? AGENT_TABLES : {});
    const p = args || {};

    const checkTable = (op) => {
      const name = String(p.table || '');
      const rule = Object.prototype.hasOwnProperty.call(agentTables, name) ? agentTables[name] : null;
      if (!rule || !rule[op]) {
        throw new AppError('FORBIDDEN', 'Table "' + name + '" is not authorized for ' + op + ' access.');
      }
      return name;
    };

    try {
      let result;
      switch (toolName) {
        case 'describe_tables': {
          const schemas = typeof SCHEMAS !== 'undefined' ? SCHEMAS : {};
          result = Object.keys(agentTables).map(name => {
            const sc = schemas[name] || { fields: {} };
            return {
              table: name,
              access: agentTables[name],
              key: sc.key || 'id',
              fields: Object.keys(sc.fields || {}).filter(f => !sc.fields[f].hidden).map(f => {
                const fd = sc.fields[f];
                return {
                  name: f,
                  type: fd.type,
                  required: !!fd.required,
                  values: fd.values || null,
                  readOnly: !!(fd.readOnly || fd.auto || fd.computed || fd.type === 'id')
                };
              })
            };
          });
          break;
        }

        case 'query_records': {
          const tbl = checkTable('read');
          const q = {
            filters: p.filters || p.filter || undefined,
            search: p.search || undefined,
            sort: p.sortField ? { field: p.sortField, dir: p.sortAsc === false ? 'desc' : 'asc' } : undefined,
            pageSize: Math.min(Number(p.pageSize) || 25, 100)
          };
          result = Db.query(tbl, q, c);
          break;
        }

        case 'get_record': {
          const tbl = checkTable('read');
          result = Db.get(tbl, p.id, c);
          break;
        }

        case 'create_record': {
          const tbl = checkTable('write');
          result = Db.create(tbl, p.record || {}, c);
          break;
        }

        case 'update_record': {
          const tbl = checkTable('write');
          result = Db.update(tbl, p.id, p.patch || {}, c);
          break;
        }

        default:
          throw new AppError('NOT_FOUND', 'Unknown tool "' + toolName + '".');
      }

      return { success: true, data: toClientSafe_(result) };
    } catch (err) {
      const isKnown = err instanceof AppError;
      return {
        success: false,
        code: isKnown ? err.code : 'INTERNAL',
        error: isKnown ? err.message : String(err)
      };
    }
  },

  /**
   * Translates a natural-language question into a structured query, executes it,
   * and optionally asks the model to formulate a helpful human answer.
   *
   * @param {string} question e.g. "Which deals over 5000 were won this month?"
   * @param {{table?: string, model?: string, summarize?: boolean}} opts
   * @param {{email?: string, role?: string}} ctx
   * @return {{table: string, query: Object, count: number, records: Array<Object>, summary?: string}}
   */
  queryByNaturalLanguage: function (question, opts, ctx) {
    const o = opts || {};
    const schemas = typeof SCHEMAS !== 'undefined' ? SCHEMAS : {};
    const agentTables = typeof AGENT_TABLES !== 'undefined' ? AGENT_TABLES : {};
    const allowed = Object.keys(agentTables).filter(t => agentTables[t].read && schemas[t]);
    // An empty list would send the model an empty enum and fail upstream with an unclear message.
    if (!allowed.length) throw new AppError('CONFIG', 'No table is open to the AI: list tables with read: true in AGENT_TABLES.');

    // 1. Build schema context for LLM
    const tableSummaries = allowed.map(name => {
      const sc = schemas[name] || { fields: {} };
      const fieldList = Object.keys(sc.fields || {}).map(f => f + ' (' + (sc.fields[f].type || 'string') + ')').join(', ');
      return '- ' + name + ': ' + fieldList;
    }).join('\n');

    const prompt = 'Given this database schema:\n' + tableSummaries + '\n\n' +
      'Translate the user request into a query plan.\n' +
      'User request: "' + String(question).slice(0, 2000) + '"\n\n' +
      'Return a JSON object conforming to the schema with target table, search term, sort field, sort ascending boolean, and pageSize.';

    const planSchema = {
      type: 'object',
      required: ['table'],
      additionalProperties: false,
      properties: {
        table: { type: 'string', enum: allowed },
        search: { type: 'string' },
        sortField: { type: 'string' },
        sortAsc: { type: 'boolean' },
        pageSize: { type: 'number' }
      }
    };

    const plan = Ai.json(prompt, planSchema, { effort: 'low', model: o.model });
    const queryResult = Db.query(plan.table, {
      search: plan.search || undefined,
      sort: plan.sortField ? { field: plan.sortField, dir: plan.sortAsc ? 'asc' : 'desc' } : undefined,
      pageSize: Math.min(Number(plan.pageSize) || 25, 50)
    }, ctx);

    const out = {
      table: plan.table,
      query: plan,
      count: queryResult.rows ? queryResult.rows.length : 0,
      records: queryResult.rows || []
    };

    if (o.summarize && out.count > 0) {
      const summaryPrompt = 'The user asked: "' + question + '"\n\n' +
        'Here is the data found (' + out.count + ' records):\n' +
        JSON.stringify(out.records.slice(0, 10)) + '\n\n' +
        'Provide a concise 1-2 sentence direct answer summarizing these results.';
      const answer = Ai.generate(summaryPrompt, { effort: 'low', maxTokens: 500, model: o.model });
      out.summary = answer.text;
    }

    return out;
  },

  /**
   * Multimodal document & invoice extraction using Gemini or Anthropic Vision.
   *
   * @param {GoogleAppsScript.Base.Blob|string} imageOrBlob file blob or base64 data string
   * @param {string} mimeType 'image/png', 'image/jpeg', or 'application/pdf'
   * @param {{model?: string, prompt?: string}} opts
   * @return {{vendor: string, invoiceNumber: string, date: string, currency: string, totalAmount: number, taxAmount: number, lineItems: Array<Object>}}
   */
  extractInvoice: function (imageOrBlob, mimeType, opts) {
    const o = opts || {};
    const effectiveMime = mimeType || (imageOrBlob && typeof imageOrBlob.getContentType === 'function' ? imageOrBlob.getContentType() : 'application/pdf');
    let base64Data;

    if (imageOrBlob && typeof imageOrBlob.getBytes === 'function') {
      base64Data = Utilities.base64Encode(imageOrBlob.getBytes());
    } else if (typeof imageOrBlob === 'string') {
      base64Data = imageOrBlob.replace(/^data:[^;]+;base64,/, '');
    } else {
      throw new AppError('VALIDATION', 'Invalid image or document data provided.');
    }

    const invoiceSchema = {
      type: 'object',
      required: ['vendor', 'invoiceNumber', 'date', 'currency', 'totalAmount', 'lineItems'],
      additionalProperties: false,
      properties: {
        vendor: { type: 'string', description: 'Vendor, store or supplier name' },
        invoiceNumber: { type: 'string', description: 'Invoice number or receipt identifier' },
        date: { type: 'string', description: 'Invoice date in YYYY-MM-DD format' },
        currency: { type: 'string', description: 'Three-letter currency code (e.g. USD, EUR, INR)' },
        totalAmount: { type: 'number', description: 'Grand total amount as decimal number' },
        taxAmount: { type: 'number', description: 'Total tax or VAT amount' },
        lineItems: {
          type: 'array',
          items: {
            type: 'object',
            required: ['description', 'quantity', 'unitPrice', 'amount'],
            additionalProperties: false,
            properties: {
              description: { type: 'string' },
              quantity: { type: 'number' },
              unitPrice: { type: 'number' },
              amount: { type: 'number' }
            }
          }
        }
      }
    };

    // If Gemini Vertex AI is enabled, prefer multimodal generateContent
    if (typeof VertexAI !== 'undefined') {
      const gcpProject = getSecret_('GCP_PROJECT_ID');
      const gcpRegion = getSetting_('GCP_REGION', 'us-central1');
      const model = 'projects/' + gcpProject + '/locations/' + gcpRegion +
        '/publishers/google/models/' + (o.model || 'gemini-2.5-flash');

      const payload = {
        contents: [{
          role: 'user',
          parts: [
            { text: 'Extract structured receipt/invoice information from this document. Respond strictly with JSON matching the required schema.' },
            {
              inlineData: {
                mimeType: effectiveMime,
                data: base64Data
              }
            }
          ]
        }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: invoiceSchema,
          maxOutputTokens: 4096
        }
      };

      const res = VertexAI.Endpoints.generateContent(payload, model);
      const parts = res && res.candidates && res.candidates[0] && res.candidates[0].content && res.candidates[0].content.parts;
      const jsonText = parts ? parts.map(p => p.text || '').join('') : '';
      const parsed = safeJsonParse_(jsonText, null);
      if (!parsed) throw new AppError('UPSTREAM', 'Failed to parse invoice structure from model response.');
      return parsed;
    }

    // Anthropic Messages API with image/document block
    const isPdf = effectiveMime === 'application/pdf';
    const contentBlock = isPdf
      ? { type: 'document', source: { type: 'base64', media_type: effectiveMime, data: base64Data } }
      : { type: 'image', source: { type: 'base64', media_type: effectiveMime, data: base64Data } };

    const promptText = 'Extract all details from this receipt or invoice into structured JSON.';
    const request = {
      model: o.model || getSetting_('AI_MODEL', AI.DEFAULT_MODEL),
      messages: [{
        role: 'user',
        content: [contentBlock, { type: 'text', text: promptText }]
      }],
      max_tokens: 4096,
      output_config: {
        format: { type: 'json_schema', schema: invoiceSchema }
      }
    };

    const res = Http.json(AI.ANTHROPIC_URL, {
      method: 'post',
      headers: {
        'x-api-key': getSecret_('ANTHROPIC_API_KEY'),
        'anthropic-version': AI.ANTHROPIC_VERSION,
        'anthropic-beta': 'pdfs-2024-09-25'
      },
      payload: request,
      idempotent: true
    });

    const parsed = safeJsonParse_(Ai.text_(res), null);
    if (!parsed) throw new AppError('UPSTREAM', 'Model did not return valid JSON for invoice.');
    return parsed;
  }
};
