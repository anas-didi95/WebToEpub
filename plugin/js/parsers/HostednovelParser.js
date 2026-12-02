"use strict";

parserFactory.register("hostednovel.com", () => new HostednovelParser());

class HostednovelParser extends Parser {
    constructor() {
        super();
        // The reader API reports x-ratelimit-limit: 40 and refills after ~1 minute.
        // 2000 ms keeps the download at ~30 requests/minute, leaving headroom for retries.
        this.minimumThrottle = 2000;
    }

    async getChapterUrls(dom, chapterUrlsUI) {
        let chapters = await this.getChaptersFromAllTocPages(
            this.extractPartialChapterList(dom),
            (tocDom) => this.extractPartialChapterList(tocDom),
            this.extractTocPageUrls(dom),
            chapterUrlsUI);
        let seen = new Set();
        return chapters.filter(c => {
            if (seen.has(c.sourceUrl)) {
                return false;
            }
            seen.add(c.sourceUrl);
            return true;
        });
    }

    extractTocPageUrls(dom) {
        let pagination = this.getPageProps(dom)?.chapters;
        let lastPage = (pagination == null)
            ? this.lastPageInPaginationNav(dom)
            : (pagination.last_page ?? 1);
        if (!(1 < lastPage)) {
            return [];
        }
        let url = new URL(dom.baseURI);
        url.hash = "";
        let urls = [];
        for (let page = 2; page <= lastPage; ++page) {
            url.searchParams.set("page", page);
            urls.push(url.href);
        }
        return urls;
    }

    lastPageInPaginationNav(dom) {
        let pages = [...dom.querySelectorAll("nav[aria-label='Pagination'] a[href]")]
            .map(a => parseInt(new URL(a.href).searchParams.get("page")))
            .filter(page => !isNaN(page));
        return (pages.length === 0) ? 0 : Math.max(...pages);
    }

    extractPartialChapterList(dom) {
        let chapters = this.getPageProps(dom)?.chapters?.data;
        if (Array.isArray(chapters)) {
            return chapters.map(c => ({
                sourceUrl: c.link,
                title: c.title,
                isIncludeable: c.is_readable !== false,
            }));
        }
        return [...dom.querySelectorAll("#panel-chapters ul[role='list'] li a[href]")]
            .map(a => ({
                sourceUrl: a.href,
                title: (a.querySelector("span:nth-of-type(2) > span:nth-of-type(1)")?.textContent ?? a.textContent).trim(),
            }));
    }

    getPageProps(dom) {
        let script = dom.querySelector("script[data-page='app']");
        if (script == null) {
            return null;
        }
        try {
            return JSON.parse(script.textContent)?.props ?? null;
        } catch (error) {
            return null;
        }
    }

    async fetchChapter(url) {
        let response = (await HttpClient.fetchJson(url, {
            headers: {
                "Accept": "application/json",
                "X-Requested-With": "XMLHttpRequest",
                "X-Infinite-Chapter": "1",
            },
            credentials: "include",
            parser: this,
        })).json;
        let chapter = response?.chapter;
        if (chapter?.parsed_content == null) {
            throw new Error("hostednovel.com did not return chapter content for: " + url);
        }
        return this.buildChapter(chapter, url);
    }

    isCustomError(response) {
        let chapter = response?.json?.chapter;
        return (chapter?.needs_verification ?? false)
            || (chapter?.needs_login ?? false)
            || (chapter?.content_truncated ?? false);
    }

    setCustomErrorResponse(url, wrapOptions, checkedresponse) {
        let ret = {};
        ret.url = url;
        ret.wrapOptions = wrapOptions;
        ret.response = {};
        ret.response.url = checkedresponse?.response?.url ?? url;
        ret.response.status = 403;
        ret.errorMessage = "hostednovel.com served a chapter preview instead of the full chapter.";
        return ret;
    }

    buildChapter(chapter, url) {
        let newDoc = Parser.makeEmptyDocForContent(url);
        let title = newDoc.dom.createElement("h1");
        title.textContent = chapter.translated_title ?? chapter.title;
        newDoc.content.appendChild(title);
        let content = util.sanitize(chapter.parsed_content);
        util.moveChildElements(content.body, newDoc.content);
        if (chapter.notes) {
            let notes = newDoc.dom.createElement("div");
            notes.className = "hostednovel-chapter-notes";
            util.moveChildElements(util.sanitize(chapter.notes).body, notes);
            newDoc.content.appendChild(notes);
        }
        return newDoc.dom;
    }

    findContent(dom) {
        return Parser.findConstructedContent(dom);
    }

    populateUIImpl() {
        document.getElementById("removeAuthorNotesRow").hidden = false;
    }

    extractTitleImpl(dom) {
        return dom.querySelector("#novel-title") ?? dom.querySelector("h1");
    }

    extractAuthor(dom) {
        let author = this.getPageProps(dom)?.novel?.author;
        if (Array.isArray(author)) {
            author = author.join(", ");
        }
        return author ?? super.extractAuthor(dom);
    }

    removeUnwantedElementsFromContentElement(element) {
        this.tagAuthorNotesBySelector(element, "div.hostednovel-chapter-notes");
        super.removeUnwantedElementsFromContentElement(element);
    }

    findCoverImageUrl() {
        // Cover image is blocked when fetched from WebToEpub.
        return null;
    }

    getInformationEpubItemChildNodes(dom) {
        return [...dom.querySelectorAll(".prose")];
    }
}
