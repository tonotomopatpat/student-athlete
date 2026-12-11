# 05. News: announcements and Arellano links

Status: re-planned and built Dec 11, 2026 (small version). The Dec 10 plan (automatic website, YouTube and outside-sports feeds) was dropped as too big and not part of the thesis.

Step 5 of the [feature list](README.md). Needs 3b. Size S; database change: yes.

## Decided (Dec 11, 2026)

- **No automatic fetching.** Nothing reads Arellano's website, Facebook, YouTube or news sites. So nothing breaks when a site changes, and no permission from Arellano or Meta is needed.
- **The team posts announcements** in the app: a title, short text, and an optional link. Examples: "Pilot starts Feb 8", "Take the post-test by Friday", "App down tonight 10 to 11 pm".
- **A fixed list of official Arellano links.** Students tap one to open the real page. The list lives in the code (`frontend/src/lib/arellano.ts`) and only changes when a developer edits it.
- **Why it matters for the thesis:** during the 3-week pilot the group must reach participants with instructions, survey reminders, and the pre-test and post-test. This is a channel you control.

## 1. Database

Table `announcements`:

| Column | Notes |
|---|---|
| `title` | up to 160 characters |
| `body` | plain text, up to 2,000 characters; shown as text, never HTML |
| `link` | optional; must start with `https://`; up to 500 characters |
| `author_id` | the developer who posted it; kept empty if that account is deleted |
| `created_at`, `updated_at` | |

Migration `0009_announcements`, with a downgrade that drops the table.

## 2. Backend

| Endpoint | Who | Does |
|---|---|---|
| `GET /api/announcements` | anyone signed in | The 50 newest, newest first |
| `POST /api/team/announcements` | team | Post one. With `notify`, every account also gets it in Alerts (and as a push, if they turned pushes on) |
| `PATCH /api/team/announcements/{id}` | team | Fix the title, text or link |
| `DELETE /api/team/announcements/{id}` | team | Remove it and its alerts |

The alert's key is `announcement:<id>`, so posting can never alert the same person twice.

## 3. Screens

- **News page** (`/news`; in the top bar on desktop, and in the phone's top bar next to Progress):
  - **Announcements** from the team, newest first.
  - **Arellano links:** the official website and its news sections, Facebook, X, YouTube, the athletics page, each campus's Facebook page, and the LMS and library.
- **Today:** the newest announcement from the last 7 days, under the page title, with "All news".
- **Team page, Announcements section:** a form to post (with "Also send to Alerts"), and each posted one with Edit and Delete.

## 4. Arellano links (checked Dec 11, 2026)

All taken from arellano.edu.ph itself: its footer and its campus contact pages. Instagram and TikTok accounts could not be confirmed as official, so they are left out.

| Group | Link |
|---|---|
| Website | [arellano.edu.ph](https://arellano.edu.ph/), [All news](https://arellano.edu.ph/news/), [University news](https://arellano.edu.ph/news/arellano-university-news/), [Sports news](https://arellano.edu.ph/news/sports-news/), [International programs](https://arellano.edu.ph/news/international-programs-news/), [Alumni news](https://arellano.edu.ph/news/alumni-news/) |
| Social | [Facebook](https://www.facebook.com/ArellanoUniversityOfficial/), [Athletics on Facebook](https://www.facebook.com/ArellanoSports), [X](https://www.twitter.com/arellano_u), [YouTube](https://www.youtube.com/@ArellanoUniversityOfficial) |
| Campuses on Facebook | [Juan Sumulong, Legarda (main)](https://www.facebook.com/ArellanoUniversityOfficial/), [Jose Abad Santos, Pasay](https://www.facebook.com/aujoseabadsantos), [Apolinario Mabini, Pasay](https://www.facebook.com/A.MabiniCampus), [Andres Bonifacio, Pasig](https://www.facebook.com/A.BonifacioCampus), [Jose Rizal, Malabon](https://www.facebook.com/aujoserizal), [Elisa Esguerra, Malabon](https://www.facebook.com/ElisaEsguerraCampus), [Plaridel, Mandaluyong](https://www.facebook.com/PlaridelCampus), [School of Law](https://www.facebook.com/AUSLOfficeofStudentAffairs) |
| Student tools | [Learning management system](https://www.arellanolms.com/), [Online library](https://arellanolibrary.com/webopac.asp) |

Left out on purpose: the high-school and elementary pages of the Jose Abad Santos campus (the app is for college student-athletes), and The Standard (its newest issue on the site is from April 2024).

## 5. Checks

- A student can read announcements but is refused on every team endpoint.
- A link that doesn't start with `https://` is refused.
- With `notify`, each account gets exactly one alert; posting again or editing never adds a second.
- Deleting an announcement deletes its alerts.
- HTML in a title or text shows as text.
- The migration test, the frontend checks, and a browser check.

## 6. After building (you)

Run card 15: back up and migrate to `0009`. Posting needs a team account, so `make-team` must be run for whoever posts.

**Risk:** LOW (a new table and page; nothing in the recommender or BKT changes).
