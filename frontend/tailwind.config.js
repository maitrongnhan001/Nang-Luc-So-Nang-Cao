/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sidebarBg: '#F8FAFC',
        sidebarBorder: '#E2E8F0',
        activeTabBg: '#EEF2F6',
        primaryBlue: '#2563EB',
        titleSlate: '#0F172A',
        menuInactive: '#334155',
      },
    },
  },
  plugins: [],
};
