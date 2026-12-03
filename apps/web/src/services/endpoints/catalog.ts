/** Catalog module URLs: the menu, dishes, options, promotions, images and the public guest menu. */
export const catalogEndpoints = {
  restaurant: '/catalog/restaurant',
  adminMenu: '/catalog/admin/menu',
  /** Menu for a selling screen; the channel defaults to the screen's own (POS, or KIOSK on a kiosk). */
  sellingMenu: (channel?: 'POS' | 'KIOSK') => (channel ? `/catalog/menu?channel=${channel}` : '/catalog/menu'),
  publicMenu: (slug: string) => `/catalog/public/menu/${encodeURIComponent(slug)}`,
  categories: '/catalog/categories',
  category: (id: string) => `/catalog/categories/${id}`,
  reorderCategories: '/catalog/categories/reorder',
  items: '/catalog/items',
  item: (id: string) => `/catalog/items/${id}`,
  /** Dish order inside one category: the ids in the new order. */
  reorderItems: '/catalog/items/reorder',
  itemStock: (id: string) => `/catalog/items/${id}/stock`,
  inventory: '/catalog/inventory',
  modifierGroups: '/catalog/modifier-groups',
  modifierGroup: (id: string) => `/catalog/modifier-groups/${id}`,
  promotions: '/catalog/promotions',
  promotion: (id: string) => `/catalog/promotions/${id}`,
  uploads: '/catalog/uploads',
}
