/**
 * ChatAddOn.gs — a Google Chat app built as a Google Workspace add-on, answering from this app's data.
 *
 * In a space or a direct message, people can:
 *   message the app             → a short help text with the commands
 *   /find <words>   (command 1) → up to 5 matching rows of CHAT_FIND_TABLE (records.list) with Card v2
 *   /kpis           (command 2) → the payment numbers of the last 30 days (dashboard.kpis) with Card v2
 *   /ask <question> (command 3) → ask the AI Copilot about allowlisted data (ai.chat) with Card v2
 *   Home tab        (onAppHome) → welcome card, commands list, and user permission overview
 * Create the commands on the Chat API Configuration page with the ids used in CHAT_COMMANDS.
 *
 * Documented (Chat add-on guides, checked 2026-10-22 — research/sources.md, gas-chat-apps):
 *  - New Chat apps are Workspace add-ons: the manifest needs addOns.chat (required) and oauthScopes
 *    if the app uses OAuth; addOns.common is ignored in Chat — the name, logo and triggers are set on
 *    the Chat API Configuration page. The pages show no addOns.chat example; the kit starts from
 *    "addOns": { "chat": {} } — the Apps Script "Chat app" template's manifest is the reference.
 *  - Default Apps Script trigger functions: onMessage, onAddedToSpace, onRemovedFromSpace,
 *    onAppCommand (slash commands, quick commands, message actions) and onAppHome (Home tab). They can be
 *    renamed there (Connection settings → Triggers).
 *  - Event: event.chat.user, event.chat.space and one payload — messagePayload.message,
 *    addedToSpacePayload, removedFromSpacePayload, buttonClickedPayload, or appCommandPayload with
 *    appCommandMetadata.appCommandId / appCommandType (SLASH_COMMAND, QUICK_COMMAND) and, for slash
 *    commands, the message.
 *  - Reply: { hostAppDataAction: { chatDataAction: { createMessageAction: { message } } } }, where
 *    message is a Chat API Message resource supporting text and cardsV2; plain JSON is accepted; reply
 *    within 30 seconds.
 *  - App Home: onAppHome returns an ActionResponse navigation { action: { navigations: [{ pushCard: card }] } }.
 * The text fields (message.text, message.argumentText) come from the Chat API Message resource, which
 * was not re-checked in this pass. The event pages do not document the sender's email, so it is not
 * used: every command goes through api() as the ACTIVE USER (Auth.context()), with the same roles and
 * row rules as the app's pages. If Chat does not reveal the user, they get "no access" and no data.
 * Unverified (needs a real Chat deployment): that handlers run with each user's authorization — then
 * each user also needs access to the app's spreadsheet — and Chat's message size limit (replies are
 * kept under CHAT_MAX_TEXT characters, a kit choice).
 *
 * Needs: core backend. /kpis uses dashboard.kpis from AppRoutes.gs and answers "not available" without it.
 * /ask uses ai.chat from AppRoutes.gs and answers with configuration advice if AI is unconfigured.
 * Script Properties: SPREADSHEET_ID (unless APP.SPREADSHEET_ID is set) — an add-on run has no container
 * of the app, so Db must open the app's spreadsheet by id.
 */
const CHAT_FIND_TABLE = 'Customers';
const CHAT_MAX_TEXT = 3000;

