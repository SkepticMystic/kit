---
'@sveltejs/kit': patch
---

fix: fail the prerender of a page that fetches non-prerenderable endpoints concurrently, as it does when it fetches them one at a time
