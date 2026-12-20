---
'@sveltejs/kit': patch
---

perf: import each route node once on the client, instead of running Vite's preload helper over its dependencies on every navigation and preload
