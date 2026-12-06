// tests/reports.test.mjs — tests for Reports.gs with Docs tabs and Drive mock
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs, BACKEND_FILES } from './lib/load-gs.mjs';

const FILE = 'templates/integrations/Reports.gs';

class FakeRangeElement {
  constructor(textElem, start, end) {
    this._textElem = textElem;
    this._start = start;
    this._end = end;
  }
  getElement() { return this._textElem; }
  getStartOffset() { return this._start; }
  getEndOffsetInclusive() { return this._end; }
}

class FakeTextElement {
  constructor(section) {
    this._section = section;
  }
  asText() { return this; }
  deleteText(start, end) {
    const str = this._section.content;
    this._section.content = str.slice(0, start) + str.slice(end + 1);
  }
  insertText(start, val) {
    const str = this._section.content;
    this._section.content = str.slice(0, start) + val + str.slice(start);
  }
}

class FakeSection {
  constructor(initial = '') {
    this.content = initial;
  }
  findText(pattern, startAfter) {
    const regex = new RegExp(pattern, 'g');
    const fromIndex = startAfter ? startAfter.getEndOffsetInclusive() + 1 : 0;
    regex.lastIndex = fromIndex;
    const match = regex.exec(this.content);
    if (!match) return null;
    return new FakeRangeElement(new FakeTextElement(this), match.index, match.index + match[0].length - 1);
  }
}

class FakeDocumentTab {
  constructor(body = '', header = '', footer = '') {
    this._body = new FakeSection(body);
    this._header = header ? new FakeSection(header) : null;
    this._footer = footer ? new FakeSection(footer) : null;
  }
  getBody() { return this._body; }
  getHeader() { return this._header; }
  getFooter() { return this._footer; }
}

class FakeTab {
  constructor(docTab, childTabs = []) {
    this._docTab = docTab;
    this._childTabs = childTabs;
  }
  asDocumentTab() { return this._docTab; }
  getChildTabs() { return this._childTabs; }
}

class FakeDoc {
  constructor({ body = '', header = '', footer = '', tabs = [] } = {}) {
    this._body = new FakeSection(body);
    this._header = header ? new FakeSection(header) : null;
    this._footer = footer ? new FakeSection(footer) : null;
    this._tabs = tabs;
    this.saved = false;
  }
  getBody() { return this._body; }
  getHeader() { return this._header; }
  getFooter() { return this._footer; }
  getTabs() { return this._tabs; }
  saveAndClose() { this.saved = true; }
}

function createReportsEnv(docOptions = {}) {
  const currentDoc = new FakeDoc(docOptions);

  const env = loadGs([...BACKEND_FILES, FILE], {
    documentApp: {
      openById: () => currentDoc
    }
  });

  env.state.driveFolders.set('f-1', { id: 'f-1', files: [] });
  env.state.driveFiles.set('tpl-1', {
    id: 'tpl-1',
    name: 'Template',
    mime: 'application/vnd.google-apps.document',
    bytes: [1, 2, 3],
    parents: ['f-1'],
    trashed: false,
    created: new Date(),
    description: ''
  });

  env.json = (code) => JSON.parse(env.run('JSON.stringify(' + code + ')'));

  const isTrashed = () => {
    // Check if the copied file (id !== 'tpl-1') was trashed
    for (const [id, f] of env.state.driveFiles.entries()) {
      if (id !== 'tpl-1' && f.mime === 'application/vnd.google-apps.document') {
        return f.trashed;
      }
    }
    return false;
  };

  return { env, currentDoc, isTrashed };
}

test('Reports.pdfFromDocTemplate replaces placeholders in body, header, and footer', () => {
  const { env, currentDoc, isTrashed } = createReportsEnv({
    body: 'Hello {{customerName}}, your balance is {{balance}}.',
    header: 'Invoice for {{customerName}}',
    footer: 'Page 1 - {{appName}}'
  });

  const res = env.json(`Reports.pdfFromDocTemplate('tpl-1', 'f-1', 'Invoice-101', {
    customerName: 'Asha Rao',
    balance: '$500',
    appName: 'Acme CRM'
  })`);

  assert.ok(res.pdfId);
  assert.ok(res.url);
  assert.ok(currentDoc.saved);
  assert.equal(currentDoc.getBody().content, 'Hello Asha Rao, your balance is $500.');
  assert.equal(currentDoc.getHeader().content, 'Invoice for Asha Rao');
  assert.equal(currentDoc.getFooter().content, 'Page 1 - Acme CRM');
  assert.equal(isTrashed(), true, 'by default temporary copy is trashed');
});

test('Reports.pdfFromDocTemplate walks modern Google Docs tabs and child tabs', () => {
  const tab1 = new FakeTab(new FakeDocumentTab('Tab 1: {{customerName}} summary'));
  const childTab = new FakeTab(new FakeDocumentTab('Child Tab: renewal date {{renewalDate}}'));
  const tab2 = new FakeTab(new FakeDocumentTab('Tab 2: payment details {{balance}}'), [childTab]);

  const { env, currentDoc } = createReportsEnv({
    body: 'Root: {{customerName}}',
    tabs: [tab1, tab2]
  });

  const res = env.json(`Reports.pdfFromDocTemplate('tpl-1', 'f-1', 'Report-Tabs', {
    customerName: 'Ravi Kumar',
    renewalDate: '2026-12-31',
    balance: 'INR 1,200'
  }, { keepDoc: true })`);

  assert.ok(res.pdfId);
  assert.ok(res.url);
  assert.ok(res.docId);
  assert.equal(currentDoc.getBody().content, 'Root: Ravi Kumar');
  assert.equal(tab1.asDocumentTab().getBody().content, 'Tab 1: Ravi Kumar summary');
  assert.equal(tab2.asDocumentTab().getBody().content, 'Tab 2: payment details INR 1,200');
  assert.equal(childTab.asDocumentTab().getBody().content, 'Child Tab: renewal date 2026-12-31');
});

test('Reports replaces literals safely without regex or loop recursion with special characters', () => {
  const { env, currentDoc } = createReportsEnv({
    body: 'Price: {{price}}, Code: {{code}}, Chars: {{chars}}'
  });

  const payload = JSON.stringify({
    price: '$100.00',
    code: '\\n\\t$1',
    chars: '.*+?^|[]'
  });

  env.json(`Reports.pdfFromDocTemplate('tpl-1', 'f-1', 'Report-Special', ${payload})`);

  assert.equal(currentDoc.getBody().content, 'Price: $100.00, Code: \\n\\t$1, Chars: .*+?^|[]');
});
