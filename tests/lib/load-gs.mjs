// Loads .gs files into one V8 context the way Apps Script does: every file
// is a classic script in a shared global scope, evaluated in order.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createGasEnvironment } from './gas-mocks.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const BACKEND_FILES = [
  'templates/backend/Config.gs',
  'templates/backend/Utils.gs',
  'templates/backend/Branding.gs',
  'templates/backend/Validate.gs',
  'templates/backend/Auth.gs',
  'templates/backend/Log.gs',
  'templates/backend/Db.gs',
  'templates/backend/Http.gs',
  'templates/backend/Api.gs',
  'templates/backend/Jobs.gs',
  'templates/backend/Triggers.gs',
  'templates/backend/Webhook.gs',
  'templates/backend/WebApp.gs',
  'templates/backend/Migrations.gs',
  'templates/backend/EventBus.gs',
  'templates/backend/WebhooksOut.gs',
  'templates/backend/DbSharding.gs',
  'templates/backend/SheetsPower.gs',
  'templates/backend/I18n.gs',
  'templates/data/Schemas.gs',
  'templates/data/AppRoutes.gs',
  'templates/data/SampleRows.gs',
  'templates/data/LegacyMigration.gs'
];

/** Feature modules (templates/modules/*.gs); [] when the folder doesn't exist (e.g. in a copied project). */
const MODULES_DIR = path.join(ROOT, 'templates', 'modules');
export const MODULE_FILES = fs.existsSync(MODULES_DIR)
  ? fs.readdirSync(MODULES_DIR).filter(f => f.endsWith('.gs')).sort().map(f => 'templates/modules/' + f)
  : [];

/** Optional integrations some modules call (Messaging, WhatsApp, Razorpay …). */
export const INTEGRATION_FILES = ['WhatsApp.gs', 'Razorpay.gs', 'AiClient.gs', 'AiTools.gs', 'Messaging.gs', 'Reports.gs', 'AgentApi.gs', 'DriveFiles.gs', 'Stripe.gs', 'Shopify.gs', 'Slack.gs', 'Twilio.gs', 'PdfEngine.gs', 'GmailSync.gs', 'CalendarSync.gs', 'FormsBridge.gs', 'OAuth2Client.gs', 'ExcelBridge.gs', 'StudioSteps.gs', 'StudioStarters.gs', 'ChatAddOn.gs', 'LinkPreviews.gs', 'LookerConnector.gs', 'OpenWA.gs']
  .map(f => 'templates/integrations/' + f);

/**
 * @param {string[]} files repo-relative .gs paths
 * @param {object} options passed to createGasEnvironment
 * @return {{ ctx: object, state: object, run: (code: string) => any }}
 */
export function loadGs(files, options = {}) {
  const { globals, state } = createGasEnvironment(options);
  const sandbox = { ...globals, Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error, Promise, Map, Set, isFinite, isNaN, parseInt, parseFloat };
  const ctx = vm.createContext(sandbox);
  for (const rel of files) {
    const code = fs.readFileSync(path.isAbsolute(rel) ? rel : path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return { ctx, state, run: code => vm.runInContext(code, ctx) };
}
