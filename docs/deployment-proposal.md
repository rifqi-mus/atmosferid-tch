# Deployment pilot Atmosferid: opsi gratis

Status: proposal disesuaikan berdasarkan informasi user. Frontend dilaporkan sudah dideploy ke GitHub Pages, Redis memakai Upstash, database/Auth/Storage tetap di Supabase, dan email OTP memakai Brevo. URL publik dan status koneksi layanan belum saya verifikasi. API dan worker belum memiliki host deployment yang dikonfirmasi.

## Rekomendasi sekarang

Pertahankan pilihan layanan yang sudah dibuat. GitHub Pages melayani portal statis, Upstash menyediakan Redis untuk BullMQ, Supabase menangani data dan Auth, dan Brevo menjadi SMTP Supabase Auth untuk OTP email. Yang masih kurang adalah proses server-side untuk API Fastify dan worker BullMQ/Playwright.

Untuk uji internal synthetic dengan biaya hosting tambahan $0, jalankan API dan worker pada komputer development yang sudah ada, lalu expose API memakai satu Cloudflare Quick Tunnel. API dan worker tetap memakai Upstash dan Supabase dari server. Komputer harus hidup dan terhubung internet selama sesi uji.

| Komponen | Penempatan | Origin / akses |
| --- | --- | --- |
| Portal | GitHub Pages | URL HTTPS `github.io` |
| API dan demo privat | API di komputer yang ada + Cloudflare Quick Tunnel | URL HTTPS sementara `trycloudflare.com` |
| Worker/checker | Proses Node di komputer yang sama, concurrency awal 1 | Internal saja |
| Queue | Upstash Redis TCP TLS | Hanya API dan worker; credential server-side |
| Database/Auth/Storage | Project Supabase yang sudah dipakai | Tetap di Supabase |
| Email OTP | Brevo SMTP yang dikonfigurasi pada Supabase Auth | SMTP key hanya di Supabase settings |
| AI | Google AI Studio dari API/worker | Tidak pernah dari browser |

GitHub Pages menggunakan HTTPS dan tidak memerlukan domain sendiri untuk URL `github.io`. URL Pages harus ditambahkan ke redirect URL Supabase Auth, API CORS, dan CSP portal. [Dokumentasi GitHub Pages HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)

## Batas jalur gratis ini

