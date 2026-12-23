# AI Builder Atmosferid

MVP trial berbasis server-side sesuai PRD. Portal, API Fastify, Supabase, worker BullMQ, Google AI Studio, demo privat, dan checker dipisahkan.

## Status implementasi

- Fitur P1 F-01 sampai F-07 dan F-09 sudah tersedia; F-08 tersedia sebagai rollback operasional Admin/PM.
- F-10 tersedia sebagai inbox notifikasi internal Admin/PM. Pengiriman email/WhatsApp belum dikonfigurasi.
- Pengaturan persetujuan Admin/PM tersedia per project. Kuota generate dan revisi tetap nonaktif selama trial.
- E2E project uji telah memverifikasi interview/brief, gerbang generate, antrean, demo privat/checker, rollback, notifikasi, dan persetujuan Admin/PM.
- Proposal hosting dan kebutuhan sebelum deploy ada di [proposal deployment](docs/deployment-proposal.md).
- Sebelum pilot client: selesaikan pemeriksaan manual pada [checklist pilot](docs/pilot-readiness.md), termasuk OTP dan rekam suara di browser target.

## Struktur

- `frontend/portal`: portal HTML/CSS/JavaScript.
- `backend/api`: API Fastify dan autentikasi/validasi server-side.
- `supabase/database/migrations`: skema, RLS, role Admin/PM, rollback, dan notifikasi.
- `worker`: antrean, generate/revisi, checker browser, dan skrip E2E.

Lihat [blueprint](blueprint.md) dan [catatan implementasi](docs/implementation.md). Rahasia hanya disimpan di environment server dan tidak boleh dicommit.
