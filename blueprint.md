# Blueprint MVP AI Builder Atmosferid

## Tujuan
Client terverifikasi menyelesaikan wawancara, menyetujui brief, dan menerima demo privat hanya setelah seluruh syarat tervalidasi server-side dan checker lulus.

## Jalur utama P1
1. Daftar/verifikasi OTP, identitas dan consent; deklarasi wewenang.
2. Chat satu pertanyaan per giliran; simpan pesan dan progres, dukung lanjut sesi.
3. Rekam suara/unggah audio → STT server → edit transkrip → kirim.
4. API memeriksa OTP, identitas, consent, wewenang, kelengkapan brief, approval brief, kelayakan, dan approval admin bila diaktifkan.
5. Tampilkan brief berversi; setiap perubahan membatalkan approval versi itu.
6. Enqueue generate, tampilkan status; deploy privat pada origin demo terpisah; aktifkan link setelah cek 375/1366 dan console bersih.
7. Revisi melalui iframe sandbox; kedua origin memeriksa postMessage; satu hingga lima bagian, tiap instruksi minimal 15 karakter. Versi baru dipromosikan atomik hanya jika lulus cek; versi lama bertahan jika gagal.
8. Dashboard admin/PM menampilkan project, brief, transkrip, status, pemakaian/biaya token dan audit trail.

## Batas percobaan
Gratis dan tanpa kuota; website awal company profile, landing page, katalog sederhana, atau booking simulasi. Retensi awal 90 hari setelah aktivitas terakhir untuk data dan 30 hari untuk demo (dapat berubah); audio dihapus setelah konfirmasi transkrip. Kepemilikan demo/kode tetap Atmosferid bila client tidak lanjut, tunduk pada ketentuan yang disetujui.

## Keamanan
Portal tidak memanggil Google AI Studio langsung. Semua secret, syarat generate, ownership check, kuota (nonaktif untuk percobaan), pemeriksaan kelayakan, dan update status berada di API/worker. Input client diperlakukan sebagai data. Data contoh dan simulasi diberi label.

## Komponen
Portal web → API/orchestrator → Supabase; API → Redis/BullMQ → worker AI/STT/checker → demo hosting pada origin terpisah.

## Ditunda
Pembayaran, domain custom, ekspor source, backend produksi untuk demo client, konfigurasi kuota (tetap nonaktif selama trial), fitur di luar kategori website awal. Admin/PM dapat mengubah syarat persetujuan per project. Notifikasi PM tersedia sebagai inbox internal dashboard; email dan WhatsApp masih ditunda sampai provider disiapkan.
