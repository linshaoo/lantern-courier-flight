// Lantern Courier — shared constants for the dawn archipelago sortie.
export const W = 1280, H = 720;
export const WORLD = {
  seaLevel: 0,
  runway: { x: 0, z: 0, heading: 0, length: 900, width: 64 },
  start: { x: -260, y: 190, z: -2600, heading: 0.10, speed: 92 },
  fuelSeconds: 210,
  stallSpeed: 38,
  maxSpeed: 168,
};
// Five courier gates strung over the islands, then home to the runway.
export const GATES = [
  { x: 120,  y: 210, z: -1500, r: 62, name: 'Harbour Gate' },
  { x: 760,  y: 300, z: -520,  r: 58, name: 'Pine Ridge Gate' },
  { x: 420,  y: 390, z: 760,   r: 58, name: 'Lantern Peak Gate' },
  { x: -680, y: 320, z: 1250,  r: 62, name: 'West Reef Gate' },
  { x: -420, y: 220, z: 300,   r: 66, name: 'Homeward Gate' },
];
export const ISLANDS = [
  { x: 0,     z: 0,     r: 1500, h: 46,  name: 'Home Island' },
  { x: 900,   z: -700,  r: 950,  h: 230, name: 'Pine Ridge' },
  { x: 500,   z: 1100,  r: 1050, h: 330, name: 'Lantern Peak' },
  { x: -1150, z: 900,   r: 900,  h: 170, name: 'West Reef' },
  { x: -700,  z: -1600, r: 800,  h: 120, name: 'Gull Shoal' },
  { x: 1500,  z: 1500,  r: 1100, h: 260, name: 'Far Ember Isle' },
  { x: -1800, z: -500,  r: 950,  h: 200, name: 'Mistral Isle' },
];
export const PALETTE = {
  ink: '#10233b', paper: '#fff4dc', amber: '#ffb84d', coral: '#ff7a59',
  teal: '#2ec4b6', skyTop: '#2b5ea7', skyMid: '#7fb6dd', skyLow: '#ffd9a0',
};
