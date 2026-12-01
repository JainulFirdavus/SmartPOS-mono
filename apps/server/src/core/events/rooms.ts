/* Room name helpers so every module builds them the same way. */
export const rooms = {
  merchant: (mid: string) => `m:${mid}`,
  outlet: (oid: string) => `o:${oid}`,
  track: (token: string) => `track:${token}`,
  menu: (slug: string) => `menu:${slug}`,
  superAdmin: () => 'super',
}
