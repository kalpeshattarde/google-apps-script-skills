/**
 * Inventory.gs — stock adjustments with an audit trail for
 * mockups/business/inventory-management.html.
 *
 * Routes:
 *   inventory.adjust     editor  { productId, type: 'in'|'out'|'set', quantity, reason } → { product, movement }
 *   inventory.movements  viewer  { productId } → newest first, max 50
 * Product CRUD itself uses the core records.* routes (table Products).
 *
 * Needs: core backend; SCHEMAS Products and StockMovements (Schemas.gs).
 * Optional: modules/Notifications.gs — editors and admins get a "lowStock"
 * notification when an adjustment takes stock from above to at/below reorderLevel.
 *
 * Rules: the client sends a change, never the resulting number; the server
 * reads the current stock and writes stock + movement inside one lock, and
 * refuses to go below zero. Movements are append-only (write: admin in the
 * schema, so records.* cannot edit history). stockValue is a formula column
 * and is never written.
 * Limits: LockService serializes every write — fine for a small team, not for
 * hundreds of stock changes a minute (use a database for that).
 */
const InventoryModule = {
  name: 'inventory',
  tables: ['Products', 'StockMovements'], // must exist in SCHEMAS (Schemas.gs)

  TYPES: ['in', 'out', 'set'],

  routes: {
    'inventory.adjust': { role: 'editor', handler: (p, ctx) => InventoryModule.adjust_(p, ctx) },
    'inventory.movements': { role: 'viewer', handler: (p, ctx) => InventoryModule.movements_(p.productId, ctx) }
  },

  adjust_: function (p, ctx) {
    const errors = {};
    if (this.TYPES.indexOf(p.type) === -1) errors.type = 'Choose in, out or set.';
    const q = Number(p.quantity);
    if (!Number.isInteger(q) || q < 0 || (p.type !== 'set' && q === 0)) {
      errors.quantity = 'Enter a whole number' + (p.type === 'set' ? ' (0 or more).' : ' greater than 0.');
    }
    const reason = Validate.value({ type: 'string', max: 200 }, p.reason);
    if (reason.error) errors.reason = reason.error;
    else if (!reason.value) errors.reason = 'Say why (e.g. "Supplier delivery #4411").';
    if (Object.keys(errors).length) throw new AppError('VALIDATION', 'Please fix the highlighted fields.', errors);

    const result = Db.withLock_(() => {
      const product = Db.get('Products', p.productId); // trusted read inside the lock
      if (!product) throw new AppError('NOT_FOUND', 'Product not found.');
      const before = Number(product.stock) || 0;
      const after = p.type === 'in' ? before + q : p.type === 'out' ? before - q : q;
      if (after < 0) throw new AppError('VALIDATION', 'Only ' + before + ' in stock.', { quantity: 'Only ' + before + ' in stock.' });
      const saved = Db.setFields('Products', product.id, { stock: after });
      const movement = Db.create('StockMovements', { productId: product.id, type: p.type, quantity: q, before: before, after: after, reason: reason.value, by: ctx.email || '' });
      return { product: saved, movement: this.movementOut_(movement), crossed: before > Number(product.reorderLevel) && after <= Number(product.reorderLevel) };
    });

    if (result.crossed) this.notifyLowStock_(result.product);
    return { product: result.product, movement: result.movement };
  },

  movements_: function (productId, ctx) {
    if (!Db.get('Products', productId, ctx)) throw new AppError('NOT_FOUND', 'Product not found.');
    // Newest first. Equal timestamps (same second) fall back to row order: the table is append-only.
    return Db.all('StockMovements')
      .map((m, i) => ({ m: m, i: i }))
      .filter(x => String(x.m.productId) === String(productId))
      .sort((a, b) => (new Date(b.m.at) - new Date(a.m.at)) || (b.i - a.i))
      .slice(0, 50)
      .map(x => this.movementOut_(x.m));
  },

  movementOut_: function (m) {
    return { id: m.id, productId: m.productId, type: m.type, quantity: m.quantity, before: m.before, after: m.after, reason: m.reason, by: m.by || 'system', at: m.at };
  },

  /** Editors and admins, through their notification preferences. Failures never undo the stock change. */
  notifyLowStock_: function (product) {
    if (typeof NotificationsModule === 'undefined') return;
    try {
      Db.all('Users').filter(u => u.active === true && Auth.atLeast(u.role, 'editor')).forEach(u => {
        NotificationsModule.notify(u.email, 'lowStock', {
          title: 'Low stock', kind: 'warning', link: '#inventory',
          body: product.name + ' is down to ' + product.stock + ' (reorder level ' + product.reorderLevel + ').'
        });
      });
    } catch (err) {
      Log.warn('inventory', 'Low-stock notification failed', { productId: product.id, error: String(err.message).slice(0, 200) });
    }
  }
};
