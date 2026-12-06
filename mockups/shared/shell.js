/* ==========================================================================
   MOCK ONLY — demo navigation that links all mockups as one product.
   In a real Apps Script app, the shell is templates/frontend/AppShell.html
   (generated pages; mockup navigation/page-shell.html) or Index.html, which
   switches views instead of files (mockup navigation/web-app.html).

   Usage: <main id="main">…</main> then KitShell.mount({ active: 'crud-data-table', title: 'Customers' })
   ========================================================================== */
(function (global) {
  'use strict';
  const NAV = [
    { section: 'Dashboards', items: [
      ['dashboard-kpi', 'KPI overview', 'dashboards/dashboard-kpi.html', 'home'],
      ['dashboard-analytics', 'Analytics', 'dashboards/dashboard-analytics.html', 'chart'],
      ['chart-gallery', 'Chart gallery', 'charts/chart-gallery.html', 'chart']
    ] },
    { section: 'Records', items: [
      ['crud-data-table', 'Customers (CRUD)', 'tables/crud-data-table.html', 'users'],
      ['advanced-search-filter', 'Advanced search', 'tables/advanced-search-filter.html', 'filter'],
      ['records-page', 'Records page (schema)', 'tables/records-page.html', 'list'],
      ['inventory-management', 'Inventory', 'business/inventory-management.html', 'box'],
      ['payment-tracker', 'Payments', 'business/payment-tracker.html', 'card'],
      ['encrypted-vault', 'Secret vault', 'business/encrypted-vault.html', 'settings']
    ] },
    { section: 'Work', items: [
      ['kanban-board', 'Tasks board', 'kanban/kanban-board.html', 'list'],
      ['crm-pipeline', 'Sales pipeline', 'crm/crm-pipeline.html', 'chart'],
      ['calendar-scheduler', 'Calendar', 'calendars/calendar-scheduler.html', 'calendar'],
      ['approval-workflow', 'Approvals', 'business/approval-workflow.html', 'check'],
      ['helpdesk-tickets', 'Helpdesk tickets', 'business/helpdesk-tickets.html', 'mail'],
      ['hr-portal', 'HR & leave portal', 'business/hr-portal.html', 'users'],
      ['event-checkin', 'Event check-in', 'business/event-checkin.html', 'check'],
      ['qr-attendance', 'QR Attendance', 'business/qr-attendance.html', 'check'],
      ['coaching-management', 'Coaching Academy', 'business/coaching-management.html', 'users'],
      ['invoice-quote-to-cash', 'Quote to cash', 'business/invoice-quote-to-cash.html', 'file'],
      ['appointment-booking', 'Appointment booking', 'business/appointment-booking.html', 'calendar'],
      ['clinic-patient-manager', 'Clinic & prescriptions', 'business/clinic-patient-manager.html', 'users'],
      ['property-lead-tracker', 'Property & site visits', 'business/property-lead-tracker.html', 'home'],
      ['helpdesk-sla-portal', 'Support SLA Helpdesk', 'business/helpdesk-sla-portal.html', 'mail'],
      ['ai-copilot', 'AI Copilot', 'business/ai-copilot.html', 'spark'],
      ['whatsapp-panel', 'WhatsApp (OpenWA)', 'business/whatsapp-panel.html', 'mail']
    ] },
    { section: 'Forms & files', items: [
      ['multi-step-form', 'Registration wizard', 'forms/multi-step-form.html', 'file'],
      ['dynamic-form-builder', 'Form builder', 'forms/dynamic-form-builder.html', 'edit'],
      ['file-upload-manager', 'File uploads', 'forms/file-upload-manager.html', 'upload'],
      ['image-library', 'Images', 'forms/image-library.html', 'image']
    ] },
    { section: 'Operations', items: [
      ['automation-control-center', 'Automations', 'automation/automation-control-center.html', 'bolt'],
      ['campaign-manager', 'Campaigns', 'automation/campaign-manager.html', 'mail'],
      ['cold-email-portal', 'Outreach engine', 'automation/cold-email-portal.html', 'mail'],
      ['execution-logs-monitor', 'Execution logs', 'automation/execution-logs-monitor.html', 'clock'],
      ['notification-center', 'Notifications', 'navigation/notification-center.html', 'bell'],
      ['report-builder', 'Report builder', 'reports/report-builder.html', 'download']
    ] },
    { section: 'Admin', items: [
      ['user-management', 'Users & roles', 'admin/user-management.html', 'users'],
      ['settings-configuration', 'Settings', 'admin/settings-configuration.html', 'settings'],
      ['sign-in', 'Sign-in & accounts', 'admin/sign-in.html', 'users']
    ] },
    { section: 'Patterns', items: [
      ['app-shell', 'App shell & nav', 'navigation/app-shell.html', 'menu'],
      ['page-shell', 'Page shell & roles', 'navigation/page-shell.html', 'menu'],
      ['web-app', 'Web app (Index + App)', 'navigation/web-app.html', 'home'],
      ['sheets-sidebar', 'Sheets sidebar', 'navigation/sheets-sidebar.html', 'sheet'],
      ['customer-portal', 'Customer portal', 'portals/customer-portal.html', 'users'],
      ['skills-panel', 'Skills command center', 'navigation/skills-panel.html', 'spark'],
      ['design-system', 'Design system', 'design-system/design-system.html', 'eye']
    ] }
  ];

  const KitShell = {
    NAV: NAV,
    /** The signed-in user (production AppShell.html: from boot or sign-in). Sample user here. */
    user: function () { return { email: 'asha@example.com', name: 'Asha Rao', role: 'admin', via: 'google' }; },
    mount: function (opts) {
      const o = opts || {};
      const h = global.UI.h;
      const root = (document.querySelector('meta[name="kit-root"]') || { content: '../../' }).content;
      const main = document.getElementById('main');
      const app = h('div', { class: 'app' + (global.UI.storage.get('kit-nav-collapsed', false) ? ' is-collapsed' : '') });

      // Brand area from UI.brand.current() (MockData.brand here); redrawn when Settings previews a change.
      const brandArea = h('div', { class: 'app-brand' });
      const drawBrand = function () { const b = global.UI.brand.current(); global.UI.mount(brandArea, global.UI.brand.logo(b), h('span', { class: 'brand-name' }, b.appName || 'Kit Studio')); };
      drawBrand();
      document.addEventListener('kit:brand', drawBrand);
      const nav = h('nav', { class: 'app-sidebar', 'aria-label': 'Main' },
        brandArea,
        NAV.map(function (group) {
          return [h('div', { class: 'nav-section' }, group.section), group.items.map(function (it) {
            const a = h('a', { class: 'nav-link', href: root + 'mockups/' + it[2], title: it[1] }, global.UI.icon(it[3]), h('span', { class: 'nav-label' }, it[1]));
            if (it[0] === o.active) a.setAttribute('aria-current', 'page');
            return a;
          })];
        }));

      const menuBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-icon show-md', 'aria-label': 'Open navigation', on: { click: function () { app.classList.toggle('nav-open'); } } }, global.UI.icon('menu'));
      const collapseBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-icon hide-md', 'aria-label': 'Collapse sidebar', 'aria-pressed': String(app.classList.contains('is-collapsed')), on: {
        click: function () {
          app.classList.toggle('is-collapsed');
          collapseBtn.setAttribute('aria-pressed', String(app.classList.contains('is-collapsed')));
          global.UI.storage.set('kit-nav-collapsed', app.classList.contains('is-collapsed'));
        }
      } }, global.UI.icon('menu'));
      const header = h('header', { class: 'app-header' }, menuBtn, collapseBtn,
        h('div', { class: 'truncate', style: { fontWeight: 600 } }, o.title || document.title.split(' — ')[0]),
        h('div', { class: 'spacer' }),
        o.headerExtra || null,
        h('a', { class: 'btn btn-ghost btn-icon', href: root + 'mockups/navigation/notification-center.html', 'aria-label': 'Notifications' }, global.UI.icon('bell')),
        global.UI.avatar(KitShell.user().name));

      app.addEventListener('click', function (e) { if (app.classList.contains('nav-open') && !nav.contains(e.target) && e.target !== menuBtn && !menuBtn.contains(e.target)) app.classList.remove('nav-open'); });
      const content = h('div', { style: { minWidth: 0 } }, header);
      main.classList.add('app-main');
      main.setAttribute('tabindex', '-1');
      main.parentNode.insertBefore(app, main);
      content.appendChild(main);
      app.appendChild(h('a', { class: 'skip-link', href: '#main', target: '_self' }, 'Skip to content'));
      app.appendChild(nav);
      app.appendChild(content);
      return app;
    }
  };
  global.KitShell = KitShell;
})(window);
