import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, fileUrl } from '../apps/recruitment-pipeline/tests/lib/cdp.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TEMPLATES_ROOT = path.resolve('../AKcelerateHQ-Template-Apps/Apps');

const APPS = [
  { folder: '01 Order Manager', slug: 'order-manager' },
  { folder: '02 Enquiry & Quote Tracker', slug: 'enquiry-quote-tracker' },
  { folder: '03 Property Lead & Site Visit Tracker', slug: 'property-lead-tracker' },
  { folder: '04 Agency Client & Retainer Manager', slug: 'agency-client-manager' },
  { folder: '05 CA Practice & Compliance Tracker', slug: 'ca-compliance-tracker' },
  { folder: '06 Recruitment Pipeline', slug: 'recruitment-pipeline' },
  { folder: '07 Interior Project & Payment Tracker', slug: 'interior-project-tracker' },
  { folder: '08 Travel Enquiry & Booking Tracker', slug: 'travel-booking-tracker' },
  { folder: '09 Gym & Studio Membership Manager', slug: 'membership-manager' },
  { folder: '10 Clinic & Patient Appointment Manager', slug: 'clinic-patient-manager' },
  { folder: '11 Packers & Movers Dispatch Tracker', slug: 'logistics-dispatch-tracker' },
  { folder: '12 Salon & Spa Appointment Manager', slug: 'salon-spa-manager' },
  { folder: '13 Auto Garage & Service Workshop Manager', slug: 'car-service-manager' },
  { folder: '14 Equipment & Tool Rental Tracker', slug: 'equipment-rental-tracker' },
  { folder: '15 Legal Practice & Case Hearing Manager', slug: 'legal-case-manager' },
  { folder: '16 Photography & Studio Shoot Manager', slug: 'photo-studio-manager' },
  { folder: '17 Banquet & Catering Event Manager', slug: 'catering-event-manager' },
  { folder: '18 Custom Jewellery & Made-to-Order Studio Manager', slug: 'jewellery-order-tracker' },
  { folder: '19 Construction Measurement & Subcontractor Billing Tracker', slug: 'construction-billing-tracker' },
  { folder: '20 Insurance Policy & Renewal Manager', slug: 'insurance-policy-manager' },
  { folder: '21 Rental Property & Tenant Lease Manager', slug: 'tenant-lease-manager' },
  { folder: '22 Solar EPC Installation & AMC Maintenance Tracker', slug: 'solar-installation-tracker' },
  { folder: '23 Security Guard & Facility Staffing Manager', slug: 'security-staffing-manager' },
  { folder: '24 Coworking Space & Flexible Desk Booking Manager', slug: 'coworking-space-manager' },
  // The six kit apps (b5b6c70 had them as 20–25; the niche apps #28–#32 took those numbers on 2026-11-14).
  { folder: '25 Sales CRM', slug: 'sales-crm' },
  { folder: '26 Appointment Booking', slug: 'appointment-booking' },
  { folder: '27 Coaching Academy Manager', slug: 'coaching-academy-manager' },
  { folder: '28 Invoice Manager', slug: 'invoice-manager' },
  { folder: '29 Inventory Manager', slug: 'inventory-manager' }
  // Not Password Locker: its preview (apps/password-locker/tools/build-localindex.mjs) opens on the sign-in screen
  // with its own toolbar and database panel, so this script captures the harness, not the app. It needs a capture
  // that signs in first.
];

