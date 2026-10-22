/**
 * ChatAddOn.gs — a Google Chat app built as a Google Workspace add-on, answering from this app's data.
 *
 * In a space or a direct message, people can:
 *   message the app             → a short help text with the commands
 *   /find <words>   (command 1) → up to 5 matching rows of CHAT_FIND_TABLE (records.list)
 *   /kpis           (command 2) → the payment numbers of the last 30 days (dashboard.kpis)
 * Create the commands on the Chat API Configuration page with the ids used in CHAT_COMMANDS.
 *
 * Documented (Chat add-on guides, checked 2026-10-22 — research/sources.md, gas-chat-apps):
 *  - New Chat apps are Workspace add-ons: the manifest needs addOns.chat (required) and oauthScopes
 *    if the app uses OAuth; addOns.common is ignored in Chat — the name, logo and triggers are set on
 *    the Chat API Configuration page. The pages show no addOns.chat example; the kit starts from
 *    "addOns": { "chat": {} } — the Apps Script "Chat app" template's manifest is the reference.
 *  - Default Apps Script trigger functions: onMessage, onAddedToSpace, onRemovedFromSpace,
 *    onAppCommand (slash commands, quick commands, message actions) and onAppHome. They can be
 *    renamed there (Connection settings → Triggers).
 *  - Event: event.chat.user, event.chat.space and one payload — messagePayload.message,
 *    addedToSpacePayload, removedFromSpacePayload, buttonClickedPayload, or appCommandPayload with
 *    appCommandMetadata.appCommandId / appCommandType (SLASH_COMMAND, QUICK_COMMAND) and, for slash
 *    commands, the message.
 *  - Reply: { hostAppDataAction: { chatDataAction: { createMessageAction: { message } } } }, where
 *    message is a Chat API Message resource; plain JSON is accepted; reply within 30 seconds.
 * The text fields (message.text, message.argumentText) come from the Chat API Message resource, which
 * was not re-checked in this pass. The event pages do not document the sender's email, so it is not
 * used: every command goes through api() as the ACTIVE USER (Auth.context()), with the same roles and
 * row rules as the app's pages. If Chat does not reveal the user, they get "no access" and no data.
 * Unverified (needs a real Chat deployment): that handlers run with each user's authorization — then
 * each user also needs access to the app's spreadsheet — and Chat's message size limit (replies are
 * kept under CHAT_MAX_TEXT characters, a kit choice).
 *
 * Needs: core backend. /kpis uses dashboard.kpis from AppRoutes.gs and answers "not available" without it.
 * Script Properties: SPREADSHEET_ID (unless APP.SPREADSHEET_ID is set) — an add-on run has no container
 * of the app, so Db must open the app's spreadsheet by id.
 */
const CHAT_FIND_TABLE = 'Customers';
const CHAT_MAX_TEXT = 3000;

const CHAT_COMMANDS = {
  // command id (Chat API Configuration page) → help line and what it runs. Resolved at call time.
  '1': { help: '/find <words> — search the app\'s records', run: (text) => chatFind_(text) },
  '2': { help: '/kpis — payments collected, due and overdue (last 30 days)', run: () => chatKpis_() }
};

// ------------------------------------------------------------ trigger functions (public: Chat calls them)
/** A message to the app (DM, or an @mention in a space). */
function onMessage(event) {
  return chatReply_(chatHelp_('Hi' + chatName_(event) + '. '));
}

/** The app was added to a space or a direct message. */
function onAddedToSpace(event) {
  return chatReply_(chatHelp_('Thanks for adding ' + appName_() + '. '));
}

/** The app was removed. Nothing is stored per space, so there is nothing to clean up. */
function onRemovedFromSpace(event) {
  return {};
}

