module.exports = {
  name: 'Northstar University Portal',
  slug: 'northstar-university-portal',
  version: '1.0.0',
  orientation: 'portrait',
  platforms: ['android'],
  icon: './assets/icon.png',
  android: { package: 'edu.northstar.universityportal', allowBackup: false },
  plugins: [
    'expo-secure-store',
    ['expo-splash-screen', {
      backgroundColor: '#0f172a',
      image: './assets/icon.png',
      imageWidth: 132,
    }],
  ],
};
