/** Backup URLs (/api/backup): daily backups on the server and in Google Drive, and restoring them. */
const file = (name: string) => encodeURIComponent(name)

export const backupEndpoints = {
  /* Restaurant portal (owner): this restaurant's backups. */
  restaurant: '/backup/restaurant',
  restaurantRun: '/backup/restaurant/run',
  restaurantFile: (name: string) => `/backup/restaurant/files/${file(name)}`,
  restaurantRestore: (name: string) => `/backup/restaurant/files/${file(name)}/restore`,

  /* Super admin: the whole platform, settings, Google Drive and any restaurant. */
  super: '/backup/super',
  superSettings: '/backup/super/settings',
  superRun: '/backup/super/run',
  superFile: (name: string) => `/backup/super/files/${file(name)}`,
  superRestore: (name: string) => `/backup/super/files/${file(name)}/restore`,
  superRestaurant: (mid: string) => `/backup/super/restaurants/${mid}`,
  superRestaurantRun: (mid: string) => `/backup/super/restaurants/${mid}/run`,
  superRestaurantFile: (mid: string, name: string) => `/backup/super/restaurants/${mid}/files/${file(name)}`,
  superRestaurantRestore: (mid: string, name: string) => `/backup/super/restaurants/${mid}/files/${file(name)}/restore`,
  driveConnect: '/backup/super/drive/connect',
  driveDisconnect: '/backup/super/drive/disconnect',
}

export type BackupEntry = {
  name: string
  kind: 'platform' | 'restaurant'
  merchantId: string | null
  restaurant: string | null
  createdAt: string
  size: number
  trigger: 'daily' | 'manual' | 'before-restore'
  driveFileId: string | null
  driveError: string | null
  local: boolean
  inDrive: boolean
}
