# DockBuddy — Workspace Kolaborasi Proyek Molecular Docking

**DockBuddy** adalah aplikasi web statis (*Single-Page Application* murni tanpa server/backend dan tanpa database server) yang dirancang untuk tim mahasiswa 3 orang dalam mengerjakan proyek:

> **"Analisis In Silico Interaksi Protein Microdystrophin dengan Ligan Penstabil pada Duchenne Muscular Dystrophy menggunakan AutoDock Vina"**  
> Struktur Acuan: **PDB 1DXX** (Actin-Binding Domain Distrofin)

Seluruh berkas eksperimen dan metadata kolaborasi disimpan di **Google Drive** (`PBL_Kelompok9`), sedangkan dokumen catatan/notulen/laporan dibuat di **Google Docs**.

---

## Panduan Cepat untuk Teman Satu Tim

Setelah website GitHub Pages aktif, buka:

`https://<username-github>.github.io/dockbuddy/`

### Pemilik workspace: membuat proyek

1. Masuk dengan akun Google yang sudah diizinkan oleh admin aplikasi.
2. Pilih **Buat Project Baru**, isi nama tim, serta nama dan email Google semua anggota.
3. Pilih **Pemilik Workspace** (Anggota 1, 2, atau 3). Akun Google yang sedang login otomatis ditempatkan pada anggota terpilih; isi nama dan email anggota lainnya. Peran ini adalah pemilik di DockBuddy; pemilik folder Drive tetap mengikuti akun yang membuat folder.
4. Klik **Buat Folder & Mulai Sekarang**. DockBuddy membuat folder kerja dan membagikannya ke email anggota yang diisi.
5. Salin tautan folder utama Google Drive dan kirimkan ke anggota tim.

### Anggota tim: bergabung ke proyek

1. Buka URL GitHub Pages yang sama dan masuk dengan akun Google yang emailnya didaftarkan pada proyek.
2. Buka tab **Gabung Project Teman**, tempel tautan folder Drive yang dibagikan pemilik, lalu pilih **Gabung Sekarang**.
3. Setelah masuk, gunakan menu Dashboard, Tugas, Handoff & Review, Berkas Drive, Data Ilmiah, dan QC untuk bekerja. Perubahan disimpan ke Drive.

### Jika hanya ingin mencoba

Pilih **Coba Mode Pratinjau** tanpa login. Mode ini memakai data demo lokal, **tidak tersinkron ke Drive dan tidak dibagikan ke teman**.

### Saat mengedit bersamaan

DockBuddy menampilkan status sinkronisasi. Field berbeda biasanya digabung otomatis; jika dua orang mengubah field yang sama, pilih versi yang dipakai atau gabungkan manual di dialog konflik. Jika anggota lain sedang mengedit tugas, tugas ditampilkan dalam mode baca-saja. Tunggu indikator **Tersimpan Aman** sebelum menutup halaman.

### Login Google ditolak?

Website hanya bisa dipakai untuk login dari alamat HTTPS GitHub Pages atau `http://localhost:5173` saat pengembangan—jangan buka hasil build lewat `file://` untuk login. Jika Google menolak akses, minta admin memeriksa **Authorized JavaScript origins** OAuth dan memastikan email anggota tercantum sebagai **Test user** selama aplikasi masih dalam mode Testing.

## Fitur Utama

1. **Dashboard & Alur Visual 3 Jalur (Swimlane)**
   - *Progress ring* animasi, progres per tahap (Tahap 1–4), dan progres per anggota dengan karakter maskot.
   - Diagram *swimlane* interaktif `A/B Sekuens → C Preparasi Reseptor || D Preparasi Ligan → E Kantong & Grid Box → F Docking → G Analisis → H/I QC & Laporan`.
   - Node berdenyut saat aktif dan efek konfeti saat satu tahap selesai 100%.

2. **Tugas & Matriks R / S / K (RACI)**
   - 12 tugas seed lengkap dengan checklist sub-langkah, output target, kriteria selesai, tenggat, berkas Drive terkait, dan komentar tim.
   - Tampilan **Kanban Drag & Drop**, **Tabel**, dan **Matriks R/S/K**.
   - Penegakan aturan di sisi klien (dan tercatat ke `log.json`):
     - Tugas dengan prasyarat belum selesai otomatis **terkunci** (ikon gembok).
     - `Preparasi ligan` dapat dikerjakan paralel dengan `Preparasi reseptor`.
     - Tugas tidak dapat berstatus **Selesai** sebelum disetujui oleh anggota berperan **K** (penulis/penanggung jawab `R` dilarang menyetujui tugasnya sendiri; rantai review `A3 → A1`, `A1 → A2`, `A2 → A3`).

3. **Handoff & Antrean Review**
   - Serah terima terstruktur antar anggota lengkap dengan checklist verifikasi sebelum menekan *Terima Handoff*.
   - Antrean review tugas & notifikasi in-app (`notifications.json`).

