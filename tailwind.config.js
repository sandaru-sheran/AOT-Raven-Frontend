/** @type {import('tailwindcss').Config} */
const plugin = require('tailwindcss/plugin');

module.exports = {
  content: ['./src/**/*.{html,ts}'],
  safelist: ['bg-cyber-black', 'text-cyber-green', 'text-cyber-cyan'],
  theme: {
    extend: {
      colors: {
        'cyber-black': '#050807',
        'cyber-green': '#39ff14',
        'cyber-cyan': '#00e5ff',
        'cyber-amber': '#ffb300',
        'cyber-red': '#ff5555',
      },
    },
  },
  plugins: [
    // Custom `landing:` variant — scopes utilities to [data-layout="landing"]
    // Matches how ThemeService.setLayout('landing') sets root.dataset.layout
    plugin(function landingVariant({ addVariant }) {
      addVariant('landing', '[data-layout="landing"] &');
    }),
  ],
};