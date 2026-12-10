# Spelling Bee Coach — Detail Requirement

| | |
|---|---|
| Versi dokumen | 1.0 (draft untuk disetujui) |
| Tanggal | 10 Desember 2026 |
| Pemilik produk | Amiril |
| Repo | https://github.com/amiril84/spellingbee |
| URL produksi | https://spellingbee.masaril.dev |
| Bahasa tampilan aplikasi | English |

Kata kunci **WAJIB** (*must*), **SEBAIKNYA** (*should*) dan **BOLEH** (*may*) dipakai untuk menunjukkan prioritas.
Setiap requirement punya ID (mis. `FR-AUTH-03`) supaya bisa dirujuk di issue, commit dan skenario uji.

---

## Daftar isi

1. [Tujuan dan kriteria sukses](#1-tujuan-dan-kriteria-sukses)
2. [Ruang lingkup](#2-ruang-lingkup)
3. [Pengguna dan peran](#3-pengguna-dan-peran)
4. [Glosarium](#4-glosarium)
5. [Requirement fungsional](#5-requirement-fungsional)
6. [Rubrik penilaian](#6-rubrik-penilaian)
7. [Daftar layar dan alur](#7-daftar-layar-dan-alur)
8. [Requirement non-fungsional](#8-requirement-non-fungsional)
9. [Arsitektur dan tech stack](#9-arsitektur-dan-tech-stack)
10. [Model data](#10-model-data)
11. [API](#11-api)
12. [Bank kata dan file audio](#12-bank-kata-dan-file-audio)
13. [Rencana pengujian dan UAT](#13-rencana-pengujian-dan-uat)
14. [Milestone](#14-milestone)
15. [Asumsi, prasyarat dan pertanyaan terbuka](#15-asumsi-prasyarat-dan-pertanyaan-terbuka)

---

## 1. Tujuan dan kriteria sukses

**Tujuan:** web app untuk berlatih spelling bee secara lisan, seperti lomba sungguhan: pengguna mendengar
kata, lalu menjawab dengan suara (kata → ejaan huruf per huruf → kata), dan jawabannya dinilai oleh AI.

Aplikasi ini adalah **final project workshop**. Syarat kelulusannya adalah aplikasi diuji oleh
**minimal 3 orang berbeda**.

Kriteria sukses:

| # | Kriteria | Cara mengukur |
|---|---|---|
| KS-1 | Minimal 3 (target 4) penguji berbeda menyelesaikan skenario UAT inti | Dashboard admin + checklist UAT (§13) |
| KS-2 | Aplikasi berjalan di PC/laptop, iPad, iPhone dan Android | Matriks perangkat UAT (§13.2) |
| KS-3 | Rata-rata rating kepuasan penguji ≥ 4/5 | Survei singkat dalam aplikasi (FR-FB) |
| KS-4 | Akurasi pendengaran AI ≥ 90% | Uji sintetis sebelum UAT (§13.4) dan laporan "I was misheard" saat UAT |
| KS-5 | Tidak ada bug *blocker* yang masih terbuka saat demo | GitHub Issues berlabel `uat` |

---

## 2. Ruang lingkup

**Termasuk (versi 1):**

- Registrasi dengan kode undangan dan login dengan kode yang dikirim ke email (tanpa password).
- Study mode (tanpa waktu) dan Exam mode (dengan waktu).
- Jawaban lewat suara, dengan fallback mengetik.
- Tutorial cara menjawab dengan contoh audio.
- Penilaian AI: Gemini (mendengar) dan Claude Sonnet (feedback).
- Riwayat latihan, progres, dan daftar "My tricky words" untuk latihan ulang.
- Halaman admin: kode undangan, daftar pengguna, metrik UAT, ekspor data.
- Survei feedback singkat untuk bukti UAT.

**Tidak termasuk (versi 1):**

- Menambah atau mengubah kata lewat UI. Bank kata tetap berisi 200 kata (§12).
- Mode multiplayer atau kompetisi antar pengguna.
- Aplikasi native (iOS/Android). Aplikasinya web responsif.
- Penyimpanan rekaman suara pengguna di server (lihat NFR-PRIV).
- Pembayaran atau langganan.

---

## 3. Pengguna dan peran

| Peran | Deskripsi | Cara mendapat akses |
|---|---|---|
| **Learner** | Pengguna umum yang berlatih | Kode undangan dari admin |
| **Admin** | Pemilik aplikasi; mengelola undangan dan melihat metrik | Email terdaftar di variabel `ADMIN_EMAILS`; boleh registrasi tanpa kode undangan |

Admin juga bisa berlatih seperti learner.

---

## 4. Glosarium

| Istilah | Arti |
|---|---|
| Kata / word | Satu soal spelling bee |
| Sesi latihan | Satu kali latihan berisi N kata dalam satu mode |
| Attempt | Satu jawaban untuk satu kata dalam sebuah sesi |
| Prosedur menjawab | Ucapkan kata → eja huruf per huruf → ucapkan kata lagi → Submit |
| Listen | Memutar audio soal: **kata → contoh kalimat → kata** (satu file) |
| Definition | Memutar audio definisi kata (file terpisah) |
| Varian | Ejaan alternatif yang juga diterima, mis. *judgement* / *judgment* |
| Trap | Pola jebakan ejaan, mis. *Double letters*, *ie / ei*, *Silent letters* |
| OTP | Kode 6 digit sekali pakai yang dikirim ke email untuk login |

---

## 5. Requirement fungsional

### 5.1 Halaman muka (landing)

| ID | Requirement |
|---|---|
| FR-LAND-01 | Halaman muka **WAJIB** menjelaskan aplikasi secara singkat: apa itu, cara kerja (3 langkah), dan dua mode latihan. |
| FR-LAND-02 | Halaman muka **WAJIB** menampilkan dengan jelas bahwa aplikasi **hanya untuk undangan**, mis. banner: *"Spelling Bee Coach is invite-only. To join, ask the owner for an invite code."* |
| FR-LAND-03 | Ada dua tombol utama: **"I have an invite code"** (ke registrasi) dan **"Sign in"**. |
| FR-LAND-04 | Pengguna yang sudah login langsung diarahkan ke Home. |

### 5.2 Kode undangan (FR-INV)

| ID | Requirement |
|---|---|
| FR-INV-01 | Admin **WAJIB** bisa membuat kode undangan dengan: label (mis. "Alia"), jumlah pemakaian maksimal (default 1), tanggal kedaluwarsa opsional. |
| FR-INV-02 | Format kode: `SB-XXXX-XXXX`, huruf besar dan angka tanpa karakter yang mirip (tanpa `0/O`, `1/I/L`). Input tidak peka huruf besar/kecil dan spasi atau tanda hubung diabaikan. |
| FR-INV-03 | Admin bisa menyalin kode, menonaktifkan kode, dan melihat siapa yang memakai kode tersebut. |
| FR-INV-04 | Kode divalidasi **sebelum** email OTP dikirim (kode tidak ada, nonaktif, kedaluwarsa, atau habis → pesan error yang jelas). |
| FR-INV-05 | Pemakaian kode dihitung **saat registrasi berhasil diverifikasi** (bukan saat email dikirim), secara atomik supaya tidak bisa dipakai melebihi batas. |

### 5.3 Registrasi dan login (FR-AUTH)

| ID | Requirement |
|---|---|
| FR-AUTH-01 | **Registrasi:** pengguna mengisi kode undangan, nama tampilan, dan email → menerima OTP → memasukkan OTP → akun dibuat dan langsung login. |
| FR-AUTH-02 | **Login:** pengguna mengisi email → menerima OTP → memasukkan OTP → login. Tidak ada password. |
| FR-AUTH-03 | Jika email login belum terdaftar, pesan yang ditampilkan tetap umum (*"If an account exists for this email, we've sent a code."*) plus tautan ke registrasi, supaya daftar email pengguna tidak bocor. |
| FR-AUTH-04 | Jika email registrasi sudah terdaftar, alur berubah menjadi login (kode undangan tidak terpakai). |
| FR-AUTH-05 | OTP: 6 digit, berlaku **10 menit**, maksimal **5 kali salah** per kode, sekali pakai. Disimpan dalam bentuk hash (HMAC-SHA-256 dengan secret server), bukan teks asli. |
| FR-AUTH-06 | Kirim ulang OTP: tombol aktif setelah **60 detik**; maksimal **5 email per jam per alamat** dan **20 per jam per IP**. Kode lama otomatis tidak berlaku saat kode baru dikirim. |
| FR-AUTH-07 | Email dikirim lewat **Cloudflare Email Service** (binding `send_email`) dari `noreply@masaril.dev`. Subjek berisi kode, mis. *"Your Spelling Bee Coach code: 482913"*, supaya mudah dilihat dari notifikasi ponsel. Isi email berformat HTML + teks biasa. |
| FR-AUTH-08 | Kolom OTP mendukung *paste* dan autofill kode dari email/SMS di iOS (`autocomplete="one-time-code"`, `inputmode="numeric"`). |
| FR-AUTH-09 | Sesi login: token acak 32 byte di cookie `HttpOnly; Secure; SameSite=Lax`, disimpan di server sebagai hash, berlaku **30 hari** dan diperpanjang otomatis saat aktif. |
| FR-AUTH-10 | Pengguna bisa logout. Logout menghapus sesi di server. |

### 5.4 Home dan pengaturan latihan (FR-SETUP)

| ID | Requirement |
|---|---|
| FR-SETUP-01 | Home menampilkan: tombol **Start practice**, jumlah *My tricky words*, ringkasan progres (akurasi 7 hari terakhir, jumlah kata yang dikuasai), dan 3 sesi terakhir. |
| FR-SETUP-02 | Pengguna memilih **mode**: *Study* (untimed) atau *Exam* (timed), dengan penjelasan singkat masing-masing. |
| FR-SETUP-03 | Pengguna memilih **jumlah kata**: tombol cepat 5 / 10 / 20 / 30, atau isian bebas **1–50**. |
| FR-SETUP-04 | Pengguna memilih **sumber kata**: *All words* atau *My tricky words* (hanya aktif jika daftar tidak kosong; jumlah dibatasi oleh isi daftar). |
| FR-SETUP-05 | Pengguna **BOLEH** memilih tingkat kesulitan: *All levels*, *Easier* (level 2), *Medium* (level 3), *Harder* (level 4). |
| FR-SETUP-06 | Pengguna memilih **cara menjawab**: *Speak* (default) atau *Type*. Saat memilih *Type*, tampil keterangan: *"Typing practises your spelling only. In a real spelling bee you answer out loud, so the speaking routine (say the word, spell it, say it again) is not checked in typing mode."* |
| FR-SETUP-07 | Kata dipilih acak tanpa pengulangan dalam satu sesi. Kata yang muncul di sesi terakhir pengguna **SEBAIKNYA** diprioritaskan paling belakang jika jumlah kata di pool masih cukup. |
| FR-SETUP-08 | Sebelum sesi suara pertama di perangkat tersebut, aplikasi menjalankan **cek mikrofon**: minta izin, tampilkan meter level suara, dan tombol *"Sounds good"*. Jika izin ditolak, tampilkan cara mengaktifkannya (per browser) dan tawarkan beralih ke *Type*. |

### 5.5 Tutorial cara menjawab (FR-TUT)

| ID | Requirement |
|---|---|
| FR-TUT-01 | Sebelum sesi dimulai (Study maupun Exam), tampil layar **"How to answer"** dengan dua pilihan: **"Show me how"** dan **"Skip, start now"**. |
| FR-TUT-02 | Tutorial menjelaskan 4 langkah: (1) **Say the word**, (2) **Spell it letter by letter**, (3) **Say the word again**, (4) **Press Submit**. |
| FR-TUT-03 | Tutorial menampilkan **contoh nyata dengan audio**: examiner membacakan soal, lalu peserta menjawab. Examiner dan peserta adalah **dua suara berbeda gender, beraksen British**, dibuat dengan ElevenLabs. Teks transkrip tampil dan langkah yang sedang diputar disorot. |
| FR-TUT-04 | Tutorial memuat tips: ucapkan huruf dengan jelas dan beri jeda kecil; "double S" boleh; **huruf yang sudah diucapkan tidak boleh diganti** (dianggap salah, sesuai aturan resmi). Di Study mode pengguna bisa merekam ulang sebelum Submit. |
| FR-TUT-05 | Tutorial juga menjelaskan aturan mode yang dipilih (jumlah Listen di Study; dua kali bacaan dan timer di Exam). |
| FR-TUT-06 | Ada centang **"Don't show this again"**, disimpan per pengguna di server. Tutorial selalu bisa dibuka lagi dari menu **Help**. |
| FR-TUT-07 | Untuk cara menjawab *Type*, tutorial versi singkat (tanpa contoh audio jawaban). |

### 5.6 Study mode (FR-STUDY)

| ID | Requirement |
|---|---|
| FR-STUDY-01 | Setiap kata menampilkan: nomor (*Word 3 of 10*), progress bar, tombol **Listen**, dan keterangan *"You can listen to each word up to 2 times."* |
| FR-STUDY-02 | Audio tidak diputar otomatis. Klik **Listen** memutar file soal (kata → kalimat → kata). |
| FR-STUDY-03 | Penghitung jatah tampil di tombol: *"Listen (2 left)"* → *"Listen again (1 left)"* → *"No listens left"* (nonaktif). |
| FR-STUDY-04 | Tombol Listen **nonaktif selama audio diputar**, sehingga klik ganda tidak menghabiskan jatah. Satu putaran dihitung saat audio mulai diputar. |
| FR-STUDY-05 | Tombol **Definition** memutar audio definisi. Tidak dihitung ke jatah Listen. Jenis kata (*noun*, *verb*, …) ditampilkan di dekatnya. |
| FR-STUDY-06 | Tombol rekam (*Speak*) atau kolom ketik (*Type*) aktif setelah Listen pertama selesai. |
| FR-STUDY-07 | Rekaman: tekan **Record** → indikator merekam + meter level + durasi → tekan **Stop**. Setelah itu tersedia **Play my answer**, **Record again**, dan **Submit**. Durasi maksimal rekaman **60 detik** (berhenti otomatis). |
| FR-STUDY-08 | Setelah Submit, jawaban **langsung dinilai** (status *Checking your answer…*) lalu tampil kartu hasil: Benar/Salah, ejaan yang benar (dan varian yang diterima), **"What we heard"** (huruf yang didengar AI, huruf salah disorot terhadap ejaan benar), cek prosedur, dan feedback singkat. |
| FR-STUDY-09 | Jika suara tidak terdengar jelas (lihat §6), hasil berstatus **"We couldn't hear you clearly"** dan pengguna bisa **Try again** maksimal 2 kali per kata tanpa dinilai salah. |
| FR-STUDY-10 | Tombol **"I was misheard"** di kartu hasil (mode suara) untuk melaporkan AI salah dengar. Laporan disimpan untuk evaluasi; skor tidak berubah otomatis. |
| FR-STUDY-11 | Tombol **Next word**. Setelah kata terakhir, tampil halaman ringkasan sesi (§5.10). |
| FR-STUDY-12 | Pengguna bisa keluar kapan saja (*End session*). Kata yang sudah dijawab tetap tersimpan; sesi ditandai *ended early*. |
| FR-STUDY-13 | Di mode *Speak*, tersedia tautan kecil **"Type instead"** per kata untuk kasus darurat (mis. tempat bising). Attempt tersebut dicatat sebagai *typed*. |

### 5.7 Exam mode (FR-EXAM)

| ID | Requirement |
|---|---|
| FR-EXAM-01 | Layar sebelum ujian menjelaskan aturan: *"Each word is read twice, with a 3-second pause. There is no Listen button. After the second reading you have 45 seconds to answer. Recording starts automatically. When time runs out, your answer is submitted automatically. Results are shown at the end."* |
| FR-EXAM-02 | Tombol **Start exam** wajib ditekan untuk memulai. Klik ini membuka izin audio dan mikrofon (syarat Safari iOS). |
| FR-EXAM-03 | Untuk setiap kata, audio soal diputar **otomatis 2 kali** dengan **jeda 3 detik**. Layar menampilkan status *"Reading 1 of 2"* / *"Pause"* / *"Reading 2 of 2"*. Tidak ada tombol Listen maupun Definition. |
| FR-EXAM-04 | **Timer jawab 45 detik dimulai setelah bacaan kedua selesai.** Timer tidak berjalan selama audio diputar. Tampil sebagai cincin hitung mundur; berubah warna di 10 detik terakhir. |
| FR-EXAM-05 | Mode *Speak*: rekaman **mulai otomatis** saat timer mulai (bukan selama audio diputar, supaya suara speaker tidak ikut terekam). Tombol **Submit answer** menghentikan rekaman dan mengirim jawaban. Tidak ada *Record again*. |
| FR-EXAM-06 | Mode *Type*: kolom ketik aktif saat timer mulai; Enter atau tombol Submit mengirim jawaban. |
| FR-EXAM-07 | **Saat waktu habis, jawaban otomatis tersubmit** (rekaman atau teks yang ada) dan lanjut ke kata berikutnya. Jika tidak ada suara atau teks, attempt berstatus *No answer*. |
| FR-EXAM-08 | Jeda transisi 2 detik antar kata (*"Next word…"*). Hasil per kata **tidak** ditampilkan selama ujian. |
| FR-EXAM-09 | Penilaian setiap jawaban berjalan **di latar belakang** segera setelah submit, supaya hasil siap ketika ujian selesai. Rekaman disimpan di memori browser sampai penilaiannya selesai. |
| FR-EXAM-10 | Setelah kata terakhir, tampil halaman hasil lengkap (§5.10). Jika masih ada penilaian berjalan, tampil *"Scoring 2 more answers…"* dan hasil terisi saat selesai. |
| FR-EXAM-11 | Jika halaman dimuat ulang atau ditutup di tengah ujian, sesi bisa **dilanjutkan** dari kata berikutnya; kata yang terputus dicatat *No answer*. |
| FR-EXAM-12 | *Quit exam* meminta konfirmasi. Sesi ditandai *ended early*; kata yang sudah dijawab tetap dinilai. |
| FR-EXAM-13 | Parameter **WAJIB** bisa diatur di konfigurasi server tanpa mengubah kode: `EXAM_READ_COUNT=2`, `EXAM_GAP_SECONDS=3`, `EXAM_ANSWER_SECONDS=45`. |

### 5.8 Merekam dan mengirim jawaban (FR-REC)

| ID | Requirement |
|---|---|
| FR-REC-01 | Audio direkam di browser sebagai **PCM mono 16 kHz** dan dikirim sebagai **WAV** (format sama di semua browser, didukung Gemini). Maksimal 60 detik (~1,9 MB). |
| FR-REC-02 | Sebelum dikirim, aplikasi mendeteksi rekaman yang hampir sunyi. Di Study mode tampil *"We didn't hear anything. Check your microphone and try again."* tanpa memanggil AI. |
| FR-REC-03 | Jika pengiriman gagal (jaringan atau server), klien mencoba ulang otomatis 2 kali (backoff 1 dan 3 detik). Jika tetap gagal: Study mode menampilkan *Try again* atau *Type instead*; Exam mode menandai *Not scored yet* dengan tombol *Retry scoring* di halaman hasil. |
| FR-REC-04 | Rekaman **tidak pernah disimpan di server**. Rekaman hanya diteruskan ke Gemini untuk dinilai, lalu dibuang. |

### 5.9 Penilaian (FR-SCORE)

Detail rubrik ada di §6.

| ID | Requirement |
|---|---|
| FR-SCORE-01 | **Langkah 1 – Gemini mendengar (blind):** audio dikirim ke Gemini (model dari `GEMINI_MODEL`, default `gemini-4-hydrogen`) **tanpa memberi tahu kata yang benar**, supaya AI tidak "mendengar" ejaan yang benar padahal pengguna salah. Output JSON terstruktur (§6.2). |
| FR-SCORE-02 | **Langkah 2 – Kode menentukan benar/salah:** urutan huruf hasil Gemini dibandingkan dengan kata dan semua variannya secara deterministik oleh kode (bukan AI). |
| FR-SCORE-03 | **Langkah 3 – Claude Sonnet memberi feedback:** model dari `CLAUDE_MODEL` (default Sonnet terbaru, `claude-sonnet-5-5`) menerima kata, varian, definisi, trap, huruf yang didengar dan putusan dari langkah 2, lalu menulis feedback singkat. **Sonnet tidak boleh mengubah putusan.** |
| FR-SCORE-04 | Jawaban ketik melewati langkah 1 (tidak ada audio); langkah 2 dan 3 tetap berjalan. |
| FR-SCORE-05 | Jika Sonnet gagal, hasil tetap tampil dengan feedback template (mis. *"The correct spelling is …"*). Jika Gemini gagal, berlaku FR-REC-03. |
| FR-SCORE-06 | Batas biaya: maksimal **`DAILY_AI_LIMIT` = 150** penilaian AI per pengguna per hari (reset 00:00 WIB). Saat tercapai, pengguna tetap bisa berlatih dengan *Type*. Admin tidak dibatasi. |
| FR-SCORE-07 | Setiap panggilan AI dicatat: penyedia, model, status, latensi, jumlah token (untuk pemantauan biaya). Tanpa isi audio. |

### 5.10 Hasil sesi (FR-RES)

| ID | Requirement |
|---|---|
| FR-RES-01 | Ringkasan: skor `benar / total`, persentase, durasi sesi, mode, cara menjawab. |
| FR-RES-02 | Tabel semua kata: nomor, **ejaan benar**, **jawaban pengguna** (huruf yang didengar atau diketik, huruf salah disorot), status (Correct / Incorrect / Unclear / No answer), cek prosedur (mode suara), feedback. Di ponsel tampil sebagai kartu yang bisa dibuka-tutup. |
| FR-RES-03 | Tombol untuk memutar audio soal dan definisi setiap kata di halaman hasil (tanpa batas). |
| FR-RES-04 | Tombol **Practise these mistakes** (memulai sesi Study dari kata-kata yang salah di sesi ini) dan **Back to home**. |
| FR-RES-05 | Setelah sesi selesai, tampil survei singkat opsional (FR-FB-01). |

### 5.11 Riwayat, progres dan My tricky words (FR-HIST)

Server (D1) adalah sumber data utama. Setiap attempt disimpan sebagai baris tersendiri, dan semua statistik dihitung dari data tersebut. Riwayat tetap sama di semua perangkat.

| ID | Requirement |
|---|---|
| FR-HIST-01 | **History:** daftar sesi (tanggal, mode, cara menjawab, jumlah kata, skor, durasi), terbaru di atas, dengan paginasi. Klik sesi membuka halaman hasil sesi tersebut (§5.10). |
| FR-HIST-02 | **Progress:** total kata yang dilatih, akurasi keseluruhan dan 7 hari terakhir, grafik akurasi per sesi (tren), akurasi per kategori trap (kekuatan/kelemahan), dan jumlah kata dikuasai. |
| FR-HIST-03 | **My tricky words:** kata **masuk** daftar saat dijawab salah (Incorrect atau No answer; *Unclear* dan *Not scored* tidak dihitung). Kata **keluar** dari daftar setelah dijawab benar **2 kali berturut-turut** di sesi berikutnya. |
| FR-HIST-04 | Halaman *My tricky words* menampilkan kata, kategori trap, berapa kali salah, dan *streak* benar saat ini. Ada tombol **Practise my tricky words**. |
| FR-HIST-05 | Kata **dikuasai** (*mastered*): dijawab benar minimal 2 kali dan jawaban terakhirnya benar. |
| FR-HIST-06 | Jawaban dengan *Speak* maupun *Type* sama-sama dihitung di statistik. Progress bisa difilter per cara menjawab. |

### 5.12 Profil dan pengaturan (FR-SET)

| ID | Requirement |
|---|---|
| FR-SET-01 | Ubah nama tampilan. Email hanya ditampilkan (tidak bisa diubah di v1). |
| FR-SET-02 | Kecepatan audio: 0.8× / 0.9× / 1.0× (default 1.0×, pitch tetap). Berlaku untuk Study dan Exam. |
| FR-SET-03 | Cara menjawab default (*Speak* / *Type*) dan tampilkan tutorial (on/off). |
| FR-SET-04 | **Delete my account**: menghapus akun dan semua datanya setelah konfirmasi dengan OTP. |

### 5.13 Feedback dan UAT (FR-FB)

| ID | Requirement |
|---|---|
| FR-FB-01 | Setelah sesi selesai: *"How was this session?"* rating 1–5 bintang + komentar opsional. Bisa dilewati. |
| FR-FB-02 | Menu **Send feedback** kapan saja: kategori (Bug / Idea / Other), teks, dan otomatis menyertakan halaman serta info perangkat (browser, OS, ukuran layar). |
| FR-FB-03 | Laporan *"I was misheard"* (FR-STUDY-10) tercatat dengan attempt terkait. |

### 5.14 Admin (FR-ADMIN)

| ID | Requirement |
|---|---|
| FR-ADMIN-01 | Halaman `/admin` hanya untuk peran admin (dicek di server). |
| FR-ADMIN-02 | **Invites:** buat, salin, nonaktifkan kode; lihat label, pemakaian, kedaluwarsa, dan pengguna yang memakai kode. |
| FR-ADMIN-03 | **Users:** nama, email, label undangan, tanggal bergabung, terakhir aktif, jumlah sesi, akurasi, perangkat yang dipakai. |
| FR-ADMIN-04 | **UAT overview:** jumlah penguji yang menyelesaikan ≥1 sesi, sesi per mode dan per cara menjawab, cakupan perangkat (iPhone/iPad/Android/desktop), rata-rata rating, daftar feedback, laporan *misheard* + tingkat laporannya, pemakaian AI hari ini. |
| FR-ADMIN-05 | **Export** semua data UAT (pengguna tanpa email lengkap, sesi, attempt, feedback) sebagai JSON dan CSV untuk laporan workshop. |

---

## 6. Rubrik penilaian

### 6.1 Ringkasan rubrik

| Aspek | Nilai | Pengaruh ke skor |
|---|---|---|
| **Ejaan** (huruf dan urutannya) | Correct / Incorrect | **Skor utama**: 1 atau 0 per kata |
| Mengucapkan kata di awal | Yes / No | Catatan prosedur (tidak mengurangi skor) |
| Mengucapkan kata di akhir | Yes / No | Catatan prosedur (tidak mengurangi skor) |
| Mengganti huruf yang sudah diucapkan (*self-correction*) | — | **Incorrect**, sesuai aturan resmi spelling bee |
| "Double S", "double L", dll. | — | Diterima sebagai dua huruf yang sama |
| Huruf besar/kecil | — | Diabaikan (mis. *February*, *Wednesday*) |
| Varian ejaan (UK/US) di `variants` | — | Semua varian diterima |
| Suara tidak jelas atau ada huruf yang tidak terdengar | — | **Unclear**: Study → boleh coba lagi; Exam → dihitung 0 dan diberi tanda *Unclear audio* |
| Tidak ada suara / teks | — | **No answer** = 0 |

Skor sesi = jumlah Correct ÷ jumlah kata × 100%. Kata *Not scored* (gagal teknis) tidak dihitung
dalam pembagi sampai berhasil dinilai ulang.

**Skor prosedur** (mode suara) ditampilkan terpisah: 0–2 per kata (1 poin untuk kata di awal, 1 poin
untuk kata di akhir), dengan ringkasan di hasil sesi mis. *"Speaking routine: 17/20"*.

### 6.2 Output Gemini (langkah 1)

Prompt meminta Gemini menuliskan apa yang **benar-benar diucapkan**, tanpa mengoreksi. Output dipaksa
JSON dengan *response schema*, `temperature = 0`:

```json
{
  "speech_detected": true,
  "first_word": "necessary",
  "letters": ["N", "E", "C", "E", "S", "S", "A", "R", "Y"],
  "last_word": "necessary",
  "used_double": true,
  "self_correction": false,
  "unclear_letters": [],
  "clarity": "clear",
  "raw_transcript": "Necessary. N, E, C, E, double S, A, R, Y. Necessary."
}
```

- `letters`: huruf besar A–Z; "double S" sudah dipecah menjadi `S, S`; huruf yang tidak jelas ditulis `"?"`.
- `self_correction`: `true` jika pengguna mengganti atau mengulang huruf yang sudah diucapkan (mis. "…C, E, no, C, I…").
- `clarity`: `clear` / `partly_unclear` / `unclear`.

### 6.3 Aturan putusan (langkah 2, kode)

1. `speech_detected = false` → **No answer**.
2. `clarity = unclear` atau `letters` berisi `"?"` → **Unclear**.
3. `self_correction = true` → **Incorrect** (alasan: *"Letters were changed after being said"*).
4. `letters` digabung = salah satu varian (tanpa membedakan huruf besar/kecil) → **Correct**.
5. Selain itu → **Incorrect**.

Prosedur: `said_word_start = first_word ≠ null`, `said_word_end = last_word ≠ null`. Yang dicek
adalah **ada tidaknya** kata yang diucapkan, bukan kecocokan transkripsinya, karena Gemini mendengar
secara blind dan bisa salah menulis kata yang sulit.

Untuk tampilan *"What we heard"*, huruf jawaban disejajarkan dengan ejaan benar (Levenshtein alignment)
dan setiap huruf ditandai sama / salah / kurang / lebih.

### 6.4 Output Claude Sonnet (langkah 3)

```json
{
  "feedback": "So close! You wrote one S, but necessary has a double S.",
  "tip": "Remember: one Collar and two Sleeves — 1 C, 2 S.",
  "possible_mishearing": false
}
```

- `feedback` maksimal 2 kalimat, ramah, bahasa Inggris sederhana.
- `tip`: trik mengingat yang terkait kategori trap kata tersebut.
- `possible_mishearing = true` jika perbedaannya hanya pada pasangan huruf yang bunyinya mirip
  (mis. M/N, B/P/D/V, F/S, A/H/J/K). Hasilnya: tombol *"I was misheard"* disorot di Study mode.

### 6.5 Target kualitas penilaian

| Metrik | Target |
|---|---|
| Akurasi huruf Gemini pada set uji sintetis (§13.4) | ≥ 95% per huruf, ≥ 90% per kata |
| Putusan benar/salah sesuai kunci di set uji | ≥ 90% |
| Waktu sampai hasil tampil (Study, P90) | ≤ 8 detik |
| Tingkat laporan *misheard* saat UAT | ≤ 10% attempt suara |

---

## 7. Daftar layar dan alur

| Layar | Route | Akses |
|---|---|---|
| Landing | `/` | Publik |
| Register (kode undangan, nama, email) | `/register` | Publik |
| Sign in (email) | `/signin` | Publik |
| Verify code (OTP) | `/verify` | Publik |
| Home | `/home` | Login |
| Practice setup | `/practice/new` | Login |
| Mic check | `/practice/mic-check` | Login |
| How to answer (tutorial) | `/practice/how-to` | Login |
| Study session | `/practice/:sessionId` | Login |
| Exam: aturan + Start exam | `/practice/:sessionId/start` | Login |
| Exam session | `/practice/:sessionId` | Login |
| Session results | `/sessions/:sessionId` | Login |
| History | `/history` | Login |
| Progress | `/progress` | Login |
| My tricky words | `/tricky-words` | Login |
| Settings | `/settings` | Login |
| Help (aturan, cara menjawab, FAQ) | `/help` | Login |
| Admin | `/admin` | Admin |

Alur utama:

```
Landing → Register (invite + name + email) → Verify code → Home
Landing → Sign in (email) → Verify code → Home
Home → Practice setup → [Mic check: pertama kali] → How to answer (Show me / Skip)
     → Study session → Results → (survei) → Home
     → Exam: aturan → Start exam → Exam session → Results → (survei) → Home
```

Navigasi: bar atas di desktop/tablet, bar bawah (Home, Practice, Progress, Menu) di ponsel. Selama sesi
latihan berjalan, navigasi disembunyikan (mode fokus).

---

## 8. Requirement non-fungsional

### 8.1 Responsif dan perangkat (NFR-RESP)

| ID | Requirement |
|---|---|
| NFR-RESP-01 | Tampilan **WAJIB** bisa dipakai dengan nyaman dari lebar 360 px (ponsel kecil) sampai 1440 px+ (desktop), potret dan lanskap, termasuk iPad. |
| NFR-RESP-02 | Browser yang didukung: Safari iOS/iPadOS 16.4+, Chrome dan Edge 2 versi terakhir (desktop dan Android), Firefox terbaru (*best effort*, rekaman harus tetap jalan). |
| NFR-RESP-03 | Target sentuh minimal 44 × 44 px. Tombol utama sesi latihan (Listen, Record, Submit) mudah dijangkau ibu jari di ponsel. |
| NFR-RESP-04 | Tidak ada scroll horizontal. Halaman sesi latihan muat dalam satu layar ponsel tanpa scroll. |

### 8.2 Desain (NFR-UI)

| ID | Requirement |
|---|---|
| NFR-UI-01 | Tampilan **WAJIB** rapi dan profesional, dengan *design system* yang konsisten: token warna, tipografi, spasi, radius, bayangan; komponen tombol, kartu, input, badge, toast, dialog. |
| NFR-UI-02 | Identitas visual: nama **Spelling Bee Coach**, warna utama madu/kuning dengan aksen gelap, motif heksagon yang halus, ikon konsisten (satu set ikon). |
| NFR-UI-03 | State lengkap untuk setiap layar: loading (skeleton), kosong (*empty state*), error, sukses. |
| NFR-UI-04 | Animasi mikro yang halus (transisi kartu, cincin timer, meter suara) dan menghormati `prefers-reduced-motion`. |
| NFR-UI-05 | Kontras warna memenuhi WCAG 2.1 AA. |

### 8.3 Aksesibilitas (NFR-A11Y)

| ID | Requirement |
|---|---|
| NFR-A11Y-01 | Semua fungsi bisa dioperasikan dengan keyboard (mis. Space = Listen/Record, Enter = Submit). Fokus terlihat jelas. |
| NFR-A11Y-02 | Timer, status rekaman, dan hasil diumumkan lewat `aria-live` untuk pembaca layar. |
| NFR-A11Y-03 | Audio tutorial punya transkrip teks. |

### 8.4 Kinerja (NFR-PERF)

| ID | Requirement |
|---|---|
| NFR-PERF-01 | LCP halaman muka ≤ 2,5 detik di 4G; JavaScript awal ≤ 200 KB (gzip). |
| NFR-PERF-02 | Audio kata berikutnya di-*prefetch* selama kata sekarang dikerjakan; audio mulai diputar ≤ 300 ms setelah Listen ditekan (jika sudah di-cache). |
| NFR-PERF-03 | File audio di-cache browser (`Cache-Control: public, max-age=31536000, immutable`, nama file unik). |
| NFR-PERF-04 | Waktu hasil Study ≤ 8 detik P90 (lihat §6.5). |

### 8.5 Keandalan (NFR-REL)

| ID | Requirement |
|---|---|
| NFR-REL-01 | Error mikrofon (izin ditolak, tidak ada perangkat, dipakai aplikasi lain) ditangani dengan pesan jelas dan opsi *Type*. |
| NFR-REL-02 | Jika koneksi terputus, tampil banner *"You're offline"*; jawaban yang belum terkirim disimpan di memori dan dikirim saat online. |
| NFR-REL-03 | Sesi Exam bisa dilanjutkan setelah reload (FR-EXAM-11). |
| NFR-REL-04 | Jika file audio gagal dimuat, fallback ke `speechSynthesis` browser dengan suara en-GB, dengan keterangan *"Backup voice"*. |

### 8.6 Keamanan (NFR-SEC)

| ID | Requirement |
|---|---|
| NFR-SEC-01 | Hanya HTTPS. Header keamanan: CSP ketat, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (`microphone=(self)`). |
| NFR-SEC-02 | Semua endpoint tulis memerlukan header `X-SB: 1` dan pengecekan `Origin`, ditambah cookie `SameSite=Lax` (perlindungan CSRF). |
| NFR-SEC-03 | Validasi input di server (zod) untuk semua endpoint; batas ukuran upload audio 2,5 MB dan tipe `audio/wav`. |
| NFR-SEC-04 | Rate limit: OTP (FR-AUTH-06), penilaian AI (FR-SCORE-06), dan permintaan API umum per pengguna. |
| NFR-SEC-05 | API key (Gemini, Anthropic) dan secret OTP disimpan sebagai **Worker secrets**, tidak pernah ada di repo atau dikirim ke browser. |
| NFR-SEC-06 | Jawaban (daftar kata dan ejaan) **tidak dikirim ke browser sebelum kata dijawab**. File audio memakai ID acak (bukan nama kata), dan klien hanya menerima ID audio untuk kata yang sedang aktif. |
| NFR-SEC-07 | Endpoint admin dicek perannya di server, bukan hanya disembunyikan di UI. |

### 8.7 Privasi (NFR-PRIV)

| ID | Requirement |
|---|---|
| NFR-PRIV-01 | Rekaman suara **tidak disimpan** di server; hanya transkrip huruf dan hasil penilaian. |
| NFR-PRIV-02 | Halaman muka dan halaman registrasi menjelaskan secara singkat: rekaman dikirim ke Google Gemini untuk didengar, transkripnya ke Anthropic Claude untuk feedback, dan rekaman tidak disimpan. |
| NFR-PRIV-03 | Log server tidak berisi email lengkap, OTP, atau token. |
| NFR-PRIV-04 | Pengguna bisa menghapus akun dan semua datanya (FR-SET-04). |

### 8.8 Kualitas kode, pengujian dan deployment (NFR-OPS)

| ID | Requirement |
|---|---|
| NFR-OPS-01 | TypeScript di frontend dan Worker; lint + format otomatis. |
| NFR-OPS-02 | Unit test: aturan putusan (§6.3), alignment huruf, OTP, kode undangan, statistik tricky words. |
| NFR-OPS-03 | Integration test API di runtime Workers (Vitest + `@cloudflare/vitest-pool-workers`) dengan D1 lokal dan AI di-*mock*. |
| NFR-OPS-04 | E2E Playwright untuk alur utama, memakai mikrofon palsu Chromium (`--use-file-for-fake-audio-capture`) dengan file jawaban sintetis dari ElevenLabs. |
| NFR-OPS-05 | CI di GitHub Actions: lint, test, build untuk setiap PR. |
| NFR-OPS-06 | Deploy ke Cloudflare Workers (Workers Builds dari branch `main`); migrasi D1 berversi di `migrations/`. |
| NFR-OPS-07 | Observability: Workers Logs aktif; tabel `ai_calls` untuk biaya dan latensi AI. |

---

## 9. Arsitektur dan tech stack

```
 Browser (iPhone / iPad / Android / laptop)
   React SPA (Vite build)  ── static assets: /assets/*, /audio/words/*, /audio/definitions/*, /audio/tutorial/*
        │  /api/*  (JSON; multipart untuk audio; cookie session; header X-SB: 1)
        ▼
 ┌───────────────────────────── Cloudflare Worker "spellingbee" ─────────────────────────────┐
 │  Static Assets (SPA + audio)                                                                │
 │  Hono router /api/*                                                                         │
 │    auth (invite, OTP, session) ── send_email binding ──► Cloudflare Email Service           │
 │    practice sessions & attempts                                                             │
 │    scoring: WAV ──► Gemini (blind transcript) ──► aturan kode ──► Claude Sonnet (feedback)  │
 │    history / progress / tricky words / feedback / admin                                     │
 │  D1 database "spellingbee-db"                                                               │
 └─────────────────────────────────────────────────────────────────────────────────────────────┘
 Domain: spellingbee.masaril.dev (Custom Domain Worker)
```

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend | React + TypeScript + Vite, Tailwind CSS, React Router | Komponen rapi dan konsisten untuk UI yang *polished*; build kecil |
| Grafik progres | Recharts (atau SVG ringan) | Grafik tren dan kategori trap |
| Rekaman | Web Audio API + AudioWorklet → WAV 16 kHz mono | Format sama di Safari dan Chrome |
| Backend | Cloudflare Worker + Hono + zod | Satu Worker untuk aset dan API |
| Database | Cloudflare D1 | Sama dengan english-quiz, cukup untuk skala ini |
| Email | Cloudflare Email Service (`send_email` binding) | Domain sudah di Cloudflare; tanpa vendor tambahan |
| AI dengar | Gemini REST API, `GEMINI_MODEL=gemini-4-hydrogen` | Pemahaman audio, output JSON terstruktur |
| AI feedback | Anthropic SDK, `CLAUDE_MODEL=claude-sonnet-5-5` | Feedback berkualitas, bisa dibatasi format JSON |
| Audio contoh | ElevenLabs (dibuat sekali, disimpan sebagai file statis) | Suara British, dua gender berbeda |
| Test | Vitest, `@cloudflare/vitest-pool-workers`, Playwright | Unit, integrasi, E2E |

Konfigurasi (`wrangler.jsonc` vars / secrets):

| Nama | Jenis | Default / contoh |
|---|---|---|
| `GEMINI_API_KEY` | secret | — |
| `ANTHROPIC_API_KEY` | secret | — |
| `OTP_SECRET`, `SESSION_SECRET` | secret | string acak 32 byte |
| `GEMINI_MODEL` | var | `gemini-4-hydrogen` |
| `CLAUDE_MODEL` | var | `claude-sonnet-5-5` |
| `ADMIN_EMAILS` | var | email pemilik (dipisah koma) |
| `EMAIL_FROM` | var | `Spelling Bee Coach <noreply@masaril.dev>` |
| `APP_URL` | var | `https://spellingbee.masaril.dev` |
| `EXAM_READ_COUNT`, `EXAM_GAP_SECONDS`, `EXAM_ANSWER_SECONDS` | var | `2`, `3`, `45` |
| `STUDY_MAX_LISTENS`, `MAX_RECORDING_SECONDS` | var | `2`, `60` |
| `DAILY_AI_LIMIT` | var | `150` |

---

## 10. Model data

Tabel D1 (ringkas; tipe lengkap ditulis di file migrasi):

| Tabel | Kolom penting |
|---|---|
| `users` | `id`, `email` (unik, huruf kecil), `name`, `role` (`learner`/`admin`), `invite_id`, `prefs` (JSON: tutorial, kecepatan, cara menjawab), `created_at`, `last_seen_at` |
| `invites` | `id`, `code` (unik), `label`, `max_uses`, `used_count`, `expires_at`, `disabled`, `created_by`, `created_at` |
| `otp_codes` | `id`, `email`, `purpose` (`register`/`login`/`delete`), `code_hash`, `invite_id`, `pending_name`, `attempts`, `expires_at`, `consumed_at`, `ip_hash`, `created_at` |
| `auth_sessions` | `id`, `user_id`, `token_hash`, `user_agent`, `created_at`, `expires_at`, `last_used_at` |
| `practice_sessions` | `id`, `user_id`, `mode` (`study`/`exam`), `method` (`speak`/`type`), `source` (`all`/`tricky`/`retry`), `level`, `word_ids` (JSON urutan kata), `current_index`, `status` (`active`/`completed`/`ended_early`), `correct`, `scored`, `total`, `device` (JSON), `started_at`, `finished_at` |
| `attempts` | `id`, `session_id`, `user_id`, `idx`, `word_id`, `method`, `listens_used`, `definition_plays`, `retry_count`, `answer_ms`, `typed_text`, `transcript` (JSON Gemini), `letters`, `verdict` (`correct`/`incorrect`/`unclear`/`no_answer`/`not_scored`), `said_word_start`, `said_word_end`, `self_correction`, `feedback` (JSON Sonnet), `misheard_reported`, `created_at`, `scored_at` |
| `word_stats` | PK (`user_id`, `word_id`): `attempts`, `correct`, `wrong`, `streak`, `in_tricky`, `last_result`, `last_seen_at` |
| `feedback` | `id`, `user_id`, `session_id`, `kind` (`session_rating`/`bug`/`idea`/`other`), `rating`, `comment`, `page`, `device` (JSON), `created_at` |
| `ai_calls` | `id`, `user_id`, `attempt_id`, `provider`, `model`, `status`, `latency_ms`, `input_tokens`, `output_tokens`, `created_at` |

---

## 11. API

Semua respons JSON. Endpoint tulis memerlukan `X-SB: 1`. Error berbentuk `{"error": "<code>", "message": "..."}`.

| Method | Path | Keterangan |
|---|---|---|
| POST | `/api/auth/register/start` | `{inviteCode, name, email}` → validasi kode, kirim OTP |
| POST | `/api/auth/login/start` | `{email}` → kirim OTP (respons selalu umum) |
| POST | `/api/auth/verify` | `{email, code}` → buat akun (jika registrasi) + set cookie sesi |
| POST | `/api/auth/logout` | Hapus sesi |
| GET | `/api/me` | Profil, peran, prefs, sisa kuota AI hari ini |
| PATCH | `/api/me` | Ubah nama / prefs |
| POST | `/api/me/delete/start`, `/api/me/delete/confirm` | Hapus akun dengan OTP |
| POST | `/api/sessions` | `{mode, method, count, source, level}` → buat sesi, kembalikan konfigurasi timing dan kata pertama (hanya ID audio) |
| GET | `/api/sessions/:id` | Status sesi; untuk sesi aktif hanya kata yang sedang dikerjakan; untuk sesi selesai hasil lengkap |
| GET | `/api/sessions/:id/words/:idx` | Data kata aktif: URL audio, URL definisi, jenis kata, jatah Listen |
| POST | `/api/sessions/:id/words/:idx/listen` | Catat satu Listen (server menolak jika jatah habis) |
| POST | `/api/sessions/:id/words/:idx/answer` | `multipart` (`audio` WAV) atau JSON `{typed}`, plus `answerMs` → nilai (Study: hasil langsung; Exam: hasil disimpan, respons hanya `{ok}`) |
| POST | `/api/sessions/:id/words/:idx/rescore` | Nilai ulang jawaban yang *Not scored* (audio dikirim lagi dari memori browser) |
| POST | `/api/sessions/:id/finish` | Tandai selesai / *ended early* |
| POST | `/api/attempts/:id/misheard` | Laporan AI salah dengar |
| GET | `/api/history?cursor=` | Daftar sesi |
| GET | `/api/progress` | Statistik progres |
| GET | `/api/tricky-words` | Daftar My tricky words |
| POST | `/api/feedback` | Rating sesi / feedback umum |
| GET/POST/PATCH | `/api/admin/invites` | Kelola kode undangan |
| GET | `/api/admin/users`, `/api/admin/overview` | Pengguna dan metrik UAT |
| GET | `/api/admin/export?format=json\|csv` | Ekspor data UAT |

---

## 12. Bank kata dan file audio

Sumber: repo `amiril84/english-quiz`, `public/data/quiz.json` (soal bertipe `spell`) dan
`public/audio/spell/` (lihat README english-quiz bagian 6.5).

- **200 kata**, tanpa duplikat. Level: 40 kata level 2, 100 kata level 3, 60 kata level 4.
- 8 kata punya varian ejaan (mis. *judgement / judgment*, *jewellery / jewelry*, *manoeuvre / maneuver*).
- 11 kategori trap, mis. *Greek, Latin & French roots* (55), *Double letters* (51), *Silent letters* (48).
- Kata terpanjang 15 huruf (*acknowledgement*). Waktu jawab 45 detik cukup untuk kata ini.

File di repo ini (sudah diimpor, total ±18 MB):

| Path | Isi | Jumlah |
|---|---|---|
| `public/audio/words/<id>.mp3` | Audio soal: **kata → contoh kalimat → kata** | 200 |
| `public/audio/definitions/<id>.mp3` | Audio definisi (dipakai di Study mode dan halaman hasil) | 200 |
| `data/words.json` | Data kata: `id`, `word`, `variants`, `variantLabels`, `pos`, `definition`, `sentence`, `level`, `traps`, `trapLabels`, `audio`, `audioDefinition`, `seg`, `source`, `sha256` | 1 |

- `<id>` adalah ID acak 10 karakter hex, bukan nama kata, supaya jawaban tidak terlihat dari URL audio (NFR-SEC-06).
- `data/words.json` **tidak** disajikan ke browser; hanya diimpor oleh Worker.
- `seg: [akhirKata, akhirKalimat]` (detik) tersedia jika nanti dibutuhkan untuk memutar bagian kata saja atau kalimat saja.
- `sha256` setiap file sudah dicocokkan dengan `snapshot/manifest.json` di english-quiz (400/400 sama).
- Audio tutorial (ElevenLabs) akan disimpan di `public/audio/tutorial/`.

**Catatan:** repo `spellingbee` saat ini **publik**, sedangkan `english-quiz` privat. File audio dan
`data/words.json` di repo ini bisa dilihat siapa saja di GitHub. Isinya hanya kata, definisi dan contoh
kalimat (tanpa data pribadi). Jika ingin dirahasiakan, ubah repo menjadi privat.

---

## 13. Rencana pengujian dan UAT

### 13.1 Penguji

Target **4 penguji** (1 cadangan dari syarat minimal 3). Masing-masing mendapat kode undangan sendiri
yang diberi label namanya, sehingga terlacak di dashboard admin.

| Kode | Penguji | Peran dalam uji | Fokus |
|---|---|---|---|
| T1 | Alia | Learner utama (pengguna sebenarnya) | Alur latihan lengkap, kenyamanan tutorial, akurasi AI mendengar |
| T2 | Istri | Pengguna dewasa awam | Registrasi/login lewat email, kejelasan instruksi, tampilan di ponsel |
| T3 | Adik | Pengguna dewasa awam | Exam mode, fallback mengetik, perangkat berbeda |
| T4 | Teaching Assistant | Evaluator workshop | Kelengkapan fitur vs requirement, kualitas UI, edge case |

### 13.2 Matriks perangkat

| Penguji | Perangkat utama | Browser |
|---|---|---|
| T1 Alia | iPad | Safari |
| T2 Istri | iPhone | Safari |
| T3 Adik | Android (atau laptop Windows) | Chrome |
| T4 TA | Laptop | Chrome / Edge |

Dengan ini semua target perangkat di NFR-RESP terwakili.

### 13.3 Skenario UAT

Setiap penguji menjalankan skenario berikut. Hasilnya dicentang di form UAT (Google Form atau tabel)
dan otomatis terlihat juga di dashboard admin.

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| UAT-01 | Buka landing page, registrasi dengan kode undangan, masukkan kode dari email | Akun dibuat, masuk ke Home |
| UAT-02 | Logout, lalu login lagi dengan email + kode | Berhasil masuk; riwayat tetap ada |
| UAT-03 | Mulai Study mode 5 kata, cara menjawab *Speak*, buka tutorial "Show me how" | Tutorial dan contoh audio terputar; centang *Don't show again* tersimpan |
| UAT-04 | Di Study mode, pakai Listen 2 kali | Tombol Listen nonaktif setelah 2 kali, keterangan jelas |
| UAT-05 | Jawab dengan suara sesuai prosedur; sengaja salah eja 1 kata | Hasil langsung tampil; kata salah disorot; feedback masuk akal |
| UAT-06 | Mulai Exam mode 5 kata, *Speak*; biarkan satu kata sampai waktu habis | Soal dibacakan 2× dengan jeda; auto-submit saat waktu habis; hasil lengkap di akhir |
| UAT-07 | Study mode 5 kata dengan *Type* | Keterangan fallback tampil; penilaian berjalan |
| UAT-08 | Buka My tricky words dan latih kata yang salah | Kata yang salah ada di daftar; bisa dilatih ulang |
| UAT-09 | Buka History dan Progress | Sesi sebelumnya dan statistik tampil benar |
| UAT-10 | Isi rating sesi dan kirim satu feedback | Tersimpan dan terlihat di admin |

### 13.4 Validasi teknis sebelum UAT (uji sintetis)

Sebelum diuji orang, akurasi penilaian diukur dulu dengan **set uji sintetis** buatan ElevenLabs:

- 30 file jawaban dengan suara British berbagai gender/usia: 15 ejaan benar, 10 salah (1 huruf salah,
  huruf hilang, huruf dobel), 3 tanpa kata di awal/akhir, 2 dengan *self-correction*.
- Dijalankan lewat pipeline penilaian; hasilnya dibandingkan dengan kunci → laporan akurasi (§6.5).
- Jika di bawah target, prompt Gemini atau pengaturannya disesuaikan sebelum UAT.
- File yang sama dipakai untuk E2E Playwright (NFR-OPS-04).

### 13.5 Bukti untuk laporan workshop

- Ekspor data UAT dari admin (FR-ADMIN-05): penguji, sesi, skor, perangkat, rating, feedback.
- Laporan akurasi AI (§13.4) dan tingkat laporan *misheard*.
- Screenshot/rekaman layar setiap penguji (minimal 1 per penguji).
- Daftar bug dan perbaikannya (GitHub Issues berlabel `uat`).

### 13.6 Putaran uji

1. **Uji internal** oleh pemilik (semua skenario, semua perangkat yang tersedia).
2. **UAT putaran 1** oleh T1–T4 → kumpulkan bug dan feedback.
3. **Perbaikan** bug *blocker* dan *major*.
4. **UAT putaran 2** (singkat, cukup skenario yang terdampak) → siap demo.

---

## 14. Milestone

| # | Milestone | Isi | Hasil |
|---|---|---|---|
| M0 | Requirement + aset | Dokumen ini, impor 400 file audio dan `data/words.json` | ✅ selesai |
| M1 | Fondasi | Scaffold Vite + Worker + D1, design system, landing, invite + OTP + email, deploy ke `spellingbee.masaril.dev` | Bisa registrasi dan login di produksi |
| M2 | Study mode + penilaian | Setup latihan, cek mikrofon, rekaman WAV, pipeline Gemini → aturan → Sonnet, fallback ketik, hasil sesi | Study mode lengkap |
| M3 | Exam mode + tutorial | Bacaan otomatis 2×, timer, auto-submit, penilaian latar belakang, resume; tutorial dengan audio ElevenLabs | Exam mode lengkap |
| M4 | Riwayat & admin | History, Progress, My tricky words, survei, admin (invite, users, UAT overview, export) | Fitur lengkap |
| M5 | QA & UAT | Uji sintetis akurasi, E2E, cek perangkat, UAT putaran 1–2, perbaikan | Siap demo |

---

## 15. Asumsi, prasyarat dan pertanyaan terbuka

**Prasyarat dari pemilik:**

- [ ] API key **Gemini** dan **Anthropic** (dipasang sebagai Worker secrets).
- [ ] Domain `masaril.dev` di-*onboard* sebagai sending domain di **Cloudflare Email Service** (menambahkan record DNS yang diminta Cloudflare, mis. SPF dan DKIM).
- [ ] Izin membuat Worker, D1, dan custom domain `spellingbee.masaril.dev` di akun Cloudflare.
- [ ] Kredit ElevenLabs untuk audio tutorial (±2 file) dan set uji sintetis (±30 file pendek).

**Asumsi:**

- Model `gemini-4-hydrogen` tersedia untuk API key pemilik dan menerima input audio. Nama model bisa
  diubah lewat `GEMINI_MODEL` tanpa mengubah kode; akan diverifikasi saat API key tersedia.
- Audio soal yang ada (english-quiz) dipakai apa adanya; aksennya mengikuti file aslinya.
- Jumlah pengguna kecil (< 50), sehingga D1 dan kuota Email Service tingkat awal sudah cukup.

**Pertanyaan terbuka:**

1. Kapan **tanggal demo / tenggat UAT** workshop? (Menentukan jadwal M1–M5.)
2. Apakah repo `spellingbee` tetap **publik**? (Lihat catatan di §12.)
