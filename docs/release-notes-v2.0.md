# XSC Knowledge Hub — Release Notes v2.0

**Release date:** December 11, 2026 · **Production:** `https://xscknowledgehub.adobe.com`

v2.0 moves the Knowledge Hub behind Okta sign-in at its own address and adds personal features, page feedback, content health and analytics.
It promotes 55 commits from `stage` to `main`.

| Environment | URL | Access |
|---|---|---|
| **Production** | `https://xscknowledgehub.adobe.com` | Okta sign-in (production app), `GRP-XSCKNOWLEDGEHUB` |
| **Stage** | `https://stage.xscknowledgehub.adobe.com` | Okta sign-in (stage app), `GRP-XSCKNOWLEDGEHUB` |
| EDS origins | `main--` / `stage--contentxscknowledgehub--adobedevxsc.aem.live` | Not public; site authentication only |

---

## Highlights

- **Okta sign-in** at `xscknowledgehub.adobe.com`, with a public landing page for visitors who aren't signed in.
- **Personal profile menu** with your avatar, favorites, custom links and quick links.
- **Favorite any page** with one click.
- **Rate and comment on pages**, with reporting and moderation.
- **Content health** for page authors and admins: adoption signals and stale-content flags.
- **Author avatars** on pages that have a single author.
- **Adobe Analytics** tagging across the site, reporting to the production report suite.
- **Security hardening** of the sign-in service before go-live.

---

## Sign-in and access

- Content is protected by Okta through an AEM Edge Function. Only members of **GRP-XSCKNOWLEDGEHUB** can view it; any Adobe employee can subscribe to the group in the IAM Portal.
- **All Solution Consultants are pre-enrolled** (`ORG-JFIGUEIR-ALL`) through the IAM Portal, so they need no action.
- Bulk enrollment was done with an AD query (for example, `Who "ORG-JFIGUEIR-ALL"`), whose output GitHub Copilot turned into a comma-delimited list for the IAM Portal.
- Visitors who aren't signed in land on a branded public **/home** page with **Sign in** and **Sign up** buttons.
- **Sign up** opens a modal that explains how to request access through the Adobe IAM Portal. Authors can edit its text in the second section of the /home document.
- The header shows **Sign in**, or the signed-in user's avatar and name.
- Stage and production each have their own Okta app and their own sign-in service, so a stage session never works on production.

## Profile menu (header)

Click your name in the header to open a compact menu:

| Section | What it does |
|---|---|
| **Profile** | Shows your name and email. **+ Avatar** uploads a profile picture; once you have one, **Change** and **Delete** replace it. |
| **Quick links** | **SharePoint Home** (the Knowledge Hub folder). Opens in a new tab. |
| **Favorites** | The 5 pages you favorited most recently, with **View all** if there are more and **×** to remove one. |
| **My links** | Your own bookmarks. **+ Add** saves a title and URL; **×** removes a link. |
| **Sign out** | Ends your session. |

## Custom avatars

- Upload a **JPG, PNG, WebP or GIF** image (up to 10 MB) in the upload window. You can choose a file or drag it in, and you see a preview.
- Images are cropped to a square and shrunk to 256×256. Animated GIFs keep only their first frame.
- Your avatar replaces your initials in the header and in the menu.
- **Pages with a single author** show that author's avatar next to their name on the page, visible to every signed-in reader.
  - Matching uses the author's Okta display name, which must match the page's `Author` metadata.
  - Pages with several authors keep the generic author icon.
  - Before your avatar appears on pages, you need to upload it, or sign in and open any page after uploading.

## Page favorites

- A **☆** next to the page title saves the page to your favorites. A gold **★** means it is already saved.
- It doesn't appear on home, search, contact, `/tools/` or draft pages. Authors can turn it off on any page with page metadata `Favorite: off`.
- You can save up to 200 favorites, and they follow you across browsers and devices.

## My links

- Save up to 50 personal links. A missing `https://` is added for you, and only web links are accepted.
- If you leave the title blank, the site name is used.
- **View Analytics** (the Adobe Analytics workspace) is added once to the My links of selected users on their next sign-in. They can remove it, and it will not come back.

## Page ratings and comments

- **Was this helpful?** Every content page ends with a 1–5 star rating. Click a star to rate; **Clear** removes your rating. You can change it at any time.
- **Average rating** appears next to the page title (for example ★ 4.3 · 12) and links down to the feedback section. Pages with no ratings show **Rate this page**.
- **Comments.** Share a tip, correction or question (up to 1,000 characters). Comments show the writer's name and avatar, newest first, with **Show more** for long threads.
  - You can **Edit** or **Delete** your own comments.
  - Anyone can **Report** a comment; reports show in the page's health for its authors and admins.
  - Admins can **Hide** or **Unhide** a comment, and delete any comment.
  - Replies from any of the page's authors count as an owner reply for content health.
