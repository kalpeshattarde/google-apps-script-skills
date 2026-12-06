# Review & Architecture Decisions — AKcelerateHQ Coworking Space & Flexible Desk Booking Manager

## Architecture Decisions

1. **Standard 2-File Architecture:**
   - Consolidated backend in `src/Code.gs` reusing modules from `shared/kit/core/`.
   - Single-page application UI in `src/Index.html` with Aurora / Emerald Teal theme (`--primary: #0d9488`).
2. **Conflict Checking on Meeting Rooms:**
   - Server-side check before booking a meeting room to prevent double reservations on the same date and time slot.
3. **Monthly Billing with Statutory 18% GST:**
   - Subtotal of desk leases + meeting room overages + cafeteria/printing, with 18% GST added automatically.
4. **Offline Localindex Preview:**
   - Independent offline preview in `localindex.html` via `tools/build-localindex.mjs coworking-space-manager`.
