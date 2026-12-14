module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/tests/components/*.test.js'],
  clearMocks: true,
  testTimeout: 20000,
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|expo-.*|@react-navigation/.*|react-native-.*))',
  ],
};
