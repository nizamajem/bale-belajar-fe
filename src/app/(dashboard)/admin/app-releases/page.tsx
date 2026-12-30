"use client";

import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileArchive, Loader2, Save, Smartphone, UploadCloud } from 'lucide-react';
import { DashboardShell } from '../../_components/dashboard-shell';
import { apiFetch } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { AppRelease, binarySize, downloadAppArchive, maxAppBinaryBytes, uploadAppBinary } from '@/lib/app-releases';

const inputClass = 'mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#F4B400] focus:ring-2 focus:ring-amber-100 disabled:bg-slate-50';
const profileUrl = (process.env.NEXT_PUBLIC_PROFILE_URL ?? 'http://localhost:3001').replace(/\/+$/, '');

export default function AppReleasesPage() {
  const { ready } = useRequireAuth(['ADMIN', 'SUPER_ADMIN']);
  const [releases, setReleases] = useState<AppRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    setLoading(true);
    setError('');
    apiFetch<AppRelease[]>('/admin/app-releases')
      .then(({ data }) => { if (active) setReleases(data); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Data rilis belum bisa dimuat.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ready, retry]);

  return <DashboardShell title="Rilis Aplikasi">
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div><h2 className="font-heading text-2xl font-black">Satu tempat untuk rilis aplikasi</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Unggah berkas, lengkapi versi, lalu terbitkan. Rilis yang diterbitkan langsung tersedia di halaman download company profile.</p></div>
      <a href={`${profileUrl}/download`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-bold"><ExternalLink size={17} />Lihat halaman download</a>
    </div>
    <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-950">
      <strong>iOS untuk perangkat uji terdaftar.</strong> Unggah IPA yang sudah ditandatangani Ad Hoc. Bundle ID dan versi harus sama dengan IPA; UDID perangkat uji harus tercantum dalam provisioning profile. Halaman iOS memerlukan server HTTPS.
    </div>
    {loading ? <div className="flex items-center gap-3 py-12 text-slate-500"><Loader2 className="animate-spin" />Memuat rilis…</div> : error ?
      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-800">{error}<button type="button" className="ml-3 underline" onClick={() => setRetry(v => v + 1)}>Coba lagi</button></div> :
      <div className="grid items-start gap-6 xl:grid-cols-2">{(['ANDROID', 'IOS'] as const).map(platform =>
        <ReleaseEditor key={platform} platform={platform} initial={releases.find(r => r.platform === platform)} />)}</div>}
  </DashboardShell>;
}

function ReleaseEditor({ platform, initial }: { platform: AppRelease['platform']; initial?: AppRelease }) {
  const ios = platform === 'IOS';
  const path = ios ? 'ios' : 'android';
  const [release, setRelease] = useState(initial);
  const [version, setVersion] = useState(initial?.version ?? '');
  const [buildNumber, setBuildNumber] = useState(initial?.buildNumber ?? '');
  const [notes, setNotes] = useState(initial?.releaseNotes ?? '');
  const [minimumOs, setMinimumOs] = useState(initial?.minimumOs ?? '');
  const [bundleId, setBundleId] = useState(initial?.iosBundleId ?? '');
  const [signed, setSigned] = useState(initial?.signingConfirmed ?? false);
  const [published, setPublished] = useState(initial?.isPublished ?? false);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState<'upload' | 'save' | 'download' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fileInputKey, setFileInputKey] = useState(0);

  async function upload() {
    if (!file) return;
    setError(''); setNotice('');
    if (!file.name.toLowerCase().endsWith(ios ? '.ipa' : '.apk')) { setError(`Pilih berkas ${ios ? '.ipa' : '.apk'}.`); return; }
    if (file.size > maxAppBinaryBytes || file.size === 0) { setError('Ukuran berkas harus lebih dari 0 dan maksimal 250 MB.'); return; }
    setBusy('upload'); setProgress(0);
    try {
      const data = await uploadAppBinary(path, file, setProgress);
      setRelease(data); setPublished(false); setSigned(false); setFile(null); setFileInputKey(v => v + 1);
      setNotice('Berkas berhasil diunggah sebagai draft. Lengkapi informasi dan simpan untuk menerbitkan.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unggah gagal.'); }
    finally { setBusy(null); }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice(''); setBusy('save');
    try {
      const { data } = await apiFetch<AppRelease>(`/admin/app-releases/${path}`, { method: 'PATCH', body: {
        expectedUpdatedAt: release!.updatedAt,
        version: version.trim(), buildNumber: buildNumber.trim(), releaseNotes: notes.trim(), minimumOs: minimumOs.trim(),
        iosBundleId: ios ? bundleId.trim() : '', signingConfirmed: ios && signed, isPublished: published,
      } });
      setRelease(data);
      setNotice(data.isPublished ? 'Rilis sudah tampil di company profile.' : 'Draft disimpan. Rilis ini belum ditampilkan di website.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal menyimpan rilis.'); }
    finally { setBusy(null); }
  }

  async function download() {
    setBusy('download'); setError('');
    try { await downloadAppArchive(path, release?.version ?? ''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unduh gagal.'); }
    finally { setBusy(null); }
  }

  return <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="flex items-center gap-3 border-b border-slate-100 p-5">
      <div className={`grid size-12 place-items-center rounded-xl ${ios ? 'bg-slate-100 text-slate-700' : 'bg-emerald-50 text-emerald-700'}`}><Smartphone size={25} /></div>
      <div className="flex-1"><h3 className="font-heading text-xl font-black">{ios ? 'iOS · IPA' : 'Android · APK'}</h3><p className="mt-1 text-xs text-slate-500">{ios ? 'Distribusi Ad Hoc untuk pengujian' : 'Unduh dan pasang langsung di Android'}</p></div>
      <span className={`rounded-full px-3 py-1 text-xs font-bold ${release?.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{release?.isPublished ? 'Terbit' : 'Draft'}</span>
    </div>
    <div className="space-y-5 p-5">
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
        <p className="mb-3 text-sm font-bold">1. Unggah berkas {ios ? 'IPA' : 'APK'}</p>
        {release?.hasFile && <div className="mb-4 flex items-start gap-2 text-sm"><FileArchive className="shrink-0 text-slate-400" size={19} /><div className="min-w-0 flex-1"><p className="break-all font-semibold">{release.originalName}</p><p className="text-xs text-slate-500">{binarySize(release.fileSize)}</p></div>
          <button type="button" aria-label="Unduh arsip yang diunggah" onClick={() => void download()} disabled={!!busy} className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 disabled:opacity-50"><Download size={18} /></button></div>}
        <label className="block text-sm text-slate-600">Pilih berkas (maks. 250 MB)
          <input key={fileInputKey} type="file" accept={ios ? '.ipa' : '.apk'} disabled={!!busy} onChange={e => setFile(e.target.files?.[0] ?? null)} className="mt-2 block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold" /></label>
        <button type="button" onClick={() => void upload()} disabled={!file || !!busy} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#0E3A5F] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">
          {busy === 'upload' ? <Loader2 size={17} className="animate-spin" /> : <UploadCloud size={17} />}{busy === 'upload' ? `Mengunggah ${progress}%` : release?.hasFile ? 'Ganti berkas' : 'Unggah berkas'}</button>
        {busy === 'upload' && <progress aria-label="Progres unggah" max={100} value={progress} className="mt-3 h-2 w-full accent-[#F4B400]" />}
        <p className="mt-3 text-xs leading-5 text-slate-500">Mengganti berkas akan mengembalikan rilis ke draft dan menggantikan berkas sebelumnya. Terbitkan kembali setelah diperiksa.</p>
      </div>
      <form onSubmit={save}>
        <fieldset disabled={!release?.hasFile || !!busy} className="space-y-4 disabled:opacity-60">
          <legend className="mb-3 text-sm font-bold">2. Lengkapi informasi rilis</legend>
          <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Versi aplikasi <span className="text-rose-500">*</span><input className={inputClass} required pattern={'[0-9]+(\\.[0-9]+){1,3}'} maxLength={40} placeholder="1.0.1" value={version} onChange={e => setVersion(e.target.value)} /></label>
            <label className="text-sm font-semibold">Build number{ios && ' (CFBundleVersion)'}<input className={inputClass} required={ios && published} maxLength={40} placeholder="2" value={buildNumber} onChange={e => setBuildNumber(e.target.value)} /></label></div>
          <label className="block text-sm font-semibold">Sistem minimum<input className={inputClass} maxLength={80} placeholder={ios ? 'iOS 15 atau lebih baru' : 'Android 7 atau lebih baru'} value={minimumOs} onChange={e => setMinimumOs(e.target.value)} /></label>
          {ios && <><label className="block text-sm font-semibold">Bundle ID sesuai IPA <span className="text-rose-500">*</span><input className={inputClass} required={published} maxLength={255} placeholder="id.balebelajar.app" value={bundleId} onChange={e => setBundleId(e.target.value)} /></label>
            <label className="flex items-start gap-3 text-sm leading-6 text-slate-600"><input type="checkbox" checked={signed} onChange={e => setSigned(e.target.checked)} className="mt-1.5 size-4 shrink-0 accent-[#0E3A5F]" />IPA sudah ditandatangani Ad Hoc, versi dan Bundle ID cocok, serta UDID perangkat uji sudah terdaftar di provisioning profile.</label></>}
          <label className="block text-sm font-semibold">Catatan rilis<textarea rows={4} maxLength={5000} className={inputClass} placeholder="Apa yang baru pada versi ini?" value={notes} onChange={e => setNotes(e.target.value)} /></label>
          <div className="rounded-lg border border-amber-100 bg-amber-50 p-4"><label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={published} onChange={e => setPublished(e.target.checked)} className="mt-1.5 size-4 shrink-0 accent-[#0E3A5F]" /><span><strong>Terbitkan di company profile</strong><br /><span className="text-slate-500">Tombol unduh akan aktif setelah disimpan. Matikan untuk menyembunyikan rilis.</span></span></label></div>
          <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[#F4B400] px-5 py-3 text-sm font-black text-[#0E3A5F] disabled:opacity-50">{busy === 'save' ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}Simpan rilis</button>
        </fieldset>
      </form>
    </div>
  </section>;
}