async function capture() {
  const targetFilter = process.argv[2];
  const appsToRun = targetFilter ? APPS.filter(a => a.slug === targetFilter || a.folder.includes(targetFilter)) : APPS;
  console.log(`Starting automated preview screenshot capture for ${appsToRun.length} apps...`);
  const browser = await launch();
  try {
    for (const app of appsToRun) {
      console.log(`\nCapturing screenshots for ${app.folder}...`);
      const outDir = path.join(TEMPLATES_ROOT, app.folder, 'screenshots');
      fs.mkdirSync(outDir, { recursive: true });

      const localIndex = path.join(ROOT, 'apps', app.slug, 'localindex.html');
      if (!fs.existsSync(localIndex)) {
        console.error(`Localindex not found for ${app.slug}: ${localIndex}`);
        continue;
      }

      // 1. Desktop
      const pDesktop = await browser.newPage({ width: 1440, height: 900 });
      await pDesktop.goto(fileUrl(localIndex) + '?latency=0');
      try {
        await pDesktop.waitFor('window.__localindex && __localindex.ready', 12000);
      } catch (e) {
        console.warn(`Wait timeout for __localindex in ${app.slug}, proceeding anyway...`);
      }
      await pDesktop.eval(`
        (() => {
          const panel = document.querySelector('localindex-panel');
          if (panel) panel.style.display = 'none';
          const toasts = document.querySelectorAll('.toast, .toasts');
          toasts.forEach(t => t.style.display = 'none');
        })()
      `);
      await pDesktop.wait(400);

      let availableViews = await pDesktop.eval(`
        Array.from(document.querySelectorAll('.nav-item[data-view], .nav-tab[data-tab], [data-view], [data-tab]'))
          .map(el => el.getAttribute('data-view') || el.getAttribute('data-tab'))
          .filter((v, i, arr) => v && arr.indexOf(v) === i)
      `);
      if (!availableViews || !availableViews.length) {
        availableViews = ['dashboard'];
      }
      console.log(`Available views in ${app.slug}:`, availableViews);

      let idx = 1;
      for (const view of availableViews.slice(0, 6)) {
        if (view === 'settings') continue;
        try {
          if (view !== 'dashboard' || availableViews.length > 1) {
            await pDesktop.eval(`(() => {
              const btn = document.querySelector('.nav-item[data-view="${view}"], .nav-tab[data-tab="${view}"], [data-view="${view}"], [data-tab="${view}"]');
              if (btn) btn.click();
            })()`);
            await pDesktop.wait(500);
          }
          const num = String(idx++).padStart(2, '0');
          const filename = `${num}-${view}-desktop.png`;
          await pDesktop.screenshot(path.join(outDir, filename));
        } catch (e) {
          console.warn(`Could not screenshot desktop view ${view}:`, e.message);
        }
      }
      await pDesktop.close();

      // 2. Mobile
      const pMobile = await browser.newPage({ width: 390, height: 844, mobile: true });
      await pMobile.goto(fileUrl(localIndex) + '?latency=0');
      try {
        await pMobile.waitFor('window.__localindex && __localindex.ready', 12000);
      } catch (e) {
        // proceed
      }
      await pMobile.eval(`
        (() => {
          const panel = document.querySelector('localindex-panel');
          if (panel) panel.style.display = 'none';
          const toasts = document.querySelectorAll('.toast, .toasts');
          toasts.forEach(t => t.style.display = 'none');
        })()
      `);
      await pMobile.wait(400);

      const mobileViewsToShoot = availableViews.filter(v => v !== 'settings').slice(0, 3);
      let mIdx = 1;
      for (const view of mobileViewsToShoot) {
        try {
          if (view !== 'dashboard' || mobileViewsToShoot.length > 1) {
            await pMobile.eval(`(() => {
              const btn = document.querySelector('.nav-item[data-view="${view}"], .nav-tab[data-tab="${view}"], [data-view="${view}"], [data-tab="${view}"]');
              if (btn) btn.click();
            })()`);
            await pMobile.wait(500);
          }
          const num = String(mIdx++).padStart(2, '0');
          const filename = `${num}-${view}-mobile.png`;
          await pMobile.screenshot(path.join(outDir, filename));
        } catch (e) {
          console.warn(`Could not screenshot mobile view ${view}:`, e.message);
        }
      }
      await pMobile.close();
      console.log(`Finished ${app.folder}: saved ${idx - 1} desktop and ${mIdx - 1} mobile screenshots.`);
    }
  } finally {
    await browser.close();
  }
}

capture().catch(err => {
  console.error('Fatal error during capture:', err);
  process.exit(1);
});
