export function validateCredentials(userId, password) {
  if (!userId.trim() || userId.trim().length > 20) return 'Enter a valid Student ID.';
  if (!password || password.length > 256) return 'Enter a valid password.';
  return '';
}

export function studentSession(user, token) {
  if (user?.role !== 'Student' || typeof user.id !== 'string' || !user.id || !/^[a-f0-9]{64}$/.test(token || '')) {
    throw new Error('This app requires a valid student session.');
  }
  return { user, token };
}
