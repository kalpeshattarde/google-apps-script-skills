/**
 * FormsBridge.gs — Google Forms creation, synchronization, and submission ingestion.
 *
 * Capabilities:
 *  - createFormFromSchema(tableName, opts): programmatically creates a Google Form
 *    with question types matching SCHEMAS field definitions.
 *  - ingestResponse(e, tableName, ctx): validates and stores an onFormSubmit event payload.
 */

const FormsBridge = {
  /**
   * Generates a Google Form matching a table's schema.
   *
   * @param {string} tableName name of table in SCHEMAS (e.g. 'Registrations')
   * @param {{title?: string, description?: string, destinationSsId?: string}} opts
   * @return {{formId: string, title: string, editUrl: string, publishedUrl: string}}
   */
  createFormFromSchema: function (tableName, opts) {
    if (typeof FormApp === 'undefined') {
      throw new AppError('CONFIG', 'FormApp service is not available.');
    }
    const schemas = typeof SCHEMAS !== 'undefined' ? SCHEMAS : {};
    const schema = schemas[tableName];
    if (!schema) throw new AppError('NOT_FOUND', 'Table "' + tableName + '" not found in SCHEMAS.');

    const o = opts || {};
    const formTitle = o.title || (tableName + ' Form');
    const form = FormApp.create(formTitle);
    if (o.description) form.setDescription(o.description);

    const fields = schema.fields || {};
    Object.keys(fields).forEach(fieldName => {
      const fd = fields[fieldName];
      if (fd.hidden || fd.type === 'id' || fd.auto || fd.readOnly) return;

      const label = fd.label || fieldName;
      let item;

      if (fd.type === 'enum' && Array.isArray(fd.values)) {
        item = form.addMultipleChoiceItem();
        item.setTitle(label);
        item.setChoiceValues(fd.values);
      } else if (fd.type === 'date') {
        item = form.addDateItem();
        item.setTitle(label);
      } else if (fd.type === 'text' || (fd.max && fd.max > 250)) {
        item = form.addParagraphTextItem();
        item.setTitle(label);
      } else {
        item = form.addTextItem();
        item.setTitle(label);
      }

      if (fd.required) {
        item.setRequired(true);
      }
    });

    if (o.destinationSsId) {
      form.setDestination(FormApp.DestinationType.SPREADSHEET, o.destinationSsId);
    }

    return {
      formId: form.getId(),
      title: formTitle,
      editUrl: form.getEditUrl(),
      publishedUrl: form.getPublishedUrl()
    };
  },

  /**
   * Ingests an onFormSubmit trigger event into a typed Db table record.
   *
   * @param {Object} e onFormSubmit event object
   * @param {string} tableName target table
   * @param {Object} ctx
   * @return {Object} created record
   */
  ingestResponse: function (e, tableName, ctx) {
    if (!e) throw new AppError('VALIDATION', 'No form submission event provided.');
    const namedValues = e.namedValues || {};
    const record = {};

    Object.keys(namedValues).forEach(key => {
      // Form responses come as single-item arrays
      const val = Array.isArray(namedValues[key]) ? namedValues[key][0] : namedValues[key];
      // Normalize header name to camelCase or direct match
      record[key] = val;
    });

    return Db.withLock_(() => {
      return Db.create(tableName, record, ctx || { role: 'admin' });
    });
  }
};

