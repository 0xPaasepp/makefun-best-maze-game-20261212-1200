// EMBERWICK tuning: every number the labyrinth runs on lives here, so the
// renderers and the simulation never disagree about sizes or speeds.

export const VIEW = { width: 1280, height: 720 };
export const TILE = 64; // world pixels per maze tile (walls and corridors alike)

// One entry per depth. The maze grows, the oil burns faster, and each depth
// adds a hazard the previous one only hinted at.
export const DEPTHS = [
  {
    name: 'Depth I — The Drowned Steps',
    cols: 17, rows: 13, braid: 0.10, gates: 1, wraiths: 1, spikes: 0,
    gems: 8, oilFlasks: 4, oilDrain: 0.50,
    palette: {
      floorA: '#8fb8a4', floorB: '#7ba892', floorLine: '#5d8571',
      wallTop: '#2e5a54', wallFace: '#1d3d39', wallDark: '#102622',
      moss: '#5f9e6e', water: '#3f8ea6', accent: '#ffd98a',
    },
  },
  {
    name: 'Depth II — The Violet Vaults',
    cols: 21, rows: 15, braid: 0.08, gates: 1, wraiths: 2, spikes: 10,
    gems: 11, oilFlasks: 5, oilDrain: 0.62,
    palette: {
      floorA: '#a49ad0', floorB: '#9186c2', floorLine: '#6f64a0',
      wallTop: '#463d70', wallFace: '#2f2850', wallDark: '#1c1736',
      moss: '#7a6fc0', water: '#5f7fd6', accent: '#ffc4ec',
    },
  },
  {
    name: 'Depth III — The Ember Heart',
    cols: 25, rows: 17, braid: 0.06, gates: 2, wraiths: 3, spikes: 18,
    gems: 14, oilFlasks: 6, oilDrain: 0.74,
    palette: {
      floorA: '#c08a63', floorB: '#ac7852', floorLine: '#87593a',
      wallTop: '#5f3a2c', wallFace: '#40251b', wallDark: '#28140d',
      moss: '#c46a3a', water: '#e07a2e', accent: '#ffe29a',
    },
  },
];

export const PLAYER = {
  radius: 0.30,        // in tiles
  walkSpeed: 3.6,      // tiles per second
  sprintSpeed: 5.6,
  accel: 22,           // tiles per second squared, snappy but not teleporting
  staminaMax: 100,
  staminaDrain: 30,
  staminaRegen: 20,
};

export const LANTERN = {
  fullRadius: 6.4,     // tiles of light with a full flask
  emptyRadius: 2.1,    // the wick never quite dies; it just gets honest
  flaskRefill: 48,
};

export const WRAITH = {
  speed: 1.55,         // tiles per second along its patrol
  touchRadius: 0.55,
  timePenalty: 5,      // seconds added to the run clock
  oilPenalty: 22,
};

export const SCORE = {
  gemPoints: 100,
  depthBonus: 500,
  parSeconds: [75, 110, 150],
};
