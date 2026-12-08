export const DEFAULT_AVATAR =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="24" fill="#EDF2F7"/><circle cx="60" cy="45" r="20" fill="#4C1D95" fill-opacity="0.3"/><path d="M26 102c5-20 19-30 34-30s29 10 34 30" fill="#4C1D95" fill-opacity="0.3"/></svg>'
  );

export function extractGoogleDriveId(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/open\?[^#\s]*id=([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/uc\?[^#\s]*id=([a-zA-Z0-9_-]{10,})/,
    /drive\.google\.com\/thumbnail\?[^#\s]*id=([a-zA-Z0-9_-]{10,})/,
    /lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]{10,})/,
    /docs\.google\.com\/uc\?[^#\s]*id=([a-zA-Z0-9_-]{10,})/,
  ];

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match && match[1]) return match[1];
  }
  return null;
}

export function isGoogleDriveUrl(input) {
  return Boolean(extractGoogleDriveId(input));
}

export function normalizeImageUrl(input, width = 1000) {
  if (!input || typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (!trimmed || trimmed.includes('via.placeholder.com')) return '';

  const driveId = extractGoogleDriveId(trimmed);
  if (driveId) {
    return `https://drive.google.com/thumbnail?id=${driveId}&sz=w${width}`;
  }
  return trimmed;
}

export function getPhotoSrc(input, width = 600) {
  return normalizeImageUrl(input, width) || DEFAULT_AVATAR;
}

export function handleImgError(originalUrl, fallbackToAvatar = true) {
  return (e) => {
    const img = e.currentTarget;
    const step = img.dataset.fallbackStep || '0';
    const driveId = extractGoogleDriveId(originalUrl || img.src);

    if (step === '0' && driveId) {
      img.dataset.fallbackStep = '1';
      img.src = `https://lh3.googleusercontent.com/d/${driveId}`;
      return;
    }
    if (step !== 'done') {
      img.dataset.fallbackStep = 'done';
      if (fallbackToAvatar) {
        img.src = DEFAULT_AVATAR;
      }
    }
  };
}