4. **File Manager Google Drive**
   - Penjelajah semua folder langsung di dalam folder proyek, termasuk 7 folder kerja (`01_literatur` s.d. `07_laporan`), unggah langsung ke Drive, serta sinkronisasi indeks yang menambahkan berkas baru dan memperbarui metadata berkas yang sudah terdaftar (`files_index.json`).

5. **Google Docs & Log Keputusan Ilmiah**
   - Pembuatan Google Doc ber-template (*Notulen*, *Protokol*, *Catatan Analisis*, *Draft Laporan*) langsung lewat **Google Docs API v1**.
   - Pencatatan alasan keputusan ilmiah pada `log.json`.

6. **Tabel Data Ilmiah & Grafik (Recharts)**
   - Ligan & Kontrol Negatif (`ligands.json`), Kantong & Grid Box (`pockets.json`), Hasil Docking (`docking_results.json`), Interaksi PLIP (`interactions.json`), dan Sekuens Alignment (`alignment.json`).
   - Grafik interaktif energi ikatan (`kcal/mol`) & distribusi interaksi PLIP, serta tombol **Ekspor CSV** (dan opsi Google Sheets).

7. **Kendali Mutu (QC), Risiko, Versi Tools, & Luaran**
   - Checklist QC termasuk validasi kontrol teknis `1IEP` (`RMSD <= 2.0 Å`), register risiko, versi perangkat lunak (`AutoDock Vina`, `WSL2`, `PLIP`), dan pelacak luaran (`deliverables.json`).

Pemilik workspace dapat dipilih sebagai Anggota 1, 2, atau 3 saat membuat proyek dan diubah kemudian melalui **Pengaturan & Tim**. Ini adalah peran pemilik di aplikasi dan tidak mengubah kepemilikan folder Google Drive; akun yang membuat folder tetap mengikuti aturan Google Drive.

---

## Arsitektur Data, Konsistensi, & Edit Bersamaan

Di dalam folder root Google Drive (`PBL_Kelompok9`), aplikasi membuat:
- 7 folder kerja: `01_literatur`, `02_protein`, `03_ligan`, `04_binding_site`, `05_docking`, `06_analisis`, `07_laporan`.
- Folder `_dockbuddy_data/` dengan **penyimpanan granular per entitas** (bukan satu file raksasa per koleksi):
  - **Singleton**: `project.json`, `members.json`.
  - **Folder per entitas + `_index.json` ringan**: `tasks/task_<kode>.json`, `handoffs/<id>.json`, `files_index/<id>.json`, `docs_index/<id>.json`, `tool_versions/<id>.json`, `risks/<id>.json`, `ligands/<id>.json`, `pockets/<id>.json`, `dockingResults/<id>.json`, `interactions/<id>.json`, `alignment/<id>.json`, `qc/<id>.json`, `deliverables/<id>.json`. Jika `_index.json` tidak sinkron atau hilang, aplikasi otomatis membangunnya ulang dari isi folder.
  - **Folder Append-Only**: `log/`, `notifications/`, dan `reviews/` menyimpan setiap kejadian sebagai file baru `<timestamp>_<userId>_<random>.json` yang tidak pernah ditimpa, disertai fitur **Padatkan Log Append-Only** (*compaction*) khusus Pemilik di menu Pengaturan.
  - **Soft Lock (`locks/<entitas>.json`)**: Saat dialog/form entitas dibuka, aplikasi menulis lock berumur 2 menit dan memperbaruinya tiap 30 detik (dihapus saat ditutup). Anggota lain melihat badge `"<nama> sedang mengedit"` dan mode baca-saja; lock kedaluwarsa otomatis diabaikan.
  - **Teks Panjang Khusus di Google Docs**: Notulen, protokol, dan laporan panjang **hanya** disimpan di Google Docs (kolaborasi real-time bawaan); JSON di Drive hanya menyimpan metadata dan tautannya.
- Setiap entitas memiliki `id`, `revision`, `updatedAt`, dan `updatedBy`, serta divalidasi dengan **Zod**.
- **Merge Per-Field & Antrean Simpan**:
  - Sebelum menyimpan, aplikasi memeriksa metadata terbaru (`modifiedTime` / `headRevisionId`). Bila berubah, dilakukan *3-way merge* per field (field berbeda digabung; field sama dimenangkan `updatedAt` terbaru; bila tetap tidak bisa digabung otomatis, muncul dialog **"Pakai versiku / Pakai versi teman / Gabung manual"**).
  - Antrean simpan memakai *debounce* 1,2 detik, maksimal 1 operasi simpan per entitas dalam satu waktu, *retry* dengan *exponential backoff*, dan mempertahankan perubahan belum tersimpan di memori saat token kedaluwarsa/offline.
  - Polling tiap 20 detik membandingkan `modifiedTime`, memuat ulang entitas yang berubah, dan menampilkan toast `"Diperbarui oleh <nama>"`.
  - **IndexedDB** dipakai sebagai cache baca cepat, sementara **access token** hanya disimpan di memori dan `sessionStorage`.

