/**
 * SheetsPower.gs — Native Sheets Pivot Tables, Slicers, Embedded Charts & Conditional Heatmaps.
 *
 * Provides high-level abstractions over Google Apps Script SpreadsheetApp:
 * - Pivot Tables: createPivotTable(sheet, sourceRange, options)
 * - Charts: insertChart(sheet, options) for COLUMN, BAR, LINE, PIE, AREA, SCATTER
 * - Heatmaps & Formatting: addHeatmapRule(sheet, range, minColor, maxColor, midColor)
 * - Slicers: insertSlicer(sheet, range, colIndex, posRow, posCol, title)
 * - Header Formatting: formatHeaders(sheet, numRows, options)
 *
 * Rules:
 * - No top-level calls to other files.
 * - Private helpers end with underscore _.
 * - Throws AppError('VALIDATION', ...) on bad arguments.
 */

const SheetsPower = {
  /**
   * Creates a native Pivot Table from a source data range.
   *
   * @param {Object} sheet Target Sheet object for the pivot table
   * @param {Object} sourceRange Source Range containing header row and data rows
   * @param {Object} options Configuration options:
   *   - anchorCell: Range or { row: number, col: number }
   *   - rows: Array of (number | { colIndex: number, showTotals?: boolean, sortAscending?: boolean })
   *   - columns: Array of (number | { colIndex: number, showTotals?: boolean })
   *   - values: Array of { colIndex: number, summarizeFunction?: string, name?: string }
   *   - filters: Array of { colIndex: number, criteria?: any }
   * @return {Object} The created PivotTable object
   */
  createPivotTable: function (sheet, sourceRange, options) {
    if (!sheet) throw new AppError('VALIDATION', 'SheetsPower.createPivotTable: target sheet is required.');
    if (!sourceRange) throw new AppError('VALIDATION', 'SheetsPower.createPivotTable: sourceRange is required.');

    const opts = options || {};
    let anchor = opts.anchorCell;
    if (!anchor) {
      anchor = sheet.getRange(1, 1);
    } else if (typeof anchor === 'object' && anchor.row && anchor.col && !anchor.createPivotTable) {
      anchor = sheet.getRange(anchor.row, anchor.col);
    }

    const pivotTable = sourceRange.createPivotTable(anchor);

    // 1. Add Row Groups
    const rows = Array.isArray(opts.rows) ? opts.rows : [];
    rows.forEach(function (r) {
      const colIndex = typeof r === 'number' ? r : (r && r.colIndex);
      if (!colIndex) return;
      const group = pivotTable.addRowGroup(colIndex);
      if (typeof r === 'object') {
        if (typeof r.showTotals === 'boolean' && group.showTotals) group.showTotals(r.showTotals);
        if (r.sortAscending === true && group.sortAscending) group.sortAscending();
        if (r.sortAscending === false && group.sortDescending) group.sortDescending();
      }
    });

    // 2. Add Column Groups
    const cols = Array.isArray(opts.columns) ? opts.columns : [];
    cols.forEach(function (c) {
      const colIndex = typeof c === 'number' ? c : (c && c.colIndex);
      if (!colIndex) return;
      const group = pivotTable.addColumnGroup(colIndex);
      if (typeof c === 'object' && typeof c.showTotals === 'boolean' && group.showTotals) {
        group.showTotals(c.showTotals);
      }
    });

    // 3. Add Calculated / Summarized Values
    const values = Array.isArray(opts.values) ? opts.values : [];
    const summarizeFuncMap = SpreadsheetApp.PivotTableSummarizeFunction || {};
    values.forEach(function (v) {
      if (!v || !v.colIndex) return;
      const funcName = String(v.summarizeFunction || 'SUM').toUpperCase();
      const func = summarizeFuncMap[funcName] || summarizeFuncMap.SUM || funcName;
      const val = pivotTable.addPivotValue(v.colIndex, func);
      if (v.name && val && val.setDisplayName) val.setDisplayName(v.name);
    });

    // 4. Add Filters
    const filters = Array.isArray(opts.filters) ? opts.filters : [];
    filters.forEach(function (f) {
      if (!f || !f.colIndex) return;
      pivotTable.addFilter(f.colIndex, f.criteria);
    });

    return pivotTable;
  },

  /**
   * Inserts an embedded visual chart into a Sheet.
   *
   * @param {Object} sheet Target Sheet
   * @param {Object} options Configuration:
   *   - chartType: 'COLUMN' | 'BAR' | 'LINE' | 'PIE' | 'AREA' | 'SCATTER'
   *   - dataRange: Range or Range[]
   *   - title: string
   *   - posRow: number (1-based, default 1)
   *   - posCol: number (1-based, default 1)
   *   - offsetX: number
   *   - offsetY: number
   *   - useFirstRowAsHeaders: boolean (default true)
   *   - options: object with additional custom chart options
   * @return {Object} The inserted chart
   */
  insertChart: function (sheet, options) {
    if (!sheet) throw new AppError('VALIDATION', 'SheetsPower.insertChart: target sheet is required.');
    const opts = options || {};

    const typeName = String(opts.chartType || 'COLUMN').toUpperCase();
    const chartTypes = SpreadsheetApp.ChartType || {};
    const chartType = chartTypes[typeName] || chartTypes.COLUMN || typeName;

    const builder = sheet.newChart();
    if (builder.setChartType) builder.setChartType(chartType);

    const ranges = Array.isArray(opts.dataRange) ? opts.dataRange : (opts.dataRange ? [opts.dataRange] : []);
    ranges.forEach(function (r) {
      if (builder.addRange) builder.addRange(r);
    });

    const posRow = opts.posRow || 1;
    const posCol = opts.posCol || 1;
    const offsetX = opts.offsetX || 0;
    const offsetY = opts.offsetY || 0;
    if (builder.setPosition) builder.setPosition(posRow, posCol, offsetX, offsetY);

    if (opts.title && builder.setOption) builder.setOption('title', opts.title);
    if (opts.useFirstRowAsHeaders !== false && builder.setOption) builder.setOption('useFirstRowAsHeaders', true);

    if (opts.options && typeof opts.options === 'object' && builder.setOption) {
      Object.keys(opts.options).forEach(function (k) {
        builder.setOption(k, opts.options[k]);
      });
    }

    const chart = builder.build();
    sheet.insertChart(chart);
    return chart;
  },

  /**
   * Adds a gradient conditional heatmap rule over a range.
   *
   * @param {Object} sheet Target Sheet
   * @param {Object} range Range to apply heatmap formatting to
   * @param {string=} minColor Hex color for low values (default #e8f0fe soft blue)
   * @param {string=} maxColor Hex color for high values (default #1a73e8 deep blue)
   * @param {string=} midColor Optional hex color for midpoint (50th percentile)
   * @return {Object} The built conditional format rule
   */
  addHeatmapRule: function (sheet, range, minColor, maxColor, midColor) {
    if (!sheet) throw new AppError('VALIDATION', 'SheetsPower.addHeatmapRule: sheet is required.');
    if (!range) throw new AppError('VALIDATION', 'SheetsPower.addHeatmapRule: range is required.');

    const min = minColor || '#e8f0fe';
    const max = maxColor || '#1a73e8';

    const builder = SpreadsheetApp.newConditionalFormatRule();
    builder.setRanges([range]);
    builder.setGradientMinpoint(min);

    if (midColor) {
      const interpType = (SpreadsheetApp.InterpolationType && SpreadsheetApp.InterpolationType.PERCENTILE) || 'PERCENTILE';
      builder.setGradientMidpointWithValue(midColor, interpType, '50');
    }

    builder.setGradientMaxpoint(max);
    const rule = builder.build();

    const existing = sheet.getConditionalFormatRules ? sheet.getConditionalFormatRules() : [];
    sheet.setConditionalFormatRules(existing.concat([rule]));
    return rule;
  },

  /**
   * Inserts an interactive Slicer for a data range.
   *
   * @param {Object} sheet Target Sheet
   * @param {Object} range Range containing data table with headers
   * @param {number} colIndex 1-based column index to filter on
   * @param {number=} posRow Anchor row (default 1)
   * @param {number=} posCol Anchor column (default next column after data)
   * @param {string=} title Slicer title
   * @return {Object} Slicer instance
   */
  insertSlicer: function (sheet, range, colIndex, posRow, posCol, title) {
    if (!sheet) throw new AppError('VALIDATION', 'SheetsPower.insertSlicer: sheet is required.');
    if (!range) throw new AppError('VALIDATION', 'SheetsPower.insertSlicer: range is required.');

    const row = posRow || 1;
    const col = posCol || (range.getColumn ? range.getColumn() + range.getNumColumns() : 1);

    if (typeof sheet.insertSlicer !== 'function') {
      throw new AppError('UPSTREAM', 'SpreadsheetApp does not support insertSlicer on this runtime.');
    }

    const slicer = sheet.insertSlicer(range, row, col);
    if (title && slicer && slicer.setTitle) {
      slicer.setTitle(title);
    }
    return slicer;
  },

  /**
   * Professionally formats table headers with background color, bold text, wrapping and freeze.
   *
   * @param {Object} sheet Target Sheet
   * @param {number=} numRows Number of header rows to format (default 1)
   * @param {Object=} options Styling options: { bgColor, fontColor, bold, freeze, wrap }
   * @return {Object} The header range
   */
  formatHeaders: function (sheet, numRows, options) {
    if (!sheet) throw new AppError('VALIDATION', 'SheetsPower.formatHeaders: sheet is required.');
    const rows = numRows || 1;
    const opts = options || {};
    const cols = sheet.getLastColumn() || sheet.getMaxColumns() || 10;

    const range = sheet.getRange(1, 1, rows, cols);
    const bg = opts.bgColor || '#1a73e8';
    const fg = opts.fontColor || '#ffffff';

    if (range.setBackground) range.setBackground(bg);
    if (range.setFontColor) range.setFontColor(fg);
    if (opts.bold !== false && range.setFontWeight) range.setFontWeight('bold');
    if (opts.wrap !== false && range.setWrap) range.setWrap(true);
    if (opts.freeze !== false && sheet.setFrozenRows) sheet.setFrozenRows(rows);

    return range;
  }
};

