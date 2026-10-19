/**
 * Forms.gs — saves form definitions from mockups/forms/dynamic-form-builder.html.
 *
 * Route:
 *   forms.saveDefinition  admin  { id?, title, fields[] } → { id, version, savedAt }
 *                                 (sending an existing id saves a new version of that form)
 * Helper for your own submit route:
 *   FormsModule.schemaFor(definition) → a SCHEMAS-style { fields } object, so a
 *   submission can be checked with Validate.record(schema, data) — the same
 *   validator the rest of the app uses.
 *
 * Needs: core backend; SCHEMAS FormDefinitions (Schemas.gs).
 * Not included: a public forms.submit route (decide where submissions go and
 * how to rate-limit them — see registrations.submit in AppRoutes.gs for the
 * pattern) and generating a native Google Form with FormApp.
 *
 * Definitions are data: field types come from an allowlist and nothing in a
 * definition is ever evaluated as code.
 */
const FormsModule = {
  name: 'forms',
  tables: ['FormDefinitions'], // must exist in SCHEMAS (Schemas.gs)

  TYPES: ['section', 'string', 'text', 'email', 'phone', 'number', 'money', 'date', 'enum', 'boolean'],
  MAX_FIELDS: 60,
  MAX_OPTIONS: 50,
  NAME: /^[a-z][a-zA-Z0-9]{0,39}$/,

  routes: {
    'forms.saveDefinition': { role: 'admin', handler: (p, ctx) => FormsModule.save_(p, ctx) }
  },

  save_: function (p, ctx) {
    const def = this.clean_(p);
    const json = JSON.stringify(def.fields);
    if (json.length > 45000) throw new AppError('VALIDATION', 'This form is too large to store. Remove some fields or options.');
    const now = new Date();
    if (p.id) {
      return Db.withLock_(() => {
        const existing = Db.get('FormDefinitions', p.id);
        if (!existing) throw new AppError('NOT_FOUND', 'Form not found.');
        const version = (Number(existing.version) || 1) + 1;
        Db.setFields('FormDefinitions', existing.id, { title: def.title, fields: json, version: version, updatedBy: ctx.email });
        return { id: existing.id, version: version, savedAt: now.toISOString() };
      });
    }
    const rec = Db.create('FormDefinitions', { title: def.title, fields: json, version: 1, updatedBy: ctx.email });
    return { id: rec.id, version: 1, savedAt: now.toISOString() };
  },

  /** Validates and copies only known properties. Throws VALIDATION with a readable message. */
  clean_: function (p) {
    const title = String(p.title || '').trim();
    if (!title) throw new AppError('VALIDATION', 'Form title is required.', { title: 'Required.' });
    if (title.length > 160) throw new AppError('VALIDATION', 'Title is too long.', { title: 'At most 160 characters.' });
    const input = Array.isArray(p.fields) ? p.fields : [];
    if (input.length > this.MAX_FIELDS) throw new AppError('VALIDATION', 'At most ' + this.MAX_FIELDS + ' fields per form.');
    const names = {};
    const fields = input.map((f, i) => {
      const where = 'Field ' + (i + 1);
      if (!f || this.TYPES.indexOf(f.type) === -1) throw new AppError('VALIDATION', where + ': unsupported type.');
      const label = String(f.label || '').trim();
      if (!label || label.length > 200) throw new AppError('VALIDATION', where + ': label is required (at most 200 characters).');
      if (f.type === 'section') return { type: 'section', label: label };
      const name = String(f.name || '');
      if (!this.NAME.test(name)) throw new AppError('VALIDATION', where + ' ("' + label.slice(0, 40) + '"): the field name must start with a lowercase letter and use only letters and digits.');
      if (names[name]) throw new AppError('VALIDATION', where + ': the field name "' + name + '" is used twice.');
      names[name] = true;
      const out = { type: f.type, label: label, name: name, required: f.required === true };
      if (f.type === 'enum') {
        const options = (Array.isArray(f.options) ? f.options : []).map(o => String(o).trim()).filter(Boolean);
        if (!options.length || options.length > this.MAX_OPTIONS || options.some(o => o.length > 100)) {
          throw new AppError('VALIDATION', where + ': give 1–' + this.MAX_OPTIONS + ' options of at most 100 characters.');
        }
        out.options = options;
      }
      return out;
    });
    if (!fields.some(f => f.type !== 'section')) throw new AppError('VALIDATION', 'Add at least one field.');
    return { title: title, fields: fields };
  },

  /**
   * SCHEMAS-style field map for a saved definition (record from FormDefinitions,
   * or { fields: [...] }), for Validate.record(schema, data, { mode: 'create' }).
   */
  schemaFor: function (definition) {
    const list = typeof definition.fields === 'string' ? safeJsonParse_(definition.fields, []) : definition.fields || [];
    const map = { string: { type: 'string', max: 500 }, text: { type: 'text', max: 5000 }, email: { type: 'email' }, phone: { type: 'phone' },
      number: { type: 'number' }, money: { type: 'money', min: 0 }, date: { type: 'date' }, boolean: { type: 'boolean' } };
    const fields = {};
    list.filter(f => f.type !== 'section').forEach(f => {
      const base = f.type === 'enum' ? { type: 'enum', values: f.options.slice() } : Object.assign({}, map[f.type]);
      if (f.required) base.required = true;
      fields[f.name] = base;
    });
    return { fields: fields };
  }
};
