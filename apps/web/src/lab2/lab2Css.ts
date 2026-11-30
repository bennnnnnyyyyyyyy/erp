// Design Lab 2's own styles, inside its shadow root (they never reach the app). Logical properties, so the bar works in Arabic too.
export const LAB2_CSS = `
:host{all:initial}
*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.bar{position:fixed;inset-inline:0;inset-block-end:0;z-index:2147483000;display:flex;flex-wrap:wrap;align-items:center;gap:8px;
  padding:8px 12px;background:#141414;color:#f4f4f2;font-size:13px;box-shadow:0 -6px 24px rgb(0 0 0/.25)}
.bar.framed{padding:6px 8px;gap:6px}
.bar[hidden]{display:none}
.unfold{all:unset;cursor:pointer;position:fixed;z-index:2147483000;inset-inline-end:0;inset-block-start:42%;
  background:#141414;color:#ff5a64;font-weight:700;font-size:12px;padding:8px 10px;border-start-start-radius:10px;border-end-start-radius:10px;box-shadow:0 4px 16px rgb(0 0 0/.3)}
.brand{color:#ff5a64;font-weight:700}
.screen{font-weight:600}
.muted{color:#9a9a96}
.bar .muted{color:#b5b5b0}
.warn{color:#ffb4b4}
.msg{color:#c8f0c8}
.grow{flex:1}
.seg{display:inline-flex;border:1px solid #3a3a3a;border-radius:999px;overflow:hidden;margin:0;padding:0;min-inline-size:0}
.seg button{all:unset;cursor:pointer;padding:5px 11px;color:#e8e8e4}
.seg button+button{border-inline-start:1px solid #3a3a3a}
.seg button[aria-pressed=true]{background:#c9222e;color:#fff}
.seg button:focus-visible,.btn:focus-visible,.link:focus-visible{outline:2px solid #ff5a64;outline-offset:2px}
.btn{all:unset;cursor:pointer;padding:5px 12px;border-radius:999px;border:1px solid #3a3a3a;color:#e8e8e4}
.btn:hover{border-color:#777}
.btn.main{background:#c9222e;border-color:#c9222e;color:#fff;font-weight:600}
.btn.main:disabled{opacity:.5;cursor:default}
.link{all:unset;cursor:pointer;color:#ff8a92;font-weight:600}
.panel .link{color:#c9222e}
.bar a.link{color:#ff8a92}
select{font:inherit;font-size:13px;padding:4px 8px;border-radius:8px;background:#222;color:#f4f4f2;border:1px solid #3a3a3a}
.hover{position:fixed;z-index:2147482990;pointer-events:none;border:2px solid #c9222e;border-radius:6px;background:rgb(201 34 46/.06)}
.hover span{position:absolute;inset-block-end:100%;inset-inline-start:-2px;background:#c9222e;color:#fff;font-size:12px;font-weight:600;
  padding:2px 8px;border-radius:6px 6px 0 0;white-space:nowrap}
.pin{all:unset;cursor:pointer;position:fixed;z-index:2147482995;width:24px;height:24px;border-radius:50% 50% 50% 0;background:#c9222e;color:#fff;
  font-size:12px;font-weight:700;display:grid;place-items:center;box-shadow:0 2px 8px rgb(0 0 0/.35);border:2px solid #fff}
.pin.on{background:#141414}
.panel{position:fixed;z-index:2147483001;inset-block:0 56px;inset-inline-end:0;width:min(380px,100vw);background:#fff;color:#141414;
  border-inline-start:1px solid #ddd;box-shadow:-8px 0 30px rgb(0 0 0/.15);padding:14px 16px;overflow:auto;font-size:14px;display:flex;flex-direction:column;gap:10px}
.panel .muted{color:#6b6b66}
.panel-head{display:flex;justify-content:space-between;align-items:start;gap:10px}
.panel .btn{border-color:#ccc;color:#141414}
.panel .btn.main{color:#fff}
.thread{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.thread>li{border:1px solid #e5e5e2;border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:4px}
.thread>li.done{opacity:.55}
.thread p{margin:0;white-space:pre-wrap}
.meta{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline}
.reply{border-inline-start:3px solid #eee;padding-inline-start:10px;margin-block-start:4px}
.acts{display:flex;gap:12px;align-items:center}
.write{display:flex;flex-direction:column;gap:6px;border-block-start:1px solid #eee;padding-block-start:10px}
.write textarea{font:inherit;font-size:14px;padding:8px 10px;border-radius:8px;border:1px solid #ccc;resize:vertical;width:100%}
.panel .warn{color:#a3161f}
.frame{position:fixed;inset:0;z-index:2147483002;background:rgb(20 20 20/.92);display:flex;flex-direction:column;align-items:center;padding:12px;gap:10px}
.frame-top{display:flex;gap:12px;align-items:center;color:#f4f4f2;font-size:13px;flex-wrap:wrap;background:#141414;padding:6px 8px 6px 14px;border-radius:999px}
.frame iframe{flex:1;border:0;border-radius:14px;background:#fff;box-shadow:0 20px 60px rgb(0 0 0/.5)}
@media (max-width:600px){.panel{inset-block:auto 0;block-size:60vh;width:100vw;border-inline-start:0;border-block-start:1px solid #ddd}}
`;
