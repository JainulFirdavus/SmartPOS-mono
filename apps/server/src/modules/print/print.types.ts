

/** The printer and receipt fields of a restaurant's settings that printing and emails use. */
export type Printer = { mode: string; width: number; host: string; port: number; openDrawerOnCash: boolean; drawerPin: number; autoPrint: boolean; kitchenMode: string; kitchenHost: string; kitchenPort: number }
export type PrintSettings = { storeName: string; address: string; phone: string; taxLabel: string; taxNumber: string; receiptFooter: string; currency: string; timezone: string; printer: Printer }
