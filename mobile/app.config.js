const allowHttp = process.env.EXPO_PUBLIC_ALLOW_HTTP === 'true';

module.exports = {
  name: 'Northstar University Portal',
  slug: 'northstar-university-portal',
  owner: 'joanyed_hk',
  version: '1.0.0',
  orientation: 'portrait',
  platforms: ['android'],
  icon: './assets/icon.png',

  android: {
    package: 'edu.northstar.universityportal',
    allowBackup: false,
  },

  plugins: [
    'expo-secure-store',
    [
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic: allowHttp,
        },
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#0f172a',
        image: './assets/icon.png',
        imageWidth: 132,
      },
    ],
  ],

  extra: {
    eas: {
      projectId: '2de0d3bc-3cda-418f-b5ab-8bf248200f79',
    },
  },
};