/** Print module URLs: network printers and the daily report email. */
export const printEndpoints = {
  test: '/print/test',
  printInvoice: (invoiceId: string, reprint = false) => `/print/invoices/${invoiceId}${reprint ? '?reprint=1' : ''}`,
  mail: '/print/mail',
  testMail: '/print/mail/test',
}