- Feedback sits at the end of the main content column and follows the same page rules as favorites.

## Content health

Helps page authors (the page owners) and admins see which pages are used and which have gone stale.

- **Statuses**, checked in this order:
  - **Needs attention**: low ratings (average under 3 from at least 3 ratings), a reported comment, or a comment with no reply from any of the page's authors for 14 days.
  - **Retire candidate**: not edited in 18 months and never favorited, rated or commented on. An author choosing **Retire** also sets this.
  - **Stale**: not edited in 12 months and no activity for 6 months.
  - **No owner**: the page has no `Author` metadata.
  - Navigation, footer and fragment documents (`/nav`, `/footer`, `/fragments/…`) are not tracked.
  - **Healthy**: everything else.
- **Owner banner.** The page's authors and admins see a **Page health** panel under the title, with ratings, favorites, comments, open reports and days since the last edit, plus why the page is flagged.
  - **I updated it** and **Keep as is** clear the flag for 6 months. **Retire** asks an admin to retire the page; nothing is unpublished automatically. **Undo review** reverses the choice.
  - Other readers never see the panel.
- **Admin dashboard** at `/tools/content-health/index.html` (`/tools/content-health/` redirects there): counts by status, filters (status, author, section, search), a table of every page with why it is flagged, and **Download CSV**.
  - Opening the dashboard refreshes the tracked page list from the site index when it is more than a day old. **Refresh page list** does it on demand.
- **For authors:** page owners are the people in the page's `Author` metadata; there is no separate Owner field. List several authors separated by commas. Each name must match that person's Okta display name (letter case and extra spaces don't matter), the same rule as author avatars. Any listed author sees the banner and can review the page. Add `Review: evergreen` to pages that are meant to stay unchanged, so they are never flagged as stale.
- Thresholds live in the per-user data service config (`knowledge-hub.health`).

## Analytics

- Adobe Experience Platform Web SDK (alloy 2.37.1) sends data from **`xscknowledgehub.adobe.com` only**, to the production report suite (`aemshowcase2xscknowledgehubprod`).
- Stage and preview hosts send nothing until stage has its own datastream, so test traffic never reaches production reports.
- **Block-level tracking:**
  - Block impressions are counted after a block has been visible for 1 second.
  - Clicks inside blocks are tracked, along with the order of blocks a reader moves through.
  - These use event10–11, eVar10–13 and prop10–12. eVar13 is the site section and prop12 is the block path.
- Data is collected by default, because the site has no consent banner.

## Content and blocks (from main)

- **Library metadata** block registered for library pages.
- **Video** block plays SharePoint MP4 links.
- **Content Authenticity** demo tool (`/tools/content-authenticity/`) and skill.
- **Contact us** (Microsoft Forms) links open in a modal on the same page instead of leaving the site.

## Security

A security review of both sites before go-live found and fixed:

- **Sign-in bypass (critical).** A temporary login cookie could be reused as a session. Sign-in cookies now carry a type, and sessions require an Okta user id and email.
- **Open redirect (medium).** The post-sign-in return address now accepts only paths on the same site.
- **Browser security headers** on every response: `X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy` and `Permissions-Policy`.
- **Writes need a session.** Requests other than GET and HEAD reach the site only after sign-in.
- Error pages no longer reveal configuration details, and the sign-in service's source and CDN config are no longer served by the site.
- The publish-notification workflow no longer builds shell commands from request data.

Everyone signs in again once after the upgrade, because older session cookies are no longer accepted.

## Platform (behind the scenes)

- **Two sign-in services built from one source.** The AEM Edge Function builds for stage (`knowledge-hub-stage-cug`) or production (`knowledge-hub-prod-cug`). Each serves only its own host and keeps its own Okta app and secrets (`XSC_PROD_*` for production).
- **Per-user data service** (App Builder `per-user-metadata`) stores avatars, favorites, links, ratings, comments and content-health data.
  - The site reaches it through `/api/kv/*`, which only works for signed-in users.
  - Each request is signed by the Edge Function, so it can't be tampered with.
  - Data is kept for 365 days and the clock restarts whenever it is used.

---

## Known issues and open items

- **Content health digest email** (a weekly summary to each author) is in the V2 backlog because there is no SMTP service yet. Authors see the banner on their pages and admins use the dashboard.
- **Content health refresh** runs when an admin opens the dashboard, not on a schedule.
- **Owners and avatars are matched by Okta display name.** Two people with the same display name share ownership and avatar. Matching by email is in the backlog.
- **Images** on pages load without a sign-in check if someone already has the image URL (the URLs can't be guessed).
- **Search tracking** (event12/eVar15) is proposed but not built yet.
- **Sign up modal text** on /home still needs to be authored.
- **Stage and production share per-user data.** Favorites, ratings and comments made on stage also appear on production.
