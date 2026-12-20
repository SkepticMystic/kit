---
'@sveltejs/kit': patch
---

perf: skip the extra `async` wrapper in `record_span` when tracing is off
