/** Orders module URLs: settings, tables, orders, bills, kitchen, invoices, cash, reports, customers and guest ordering. */
const q = encodeURIComponent

export const ordersEndpoints = {
  settings: '/orders/settings',
  dashboard: '/orders/dashboard',
  posBootstrap: '/orders/pos/bootstrap',
  posSale: '/orders/pos/sale',

  tables: '/orders/tables',
  table: (id: string) => `/orders/tables/${id}`,
  bulkTables: '/orders/tables/bulk',
  newTableQr: (id: string) => `/orders/tables/${id}/new-qr`,
  /** Floor plan: save the place, size and shape of many tables. */
  tablesLayout: '/orders/tables/layout',

  /** RFID tab cards (register in the portal; tap on the POS). */
  cards: '/orders/cards',
  card: (id: string) => `/orders/cards/${id}`,
  cardTap: '/orders/cards/tap',

  orders: '/orders/orders',
  todaysOrders: '/orders/orders?scope=today',
  orderAction: (id: string, action: 'accept' | 'reject' | 'status' | 'kds-start' | 'move') => `/orders/orders/${id}/${action}`,
  orderItem: (id: string) => `/orders/order-items/${id}`,
  kitchenItem: (id: string) => `/orders/order-items/${id}/kds`,
  kitchenBatch: '/orders/order-items/kds-batch',

  bill: (id: string) => `/orders/bills/${id}`,
  billAction: (id: string, action: 'orders' | 'checkout' | 'merge' | 'split' | 'cancel') => `/orders/bills/${id}/${action}`,

  kiosk: '/orders/kiosk/orders',
  kds: (station: string) => `/orders/kds?station=${q(station)}`,
  ods: '/orders/ods',

  invoices: (from: Date, search = '') => `/orders/invoices?from=${q(from.toISOString())}&q=${q(search)}`,
  invoice: (id: string) => `/orders/invoices/${id}`,
  voidInvoice: (id: string) => `/orders/invoices/${id}/void`,

  drawer: '/orders/drawer',
  openDrawer: '/orders/drawer/open',
  shifts: '/orders/shifts',
  openShift: '/orders/shifts/open',
  closeShift: (id: string) => `/orders/shifts/${id}/close`,

  /** `query` is a ready query string such as "from=…&to=…&outletId=…". */
  reportSummary: (query: string) => `/orders/reports/summary?${query}`,
  reportAdvanced: (query: string) => `/orders/reports/advanced?${query}`,
  reportKitchen: (query: string) => `/orders/reports/kitchen?${query}`,
  reportBranches: (query = '') => (query ? `/orders/reports/branches?${query}` : '/orders/reports/branches'),
  reportExport: (type: string, format: string, query: string) => `/orders/reports/export?type=${type}&format=${format}&${query}`,

  customers: (search = '') => `/orders/customers?q=${q(search)}`,
  feedback: '/orders/feedback',

  publicTable: (token: string) => `/orders/public/tables/${q(token)}`,
  /** Guest places an order from a table QR. */
  publicTableOrders: (token: string) => `/orders/public/tables/${q(token)}/orders`,
  /** Guest calls a waiter or asks for the bill. */
  publicTableCall: (token: string) => `/orders/public/tables/${q(token)}/call`,
  /** Guest order tracking page. */
  publicOrder: (token: string) => `/orders/public/orders/${q(token)}`,
  publicOrderFeedback: (token: string) => `/orders/public/orders/${q(token)}/feedback`,
}
