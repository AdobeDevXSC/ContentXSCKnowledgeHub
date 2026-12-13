# XSC Knowledge Hub


## Environments
- Preview: https://main--contentxscknowledgehub--adobedevxsc.aem.page
- Live: https://main--contentxscknowledgehub--adobedevxsc.aem.live

## Documentation

Before using the aem-boilerplate, we recommand you to go through the documentation on https://www.aem.live/docs/ and more specifically:
1. [Developer Tutorial](https://www.aem.live/developer/tutorial)
2. [The Anatomy of a Project](https://www.aem.live/developer/anatomy-of-a-project)
3. [Web Performance](https://www.aem.live/developer/keeping-it-100)
4. [Markup, Sections, Blocks, and Auto Blocking](https://www.aem.live/developer/markup-sections-blocks)

## Installation

```sh
npm i
```

## Linting

```sh
npm run lint
```

## SharePoint videos

In a Video block, paste a SharePoint MP4 **Copy link** URL as a hyperlink or
plain text. Path-based links containing a `d=w...` file ID are converted to the
SharePoint video embed player. SharePoint `_layouts/15/embed.aspx` URLs can also
be used directly; for other sharing-link formats, use the embed URL from
SharePoint's video player if the sharing link does not play inline.

Viewers must be signed in to the Microsoft tenant and have permission to view
the file. Embedding does not make the video public.

## SharePoint PowerPoint presentations

Create a one-column, two-row table in your authoring document. Put **Powerpoint**
in the first row (the block name), and a hyperlink to the PPTX in the second row.
Use the presentation name as the hyperlink text for an accessible viewer title.
A plain-text URL is also supported.

| Powerpoint |
| --- |
| [EDS Intro and Project Architectures.pptx](https://adobe.sharepoint.com/:p:/r/sites/ContentXSCKnowledgeHub/Shared%20Documents/Knowledge%20Hub/AEM/Sites/EDS%20Intro%20and%20Project%20Architectures.pptx?d=wec2ef0a87cbb4e118a743eacd1c51613&csf=1&web=1&e=IaGhuB) |

The block converts SharePoint PPTX **Copy link** URLs containing a `d=w...` file
ID to the SharePoint PowerPoint embedded viewer. SharePoint
`_layouts/15/Doc.aspx?sourcedoc=...` and `_layouts/15/embed.aspx` URLs are also
supported. For other sharing-link formats, use the embed URL supplied by
SharePoint/PowerPoint instead.

An **Open presentation** link remains below the responsive viewer. Viewers must
be signed in to the Microsoft tenant and have file permissions; embedding does
not make the presentation public. If tenant policy or browser authentication
restrictions prevent inline viewing, use the link to open it in a new tab.
The block does not send the file URL to a third-party document viewer.

## Local development

1. Create a new repository based on the `aem-boilerplate` template
1. Add the [AEM Code Sync GitHub App](https://github.com/apps/aem-code-sync) to the repository
1. Install the [AEM CLI](https://github.com/adobe/helix-cli): `npm install -g @adobe/aem-cli`
1. Start AEM Proxy: `aem up` (opens your browser at `http://localhost:3000`)
1. Open the `{repo}` directory in your favorite IDE and start coding :)
