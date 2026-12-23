# Kesiapan pilot terbatas

## Status saat ini

Alur server-side P1, rollback dasar, inbox notifikasi PM, dan gerbang persetujuan Admin/PM sudah diuji pada project synthetic E2E. Demo hanya aktif setelah checker 375px dan 1366px lulus. Pemeriksaan lokal melaporkan Supabase, private Storage, Redis, Google AI Studio, dan API sehat.

Pilot client belum bisa dimulai: `PORTAL_ORIGIN` dan `DEMO_PUBLIC_ORIGIN` yang tersedia masih HTTP loopback (`localhost` dan `127.0.0.1`), repository belum memiliki Git remote, dan belum ada roster 3–5 peserta. Lihat [proposal deployment](deployment-proposal.md) untuk target hosting dan pemetaan origin yang disarankan.

## Go/no-go sebelum client pertama

- [ ] Pasang API, portal, worker, Redis, Supabase, dan origin demo pada lingkungan pilot dengan TLS; cek `PORTAL_ORIGIN` dan `DEMO_PUBLIC_ORIGIN` tetap berbeda.
- [ ] Terapkan seluruh migrasi 001–004 dan verifikasi RLS, role Admin/PM, rollback, serta inbox notification.
- [ ] Konfigurasikan bucket Storage privat, kredensial production server, backup, retensi Redis, dan pemantauan proses worker/API.
- [ ] Tinjau teks consent, tujuan pemrosesan, masa simpan data/demo, dan prosedur penghapusan bersama pemilik kebijakan.
- [ ] Uji OTP email dan WhatsApp sesuai kanal yang diaktifkan di Supabase pada perangkat/browser pilot.
- [ ] Uji izin mikrofon, rekam, transkripsi Bahasa Indonesia, edit transkrip, dan kirim pada browser target.
- [ ] Buat akun Admin/PM terverifikasi, pastikan hanya role tersebut dapat membuka dashboard, notifikasi, pengaturan syarat, persetujuan, dan rollback.
- [ ] Jalankan ulang `npm run e2e:p1` pada project synthetic khusus setelah konfigurasi pilot tersedia; jangan gunakan project client nyata.
- [ ] Tetapkan kontak eskalasi untuk checker gagal, provider AI/Redis/Supabase tidak tersedia, dan pemulihan versi demo.

## Ukuran keberhasilan pilot

Catat per project tanpa menyimpan secret/token privat di laporan:

| Ukuran | Target PRD | Catatan pilot |
| --- | --- | --- |
| Brief lengkap sebelum generate | 100% | Isi setelah setiap project |
| Persetujuan demo maksimal dua revisi | ≥70% | Catat status persetujuan dan jumlah revisi |
| Generate lolos checker tanpa bantuan | ≥90% | Catat checker pass/fail dan intervensi PM |
| Brief disetujui sampai demo aktif | Median ≤15 menit | Gunakan waktu approval dan aktivasi tersimpan |

Trial tetap tanpa pembayaran dan tanpa batas kuota. Inbox PM bersifat internal dashboard; notifikasi email/WhatsApp belum tersedia. Setiap kegagalan terminal harus ditinjau PM dan dicatat bersama tindakan pemulihannya.

## Batas tindakan

Checklist ini menyiapkan pilot. Deploy, pengiriman undangan kepada client, dan perubahan layanan eksternal dilakukan setelah instruksi eksplisit serta seluruh item go/no-go yang relevan ditutup.
