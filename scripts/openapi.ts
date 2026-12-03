/**
 * Generates docs/openapi.json (Swagger / OpenAPI 3.1) for the API server.
 *   npm run docs:api
 * The API server serves it with Swagger UI at http://<host>:8080/api/docs
 *
 * Routes are listed by hand (one line each) so every endpoint has a plain-language summary,
 * the kind of token it needs and, for the main ones, an example body.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

type Auth = 'public' | 'user' | 'owner' | 'admin' | 'staff' | 'pos' | 'cashier' | 'kitchen' | 'device' | 'kiosk' | 'super' | 'any'
const AUTH_TEXT: Record<Auth, string> = {
  public: 'No token. Guests and the website.',
  user: 'Any signed-in user token.',
  owner: 'Restaurant owner token (or a super admin "log in as" token).',
  admin: 'Owner or manager token.',
  staff: 'Any staff token of the restaurant (owner, manager, cashier, waiter, kitchen).',
  pos: 'POS staff token: owner, manager, cashier or waiter (PIN sign-in on a paired POS).',
  cashier: 'Owner, manager or cashier token (taking payments).',
  kitchen: 'POS staff, kitchen staff, or a paired KDS / order-display device token.',
  device: 'Paired device token (from /identity/devices/pair).',
  kiosk: 'Paired kiosk device token, or POS staff.',
  super: 'Super admin token.',
  any: 'Any staff token or any paired device token of the restaurant.',
}

type Route = [method: string, path: string, auth: Auth, summary: string, body?: unknown]

const SERVICES: Record<string, { title: string; description: string; routes: Route[] }> = {
  identity: {
    title: 'Identity',
    description: 'Restaurants (merchants), outlets, users and roles, staff PIN sign-in, device pairing, support sessions and the audit log.',
    routes: [
      ['POST', '/auth/login', 'public', 'Sign in with email and password (owner, manager, super admin). Returns a JWT. For a super admin with SUPER_ADMIN_OTP=email|sms it returns { otpRequired, challengeId, channel, sentTo } instead and sends a 6-digit code.', { email: 'owner@mamu.test', password: '••••••••' }],
      ['POST', '/auth/login/verify', 'public', 'Super admin second step: the 6-digit code (5 tries, valid SUPER_ADMIN_OTP_TTL_MINUTES). Returns the JWT.', { challengeId: '00000000-0000-0000-0000-000000000000', code: '123456' }],
      ['POST', '/auth/login/resend', 'public', 'Send a new code for the same sign-in (after 30 s, at most 5 codes).', { challengeId: '00000000-0000-0000-0000-000000000000' }],
      ['POST', '/auth/signup', 'public', 'Self-serve sign-up: creates the restaurant, first outlet, owner and a 30-day trial.', { restaurantName: 'Kopitiam Heritage', ownerName: 'Ali', email: 'ali@example.com', password: '••••••••', phone: '+60 12-345 6789', planCode: 'premium', cycle: 'monthly' }],
      ['POST', '/auth/pin', 'device', 'Staff PIN sign-in on a paired POS / KDS. Send the device token; returns a 14-hour staff token.', { pin: '1234' }],
      ['POST', '/auth/change-password', 'user', 'Change your own password.', { currentPassword: '••••', newPassword: '••••••••' }],
      ['GET', '/me', 'any', 'Who am I: user or device, restaurant and outlets. Devices use it as a heartbeat.'],
      ['POST', '/devices/pair', 'public', 'A screen enters the 6-digit code from Restaurant portal → Devices and becomes a paired device (POS, kiosk, KDS, ODS, display).', { code: '839602', userAgent: 'Mozilla/5.0 …' }],
      ['GET', '/merchant', 'admin', 'Restaurant company details.'],
      ['PUT', '/merchant', 'owner', 'Update company details.', { name: 'Nasi Kandar Mamu Heritage', phone: '+60 12-345 6789', timezone: 'Asia/Kuala_Lumpur' }],
      ['GET', '/outlets', 'staff', 'List outlets (branches).'],
      ['POST', '/outlets', 'owner', 'Add an outlet (more than one needs Premium / multi_outlet).', { name: 'Gurney branch', address: '…', phone: '…' }],
      ['PUT', '/outlets/{id}', 'owner', 'Update an outlet.'],
      ['GET', '/staff', 'admin', 'List staff.'],
      ['POST', '/staff', 'admin', 'Add a staff member with a POS PIN and/or an admin password.', { name: 'Aisyah', role: 'cashier', pin: '1234', color: '#10b981' }],
      ['PUT', '/staff/{id}', 'admin', 'Update a staff member (PIN, password, role, active).'],
      ['DELETE', '/staff/{id}', 'admin', 'Delete a staff member (owners cannot be deleted).'],
      ['GET', '/staff/directory', 'staff', 'Names and colours of active staff (for POS pickers).'],
      ['GET', '/devices', 'admin', 'Paired devices, pending pairing codes and usage against plan limits.'],
      ['POST', '/pairing-codes', 'admin', 'Create a 6-digit pairing code (valid 15 minutes). Checks the plan feature and device limits.', { type: 'POS', name: 'Counter 1', outletId: '00000000-0000-0000-0000-000000000000' }],
      ['DELETE', '/pairing-codes/{code}', 'admin', 'Cancel an unused pairing code.'],
      ['PUT', '/devices/{id}', 'admin', 'Rename, switch on/off or change device settings.', { name: 'Counter 1', isActive: true }],
      ['DELETE', '/devices/{id}', 'admin', 'Remove a device (it must be paired again).'],
      ['GET', '/audit', 'admin', 'Activity log of the restaurant.'],
      ['GET', '/super/stats', 'super', 'Platform counts: restaurants, users, devices online.'],
      ['GET', '/super/merchants', 'super', 'All restaurants (search with ?q=).'],
      ['POST', '/super/merchants', 'super', 'Create a restaurant with its owner and subscription.', { restaurantName: 'Roti House', ownerName: 'Owner', email: 'owner@roti.test', password: '••••••••', planCode: 'standard', cycle: 'monthly', status: 'trial' }],
      ['GET', '/super/merchants/{id}', 'super', 'Restaurant detail: outlets, users, devices, recent audit.'],
      ['PATCH', '/super/merchants/{id}', 'super', 'Suspend / reactivate / rename / notes.', { status: 'suspended' }],
      ['POST', '/super/merchants/{id}/impersonate', 'super', '"Log in as": a 2-hour support token for the restaurant (full access, plan limits bypassed).'],
      ['GET', '/super/merchants/{id}/users', 'super', 'Users of a restaurant.'],
      ['POST', '/super/merchants/{id}/users', 'super', 'Add a user to a restaurant.'],
      ['PUT', '/super/merchants/{id}/users/{uid}', 'super', 'Update a restaurant user.'],
      ['DELETE', '/super/merchants/{id}/users/{uid}', 'super', 'Delete a restaurant user.'],
      ['GET', '/super/users', 'super', 'Super admins and users across the platform.'],
      ['POST', '/super/admins', 'super', 'Create another super admin.', { name: 'Ops', email: 'ops@example.com', password: '••••••••' }],
      ['PATCH', '/super/users/{id}', 'super', 'Activate / deactivate a user or reset a password.', { isActive: false }],
      ['GET', '/super/devices', 'super', 'All paired devices on the platform.'],
      ['GET', '/super/audit', 'super', 'Platform audit log (?merchantId=).'],
    ],
  },
  billing: {
    title: 'Billing',
    description: 'Plans, add-ons and the feature matrix, subscriptions and trials, entitlements (what a restaurant may use), payments, plan-change requests and demo leads.',
    routes: [
      ['GET', '/plans', 'public', 'Public plans, add-ons and feature list (drives the pricing page).'],
      ['POST', '/leads', 'public', 'Demo request from the pricing page.', { name: 'Siti', phone: '+60 11-2222 3333', restaurantName: 'Roti Bakar House', area: 'Kuala Lumpur', planCode: 'standard' }],
      ['GET', '/entitlements', 'any', 'Features and limits of the caller’s restaurant right now.'],
      ['GET', '/my', 'admin', 'Subscription, plan, add-ons, payments and requests of my restaurant.'],
      ['POST', '/my/change', 'owner', 'Change plan / add-ons. Applied instantly during the trial, otherwise sent as a request.', { planCode: 'premium', cycle: 'yearly', addons: [{ code: 'connect', quantity: 1 }] }],
      ['GET', '/super/catalog', 'super', 'All plans and add-ons including hidden ones.'],
      ['POST', '/super/plans', 'super', 'Create a plan.'],
      ['PUT', '/super/plans/{code}', 'super', 'Edit a plan: prices, features, limits, highlight.'],
      ['POST', '/super/addons', 'super', 'Create an add-on.'],
      ['PUT', '/super/addons/{code}', 'super', 'Edit an add-on.'],
      ['GET', '/super/subscriptions', 'super', 'All subscriptions with effective status and monthly value.'],
      ['GET', '/super/subscriptions/{mid}', 'super', 'One subscription with payments, requests and entitlements.'],
      ['PATCH', '/super/subscriptions/{mid}', 'super', 'Edit plan, status, dates, overrides, custom price and add-ons.', { planCode: 'premium', status: 'active', featuresAdd: ['crm'], limitsOverride: { pos_terminals: 5 } }],
      ['POST', '/super/subscriptions/{mid}/payments', 'super', 'Record a payment and extend the paid period.', { method: 'bank_transfer', reference: 'TX-1001', months: 1 }],
      ['GET', '/super/payments', 'super', 'All recorded payments.'],
      ['GET', '/super/requests', 'super', 'Plan change requests from restaurants.'],
      ['PATCH', '/super/requests/{id}', 'super', 'Apply or decline a request.', { status: 'done', apply: true }],
      ['GET', '/super/leads', 'super', 'Demo leads.'],
      ['PATCH', '/super/leads/{id}', 'super', 'Update a lead status.', { status: 'contacted' }],
      ['GET', '/super/stats', 'super', 'MRR, ARR, plans, statuses and revenue by month.'],
    ],
  },
  catalog: {
    title: 'Catalog',
    description: 'Menu, categories, dishes, options (modifiers), promotions, image uploads, stock and the guest menu appearance.',
    routes: [
      ['GET', '/public/menu/{slug}', 'public', 'Guest QR menu of a restaurant (published, active subscription). Includes options, promotions and whether QR ordering is on.'],
      ['GET', '/uploads/{merchantId}/{file}', 'public', 'Uploaded image files.'],
      ['GET', '/menu', 'any', 'Menu for selling screens (?channel=POS|KIOSK). Kiosk devices get kiosk promotions.'],
      ['GET', '/restaurant', 'any', 'Restaurant profile and menu appearance.'],
      ['PUT', '/restaurant', 'admin', 'Update menu appearance (MenuLister settings: theme, layout, colours, images).', { menuTheme: 'AURORA', accentColor: '#f97316', dishLayout: 'GRID' }],
      ['GET', '/admin/menu', 'admin', 'Full menu tree including hidden items.'],
      ['POST', '/categories', 'admin', 'Add a category.', { name: 'Roti Canai', emoji: '🫓' }],
      ['PUT', '/categories/{id}', 'admin', 'Update a category.'],
      ['DELETE', '/categories/{id}', 'admin', 'Delete a category (?deleteItems=1 also deletes its dishes).'],
      ['POST', '/categories/reorder', 'admin', 'Set category order.', { ids: ['…'] }],
      ['POST', '/items', 'admin', 'Add a dish.', { categoryId: '…', name: 'Roti Canai', price: 1.9, channels: ['POS', 'QR', 'KIOSK'], station: 'kitchen', modifierGroupIds: [] }],
      ['PUT', '/items/{id}', 'admin', 'Update a dish.'],
      ['DELETE', '/items/{id}', 'admin', 'Delete a dish.'],
      ['POST', '/items/reorder', 'admin', 'Set dish order.', { ids: ['…'] }],
      ['PATCH', '/items/{id}/availability', 'pos', 'Mark a dish sold out / available (POS and kitchen staff can do this).', { isAvailable: false }],
      ['PATCH', '/items/{id}/stock', 'admin', 'Adjust (+/-) or set stock.', { adjust: 20 }],
      ['GET', '/inventory', 'admin', 'Stock list (Inventory add-on).'],
      ['GET', '/modifier-groups', 'admin', 'Option groups (spice level, add-ons…).'],
      ['POST', '/modifier-groups', 'admin', 'Create an option group with its choices.', { name: 'Spice level', minSelect: 0, maxSelect: 1, modifiers: [{ name: 'Mild', priceDelta: 0 }, { name: 'Extra hot', priceDelta: 0 }] }],
      ['PUT', '/modifier-groups/{id}', 'admin', 'Update an option group.'],
      ['DELETE', '/modifier-groups/{id}', 'admin', 'Delete an option group.'],
      ['GET', '/promotions', 'admin', 'Promotions.'],
      ['POST', '/promotions', 'admin', 'Create a promotion (QR menu, kiosk and customer display switches).', { title: 'Teh Tarik Tuesday', discountLabel: 'FREE TEH', emoji: '🫖', showOnMenu: true, showOnKiosk: true, showOnDisplay: true }],
      ['PUT', '/promotions/{id}', 'admin', 'Update a promotion.'],
      ['DELETE', '/promotions/{id}', 'admin', 'Delete a promotion.'],
      ['POST', '/uploads', 'admin', 'Upload an image (multipart field "file", JPG/PNG/WebP/AVIF/GIF up to 8 MB). Returns its URL.'],
    ],
  },
  orders: {
    title: 'Orders',
    description: 'Settings, tables and QR codes, orders from every channel, bills (tabs), payments and invoices, kitchen & order displays, shifts, cash drawer, reports, customers and loyalty.',
    routes: [
      ['GET', '/settings', 'any', 'Restaurant settings (tax, payments, receipt, printer, POS layout, appearance, QR/kiosk options).'],
      ['PUT', '/settings', 'admin', 'Update settings (any subset).', { taxRate: 6, taxLabel: 'SST', serviceChargeRate: 0, cashRounding: true, appearance: { admin: { style: 'aurora', mode: 'dark', accent: '#a855f7' }, pos: { style: 'classic', mode: 'dark', accent: '#f97316' } } }],
      ['GET', '/tables', 'any', 'Tables with open bill totals and QR links.'],
      ['POST', '/tables', 'admin', 'Add a table.', { name: 'T11', area: 'Main hall', seats: 4 }],
      ['POST', '/tables/bulk', 'admin', 'Add tables T1…Tn.', { prefix: 'T', from: 1, to: 10, area: 'Main hall', seats: 4 }],
      ['PUT', '/tables/{id}', 'admin', 'Update a table (name, area, seats, RFID card, floor plan place).'],
      ['POST', '/tables/{id}/new-qr', 'admin', 'Issue a new QR token (old printed code stops working).'],
      ['DELETE', '/tables/{id}', 'admin', 'Delete a table without an open bill.'],
      ['GET', '/tables/rfid/{uid}', 'pos', 'Find the table linked to an RFID card.'],
      ['POST', '/tables/layout', 'admin', 'Floor plan: save the place (percent of the 3:2 area floor), size and shape of many tables.', { tables: [{ id: '…', planX: 10, planY: 20, planW: 9, planH: 13, shape: 'round' }] }],
      ['GET', '/cards', 'any', 'RFID tab cards with their open bill (if any).'],
      ['POST', '/cards', 'admin', 'Register an RFID tab card.', { uid: '04A31B2C', label: 'Card 12', color: '#3b82f6' }],
      ['PUT', '/cards/{id}', 'admin', 'Rename, recolour, replace the number of, or turn off a card.'],
      ['DELETE', '/cards/{id}', 'admin', 'Remove a card without an open bill.'],
      ['POST', '/cards/tap', 'pos', 'A card tapped on the POS: { kind: "table", table } for a table key card, or { kind: "card", card, billId } for a tab card (billId null = start a new order; send it with cardId on POST /orders).', { uid: '04A31B2C' }],
      ['GET', '/public/tables/{token}', 'public', 'Guest: table, restaurant and ordering options for a scanned QR code.'],
      ['POST', '/public/tables/{token}/orders', 'public', 'Guest places a QR order (needs qr_ordering). Returns the order number and tracking token.', { lines: [{ itemId: '…', qty: 2, modifierIds: [] }], customerName: 'Siti', customerPhone: '0123456789', note: 'Extra kuah', type: 'dine_in' }],
      ['GET', '/public/orders/{token}', 'public', 'Guest order tracking (status, items, paid).'],
      ['POST', '/public/tables/{token}/call', 'public', 'Guest calls a waiter or asks for the bill.', { reason: 'bill' }],
      ['POST', '/public/orders/{token}/feedback', 'public', 'Guest rates the meal.', { rating: 5, comment: 'Sedap!' }],
      ['GET', '/pos/bootstrap', 'any', 'Everything a POS needs: settings, open bills, waiting orders, entitlements, shift.'],
      ['POST', '/orders', 'pos', 'New POS / mobile POS order (sent to the kitchen). Dine-in needs tableId, billId or cardId (RFID tab card: joins or opens the card bill).', { type: 'dine_in', tableId: '…', lines: [{ itemId: '…', qty: 1 }, { custom: true, name: 'Open food', price: 5, qty: 1 }] }],
      ['POST', '/pos/sale', 'cashier', 'Order and pay in one step (counter takeaway).', { type: 'takeaway', lines: [{ itemId: '…', qty: 2 }], paymentMethod: 'cash', paid: 10 }],
      ['GET', '/orders', 'any', 'Orders (?status=pending,accepted or ?scope=today, ?channel=QR).'],
      ['GET', '/orders/history', 'admin', 'Order history by date range.'],
      ['GET', '/orders/{id}', 'any', 'One order with items.'],
      ['POST', '/orders/{id}/accept', 'pos', 'Accept a waiting QR / kiosk order: takes stock and joins the table bill.'],
      ['POST', '/orders/{id}/reject', 'pos', 'Reject a waiting order.', { reason: 'Kitchen closed' }],
      ['POST', '/orders/{id}/status', 'kitchen', 'Kitchen status: preparing, ready, served, completed, cancelled.', { status: 'ready' }],
      ['POST', '/orders/{id}/move', 'pos', 'Move an order to another table.', { tableId: '…' }],
      ['PATCH', '/order-items/{id}', 'pos', 'Change quantity of a line (0 voids it; stock is returned).', { qty: 0, reason: 'Customer changed mind' }],
      ['POST', '/order-items/{id}/done', 'kitchen', 'KDS: tick an item done (all done → order ready).', { done: true }],
      ['POST', '/order-items/{id}/kds', 'kitchen', 'KDS: start cooking an item, mark it done, or reset it. Each step is timed and signed.', { action: 'start' }],
      ['POST', '/order-items/kds-batch', 'kitchen', 'KDS "All day" panel: start or finish the same dish across several tickets at once (items already out of the kitchen are skipped).', { ids: ['…'], action: 'done' }],
      ['POST', '/orders/{id}/kds-start', 'kitchen', 'KDS "Start all": start every waiting item of the order, optionally only one station.', { station: 'kitchen' }],
      ['GET', '/bills', 'any', 'Open bills of the outlet (?status=closed for history).'],
      ['GET', '/bills/{id}', 'any', 'Bill with orders, items and subtotal.'],
      ['POST', '/bills', 'pos', 'Seat guests at a table (open a bill).', { tableId: '…', guests: 4 }],
      ['PATCH', '/bills/{id}', 'pos', 'Guests, note, move to another table, attach a customer.', { guests: 3 }],
      ['POST', '/bills/{id}/orders', 'pos', 'Add a round to a bill.', { lines: [{ itemId: '…', qty: 1 }] }],
      ['POST', '/bills/{id}/checkout', 'cashier', 'Pay a bill. Computes service charge, tax and 5-sen cash rounding; writes the invoice.', { paymentMethod: 'cash', paid: 50, discount: 0, version: 3, customerPhone: '0123456789' }],
      ['POST', '/bills/{id}/merge', 'pos', 'Merge another bill into this one.', { fromBillId: '…' }],
      ['POST', '/bills/{id}/split', 'pos', 'Split chosen quantities to a new bill.', { items: [{ orderItemId: '…', qty: 1 }] }],
      ['POST', '/bills/{id}/cancel', 'pos', 'Cancel a bill (managers can cancel bills with orders).', { reason: 'Walked out' }],
      ['POST', '/kiosk/orders', 'kiosk', 'Kiosk order (needs the kiosk feature).', { type: 'takeaway', customerName: 'Ali', lines: [{ itemId: '…', qty: 1 }] }],
      ['GET', '/kds', 'kitchen', 'Kitchen tickets (?station=kitchen|bar|grill|dessert|all).'],
      ['GET', '/ods', 'kitchen', 'Order display: preparing and ready numbers.'],
      ['GET', '/invoices', 'any', 'Invoices (?from&to&q&status). Staff and devices see the last 24 hours.'],
      ['GET', '/invoices/{id}', 'any', 'Invoice with store details for printing.'],
      ['POST', '/invoices/{id}/void', 'admin', 'Void an invoice with a reason.', { reason: 'Wrong table' }],
      ['POST', '/drawer/open', 'cashier', 'Log a cash drawer open.', { reason: 'no_sale', note: 'Change for a customer' }],
      ['GET', '/drawer', 'admin', 'Cash drawer log.'],
      ['GET', '/shifts', 'admin', 'Shift history with cash counts.'],
      ['POST', '/shifts/open', 'cashier', 'Open a shift with a cash float.', { openingCash: 200 }],
      ['POST', '/shifts/{id}/close', 'cashier', 'Close a shift with the counted cash; returns the difference.', { countedCash: 845.5, notes: '' }],
      ['GET', '/dashboard', 'admin', 'Today: sales, hourly, top dishes, live order counts, latest orders.'],
      ['GET', '/reports/summary', 'admin', 'Sales report (?from&to&tz&outletId).'],
      ['GET', '/reports/branches', 'admin', 'Sales by outlet.'],
      ['GET', '/reports/advanced', 'admin', 'Channels, staff, speed (Premium).'],
      ['GET', '/reports/kitchen', 'admin', 'Kitchen times: waiting and cooking time per station and per dish, and each order’s timeline (?from&to&outletId; needs the kitchen display).'],
      ['GET', '/reports/export', 'admin', 'Download ?type=invoices|items|daily&format=xlsx|csv (Excel needs accounting_export).'],
      ['GET', '/customers', 'admin', 'Customers and loyalty (Connect add-on).'],
      ['GET', '/customers/lookup', 'pos', 'Find a customer by ?phone= at the POS.'],
      ['PUT', '/customers/{id}', 'admin', 'Update a customer (name, notes, points).'],
      ['GET', '/feedback', 'admin', 'Guest feedback and average rating.'],
    ],
  },
  print: {
    title: 'Print & notify',
    description: 'Network ESC/POS printing (receipts, kitchen tickets, cash drawer) and the daily report email. Bluetooth / USB printing happens in the browser.',
    routes: [
      ['POST', '/test', 'admin', 'Print a test page on the network printer.', { target: 'receipt', host: '192.168.1.100', port: 9100 }],
      ['POST', '/invoices/{id}', 'pos', 'Print (or ?reprint=1) a receipt on the network printer.'],
      ['POST', '/orders/{id}/kitchen', 'pos', 'Print a kitchen ticket on the network kitchen printer.'],
      ['GET', '/jobs', 'admin', 'Recent print jobs and errors.'],
      ['GET', '/mail', 'admin', 'Daily report email settings.'],
      ['PUT', '/mail', 'admin', 'Save daily report email settings.', { enabled: true, recipients: ['owner@example.com'], sendTime: '22:00' }],
      ['POST', '/mail/test', 'admin', 'Send today’s report now.'],
    ],
  },
  backup: {
    title: 'Backups',
    description: 'Daily backups of the whole platform and of each restaurant, kept on the server and copied to Google Drive, and restoring them. File names look like `platform-2026-12-02-030000.tar.gz` and `<restaurant>-2026-12-02-030000.json.gz`.',
    routes: [
      ['GET', '/restaurant', 'owner', 'This restaurant’s backups (on the server and in Google Drive) and the daily schedule.'],
      ['POST', '/restaurant/run', 'owner', 'Back up this restaurant now.'],
      ['GET', '/restaurant/files/{name}', 'owner', 'Download a backup (.json.gz).'],
      ['POST', '/restaurant/files/{name}/restore', 'owner', 'Replace this restaurant’s data and images with the backup (one transaction). A "before-restore" backup is made first. Billing is not touched.'],
      ['GET', '/super', 'super', 'Daily backup settings, Google Drive status and the whole-platform backups.'],
      ['PUT', '/super/settings', 'super', 'Daily backup on/off, time (server clock) and how many days to keep.', { enabled: true, time: '03:00', keepDays: 14 }],
      ['POST', '/super/run', 'super', 'Back up now: "all" = platform + every restaurant (like the daily run), "platform" = platform only.', { scope: 'all' }],
      ['GET', '/super/files/{name}', 'super', 'Download a platform backup (.tar.gz: pg_dump + images).'],
      ['POST', '/super/files/{name}/restore', 'super', 'Restore the whole platform (pg_restore --clean, images, then migrations). A "before-restore" backup is made first.', { confirm: 'RESTORE' }],
      ['DELETE', '/super/files/{name}', 'super', 'Delete a platform backup (here and in Google Drive).'],
      ['GET', '/super/restaurants/{mid}', 'super', 'One restaurant’s backups.'],
      ['POST', '/super/restaurants/{mid}/run', 'super', 'Back up one restaurant now.'],
      ['GET', '/super/restaurants/{mid}/files/{name}', 'super', 'Download a restaurant backup.'],
      ['POST', '/super/restaurants/{mid}/files/{name}/restore', 'super', 'Restore one restaurant (same as the owner’s restore).'],
      ['DELETE', '/super/restaurants/{mid}/files/{name}', 'super', 'Delete a restaurant backup (here and in Google Drive).'],
      ['POST', '/super/drive/connect', 'super', 'Start "Connect Google Drive": returns the Google sign-in URL.', { returnTo: 'http://localhost:3100/super/backups' }],
      ['GET', '/drive/callback', 'public', 'Google redirects here after sign-in (signed state; not called directly).'],
      ['POST', '/super/drive/disconnect', 'super', 'Disconnect Google Drive (revokes the access).'],
    ],
  },
}

const paths: Record<string, Record<string, unknown>> = {}
const tags = Object.entries(SERVICES).map(([, s]) => ({ name: s.title, description: s.description }))

for (const [svc, def] of Object.entries(SERVICES)) {
  for (const [method, p, auth, summary, body] of def.routes) {
    const full = `/api/${svc}${p}`
    const params = [...p.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: 'path', required: true, schema: { type: 'string' } }))
    const op: Record<string, unknown> = {
      tags: [def.title],
      summary,
      description: `**Who can call:** ${AUTH_TEXT[auth]}`,
      operationId: `${svc}_${method.toLowerCase()}_${p.replace(/[{}]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '')}`,
      ...(params.length && { parameters: params }),
      ...(auth !== 'public' && { security: [{ bearer: [] }] }),
      ...(body !== undefined && { requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' }, example: body } } } }),
      responses: {
        200: { description: 'OK', content: { 'application/json': { schema: { type: 'object' } } } },
        ...(method === 'POST' && { 201: { description: 'Created' } }),
        400: { $ref: '#/components/responses/Error' },
        401: { $ref: '#/components/responses/Error' },
        402: { description: 'The restaurant’s plan does not include this feature or limit (code "plan_required").', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        403: { $ref: '#/components/responses/Error' },
        404: { $ref: '#/components/responses/Error' },
        409: { $ref: '#/components/responses/Error' },
      },
    }
    paths[full] ??= {}
    paths[full][method.toLowerCase()] = op
  }
}
paths['/api/health'] = { get: { tags: ['Server'], summary: 'Health of the server and every module (one database check per schema).', responses: { 200: { description: 'OK' } } } }

const spec = {
  openapi: '3.1.0',
  info: {
    title: 'Smart POS Cloud API',
    version: '1.0.0',
    description: [
      'Everything is served by one API server (default port 8080). Each module is mounted under `/api/<module>`.',
      '',
      '**Authentication:** send `Authorization: Bearer <JWT>`. Tokens come from:',
      '- `POST /api/identity/auth/login`: owners, managers, super admins (email + password)',
      '- `POST /api/identity/devices/pair`: a paired screen (POS, kiosk, KDS, ODS, customer display)',
      '- `POST /api/identity/auth/pin` with a device token: a staff member on that device',
      '- `POST /api/identity/super/merchants/{id}/impersonate`: a super admin support session',
      '',
      '**Errors** are `{ "error": "message", "code": "…" }`. Code `plan_required` (HTTP 402) means the restaurant must upgrade.',
      '',
      '**Real-time:** socket.io at `ws://<host>:8080/socket.io` (see the manual, chapter "Real-time events").',
    ].join('\n'),
  },
  // "This server" first, so "Try it out" in /api/docs calls the server you opened the docs on (any port or host name).
  servers: [{ url: '/', description: 'This server' }, { url: 'http://localhost:8080', description: 'This computer' }, { url: 'http://{host}:8080', description: 'Restaurant server on the LAN', variables: { host: { default: '192.168.1.20' } } }],
  tags: [...tags, { name: 'Server', description: 'Server and module health' }],
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: { Error: { type: 'object', properties: { error: { type: 'string' }, code: { type: 'string' }, details: {} } } },
    responses: { Error: { description: 'Error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } } },
  },
  paths,
}

fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true })
fs.writeFileSync(path.join(ROOT, 'docs/openapi.json'), JSON.stringify(spec, null, 2))
const count = Object.values(paths).reduce((n, m) => n + Object.keys(m).length, 0)
console.log(`✓ docs/openapi.json written (${count} operations)`)

// Routes in the server code that are not listed above (so the docs do not fall behind).
const missing: string[] = []
for (const svc of Object.keys(SERVICES)) {
  // Modules live in src/modules/<name>; platform services such as backups in src/platform/<name>.
  const dir = ['modules', 'platform'].map((d) => path.join(ROOT, 'apps/server/src', d, svc)).find((d) => fs.existsSync(d))
  if (!dir) continue
  for (const file of fs.readdirSync(dir, { recursive: true }) as string[]) {
    if (!file.endsWith('.ts')) continue
    const src: string = fs.readFileSync(path.join(dir, file), 'utf8')
    for (const [, method, route] of src.matchAll(/\bapp\.(get|post|put|patch|delete)\(\s*['`]([^'`]+)['`]/g) as IterableIterator<RegExpMatchArray>) {
      const full = `/api/${svc}${route.replace(/:(\w+)/g, '{$1}')}`
      if (!paths[full]?.[method]) missing.push(`${method.toUpperCase()} ${full}  (${path.join(svc, file)})`)
    }
  }
}
if (missing.length) {
  console.warn(`⚠ ${missing.length} route(s) in the code are not documented. Add them to scripts/openapi.ts:\n  ${missing.join('\n  ')}`)
  if (process.argv.includes('--check')) process.exit(1)
}
