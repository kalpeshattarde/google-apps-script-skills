// App blueprints for tools/create-app.mjs: which generated pages (tools/lib/pages.mjs PAGE_SPECS)
// make up a kind of app. The server modules, tables, integrations and OAuth scopes are worked
// out from those pages (tools/lib/kit-graph.mjs), so a blueprint only names screens.
//
// Fields:
//   id, name, summary   shown by `node tools/create-app.mjs --list`
//   home                the page the web app opens (APP.HOME_PAGE)
//   pages               page names, in navigation order
//   auth                default sign-in mode: 'google' | 'password' | 'both'
//   integrations        templates/integrations files to include (by name) besides those modules need
//   tables              extra SCHEMAS tables to keep (besides the ones pages and modules need)
//   rename              suggested renames when your records are not "customers" (README hint only)
//   toBuild             screens this kind of app usually needs that the kit has no page for yet
//   prompts             first prompts for the AI assistant after generating (gas-ui-ux-builder)

const ADMIN = ['Notifications', 'Users', 'Settings', 'Logs'];

export const BLUEPRINTS = [
  {
    id: 'starter',
    name: 'Starter business app',
    summary: 'A blank, branded app: one records table with search and CRUD, users and roles, settings, notifications and logs. Rename the sample table and add your own.',
    home: 'Customers',
    pages: ['Customers', ...ADMIN],
    auth: 'google',
    integrations: ['Messaging'],
    tables: [],
    rename: { Customers: 'your main record type (Members, Students, Assets, Projects…)' },
    toBuild: ['A table and page for each other record type (copy the Customers page pattern: records.* routes need only a schema)'],
    prompts: [
      'Rename the Customers table and page to <Records> with these fields: … Keep validation and search.',
      'Add a second table <X> linked to <Records> and a page listing it, using the crud-data-table mockup.'
    ]
  },
  {
    id: 'crm',
    name: 'Sales CRM',
    summary: 'Leads and customers, a drag-and-drop deal pipeline with activities, a task board and a booking calendar.',
    home: 'Pipeline',
    pages: ['Pipeline', 'Customers', 'Tasks', 'Calendar', ...ADMIN],
    auth: 'google',
    integrations: ['Messaging'],
    tables: [],
    rename: {},
    toBuild: ['Email/WhatsApp follow-up reminders from deals (see templates/modules/Campaigns.gs for the sending pattern)', 'Sales dashboard by stage and owner'],
    prompts: [
      'Change the pipeline stages to: … and add a "lost reason" field to Deals.',
      'Add a dashboard of deal value by stage and by owner for the last 90 days.'
    ]
  },
  {
    id: 'services',
    name: 'Service business (bookings, payments, clients)',
    summary: 'Clients, appointments, installment payments with reminders, campaigns, analytics and reports, public registration and a client portal.',
    home: 'Dashboard',
    pages: ['Dashboard', 'Customers', 'Calendar', 'Payments', 'Campaigns', 'Analytics', 'Reports', 'Register', 'Portal', 'Automations', ...ADMIN],
    auth: 'both',
    integrations: ['Messaging', 'WhatsApp', 'Razorpay'],
    tables: [],
    rename: { Customers: 'Clients, Members or Patients' },
    toBuild: [],
    prompts: [
      'Set our plans and prices: … and use them in Payments and the registration form.',
      'Give our clients portal accounts (app passwords) and send them a welcome email.'
    ]
  },
  {
    id: 'inventory',
    name: 'Inventory and orders',
    summary: 'Products with stock movements and low-stock alerts, orders with advanced search, customers.',
    home: 'Inventory',
    pages: ['Inventory', 'Search', 'Customers', ...ADMIN],
    auth: 'google',
    integrations: ['Messaging'],
    tables: [],
    rename: {},
    toBuild: ['Order entry form that reduces stock (Inventory.gs adjusts stock under the lock; call it from an orders route)', 'Purchase orders / suppliers'],
    prompts: [
      'Add an order entry page: pick a customer and products; saving an order reduces stock.',
      'Add suppliers and a reorder report for products below their reorder level.'
    ]
  },
  {
    id: 'approvals',
    name: 'Requests and approvals (team)',
    summary: 'Requests (leave, purchases, expenses) with an approval workflow and audit trail, a task board, custom forms, file uploads and team attendance.',
    home: 'Approvals',
    pages: ['Approvals', 'Tasks', 'FormBuilder', 'Files', ...ADMIN],
    auth: 'google',
    integrations: ['Messaging'],
    tables: [],
    rename: { Requests: 'Leave requests, Purchase requests or Expense claims' },
    toBuild: ['Amount thresholds and second-level approval (decideRequest_ in AppRoutes.gs)'],
    prompts: [
      'Make requests of type Purchase above 50,000 need an admin approval after the manager.',
      'Email the requester when a request is approved or rejected.'
    ]
  },
  {
    id: 'portal',
    name: 'Client portal with app accounts',
    summary: 'Staff manage customers, payments and appointments; customers sign in with an app account (login ID + password) to see their own bookings and invoices.',
    home: 'Customers',
    pages: ['Customers', 'Payments', 'Calendar', 'Portal', ...ADMIN],
    auth: 'both',
    integrations: ['Messaging', 'Razorpay'],
    tables: [],
    rename: {},
    toBuild: ['Self-service profile page for customers'],
    prompts: [
      'Create app accounts for all active customers and email each a temporary password.',
      'Let customers download their receipts as PDF from the portal.'
    ]
  }
  ,
  {
    id: 'helpdesk',
    name: 'Customer helpdesk & ticketing',
    summary: 'Support ticket queues with SLA tracking, customer replies, assignment, and status workflows.',
    home: 'Helpdesk',
    pages: ['Helpdesk', 'Customers', ...ADMIN],
    auth: 'google',
    integrations: ['Messaging'],
    tables: ['Tickets', 'TicketComments'],
    rename: {},
    toBuild: [],
    prompts: [
      'Build a ticket inbox page using helpdesk.createTicket and helpdesk.reply.',
      'Configure auto-reply notification emails on new ticket creation.'
    ]
  },
  {
    id: 'hr',
    name: 'HR & employee management',
    summary: 'Employee directory, onboarding checklists, leave requests and quota balance tracking.',
    home: 'Hr',
    pages: ['Hr', 'Customers', ...ADMIN],
    auth: 'google',
    integrations: ['Messaging'],
    tables: ['Employees', 'LeaveRequests'],
    rename: {},
    toBuild: [],
    prompts: [
      'Connect leave requests to hr.requestLeave and hr.decideLeave.',
      'Show annual leave balance for the active employee.'
    ]
  },
  {
    id: 'events',
    name: 'Events & attendee ticketing',
    summary: 'Event capacity management, attendee registrations with ticket codes, and a check-in console (typed or keyboard-scanner codes).',
    home: 'Events',
    pages: ['Events', 'Register', 'Customers', ...ADMIN],
    auth: 'google',
    integrations: ['Messaging'],
    tables: ['Events', 'EventAttendees'],
    rename: {},
    toBuild: [],
    prompts: [
      'Connect the registration form to events.register to issue ticket codes.',
      'Build a mobile check-in scanner screen using the camera.'
    ]
  },
  {
    id: 'membership',
    name: 'Membership & renewals management',
    summary: 'Member registration and renewals, status tracking, subscription payments, KPI dashboard, scheduled reports and governed AI assistant.',
    home: 'Dashboard',
    pages: ['Dashboard', 'Customers', 'Register', 'Payments', 'Reports', 'AiCopilot', ...ADMIN],
    auth: 'both',
    integrations: ['Messaging', 'AiTools'],
    tables: ['Members'],
    rename: { Customers: 'Members' },
    toBuild: [
      'Automated renewal reminder triggers (30, 7 and 1 day before expiration)',
      'Scheduled monthly membership retention & renewal report'
    ],
    prompts: [
      'Rename Customers table to Members with fields: memberNumber, name, email, phone, plan, status, joinedDate, renewalDate, fee.',
      'Configure automated membership renewal notices and scheduled weekly retention summary report.'
    ]
  }
];

export function blueprint(id) {
  const b = BLUEPRINTS.find(x => x.id === id);
  if (!b) throw new Error('Unknown blueprint "' + id + '". Known: ' + BLUEPRINTS.map(x => x.id).join(', '));
  return b;
}
