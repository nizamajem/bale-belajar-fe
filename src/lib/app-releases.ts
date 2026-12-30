import { ApiError, getToken } from './api';

export const appReleaseApi = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1').replace(/\/+$/, '');
export const maxAppBinaryBytes = 250 * 1024 * 1024;

export type AppRelease = {
  platform: 'ANDROID' | 'IOS';
  version: string;
  buildNumber: string;
  releaseNotes: string;
  minimumOs: string;
  iosBundleId: string;
  signingConfirmed: boolean;
  isPublished: boolean;
  hasFile: boolean;
  originalName: string | null;
  fileSize: number | null;
  updatedAt: string;
};

export function binarySize(bytes: number | null) {
  return bytes == null ? '' : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function uploadAppBinary(platform: string, file: File, onProgress: (value: number) => void): Promise<AppRelease> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', `${appReleaseApi}/admin/app-releases/${platform}/file`);
    const token = getToken();
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`);
    request.responseType = 'json';
    request.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
    request.onerror = () => reject(new ApiError('Unggah gagal. Periksa koneksi dan coba lagi.', 0));
    request.onabort = () => reject(new ApiError('Unggah dibatalkan.', 0));
    request.onload = () => {
      const response = request.response;
      if (request.status >= 200 && request.status < 300 && response?.success) resolve(response.data as AppRelease);
      else reject(new ApiError(response?.message ?? 'Unggah gagal. Periksa batas ukuran server dan coba lagi.', request.status));
    };
    const body = new FormData();
    body.append('file', file);
    request.send(body);
  });
}

export async function downloadAppArchive(platform: string, version: string) {
  const token = getToken();
  const response = await fetch(`${appReleaseApi}/admin/app-releases/${platform}/file`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error('Berkas belum bisa diunduh. Coba masuk ulang atau unggah berkas kembali.');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = `BaleBelajar-${platform}-${version || 'draft'}.${platform === 'ios' ? 'ipa' : 'apk'}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
