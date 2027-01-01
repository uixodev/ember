/**
 * Fire colours you can pick for each area. Solid colours only: reds, oranges and golds, greens, blues, and also
 * pinks, purples and black.
 * Each palette colours the flames, the coals, the glow on the ground and the sparks.
 */
export type PaletteId =
  | 'classic' | 'lava' | 'crimson' | 'amber' | 'gold' | 'lime' | 'green' | 'mint' | 'teal' | 'aurora' | 'sky' | 'blue' | 'sapphire' | 'ice' | 'star'
  | 'rose' | 'pink' | 'magenta' | 'orchid' | 'purple' | 'violet' | 'lavender' | 'black' | 'obsidian' | 'mahogany'
  | 'copper' | 'ember' | 'citrus' | 'forest' | 'emerald' | 'jade' | 'cyan' | 'turquoise' | 'arctic' | 'cobalt' | 'midnight' | 'silver';

export interface Palette {
  id: PaletteId;
  name: string;
  /** The round swatch in the picker. */
  swatch: string;
  /** Flame colour from the base up to the tip. */
  ramp: [string, string, string, string, string];
  coal: number;
  /** Glow on the ground: centre, middle, edge. */
  pool: [string, string, string];
  sparks: [string, string, string];
}

export const PALETTES: Record<PaletteId, Palette> = {
  classic: { id: 'classic', name: 'Classic', swatch: '#FF9A2E', ramp: ['#FFF1B0', '#FFD25A', '#FF9A2E', '#E8553A', '#D2402F'], coal: 0xff7a2e, pool: ['#B4483A', '#8A3A2A', '#4A2420'], sparks: ['#FFD25A', '#FF9A2E', '#FFFBE0'] },
  lava: { id: 'lava', name: 'Lava', swatch: '#E8451E', ramp: ['#FFE0A0', '#FF9A2E', '#E8451E', '#B0261A', '#5A1414'], coal: 0xff4a1e, pool: ['#8A2A1C', '#5A2018', '#34161A'], sparks: ['#FF9A2E', '#E8451E', '#FFE0A0'] },
  crimson: { id: 'crimson', name: 'Crimson', swatch: '#C0302A', ramp: ['#FFD0A8', '#FF8A5E', '#E8553A', '#C0302A', '#8A1E24'], coal: 0xe8402e, pool: ['#A8302A', '#7A2824', '#43201F'], sparks: ['#FF8A5E', '#E8553A', '#FFD0A8'] },
  amber: { id: 'amber', name: 'Amber', swatch: '#B5760F', ramp: ['#F4EADB', '#DABA87', '#B5760F', '#88580B', '#644108'], coal: 0xb5760f, pool: ['#704909', '#513507', '#332104'], sparks: ['#DABA87', '#B5760F', '#F0E4CF'] },
  gold: { id: 'gold', name: 'Gold', swatch: '#FFD84D', ramp: ['#FFFBE0', '#FFF0A0', '#FFD84D', '#F2B21E', '#D98E1A'], coal: 0xf2b53a, pool: ['#B58A2E', '#7A5A24', '#4A3A22'], sparks: ['#FFE98A', '#FFD84D', '#FFFFFF'] },
  lime: { id: 'lime', name: 'Lime', swatch: '#9BEF2F', ramp: ['#F8FFD8', '#D8FF6A', '#9BEF2F', '#5FC22B', '#3A8A22'], coal: 0x9bef2f, pool: ['#5E9A2A', '#3F6B26', '#2C4A2E'], sparks: ['#D8FF6A', '#9BEF2F', '#FFFFFF'] },
  green: { id: 'green', name: 'Green', swatch: '#3FC56B', ramp: ['#EFFFD0', '#B8F070', '#5FD35F', '#2FA84F', '#1E7A3F'], coal: 0x4fd35a, pool: ['#2F8A4A', '#245F3A', '#1F3A38'], sparks: ['#B8F070', '#5FD35F', '#FFFFFF'] },
  mint: { id: 'mint', name: 'Mint', swatch: '#B9F6D8', ramp: ['#F4FEF9', '#DCFAEC', '#B9F6D8', '#8BB8A2', '#668777'], coal: 0xb9f6d8, pool: ['#739986', '#536F61', '#34453C'], sparks: ['#DCFAEC', '#B9F6D8', '#F1FDF7'] },
  teal: { id: 'teal', name: 'Teal', swatch: '#0E7C7B', ramp: ['#DBEBEB', '#86BEBD', '#0E7C7B', '#0A5D5C', '#084444'], coal: 0x0e7c7b, pool: ['#094D4C', '#063837', '#042322'], sparks: ['#86BEBD', '#0E7C7B', '#CFE5E5'] },
  aurora: { id: 'aurora', name: 'Aurora', swatch: '#45D9A0', ramp: ['#E3F9F1', '#A2ECD0', '#45D9A0', '#34A378', '#267758'], coal: 0x45d9a0, pool: ['#2B8763', '#1F6248', '#133D2D'], sparks: ['#A2ECD0', '#45D9A0', '#DAF7EC'] },
  sky: { id: 'sky', name: 'Sky', swatch: '#6FD2FF', ramp: ['#F2FCFF', '#BDEBFF', '#6FD2FF', '#2FA8E8', '#1D78C0'], coal: 0x6fd2ff, pool: ['#2F8CC0', '#25649A', '#26407A'], sparks: ['#BDEBFF', '#6FD2FF', '#FFFFFF'] },
  blue: { id: 'blue', name: 'Blue', swatch: '#4F8EF7', ramp: ['#EAF4FF', '#A9D4FF', '#4F8EF7', '#2C5BC4', '#22409A'], coal: 0x4f8ef7, pool: ['#3F63C8', '#2C4A9E', '#25306E'], sparks: ['#A9D4FF', '#4F8EF7', '#FFFFFF'] },
  sapphire: { id: 'sapphire', name: 'Sapphire', swatch: '#2A45B8', ramp: ['#CFE0FF', '#7FA6FF', '#3F6BE8', '#2A45B8', '#1C2C80'], coal: 0x3f6be8, pool: ['#2A45B8', '#1F3394', '#1F2564'], sparks: ['#7FA6FF', '#3F6BE8', '#FFFFFF'] },
  ice: { id: 'ice', name: 'Ice', swatch: '#C4DBFF', ramp: ['#F6FAFF', '#E2EDFF', '#C4DBFF', '#93A4BF', '#6C788C'], coal: 0xc4dbff, pool: ['#7A889E', '#586373', '#373D47'], sparks: ['#E2EDFF', '#C4DBFF', '#F3F8FF'] },
  star: { id: 'star', name: 'White-hot', swatch: '#FFFFFF', ramp: ['#FFFFFF', '#FFFFFF', '#FFF8E0', '#FFE9A8', '#FFD27A'], coal: 0xffffff, pool: ['#9A8A7A', '#6E6460', '#463F52'], sparks: ['#FFFFFF', '#FFF8E0', '#FFE9A8'] },
  rose: { id: 'rose', name: 'Rose', swatch: '#FF8FB1', ramp: ['#FFF0F5', '#FFC2D6', '#FF8FB1', '#E5527F', '#B5305C'], coal: 0xff8fb1, pool: ['#B84B72', '#8A3A5C', '#4A2448'], sparks: ['#FFC2D6', '#FF8FB1', '#FFFFFF'] },
  pink: { id: 'pink', name: 'Pink', swatch: '#FF5FA8', ramp: ['#FFE6F2', '#FFA3CF', '#FF5FA8', '#D93A86', '#9E2262'], coal: 0xff5fa8, pool: ['#A93A78', '#7A2D62', '#432452'], sparks: ['#FFA3CF', '#FF5FA8', '#FFFFFF'] },
  magenta: { id: 'magenta', name: 'Magenta', swatch: '#E01FA8', ramp: ['#FFD9F3', '#FF7AD6', '#E01FA8', '#A8157F', '#6E0F55'], coal: 0xe01fa8, pool: ['#8F1F78', '#6A1B62', '#3A1A52'], sparks: ['#FF7AD6', '#E01FA8', '#FFFFFF'] },
  orchid: { id: 'orchid', name: 'Orchid', swatch: '#C86BE8', ramp: ['#F6E6FF', '#E2A8F7', '#C86BE8', '#9B3FC4', '#6A2894'], coal: 0xc86be8, pool: ['#7F3FA8', '#5E3490', '#35276E'], sparks: ['#E2A8F7', '#C86BE8', '#FFFFFF'] },
  purple: { id: 'purple', name: 'Purple', swatch: '#8E2CC9', ramp: ['#EEDFF7', '#C696E4', '#8E2CC9', '#6A2197', '#4E186F'], coal: 0x8e2cc9, pool: ['#581B7D', '#40145A', '#280C38'], sparks: ['#C696E4', '#8E2CC9', '#E8D5F4'] },
  violet: { id: 'violet', name: 'Violet', swatch: '#7A6CFF', ramp: ['#EBE9FF', '#BCB6FF', '#7A6CFF', '#5C51BF', '#433B8C'], coal: 0x7a6cff, pool: ['#4C439E', '#373173', '#221E47'], sparks: ['#BCB6FF', '#7A6CFF', '#E4E2FF'] },
  lavender: { id: 'lavender', name: 'Lavender', swatch: '#BDB0FF', ramp: ['#FFFFFF', '#EEE9FF', '#BDB0FF', '#8F7FE0', '#6256B8'], coal: 0xbdb0ff, pool: ['#7466C4', '#574DA0', '#35307A'], sparks: ['#FFFFFF', '#EEE9FF', '#BDB0FF'] },
  black: { id: 'black', name: 'Black', swatch: '#15151F', ramp: ['#B8B8CC', '#6A6A82', '#34344A', '#1A1A28', '#0A0A12'], coal: 0x8a8aa8, pool: ['#5A5A78', '#3A3A56', '#262644'], sparks: ['#D8D8E8', '#8A8AA8', '#FFFFFF'] },
  obsidian: { id: 'obsidian', name: 'Obsidian', swatch: '#2B1F4A', ramp: ['#E6D8FF', '#9D7FE0', '#4B3A8A', '#251B4A', '#0E0A22'], coal: 0x9d7fe0, pool: ['#5A3FA0', '#3E2F78', '#241C56'], sparks: ['#E6D8FF', '#9D7FE0', '#FFFFFF'] },
  mahogany: { id: 'mahogany', name: 'Mahogany', swatch: '#8A3B22', ramp: ['#FFD9B8', '#D98A5A', '#A8502C', '#7A3118', '#4A1C0E'], coal: 0xc8643a, pool: ['#7A3A22', '#5A2C1C', '#38201C'], sparks: ['#FFD9B8', '#D98A5A', '#FFF1E0'] },
  copper: { id: 'copper', name: 'Copper', swatch: '#C96A2E', ramp: ['#F7E9E0', '#E4B496', '#C96A2E', '#975022', '#6F3A19'], coal: 0xc96a2e, pool: ['#7D421D', '#5A3015', '#381E0D'], sparks: ['#E4B496', '#C96A2E', '#F4E1D5'] },
  ember: { id: 'ember', name: 'Ember', swatch: '#FF7F6B', ramp: ['#FFECE9', '#FFBFB5', '#FF7F6B', '#BF5F50', '#8C463B'], coal: 0xff7f6b, pool: ['#9E4F42', '#733930', '#47241E'], sparks: ['#FFBFB5', '#FF7F6B', '#FFE5E1'] },
  citrus: { id: 'citrus', name: 'Citrus', swatch: '#E4F03C', ramp: ['#FBFDE2', '#F2F89E', '#E4F03C', '#ABB42D', '#7D8421'], coal: 0xe4f03c, pool: ['#8D9525', '#676C1B', '#404311'], sparks: ['#F2F89E', '#E4F03C', '#FAFCD8'] },
  forest: { id: 'forest', name: 'Forest', swatch: '#1A5E2E', ramp: ['#DDE7E0', '#8CAE96', '#1A5E2E', '#144622', '#0E3419'], coal: 0x1a5e2e, pool: ['#103A1D', '#0C2A15', '#071A0D'], sparks: ['#8CAE96', '#1A5E2E', '#D1DFD5'] },
  emerald: { id: 'emerald', name: 'Emerald', swatch: '#0C8F5B', ramp: ['#DBEEE6', '#86C7AD', '#0C8F5B', '#096B44', '#074F32'], coal: 0x0c8f5b, pool: ['#075938', '#054029', '#032819'], sparks: ['#86C7AD', '#0C8F5B', '#CEE9DE'] },
  jade: { id: 'jade', name: 'Jade', swatch: '#5BAE8A', ramp: ['#E6F3ED', '#ADD6C4', '#5BAE8A', '#448268', '#32604C'], coal: 0x5bae8a, pool: ['#386C56', '#294E3E', '#193127'], sparks: ['#ADD6C4', '#5BAE8A', '#DEEFE8'] },
  cyan: { id: 'cyan', name: 'Cyan', swatch: '#00A3C7', ramp: ['#D9F1F7', '#80D1E3', '#00A3C7', '#007A95', '#005A6D'], coal: 0x00a3c7, pool: ['#00657B', '#00495A', '#002E38'], sparks: ['#80D1E3', '#00A3C7', '#CCEDF4'] },
  turquoise: { id: 'turquoise', name: 'Turquoise', swatch: '#19E0D0', ramp: ['#DCFAF8', '#8CF0E8', '#19E0D0', '#13A89C', '#0E7B72'], coal: 0x19e0d0, pool: ['#108B81', '#0B655E', '#073F3A'], sparks: ['#8CF0E8', '#19E0D0', '#D1F9F6'] },
  arctic: { id: 'arctic', name: 'Arctic', swatch: '#9FEAF2', ramp: ['#F1FCFD', '#CFF4F8', '#9FEAF2', '#77B0B6', '#578185'], coal: 0x9feaf2, pool: ['#639196', '#48696D', '#2D4244'], sparks: ['#CFF4F8', '#9FEAF2', '#ECFBFC'] },
  cobalt: { id: 'cobalt', name: 'Cobalt', swatch: '#1F4DFF', ramp: ['#DDE4FF', '#8FA6FF', '#1F4DFF', '#173ABF', '#112A8C'], coal: 0x1f4dff, pool: ['#13309E', '#0E2373', '#091647'], sparks: ['#8FA6FF', '#1F4DFF', '#D2DBFF'] },
  midnight: { id: 'midnight', name: 'Midnight', swatch: '#0B3A8C', ramp: ['#DAE1EE', '#859CC6', '#0B3A8C', '#082C69', '#06204D'], coal: 0x0b3a8c, pool: ['#072457', '#051A3F', '#031027'], sparks: ['#859CC6', '#0B3A8C', '#CED8E8'] },
  silver: { id: 'silver', name: 'Silver', swatch: '#9AA3B2', ramp: ['#F0F1F3', '#CCD1D8', '#9AA3B2', '#747A86', '#555A62'], coal: 0x9aa3b2, pool: ['#5F656E', '#454950', '#2B2E32'], sparks: ['#CCD1D8', '#9AA3B2', '#EBEDF0'] },
};

/** The order in the picker: warm colours, pinks, purples, blues, greens, then the light and dark ones. */
export const PALETTE_IDS: PaletteId[] = [
  'classic', 'lava', 'ember', 'crimson', 'copper', 'mahogany', 'amber', 'citrus', 'gold',
  'rose', 'pink', 'magenta', 'orchid', 'purple', 'violet', 'lavender',
  'sapphire', 'midnight', 'cobalt', 'blue', 'sky', 'cyan', 'turquoise', 'teal', 'aurora',
  'forest', 'green', 'emerald', 'jade', 'mint', 'lime',
  'arctic', 'ice', 'silver', 'star', 'black', 'obsidian',
];