/** A slash command, quick command or message action. */
function onAppCommand(event) {
  const payload = (event && event.chat && event.chat.appCommandPayload) || {};
  const id = String((payload.appCommandMetadata && payload.appCommandMetadata.appCommandId) || '');
  const command = Object.prototype.hasOwnProperty.call(CHAT_COMMANDS, id) ? CHAT_COMMANDS[id] : null;
  if (!command) return chatReply_(chatHelp_('I don\'t know that command. '));
  try {
    return chatReply_(command.run(chatText_(payload.message)));
  } catch (err) {
    Log.error('chat', 'Command ' + id + ' failed', err);
    return chatReply_('Sorry, that didn\'t work. The error was logged for the app\'s admin.');
  }
}

// ------------------------------------------------------------ commands
function chatFind_(text) {
  const words = String(text || '').trim().slice(0, 100);
  if (!words) return 'Add words to search for, for example: /find Asha';
  const res = api('records.list', { table: CHAT_FIND_TABLE, query: { search: words, pageSize: 5 } });
  if (!res.ok) return chatProblem_(res.error);
  const rows = (res.data && res.data.rows) || [];
  if (!rows.length) return 'Nothing in ' + CHAT_FIND_TABLE + ' matches "' + chatClean_(words) + '".';
  const more = (res.data.total || rows.length) - rows.length;
  return rows.map(r => '• ' + chatLabel_(r)).join('\n') + (more > 0 ? '\n…and ' + more + ' more in the app.' : '');
}

function chatKpis_() {
  const res = api('dashboard.kpis', {});
  if (!res.ok) return chatProblem_(res.error);
  const d = res.data || {};
  if (d.empty || !d.kpis) return 'No payment numbers yet for the last ' + (d.days || 30) + ' days.';
  const k = d.kpis;
  return [
    'Last ' + d.days + ' days',
    'Collected: ' + chatMoney_(k.collected) + ' (before: ' + chatMoney_(k.collectedPrev) + ')',
    'Due: ' + chatMoney_(k.due) + ' in ' + k.dueCount + ' payment(s)',
    'Overdue: ' + chatMoney_(k.overdue) + ' from ' + k.overdueCount + ' customer(s)'
  ].join('\n');
}

// ------------------------------------------------------------ helpers
/** The documented reply shape: a new message in the space where the interaction happened. */
function chatReply_(text) {
  return { hostAppDataAction: { chatDataAction: { createMessageAction: { message: { text: chatClip_(text) } } } } };
}

function chatHelp_(prefix) {
  return prefix + 'Commands:\n' + Object.keys(CHAT_COMMANDS).map(id => CHAT_COMMANDS[id].help).join('\n');
}

/** Words after the command. argumentText drops @mentions; a leading "/command" is removed if present. */
function chatText_(message) {
  const m = message || {};
  return String(m.argumentText || m.text || '').replace(/^\s*\/\S+/, '').trim();
}

function chatName_(event) {
  const user = event && event.chat && event.chat.user;
  const name = user && user.displayName ? chatClean_(user.displayName).slice(0, 60) : '';
  return name ? ' ' + name : '';
}

/** A row in one line: its name or title, and its status. Only fields the caller may read arrive here. */
function chatLabel_(row) {
  return chatClean_([row.name || row.title || row.id, row.status].filter(Boolean).join(' — ')).slice(0, 200);
}

/** Data from sheets is untrusted: drop the angle brackets Chat uses for mentions and links. */
function chatClean_(value) {
  return String(value === null || value === undefined ? '' : value).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
}

function chatClip_(text) {
  const s = String(text || '');
  return s.length > CHAT_MAX_TEXT ? s.slice(0, CHAT_MAX_TEXT - 1) + '…' : s;
}

function chatMoney_(n) {
  const whole = String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (getBranding_().currency || '') + ' ' + whole;
}

/** What to tell the person when a route refuses — never internals or other people's data. */
function chatProblem_(error) {
  const code = error && error.code;
  if (code === 'FORBIDDEN' || code === 'UNAUTHENTICATED') return 'You don\'t have access to ' + appName_() + ' yet. Ask an admin to add you on the Users page.';
  if (code === 'NOT_FOUND') return 'That isn\'t available in this app.';
  if (code === 'VALIDATION') return chatClean_(error.message);
  return 'Something went wrong' + (error && error.requestId ? ' (request ' + error.requestId + ')' : '') + '. Please try again later.';
}
