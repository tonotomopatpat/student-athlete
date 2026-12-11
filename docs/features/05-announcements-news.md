# 05. News

Status: plan approved Dec 10, 2026 (second version, Arellano first). Not built yet: hold until the user says to build.

Step 5 of the [feature list](README.md). Needs 3b. Size L; database change: yes.

## Decided (Dec 10, 2026)

- **Arellano first.** Everything about Arellano University, from its website, departments, campuses, social media and the news. This is what students see by default.
- **Outside news is optional.** A student turns on "Show outside sports news" if they want it. It's off for everyone at first.
- Nothing is scraped from social media against the platforms' rules.

## Arellano sources (checked Dec 10, 2026)

| Source | How | Notes |
|---|---|---|
| **Arellano website news**, both sections: University News and International Programs News ([arellano.edu.ph/news](https://arellano.edu.ph/news)) | Read automatically every 3 hours | No feed, but the page lists each article's title and link in a readable form. **Switched on only after the school agrees** (see You decide). |
| **Arellano in the news:** every outlet's articles that mention "Arellano University", "Arellano Chiefs" or "Lady Chiefs" | A Google News search feed, read every 3 hours | Worked on Dec 10 with 100 recent articles: Chiefs games from Inquirer, Tribune, OneSports and others, plus school events. It covers most of the sports news about Arellano automatically. Google offers these feeds for non-commercial use, which a thesis is. |
| **Official YouTube channel** (@ArellanoUniversityOfficial) | Its official video feed, read every 3 hours | Worked on Dec 10. YouTube publishes these feeds for every channel, so no key or approval is needed. Department or team channels can be added the same way. |
| **Facebook: the official page and department pages** (nursing, pharmacy, athletics, campuses, student councils, and so on) | Facebook's own **Page Plugin**, which shows a page's latest posts inside the app | This is the official way: no scraping, no app review. Developers add any public Arellano page to a list, and students pick a page to view. It loads Facebook's own code, which can track visitors, so it loads only when the student taps **Show Facebook posts**. |
| **Instagram, TikTok, X, single Facebook posts** | **Shared by link:** a developer pastes the link with a title | No allowed automatic way: these platforms' APIs are closed, paid, or forbid collecting. |
| **Team posts** | Written by developers on the Team page | Announcements about the app or the pilot |

## Outside news (optional)

| Source | How |
|---|---|
| Inquirer Sports, Rappler Sports, Manila Bulletin Sports, Philstar Sports | Their official RSS feeds (all worked on Dec 10), read every 3 hours |

## What students get

A **News** page:

- **Arellano** (always shown, first): website news, Arellano in the news, videos, shared links and team posts, newest first. Filter buttons: **All · Website · In the news · Videos · Shared**.
- **Facebook** (in the Arellano section): a list of the Arellano pages the team added. Pick one, tap **Show Facebook posts**, and its latest posts appear.
- **Outside sports** appears only for students who turned it on. A switch at the bottom of the News page, "Show outside sports news", is saved to their account.
- Each item shows its **headline, source, date and a link to the original**. Videos show their title and open on YouTube. We don't copy article text or images; those belong to the publishers.
- **Today** shows the 3 newest Arellano items, with "All news".
- Items older than 30 days drop off.

## What the team gets

The Team page gets a third switch button, **News**:

- **Sources:** each automatic source with when it last worked. A failing source shows "Not working since …" instead of silently stopping. Each can be turned off, and has **Fetch now**. Developers can add another YouTube channel or RSS feed (for example, a department's) by pasting its link.
- **Facebook pages:** the list of Arellano pages students can view; add or remove by pasting the page's link.
- **Write a post** (title, text, optional link, publish date, optional end date) and **Share a link** (any Instagram, TikTok, X or Facebook post).

## How fetching works

- The app's existing background scheduler reads each source **every 3 hours**: one request per source, with a 15-second time limit.
- It announces itself honestly, as "Sideline news reader", with no personal details.
- Feeds are read with `defusedxml`, already used for lesson files, which blocks the known XML tricks.
- No new packages: Python's own `urllib` downloads.
- The same article from two sources (for example, the website and the news search) shows once, matched by its link.
- Tests use saved copies of each source, never the internet.

## 1. Database

Migration `0009_news`, with a downgrade that drops these tables and the new column:

| Table | Columns |
|---|---|
| `news_sources` | name, kind (`arellano_site`, `rss` or `youtube`), url, group (`arellano` or `outside`), enabled, last_ok_at, last_error, last_error_at |
| `news_items` | source, title, url (unique), published_at, group, fetched_at |
| `announcements` | title, body (plain text), link (http or https only), kind (`post` or `shared_link`), publish_on, ends_on, author, created_at, updated_at |
| `facebook_pages` | name, page url (facebook.com only), position |
| `users.show_outside_news` | yes or no, "no" for everyone |

The migration adds the starting sources and the official Facebook page. The Arellano website source starts **switched off**.

## 2. Backend

| Endpoint | Who | Does |
|---|---|---|
| `GET /api/news?group=&filter=&limit=` | everyone signed in | Items and live posts, newest first; `outside` only if the student turned it on |
| `GET /api/news/facebook-pages` | everyone signed in | The list of Arellano Facebook pages |
| `PATCH /api/auth/me` (existing settings) | the student | Adds `show_outside_news` |
| `GET`, `POST`, `PATCH /api/team/news/sources…`, `POST …/{id}/fetch` | team | List, add, turn on or off, fetch now |
| `GET`, `POST`, `PATCH`, `DELETE /api/team/news/posts…` | team | Posts and shared links |
| `GET`, `POST`, `DELETE /api/team/news/facebook-pages…` | team | The Facebook page list |

## 3. Checks

- Each reader (website page, news search feed, YouTube feed, RSS) handles a saved copy of the real source, skips broken entries, and never stores a link twice.
- If the website changes shape, or a source times out, it's marked failing; the others still run.
- Outside news never reaches a student who hasn't turned it on.
- Only `facebook.com` page links are accepted for the Facebook list; the embed loads only after the student taps.
- Links that aren't http or https (like `javascript:`) are refused; text is shown as text, never as HTML.
- Old items drop off after 30 days; scheduled posts appear on their date, ended ones disappear.
- A student is refused on every team endpoint (the 3b test picks up the new ones automatically).
- The migration test, the frontend checks, and a browser check on a scratch database.

## You decide

1. **Ask Arellano before reading its website?** I recommend yes: a short email through your adviser to the communications or IT office, saying the app reads the news page every 3 hours and shows headlines with links back, for a thesis. Keep their reply for your records. Until then, that one source stays off; the other Arellano sources don't need it.
2. **Which department and campus Facebook pages and YouTube channels to start with?** Send their links, or the team adds them later from the Team page.
3. **Outside sports sources:** the four above, or change them.

## After building (you)

Run card 15: back up and migrate to `0009`. Check Team, then News, after the first 3 hours to see every source working.

**Risk:** MEDIUM. It's outside content and websites that can change, but it never touches mastery, recommendations or other student data. Facebook's code loads only when a student asks for it.

## Sources checked (Dec 10, 2026)

- Arellano: [news page](https://arellano.edu.ph/news), official [Facebook](https://www.facebook.com/ArellanoUniversityOfficial/), [YouTube](https://www.youtube.com/@ArellanoUniversityOfficial) and X (`arellano_u`) accounts linked from it.
- News search feed: `news.google.com/rss/search` for "Arellano University" or "Arellano Chiefs" (100 items on Dec 10).
- YouTube channel feed: `youtube.com/feeds/videos.xml?channel_id=UCKlC1Uvpd_EaJPF0AEBdYkw` (15 videos on Dec 10).
- Outside feeds: [Inquirer Sports](https://sports.inquirer.net/feed), [Rappler Sports](https://www.rappler.com/sports/feed/), [Manila Bulletin Sports](https://mb.com.ph/rss/sports), [Philstar Sports](https://www.philstar.com/rss/sports).
- Meta: [Social Plugins](https://developers.facebook.com/docs/plugins) (the Page Plugin and Embedded Posts are still listed), [Page Plugin](https://developers.facebook.com/docs/plugins/page-plugin), [Automated Data Collection Terms](https://developers.facebook.com/docs/development/terms-and-policies/automated-data-collection/).
