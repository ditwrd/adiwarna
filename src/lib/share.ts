function defaultFilename(): string {
  return `adiwarna-${Date.now()}.jpg`;
}

export function blobToFile(blob: Blob, filename?: string): File {
  const name = filename && filename.trim().length > 0 ? filename : defaultFilename();
  const type = blob.type && blob.type.trim().length > 0 ? blob.type : 'image/jpeg';
  return new File([blob], name, { type });
}

export function canShareFile(file: File): boolean {
  try {
    if (typeof navigator === 'undefined') return false;
    if (typeof navigator.share !== 'function') return false;
    if (typeof navigator.canShare !== 'function') return false;
    return navigator.canShare({ files: [file] }) === true;
  } catch {
    return false;
  }
}

export async function shareFile(file: File): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canShareFile(file)) return 'unsupported';
  try {
    await navigator.share({ files: [file], title: 'Adiwarna photo' });
    return 'shared';
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      error.name === 'AbortError'
    ) {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export function downloadBlob(blob: Blob, filename?: string): void {
  if (typeof document === 'undefined') return;

  const name = filename && filename.trim().length > 0 ? filename : defaultFilename();
  let url: string;
  try {
    url = URL.createObjectURL(blob);
  } catch {
    return;
  }

  let revoked = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const revoke = () => {
    if (revoked) return;
    revoked = true;
    clearTimeout(timer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', revoke);
    }
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke failures.
    }
  };

  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    const parent = document.body ?? document.documentElement;
    if (parent) parent.appendChild(anchor);
    anchor.click();
    if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
  } catch {
    revoke();
    return;
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', revoke, { once: true });
  }
  timer = setTimeout(revoke, 1000);
}