const CHAT_COMMANDS = {
  // command id (Chat API Configuration page) → help line and what it runs. Resolved at call time.
  '1': { help: '/find <words> — search the app\'s records', run: (text) => chatFind_(text) },
  '2': { help: '/kpis — payments collected, due and overdue (last 30 days)', run: () => chatKpis_() },
  '3': { help: '/ask <question> — ask the AI Copilot about the app\'s data', run: (text) => chatAsk_(text) }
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

/** The App Home tab was opened in Google Chat. */
function onAppHome(event) {
  const user = event && event.chat && event.chat.user;
  const name = user && user.displayName ? chatClean_(user.displayName).slice(0, 60) : '';
  const app = appName_();
  let role = 'none'; // shown, never used for access: commands check the role on the server
  try {
    const ctx = Auth.context();
    role = (ctx && ctx.role) || 'none';
  } catch (_) {}

  const card = {
    header: {
      title: app,
      subtitle: 'Welcome' + (name ? ', ' + name : '') + ' · Role: ' + role
    },
    sections: [
      {
        header: 'Available Commands',
        widgets: Object.keys(CHAT_COMMANDS).map(id => ({
          decoratedText: {
            topLabel: 'Command',
            text: CHAT_COMMANDS[id].help
          }
        }))
      },
      {
        header: 'Access & Security',
        widgets: [
          {
            textParagraph: {
              text: 'Every Chat command runs with your authenticated permissions in ' + app + '. Access to records and tools is enforced by the server.'
            }
          }
        ]
      }
    ]
  };

  return {
    action: {
      navigations: [
        { pushCard: card }
      ]
    }
  };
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
  const textStr = rows.map(r => '• ' + chatLabel_(r)).join('\n') + (more > 0 ? '\n…and ' + more + ' more in the app.' : '');

  const card = {
    header: {
      title: 'Search: "' + chatClean_(words) + '"',
      subtitle: rows.length + ' result(s) in ' + CHAT_FIND_TABLE
    },
    sections: [
      {
        widgets: rows.map(r => ({
          decoratedText: {
            topLabel: chatClean_(r.status || 'Record'),
            text: chatLabel_(r),
            bottomLabel: chatClean_(r.email || r.id || '')
          }
        }))
      }
    ]
  };

  return { text: textStr, card: card };
}

function chatKpis_() {
  const res = api('dashboard.kpis', {});
  if (!res.ok) return chatProblem_(res.error);
  const d = res.data || {};
  if (d.empty || !d.kpis) return 'No payment numbers yet for the last ' + (d.days || 30) + ' days.';
  const k = d.kpis;
  const textStr = [
    'Last ' + d.days + ' days',
    'Collected: ' + chatMoney_(k.collected) + ' (before: ' + chatMoney_(k.collectedPrev) + ')',
    'Due: ' + chatMoney_(k.due) + ' in ' + k.dueCount + ' payment(s)',
    'Overdue: ' + chatMoney_(k.overdue) + ' from ' + k.overdueCount + ' customer(s)'
  ].join('\n');

  const card = {
    header: {
      title: 'Payment KPIs',
      subtitle: 'Last ' + d.days + ' days'
    },
    sections: [
      {
        header: 'Financial Summary',
        widgets: [
          {
            decoratedText: {
              topLabel: 'Collected',
              text: chatMoney_(k.collected),
              bottomLabel: 'Prior period: ' + chatMoney_(k.collectedPrev)
            }
          },
          {
            decoratedText: {
              topLabel: 'Pending Due',
              text: chatMoney_(k.due),
              bottomLabel: k.dueCount + ' payment(s) awaiting collection'
            }
          },
          {
            decoratedText: {
              topLabel: 'Overdue',
              text: chatMoney_(k.overdue),
              bottomLabel: k.overdueCount + ' customer(s) overdue'
            }
          }
        ]
      }
    ]
  };

  return { text: textStr, card: card };
}

function chatAsk_(text) {
  const prompt = String(text || '').trim().slice(0, 500);
  if (!prompt) return 'Add a question or request, for example: /ask how many active customers do we have?';
  const res = api('ai.chat', { message: prompt });
  if (!res.ok) return chatProblem_(res.error);
  const d = res.data || {};
  const answer = String(d.answer || 'No answer generated.');
  const textStr = [
    answer,
    d.table ? '(Source: ' + d.table + (d.count !== undefined ? ', ' + d.count + ' records' : '') + ')' : ''
  ].filter(Boolean).join('\n\n');

  const sections = [
    {
      header: 'Answer',
      widgets: [
        {
          textParagraph: {
            text: chatClean_(answer)
          }
        }
      ]
    }
  ];

  if (d.table) {
    sections.push({
      header: 'Data Context',
      widgets: [
        {
          decoratedText: {
            topLabel: 'Table',
            text: chatClean_(d.table),
            bottomLabel: d.count !== undefined ? d.count + ' matching record(s)' : ''
          }
        }
      ]
    });
  }

  const card = {
    header: {
      title: 'AI Copilot',
      subtitle: prompt.length > 40 ? prompt.slice(0, 37) + '…' : prompt
    },
    sections: sections
  };

  return { text: textStr, card: card };
}

// ------------------------------------------------------------ helpers
/** The documented reply shape: a new message in the space where the interaction happened. */
function chatReply_(content, card) {
  let text = '';
  let cardPayload = card || null;

  if (typeof content === 'object' && content !== null) {
    text = content.text || '';
    if (content.card) cardPayload = content.card;
  } else {
    text = String(content || '');
  }

  const message = { text: chatClip_(text) };
  if (cardPayload) {
    message.cardsV2 = [{
      cardId: 'card_' + Math.random().toString(36).slice(2, 9),
      card: cardPayload
    }];
  }

  return { hostAppDataAction: { chatDataAction: { createMessageAction: { message: message } } } };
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
  if (code === 'CONFIG') return chatClean_(error.message);
  if (code === 'VALIDATION') return chatClean_(error.message);
  return 'Something went wrong' + (error && error.requestId ? ' (request ' + error.requestId + ')' : '') + '. Please try again later.';
}
