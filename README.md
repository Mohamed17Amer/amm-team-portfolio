# Amer And Mannona Apps — Team Portfolio

Public team portfolio + admin-only portal + embeddable widget.
Reads live data from the same Firebase project as Madunia (`mdunia-4de29`), so the
team you already uploaded (`developers` collection) shows up automatically.

| File | What it is |
|---|---|
| `index.html` | The portfolio (AR/EN, team filter, member details, projects, contact). `?lang=en`, `?embed=1` (no header/footer, for iframes). |
| `admin.html` | Admin portal: add / edit / duplicate / hide / delete / drag-reorder members and projects, photo upload (auto-resized), brand settings, ready-to-copy embed codes. |
| `embed.js` | Drop-in widget for any page, ad or new project. |
| `team.json` | Static snapshot (exported from the portal). Shown before Firebase loads and used if Firebase is down. |
| `sw.js` | Offline shell: after one visit the portfolio opens with no internet. |
| `firestore.rules.madunia` | Madunia's rules + portfolio rules (public read, admin-only write). |

## Photo framing
In the member editor: drag the photo, use the wheel to zoom, or the sliders. Saved as `photoX`, `photoY` (0–100 %) and `photoZoom` (1–3); applied on the site, the widget and the poster.

## Projects
Projects tab → **⬆ إضافة مشاريعنا الجاهزة** adds the projects from `seed/projects.json` (skips existing titles). **⬆ استيراد JSON** imports any list.

## Data
- `developers/{id}`: name, nameEn, role, roleEn, bio, bioEn, team, order, visible, whatsapp, phone, email, links[] (`github:user`, `linkedin:user` or URL), tasks[], skills[], photo (base64 JPEG) — same fields the Madunia app uses, plus the *En / skills extras.
- `portfolio_projects/{id}`: title, titleEn, desc, descEn, tech[], link, image, order, visible.
- `portfolio/settings`: brandName, phone, email, headline(En), tagline(En).
- `portfolio_admins/{email}`: one doc per admin email (lowercase), created from the Firebase Console only.

## How data loads (fastest first)
1. `team.json` — static snapshot, no Firebase needed.
2. Firestore local cache (IndexedDB) from the last visit — works offline.
3. Live Firestore — always wins when reachable.

## Export tab (admin)
- **team.json**: download → put next to `index.html` → commit → deploy.
- **Offline HTML**: one self-contained file (design + data + photos), opens by double click.
- **PNG / PDF poster**: square post, portrait post, story, LinkedIn banner or A4; AR/EN; dark/light; one team or all.

## Embed anywhere
```html
<div id="amm-team" data-lang="ar" data-theme="dark"></div>
<script type="module" src="https://amm-team.web.app/embed.js"></script>
```
Options: `data-lang="ar|en"`, `data-theme="dark|light"`, `data-team="Backend"` (one team only).

Or as an iframe:
```html
<iframe src="https://amm-team.web.app/?embed=1" style="width:100%;height:900px;border:0"></iframe>
```

## Deploy
```bash
firebase hosting:sites:create amm-team --project mdunia-4de29
firebase deploy --only hosting:amm-team --project mdunia-4de29
```
If the name `amm-team` is taken, pick another and change `"site"` in `firebase.json`.

## One-time setup (Firebase Console)
1. Authentication → Sign-in method → Email/Password: enabled (already on for Madunia).
2. Authentication → Users → Add user (the admin email + password).
3. Firestore → start collection `portfolio_admins` → document ID = the admin email in lowercase → any field (e.g. `role: "owner"`).
4. Firestore → Rules → paste `firestore.rules.madunia` → Publish.
5. Authentication → Settings → Authorized domains: add `amm-team.web.app`.
