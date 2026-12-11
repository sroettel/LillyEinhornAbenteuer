export const TRAIL_STYLES = [
  { id: 'rainbow', label: 'Regenbogen', colors: [0xf05d92, 0xf28b36, 0xffd45c, 0x4ec978, 0x45bfd0, 0x8c63bd] },
  { id: 'candy', label: 'Zuckerstreifen', colors: [0xd52b79, 0xffecf6, 0xff78b4, 0xffecf6, 0xff78b4, 0xd52b79] },
  { id: 'starlight', label: 'Sternenfunkeln', colors: [0x49318b, 0x788be4, 0x9eeaff, 0xffe185, 0x788be4, 0x49318b] },
] as const

export type TrailStyle = typeof TRAIL_STYLES[number]['id']
