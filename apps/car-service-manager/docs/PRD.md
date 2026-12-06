# Product Requirements Document (PRD) — AKcelerateHQ Auto Garage & Service Workshop Manager

**Product ID:** `car-service-manager`  
**Product Name:** AKcelerateHQ Auto Garage & Service Workshop Manager  
**Target Niche:** Multi-brand Automobile Repair Workshops, Independent Garages, Car Service Centers, Detailing Studios, Body Repair & Paint Shops (`b2b`)  
**Keyword:** `GARAGE`  
**Brand Accent:** `#2563eb` (Cobalt Garage Blue & Racing Amber / Charcoal: `linear-gradient(135deg, #2563eb 0%, #1d4ed8 50%, #0f172a 100%)`)

---

## 1. Executive Summary & Problem Statement

Independent automotive service workshops, multi-brand garages, and detailing centers face critical operational friction and financial leakage daily:
1. **Paper Grease-Stained Job Cards**: Work orders and customer complaints recorded on handwritten clipboards get misplaced, smeared with grease, or fail to communicate technician tasks accurately.
2. **Unbilled Spare Parts & Hidden Inventory Leakage**: Oil filters, brake fluid, synthetic engine lubricants, and brake pads taken from stock shelves are frequently forgotten on final customer bills, leading to 10%–20% monthly parts shrinkage.
3. **Technician Bay Clashes & Idle Bay Bottlenecks**: Without real-time bay visibility, hydraulic lifts sit idle while technicians search for parts, or multiple vehicles compete for the same service station.
4. **Phone Tag & Delayed Customer Approvals**: Customer phone calls for estimate approvals or pickup notifications are delayed, resulting in workshop floor congestion and frustrated vehicle owners.

**AKcelerateHQ Auto Garage & Service Workshop Manager** delivers a robust, real-time Google Workspace-native solution:
- Fast vehicle check-in with automatic customer lookup and sequential job cards (`JC-2026-001`).
- Real-time Bay Floor Radar tracking technician assignments and live floor status (`Available` ↔ `Working on Job`).
- Itemized parts and labour billing with automatic inventory decrement and low-stock alerts.
- 1-click WhatsApp customer communication for check-in receipts, estimate approvals, vehicle ready alerts, and tax invoice bills.

---

## 2. Key Personas & Roles

1. **Workshop Owner / Service Head (Admin)**: Full operational control, mechanic technician onboarding, spare parts catalog management, billing ledger oversight, and daily digest housekeeping.
2. **Service Advisor / Floor Supervisor (Editor)**: Customer & vehicle check-in, complaints recording, job card assignment to bays/technicians, adding spare parts & labour items, and generating final checkout invoices.
3. **Technician / Mechanic (Viewer)**: Read-only access to assigned job cards, complaints list, and parts requisitions on mobile tablets.

---

## 3. Data Architecture (Spreadsheet Tables)

1. **`Vehicles`**: Central vehicle service registry.
   - Keys: `regNumber` (Primary Key, e.g. `MH-12-AB-1234`), `ownerName`, `ownerPhone`, `ownerEmail`, `makeModel`, `fuelType`, `manufactureYear`, `vinNumber`, `odometer`, `insuranceExpiry`, `notes`, `totalVisits`, `lifetimeSpend`, `createdAt`, `updatedAt`.
2. **`Mechanics`**: Workshop technician roster.
   - Keys: `id` (`MEC-001`), `name`, `phone`, `email`, `specialization` (e.g. `Engine & Transmission`, `Brakes & Suspension`), `assignedBay` (e.g. `Bay 1 (Lift)`), `status` (`Available`, `Working on Job`, `On Leave`), `notes`, `createdAt`, `updatedAt`.
3. **`Parts`**: Spare parts and consumables inventory.
   - Keys: `id` (`PRT-001`), `name`, `category` (e.g. `Fluids & Lubricants`, `Braking`, `Engine`), `unitCost`, `sellingPrice`, `stockInHand`, `minReorderLevel`, `locationBin` (e.g. `Rack A-2`), `createdAt`, `updatedAt`.
4. **`JobCards`**: Active and archived vehicle service work orders.
   - Keys: `id` (`JC-2026-001`), `regNumber`, `customerName`, `customerPhone`, `customerEmail`, `makeModel`, `inwardDate`, `promisedDate`, `inwardOdometer`, `fuelLevel` (e.g. `50%`), `complaints`, `assignedMechanic`, `assignedBay`, `status` (`Checked In`, `Estimation Approved`, `In Progress`, `Quality Check`, `Ready for Delivery`, `Delivered & Invoiced`), `estimatedCost`, `actualPartsTotal`, `actualLabourTotal`, `taxAmount`, `grandTotal`, `notes`, `createdAt`, `updatedAt`.
5. **`JobCardItems`**: Line items attached to work orders.
   - Keys: `id` (`JCI-0001`), `jobCardId`, `itemType` (`Part` vs `Labour`), `partId`, `name`, `quantity`, `unitRate`, `totalAmount`, `createdAt`.
6. **`Invoices`**: Final checkout billing ledger.
   - Keys: `id` (`INV-2026-001`), `jobCardId`, `regNumber`, `customerName`, `customerPhone`, `partsTotal`, `labourTotal`, `discountAmount`, `taxRate`, `taxAmount`, `grandTotal`, `paymentStatus` (`Paid`), `paymentMode` (`UPI`, `Cash`, `Card`), `paymentDate`, `notes`, `createdAt`, `updatedAt`.
7. **`_Users`**, **`_Logs`**, **`_Jobs`**, **`_Inbox`**: Core framework security and auditing tables.

---

## 4. Workflows & Business Logic

1. **Vehicle Check-In**: Service advisor inputs registration number. Returning vehicle details (owner name, phone, make/model, past odometer) auto-populate. A new sequential job card (`JC-2026-001`) is issued.
2. **Technician Bay Synchronization**: Assigning a job card to a bay changes the technician's status to `Working on Job`. Advancing the job card to `Ready for Delivery` or checkout frees the technician back to `Available`.
3. **Spare Parts Deductions**: Adding a spare part item to a job card immediately decrements warehouse stock by the item quantity. Removing an item restores the inventory count. If stock falls below `minReorderLevel`, the dashboard triggers a low-stock alert.
4. **GST Tax Invoicing & Checkout**: Generating an invoice computes parts and labour subtotals, applies discounts, calculates 18% GST, marks the job card as `Delivered & Invoiced`, updates the vehicle's lifetime spend and service visit counters, and frees the service bay.
5. **1-Click WhatsApp Drafts**: Direct `https://api.whatsapp.com/send?phone=...` deep-links for vehicle intake confirmation, estimate approval, vehicle ready notification, and final invoice receipts.
