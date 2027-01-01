# Getting the portfolio into search results

The public homepage is [Dev Vardhan’s portfolio](https://dev.dev0vardhan.workers.dev/). The [sitemap](https://dev.dev0vardhan.workers.dev/sitemap.xml) includes the homepage and the eight project pages. Use the **Copy link** button in a project to share its page.

## One-time setup

1. Sign in to [Google Search Console](https://search.google.com/search-console/) with the Google account you want to manage the site.
2. Choose **Add property** and then **URL prefix**. Enter `https://dev.dev0vardhan.workers.dev/` including the trailing slash.
3. Choose [HTML tag verification](https://support.google.com/webmasters/answer/9008080?hl=en). Copy the complete verification meta tag into the head of the root `index.html` below the viewport tag, commit it and push to main. After Cloudflare finishes deploying, click **Verify**. Keep the tag there. Only the public verification tag belongs in the repository.
4. In **Sitemaps**, submit `sitemap.xml` under the property URL. In **URL inspection**, paste the full homepage URL, test the live URL, then choose **Request indexing**. Google decides when and whether pages are indexed.
5. Add the homepage to your LinkedIn profile and GitHub profile. Use the [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) to check the preview before posting.
6. Check **Indexing → Pages** for issues and **Performance** for searches, impressions and clicks after Google has had time to crawl the site. [Google’s crawling guidance](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl) explains expected timing.

## Updates

Run `npm run build` to regenerate the pages, searchable text, metadata and sitemap. Edit project information in `src/data/projects.ts`. Keep published IDs stable so old links work. If you move to a custom domain, update `origin` in `src/data/site.ts`, redirect old URLs to the matching new paths, and verify the new property in Search Console.