Quick Tunnel tidak perlu akun Cloudflare atau domain, tetapi URL bersifat sementara dan berhenti saat tunnel dihentikan. Cloudflare menyatakan jalur ini untuk testing dan development. Gunakan hanya untuk pengujian internal dengan project synthetic, bukan untuk client nyata. URL tunnel dapat diakses siapa pun yang mengetahuinya; aplikasi tetap harus memaksa OTP dan otorisasi yang benar. [Dokumentasi Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

Urutan setup: jalankan API dan worker lokal, arahkan `REDIS_URL` keduanya ke endpoint TLS Upstash, jalankan tunnel ke port API (misalnya 3001), lalu set `PORTAL_ORIGIN` ke URL GitHub Pages dan `DEMO_PUBLIC_ORIGIN` ke URL tunnel. Portal harus memakai URL API tunnel sebagai `ATM_API_BASE_URL`. Karena tunnel URL dapat berubah, URL tersebut perlu diperbarui pada konfigurasi portal/API dan Pages mungkin perlu dibangun/deploy ulang. Portal dan demo tetap berbeda origin.

Ini meniadakan biaya compute tambahan hanya jika komputer dan internet sudah tersedia. Ini bukan service cloud always-on. Belum ada pilot client nyata; uji awal cukup memakai akun/project synthetic.

## Upstash untuk BullMQ

Upstash mendukung koneksi Redis TCP yang bisa dipakai BullMQ dan memberi contoh konfigurasi TLS. Gunakan endpoint Redis TCP/TLS (umumnya `rediss://`), bukan URL REST, untuk koneksi BullMQ. Simpan token di API/worker saja. [Panduan Upstash BullMQ](https://upstash.com/docs/redis/integrations/bullmq)

Free tier Upstash saat ini mencantumkan 250 MB dan 500.000 command per bulan. BullMQ mengakses Redis secara berkala, termasuk saat antrean sedang kosong, jadi awasi penggunaan command. Ini batas layanan penyedia yang dapat menghambat queue jika habis; bukan kuota generate/revisi yang diterapkan aplikasi. [Harga Upstash Redis](https://upstash.com/pricing/redis)

## OTP email melalui Brevo

Konfigurasikan Brevo sebagai custom SMTP di Supabase Auth. Gunakan SMTP host `smtp-relay.brevo.com`, SMTP login akun, SMTP key (bukan API key), dan port 587 dengan TLS. Gunakan sender yang diverifikasi di Brevo. Credential disimpan di pengaturan Supabase, tidak di portal, GitHub Pages, worker, atau repository. Supabase mendukung SMTP khusus untuk email OTP dan menyebut Brevo sebagai provider yang kompatibel. [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Pengaturan Brevo SMTP](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP)

Pastikan SMTP sudah aktif dan redirect URL portal diizinkan sebelum menganggap OTP siap. Kuota/paket Brevo dan deliverability mengikuti status akun serta konfigurasi sender; belum diverifikasi di sini.

## Biaya yang dapat dipastikan

| Komponen | Biaya aplikasi/hosting | Catatan |
| --- | ---: | --- |
| GitHub Pages | US$0 pada GitHub Free untuk repository public | URL `github.io`; konten statis bersifat publik |
| Upstash Redis Free | US$0 dalam batas tier | 250 MB dan 500.000 command/bulan saat dicek |
| Supabase | Mengikuti plan project aktif | Auth, database, Storage dan penggunaan belum dihitung |
| Brevo | Mengikuti plan/kuota akun | Status SMTP dan jatah email belum dicek |
| API + worker lokal | US$0 biaya hosting tambahan | Memakai komputer dan internet yang sudah ada |
| Google AI Studio | Mengikuti kuota/ketentuan API | Belum dihitung |
| Domain | Tidak dibutuhkan untuk URL GitHub Pages dan Quick Tunnel | Domain sendiri bisa dibeli kemudian |

Maka target realistisnya adalah **biaya hosting tambahan $0 untuk uji internal**, bukan jaminan seluruh layanan eksternal bebas biaya. GitHub Pages pada GitHub Free tersedia untuk public repositories. [Ketersediaan GitHub Pages](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/troubleshooting-custom-domains-and-github-pages)

## Environment dan konfigurasi

- `PORTAL_ORIGIN=https://<owner>.github.io/<repo>/` (gunakan URL Pages persis; untuk user site root formatnya berbeda)
- `ATM_API_BASE_URL=https://<api-tunnel>.trycloudflare.com` pada konfigurasi publik portal
- `DEMO_PUBLIC_ORIGIN=https://<api-tunnel>.trycloudflare.com`
- Allowlist CORS API hanya mengizinkan origin portal; CSP portal mengizinkan API dan iframe demo dari origin API
- `REDIS_URL=rediss://default:<token>@<endpoint>:<port>` hanya di environment API/worker
- Supabase URL dan publishable/anon key dapat berada di browser; service role tetap di server
- Brevo SMTP host/login/key disimpan pada Supabase Auth settings
- API/worker menerima `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_AI_STUDIO_API_KEY`, `DEMO_STORAGE_BUCKET`, `DEMO_TTL_SECONDS`, dan `GEMINI_MODEL` melalui secret server-side
- Variabel E2E dan token/project synthetic tidak masuk bundle publik

## Langkah implementasi berikutnya

1. Catat URL GitHub Pages dan verifikasi halaman bisa dibuka melalui HTTPS.
2. Set URL tersebut di Supabase Auth redirect allowlist, API CORS, dan CSP.
3. Pastikan portal punya konfigurasi build/runtime untuk `ATM_API_BASE_URL` tanpa secret.
4. Pastikan Upstash menggunakan endpoint TCP TLS, bukan REST, untuk BullMQ; konfirmasi pengaturan reconnect dan `maxRetriesPerRequest: null` pada koneksi BullMQ.
5. Konfigurasikan Brevo SMTP pada Supabase Auth dan verifikasi pengiriman OTP ke alamat uji.
6. Jalankan API/worker lokal, expose API dengan Quick Tunnel, lalu masukkan URL-nya di konfigurasi portal/API.
7. Verifikasi `/health`, OTP, wawancara, generate, checker 375px/1366px, revisi, rollback, token privat, dan `noindex` memakai project synthetic.

Untuk pilot client nyata nanti, pindahkan API/worker ke host persistent dengan domain stabil, secret terkelola, backup, monitoring, dan konfigurasi akses yang ditinjau. OCI Always Free bisa menjadi salah satu opsi, tetapi akun belum tersedia, Oracle meminta kartu untuk verifikasi, dan ketersediaan VM tidak dijamin. [OCI Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), [FAQ Oracle Free Tier](https://www.oracle.com/cloud/free/faq/)

Persetujuan pilot atas teks consent dan masa retensi sudah diberikan. Belum ada peserta client nyata yang perlu diundang; invitation berarti pesan berisi URL portal, informasi pilot, cara masuk, dan kanal bantuan.

Status akhir proposal ini: GitHub Pages, Upstash, Supabase, dan Brevo dipertahankan sesuai pilihan user. Keputusan teknis yang masih terbuka adalah tempat API/worker dijalankan. Belum ada service eksternal yang saya ubah atau deploy.
