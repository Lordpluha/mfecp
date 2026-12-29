---
"@lordpluha/mfecp-angular": minor
---

Angular remotes take over the HTML of their server instead of replacing it, so focus and typed text stay. What `HttpClient` has loaded on the server is not requested again. If the HTML cannot be hydrated, the component is rendered anew. Remotes with a `server` option grow by 13 KB (gzip), others do not change.
