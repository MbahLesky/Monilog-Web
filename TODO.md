# Moniilog Web — Task Registry & Roadmap

> [!IMPORTANT]
> **Workflow Protocol:** Tasks specific to the web application are tracked here. When completed, tasks are struck through (`~~[x] ...~~`). Proposed tasks must be approved by the project owner before implementation.

---

## 1. Completed Web Milestones
- ~~[x] **WEB-001:** Build responsive desktop and mobile web interface with Tailwind CSS and Radix UI~~
- ~~[x] **WEB-002:** Implement Dexie.js IndexedDB local storage mirroring backend financial tables~~
- ~~[x] **WEB-003:** Integrate Supabase Authentication (Email/Password, Google OAuth, Google One-Tap)~~
- ~~[x] **WEB-004:** Implement background delta synchronization engine with Supabase Realtime channels~~
- ~~[x] **WEB-005:** Create Financial Dashboard with net worth, monthly cash flow, and spending breakdown charts~~
- ~~[x] **WEB-006:** Implement Budget Manager and Recurring Transaction Manager interfaces~~
- ~~[x] **WEB-007:** Implement CSV statement import with column mapping and duplicate detection~~
- ~~[x] **WEB-008:** Integrate In-App Financial Assistant chatbot interface~~
- ~~[x] **WEB-009:** Configure PWA manifest and service worker for desktop/mobile installability~~
- ~~[x] **WEB-010:** Domain Alignment to `web.moniilog.com`: Update web manifest, canonical links, and redirect URLs to `web.moniilog.com`~~
- ~~[x] **WEB-013:** PDF Statement Export: Implement `pdfStatementService` to export formatted A4 bank statements directly in browser~~
- ~~[x] **WEB-015:** Fix Decommissioned Supabase Project URL Override (`tzdmojpwlycvklrbilyo` -> `hvtoqnhfqwftbwqxgcbd`) & Active Google Client ID in `env.ts`~~
- ~~[x] **WEB-016:** Redesign Settings Page into 10 Clickable Tabs (`Profile`, `Currency`, `Accounts`, `Notifications`, `Security`, `Theme Preference`, `Categories`, `Import/Export`, `Backup/Restore`, `Tutorials`) + Version/Build Display~~
- ~~[x] **WEB-017:** Enhance Analytics Page with Date Presets, Custom Date Range, Account/Type Filters, and 4 Interactive Views (`Overview & Trends`, `Categories`, `Accounts & Top Transactions`, `Budgets`)~~
- ~~[x] **WEB-018:** Bump Web App Version to `1.3.0` (Build 6)~~
- ~~[x] **WEB-019:** Unify Theme & Color Palette (`#08D2B5` Mint Teal, `#08867F` Deep Teal, `#020617` / `#0F172A` Dark Slate) with Landing Page (`v1.3.1` Build 7)~~
- ~~[x] **WEB-020:** Scale UI Down to Sleek ~80% Sizing (`13px` root, compact AppShell, PageShell, Cards, Buttons, Inputs) & Eliminate Settings Menu Item Overflow~~
- ~~[x] **WEB-021:** Fix Glitching "Last sync update" Timestamp, Skip Onboarding for Existing Signed-In Accounts, & Add "Continue without an account" Option~~
- ~~[x] **WEB-022:** Remove Disturbing Sync Banner & Read/Write Directly to/from Supabase Database (`v1.3.2` Build 8)~~
- ~~[x] **WEB-023:** Rename "Bank Statement" to "Financial Statement" Across Export & Settings Pages & Align Cross-Platform Balance Parity~~
- ~~[x] **WEB-024:** Make First Use Simple, Matching Mobile 1.4.0: working "Continue without an account", one question per setup page, one 7-step tour, compact Home, simpler Add/History/Settings, new Analytics, full English & French (`v1.4.0` Build 10)~~
- ~~[x] **WEB-025:** Income and Expense Report (PDF): replaces the old statement; pick dates and accounts, totals, spending by category and every record, in English and French (`v1.6.0` Build 14)~~

---

## 2. Current / In-Progress Tasks
- ~~[x] **WEB-011: Multi-Device Sync Verification**: Validate real-time record reflection on Web when changes occur on Mobile or WhatsApp.~~
- ~~[x] **WEB-012: WhatsApp Linking UI**: Settings → WhatsApp card using server-generated codes (`create_phone_link_code`), live countdown, copy + one-click `wa.me` deep link (`VITE_WHATSAPP_BOT_NUMBER`), realtime/poll status refresh from `profiles.phone_number`, and Disconnect (`unlink_phone_number`). Needs Platform migration `0005`.~~
- [ ] **WEB-013: WhatsApp QR Code**: Show a QR of the `wa.me` deep link so desktop users can scan with their phone.

---

## 3. Proposed Upcoming Tasks (Pending Approval)
- ~~[x] **WEB-014: Production Deployment**: Configure CI/CD and deploy to Vercel under `web.moniilog.com`.~~
