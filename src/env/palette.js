/**
 * Three lighting moods for the finished scene. The UI cycles through these,
 * changing every bulb, the aurora intensity, the rim halo and the UI accent.
 */
export const LIGHT_MODES = [
  {
    id: 'gold',
    name: 'GOLD',
    accent: '#FFD27A',
    accentRgb: [255, 210, 122],
    secondary: '#FFB35C',
    bulbs: ['#FFD27A', '#FFE3A3', '#FFB35C', '#FF8E6E'],
    aurora: 0.62,
    halo: 0.24,
    dust: 2.2,
  },
  {
    id: 'aurora',
    name: 'AURORA',
    accent: '#7CE7F2',
    accentRgb: [124, 231, 242],
    secondary: '#7CF2C3',
    bulbs: ['#77DDF5', '#7CF2C3', '#B59CFF', '#FFE3A3'],
    aurora: 1.05,
    halo: 0.28,
    dust: 2.4,
  },
  {
    id: 'ruby',
    name: 'RUBY',
    accent: '#FF8A86',
    accentRgb: [255, 138, 134],
    secondary: '#FFB35C',
    bulbs: ['#FF6B7A', '#FFE3A3', '#FFB35C', '#F05067'],
    aurora: 0.4,
    halo: 0.26,
    dust: 2.5,
  },
];

export const allBulbColors = [...new Set(LIGHT_MODES.flatMap((m) => m.bulbs))];
