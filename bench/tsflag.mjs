import { registerHooks } from 'node:module';
globalThis.__ts_loaded = false;
registerHooks({ load(url, ctx, next) { if (/\/typescript\/lib\/typescript\.js$/.test(url)) globalThis.__ts_loaded = true; return next(url, ctx); } });
