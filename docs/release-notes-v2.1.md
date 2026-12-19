# XSC Knowledge Hub — Release Notes v2.1 (draft)

**Release date:** TBD · **Production:** `https://xscknowledgehub.adobe.com`

v2.1 adds a PowerPoint presentation block for authors and Adobe Analytics tracking for the personal profile features.

| Environment | URL | Status |
|---|---|---|
| **Production** | `https://xscknowledgehub.adobe.com` | PowerPoint block live; profile analytics pending the stage → main merge |
| **Stage** | `https://stage.xscknowledgehub.adobe.com` | Both features |

---

## Highlights

- **PowerPoint block**: link a SharePoint presentation from any page with an **Open presentation** button. Contributed by Jian Huang ([#30](https://github.com/AdobeDevXSC/ContentXSCKnowledgeHub/pull/30)).
- **Profile analytics**: Adobe Analytics now counts how people use the profile menu, favorites, My links and avatars.

---

## PowerPoint block (Jian Huang)

- New **Powerpoint** block for SharePoint `.pptx` files.
- **Authoring:** a one-column table with **Powerpoint** in the first row and a hyperlink to the presentation in the second. Use the presentation name as the link text. A plain-text URL also works.

  | Powerpoint |
  | --- |
  | [EDS Intro and Project Architectures.pptx](https://adobe.sharepoint.com/...) |

- The page shows an **Open presentation: [name]** button that opens the original SharePoint link in a new tab. No file ID, embed URL or inline viewer is needed.
- Only HTTPS `sharepoint.com` links are accepted. Any other link shows "Unable to open this presentation" instead of a button.
- Viewers must be signed in to the Microsoft tenant and have permission to the file. The button does not make the presentation public.
- The button label wraps on small screens and includes "(opens in a new tab)" for screen readers.
- The first version embedded the deck inline. It was then replaced with the button.

## Profile analytics

- The header records these actions after they succeed:

  | Feature | Actions |
  |---|---|
  | Profile menu | `profile-menu-open` |
  | Favorites | `favorite-add`, `favorite-remove` (page ☆ or menu ×), `favorite-open` (link in the menu) |
  | My links | `link-add`, `link-remove`, `link-open` |
  | Avatar | `avatar-upload`, `avatar-delete` |

- Each action is a link call named **`Profile: <action>`**, so it also appears in the standard Custom Link report. It sets:
  - **event14** (KH Profile Action), a counter.
  - **eVar16** (KH Profile Action), the action name.
  - **eVar13**, the site section.
- No email, link URLs or link titles are sent.
- As in v2.0, only `xscknowledgehub.adobe.com` sends data. Stage pushes the events to `adobeDataLayer` but does not send them to Analytics.

### Report suite setup (admin)

- Add **event14** "KH Profile Action" (Counter, Up is good, Always record).
- Add **eVar16** "KH Profile Action" (Hit, Most recent, Text).

---

## Known issues and open items

- **Report suite ID** behind the production datastream is still to be confirmed.
- **event14 / eVar16** must be created in the report suite before profile data shows up in reports.
- **Search tracking** (event12/eVar15) is still proposed but not built.