### Batasan Race Condition Google Drive & Cara Pemulihan Data
> **Catatan Penting:** Google Drive API v3 tidak memiliki transaksi atomik (*compare-and-swap* atau *server-side row lock*). Karena itu, meskipun sudah ada soft lock, pemisahan file per entitas, dan pemeriksaan `modifiedTime`/`headRevisionId` sebelum `PATCH`, **celah *race condition* sangat kecil (orde milidetik)** tetap mungkin terjadi jika dua anggota mengirim penulisan pada entitas yang sama tepat secara bersamaan.
>
> **Cara Memulihkan Data Bila Terjadi Penimpaan:**
> 1. **Riwayat Versi Google Drive (*Manage Versions*)**: Buka folder `_dockbuddy_data/...` di Google Drive → klik kanan berkas JSON terkait → pilih **File information / Kelola versi (*Manage versions*)** untuk mengunduh atau memulihkan revisi sebelum tertimpa.
> 2. **Ekspor & Impor Cadangan (.zip)**: Gunakan tombol **Ekspor Cadangan (.zip)** secara berkala di menu **Pengaturan & Tim**, dan gunakan **Impor Cadangan (.zip)** jika perlu mengembalikan seluruh koleksi secara aman (tervalidasi Zod).

---

## Pengaturan Google Cloud Console (Keamanan & Trade-Off)

Karena aplikasi ini adalah SPA statis tanpa server:
1. **Tidak ada `client_secret`** di kode maupun variabel build.
2. **Alasan Scope `drive` Penuh & Mode `Testing`**:
   - Scope `drive.file` hanya memberi akses pada file yang dibuka/dibuat oleh masing-masing pengguna, sehingga kurang cocok ketika Anggota 2 & 3 perlu membaca/menulis file JSON yang dibuat Pemilik di folder bersama.
   - Oleh karena itu aplikasi memakai scope `https://www.googleapis.com/auth/drive` dan `https://www.googleapis.com/auth/documents`.
   - Sebagai trade-off keamanan tanpa proses verifikasi aplikasi publik Google, **OAuth Consent Screen dipertahankan dalam mode `Testing`** dan hanya **3 alamat Gmail anggota tim** yang didaftarkan sebagai *Test users*.
3. **Pembatasan API Key (Google Picker)**:
   - `VITE_GOOGLE_API_KEY` (opsional, untuk Google Picker) **wajib dibatasi** di Google Cloud Console:
     - *Application restrictions*: **Websites (HTTP referrers)** → `http://localhost:5173/*` dan `https://<username>.github.io/*`.
     - *API restrictions*: **Restrict key** → centang hanya **Google Picker API**.

---

## Menjalankan Secara Lokal

DockBuddy hanya memakai satu entry point HTML; semua halaman fitur adalah rute di dalam SPA. Untuk penggunaan lokal, ada dua pilihan:

- **Aplikasi lokal penuh:** jalankan Vite dan buka alamat yang ditampilkan:

```bash
npm install
cp .env.example .env.local
# Isi VITE_GOOGLE_CLIENT_ID (dan opsional VITE_GOOGLE_API_KEY) di .env.local
npm run dev
```

- **Buka sebagai satu file:** jalankan `npm run build`, lalu buka `dist/index.html`. Build menyematkan JavaScript dan CSS ke file HTML tersebut. `index.html` di root adalah template sumber Vite dan tidak bisa menjalankan React/TypeScript langsung lewat `file://`.

Atau klik **"Coba Mode Pratinjau"** di layar masuk untuk mencoba seluruh fitur secara lokal tanpa login Google.

---

## Deploy ke GitHub Pages (Otomatis via GitHub Actions)

1. Push repositori ke branch `main`.
2. Di GitHub repo buka **Settings → Pages → Source: GitHub Actions**.
3. Di **Settings → Secrets and variables → Actions → Variables**, tambahkan:
   - `VITE_GOOGLE_CLIENT_ID`: Client ID OAuth Web Anda.
   - `VITE_GOOGLE_API_KEY`: API Key Google Picker yang sudah dibatasi domain GitHub Pages (opsional).
   - `VITE_ENABLE_SHEETS_EXPORT`: `false` (atau `true` jika ingin ekspor langsung ke Google Sheets API).
4. Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) otomatis mengatur `VITE_BASE_PATH=/${{ github.event.repository.name }}/`, membangun SPA, dan men-deploy ke GitHub Pages.
5. Pastikan domain `https://<username>.github.io` sudah ditambahkan ke **Authorized JavaScript origins** pada OAuth Client ID di Google Cloud Console.
