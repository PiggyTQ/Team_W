// Bound the complete serialized image, including the data URL prefix, for account saves.
export const MAX_RESUME_PHOTO_LENGTH = 80 * 1024;
const jpegPrefix = 'data:image/jpeg;base64,';

export function isResumePhoto(value) {
  if (typeof value !== 'string' || value.length > MAX_RESUME_PHOTO_LENGTH ||
      !value.startsWith(jpegPrefix + '/9j/')) return false;
  const base64 = value.slice(jpegPrefix.length);
  if (base64.length < 8 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return false;
  return atob(base64.slice(-8)).endsWith('\xff\xd9');
}
