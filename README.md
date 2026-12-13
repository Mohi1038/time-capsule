<div align="center">

# time capsule

*a little piece of today, for someone in tomorrow.*

A quiet, art-directed digital time capsule and daily journal — preserve stories, photographs, voicemails, videos, music, and shared future envelopes inside a space protected by post-quantum cryptography.

[**Explore Live App →**](https://ourtimecapsule.vercel.app)

[![Next.js 16](https://img.shields.io/badge/Next.js-16-121211?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-121211?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-121211?style=flat-square&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![NIST FIPS 203/204](https://img.shields.io/badge/Cryptography-ML--KEM--768%20%2B%20ML--DSA--65-8c9680?style=flat-square)](https://csrc.nist.gov/projects/post-quantum-cryptography)
[![Supabase + Vercel](https://img.shields.io/badge/Infra-Supabase%20%2B%20Vercel-121211?style=flat-square)](https://vercel.com/)

<br />

<img src="./public/demo/coastal-dusk.jpg" alt="Time Capsule — coastal dusk editorial preview" width="760" />

</div>

---

## Why Time Capsule

Most journaling tools look like spreadsheets or project trackers. **Time Capsule** is designed like an intimate digital publication blended with a private archival box — intentional negative space, serif storytelling, muted cinematic photography, zero dashboard clutter.

Built for **individuals**, **couples**, **close friends**, and **families** who want a calm home where their photographs, voice notes, songs, and letters actually belong to them.

---

## Product Highlights

- **Medium-Style Story & Capsule Composer**  
  Write effortlessly without rigid forms. Weave together paragraphs, photographs, 1-tap voicemails, video messages, file attachments, dividers, and rich song cards (Spotify, Apple Music, YouTube, SoundCloud) across **6 curated writing fonts**. Save immediately as a **daily journal** or **seal a capsule** for tomorrow, next month, next year, milestones, or any custom date.
- **Living Calendar & Memory Resurfacing**  
  Keep daily notes, recorded voicemails, milestones (birthdays, anniversaries, graduations, New Year), and upcoming capsule reveals on a single calm timeline — plus quiet **"from the archive"** rediscovery on Home.
- **Collaborative Capsules (`Together`)**  
  Invite a partner, friend, or family member via expiring link or email. Choose **private individual envelopes** (each contributor seals their own letter, photos, and voicemails hidden from everyone else until unlock day) or shared preparation, then reveal every envelope together.
- **Cinematic Unsealing Experience**  
  Server-enforced reveal dates keep sealed capsules locked until the scheduled timestamp arrives. When ready, break the seal with a smooth Motion reveal sequence (respecting `prefers-reduced-motion` and instant skip).
- **Editorial Theme System (`Midnight` Default)**  
  Switch between five distinct aesthetic worlds — **Midnight** (dark matte charcoal, olive, warm taupe), **Warm Paper**, **Soft Pastel**, **Monochrome**, and **Personal** (custom accent color + base tone) — complete with tunable analog film grain and photographic grading.
- **Interactive Roaming Companions & Guided Onboarding**  
  Adopt up to 6 animated tiny companions (**cat, bunny, fox, puppy, bird**) with customizable coat colors. They walk along typography ledges, jump between sections, hang from corners, react when petted or carried, and autonomously interact with one another. New users are greeted by an interactive spotlight tour led by a roaming companion before picking their own.
- **Read-Only Sample Preview & `Cmd/Ctrl + K` Navigation**  
  Let prospective users explore the live experience via `"explore a sample"` (enforced read-only across both UI and API routes, with zero access to settings or private accounts), and jump anywhere with the command palette.

---

## Post-Quantum Security & Privacy Architecture

Personal letters, photographs, and voice recordings deserve long-term cryptographic protection against both today's threats and *"harvest now, decrypt later"* attacks.

| Layer | Implementation |
|---|---|
| **Hybrid Key Encapsulation** | `ML-KEM-768 + X25519` (`@noble/post-quantum`, NIST FIPS 203 hybrid) |
| **Symmetric Encryption & KDF** | `AES-256-GCM` authenticated encryption with `HKDF-SHA-512` key derivation and per-account isolated key bundles (`UserPqKeyBundle`) |
| **Integrity & Signed Exports** | `ML-DSA-65` (NIST FIPS 204) canonical signatures over encrypted vault state (`tc_vault_state`) and downloadable JSON archive exports (`/api/profile/export`) |
| **Authentication & Sessions** | `scrypt` password hashing + `HMAC-SHA-512` HTTP-only signed session cookies (`tc_session`) |
| **Media Vault & Access Control** | Private Supabase Storage bucket (`tc-vault`) + server-verified expiring `HMAC-SHA-512` signed media URLs (`/api/media/[id]`) + membership & unlock-date checks |
| **Database & Abuse Protection** | PostgreSQL RLS enabled with `anon`/`authenticated` privileges revoked, distributed rate limiting (`tc_rate_limits`), strict security headers, and `Cache-Control: no-store` on `/api/*` |

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5
- **Styling & UI:** Tailwind CSS v4, Radix UI Primitives, Lucide Icons, `cmdk`
- **Motion:** `motion` (Motion for React) + custom SVG physics engine for roaming companions
- **Cryptography:** `@noble/post-quantum` (`ml_kem768`, `ml_dsa65`) + Node `crypto` (`x25519`, `aes-256-gcm`, `scrypt`, `sha512`)
- **Backend & Storage:** Supabase (PostgreSQL + Private Storage) for production; encrypted local PQ vault (`.time-capsule-data/`) for zero-config local dev
- **Deployment:** Vercel

---

## Getting Started

### 1. Local Development (Zero External Setup)

Out of the box, Time Capsule runs against a local post-quantum encrypted vault in `.time-capsule-data/`:

```bash
git clone https://github.com/Mohi1038/time-capsule.git
cd time-capsule
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 2. Production Deployment (Vercel + Supabase)

1. **Apply the Supabase migration**  
   Run [`supabase/migrations/002_vercel_supabase_pq_vault.sql`](./supabase/migrations/002_vercel_supabase_pq_vault.sql) on your Supabase project to provision `tc_vault_state`, `tc_rate_limits`, and the private `tc-vault` storage bucket.
2. **Generate post-quantum & session secrets**  
   ```bash
   npm run pq:secrets
   ```
3. **Configure environment variables** (see [`.env.example`](./.env.example)):
   - `SESSION_SECRET` — min 16 chars for `HMAC-SHA-512` session & media signing
   - `PQ_MASTER_KEY_B64` — Base64 NIST FIPS 203/204 master key bundle from `npm run pq:secrets`
   - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon key
   - `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server-side only)
   - `SUPABASE_VAULT_BUCKET` — `tc-vault`
4. **Verify deployment health**  
   `GET /api/health` confirms `"ok": true`, `"storage": "supabase"`, and `"pqEnabled": true`.

---

## Verification Commands

```bash
npm run lint
npx tsc --noEmit
npm run build
```

---

<div align="center">
  <sub>Built for keeping quiet moments intact.</sub>
</div>
