import { BarChart3, ChefHat, LayoutGrid, QrCode, ShieldCheck, Smartphone, Tablet, Users } from 'lucide-react'

export const FEATURES = [
  { icon: LayoutGrid, title: 'Point of Sale', text: 'Fast touch POS with table map, open bills, split & merge, discounts, cash rounding and receipts.' },
  { icon: QrCode, title: 'QR table ordering', text: 'Guests scan, browse a beautiful menu and order. Orders pop up on the POS with a sound.' },
  { icon: Tablet, title: 'Self-ordering kiosk', text: 'A bright kiosk that takes orders and prints queue numbers while your team cooks.' },
  { icon: ChefHat, title: 'Kitchen display', text: 'Tickets by station with timers. Bump to ready and the guest’s phone updates instantly.' },
  { icon: Smartphone, title: 'Mobile POS & printing', text: 'Take orders at the table from a phone and print to a Bluetooth printer on the spot.' },
  { icon: BarChart3, title: 'Reports & exports', text: 'Daily sales, top dishes, hourly trends, staff and channels — export to Excel for accounting.' },
  { icon: Users, title: 'Staff & roles', text: 'Owners, managers, cashiers, waiters and kitchen, each with a PIN and the right access.' },
  { icon: ShieldCheck, title: 'Audit trail', text: 'Voids, discounts, drawer opens and logins are recorded with who and when.' },
]
