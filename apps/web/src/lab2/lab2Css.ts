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
.seg button[aria-pressed=true]{background:#141414;color:#fff}
.seg button:focus-visible,.btn:focus-visible,.link:focus-visible{outline:2px solid #ff5a64;outline-offset:2px}
.btn{all:unset;cursor:pointer;padding:5px 12px;border-radius:999px;border:1px solid #3a3a3a;color:#e8e8e4}
.btn:hover{border-color:#777}
.btn.main{background:#141414;border-color:#141414;color:#fff;font-weight:600}
.btn.main:disabled{opacity:.5;cursor:default}
.link{all:unset;cursor:pointer;color:#ff8a92;font-weight:600}
.panel .link{color:#c9222e}
.bar a.link{color:#ff8a92}
select{font:inherit;font-size:13px;padding:4px 8px;border-radius:8px;background:#222;color:#f4f4f2;border:1px solid #3a3a3a}
.hover{position:fixed;z-index:2147482990;pointer-events:none;border:1px dashed #c9222e;border-radius:6px;background:transparent}
.hover.armed{border:3px solid #c9222e;background:rgb(201 34 46/.08)}
.arm{position:fixed;z-index:2147483000;width:240px;box-sizing:border-box;padding:10px 12px;border-radius:10px;background:#fff;color:#141414;box-shadow:0 6px 24px rgb(0 0 0/.25);font-size:13px}
.arm p{margin:0 0 8px}.arm .acts{display:flex;gap:6px;margin-block-end:6px}.arm .btn{border-color:#ccc;color:#141414}.arm .btn.main{color:#fff;border-color:#141414}.arm .muted{margin:0;color:#666;font-size:12px}
.hover span{position:absolute;inset-block-end:100%;inset-inline-start:-2px;background:#c9222e;color:#fff;font-size:12px;font-weight:600;
  padding:2px 8px;border-radius:6px 6px 0 0;white-space:nowrap}
.pin{all:unset;cursor:pointer;position:fixed;z-index:2147482995;width:24px;height:24px;border-radius:50% 50% 50% 0;background:#c9222e;color:#fff;
  font-size:12px;font-weight:700;display:grid;place-items:center;box-shadow:0 2px 8px rgb(0 0 0/.35);border:2px solid #fff}
.pin.on{background:#141414}
.panel{position:fixed;z-index:2147483001;inset-block:0 var(--barh,56px);inset-inline-end:0;width:min(380px,100vw);background:#fff;color:#141414;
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
.index{position:fixed;inset:0;z-index:2147483003;background:#f5f5f2;color:#141414;overflow:auto;font-size:15px}
.index-in{max-width:1080px;margin:0 auto;padding:24px 20px 80px;display:flex;flex-direction:column;gap:14px}
.index-head{display:flex;justify-content:space-between;align-items:start;gap:16px}
.index h1{margin:2px 0 6px;font-size:30px}
.index .muted{color:#6b6b66}.index .small{font-size:13px}
.kicker{margin:0;color:#c9222e;font-weight:700;font-size:12px;letter-spacing:.08em;text-transform:uppercase}
.btn.dark{border-color:#ccc;color:#141414}
.index .btn{border-color:#ccc;color:#141414;text-decoration:none}.index .btn.main{color:#fff}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{all:unset;cursor:pointer;padding:6px 14px;border-radius:999px;border:1px solid #d6d6d2;background:#fff;font-size:14px;font-weight:600}
.chip[aria-pressed=true]{border-color:#141414;background:#ececea;color:#141414}
.qlist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.qgroup{margin-block-start:18px;padding-block:6px;font-size:12px;font-weight:700;color:#6b6b66;text-transform:uppercase;letter-spacing:.04em;border-block-end:1px solid #e2e2de}
.qrow{border-block-end:1px solid #e2e2de;padding-block:10px}
.qline{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.qtitle{font-size:16px}
.state{font-size:12px;font-weight:700;padding:2px 10px;border-radius:999px;background:#fbe9ea;color:#a3161f}
.state.done{background:#e4f3e6;color:#1f6b2c}
.card{margin-block-start:10px;display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid #e2e2de;border-radius:14px;padding:14px}
.card .q{margin:0;font-weight:600;font-size:17px}.card p{margin:0}
.shots{display:flex;gap:10px;overflow-x:auto;padding-block-end:4px}
.shots a{flex:0 0 min(300px,80%);display:flex;flex-direction:column;gap:4px;color:#6b6b66;font-size:13px;text-decoration:none}
.shots img{width:100%;border-radius:8px;border:1px solid #e2e2de}
.opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px}
.opt{display:flex;flex-direction:column;gap:6px;border:2px solid #e2e2de;border-radius:12px;padding:10px}
.opt.on{border-color:#141414;border-width:2px}.opt img{width:100%;border-radius:8px}.opt .btn{align-self:flex-start}
.cmts{display:flex;flex-direction:column;gap:6px;border-block-start:1px solid #eee;padding-block-start:10px}
.cmts textarea{font:inherit;font-size:14px;padding:8px 10px;border-radius:8px;border:1px solid #ccc;width:100%}
.cmts .btn{align-self:flex-start}
.index .warn{color:#a3161f}
.index .saved{color:#17663a;font-weight:600;margin:8px 0 0}
.walk{display:inline-flex;align-items:center;gap:8px;position:relative;padding-block-start:4px}
.walk-line{position:absolute;inset-inline:0;inset-block-start:-6px;height:3px;background:#333;border-radius:3px;overflow:hidden}
.walk-line i{display:block;height:100%;background:#ff5a64}
.walk-title{max-inline-size:16em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar a.btn{text-decoration:none}
.btn[aria-pressed=true]{border-color:#ff5a64;color:#fff}
.btn:disabled{opacity:.5;cursor:default}
.btn.big{font-size:16px;padding:10px 20px}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.intro{max-width:720px;gap:16px}.intro p,.intro li{font-size:16px;line-height:1.5}.intro ul{margin:0;padding-inline-start:20px;display:flex;flex-direction:column;gap:6px}
.intro h1{font-size:34px;line-height:1.1}
.who{display:flex;flex-direction:column;gap:6px;font-weight:600}
.who select,.index select{background:#fff;color:#141414;border-color:#ccc;font-size:15px;padding:8px 10px;max-width:280px}
.index .walk{color:#141414}.index .walk-line{background:#e2e2de}
.vtabs{display:flex;gap:4px;flex-wrap:wrap}
.vtabs button{all:unset;cursor:pointer;padding:6px 14px;border-radius:999px;border:1px solid #ddd;font-weight:700}
.vtabs button[aria-selected=true]{background:#141414;border-color:#141414;color:#fff}
.vbox{display:flex;flex-direction:column;gap:4px;font-weight:600}
.vbox textarea{font:inherit;font-weight:400;font-size:14px;padding:8px 10px;border-radius:8px;border:1px solid #ccc;resize:vertical;width:100%}
.vsum{display:flex;flex-direction:column;gap:4px;font-size:14px;background:#faf7f0;border-radius:10px;padding:8px 10px;margin-block-start:6px}
.vsum p{margin:0}
.small{font-size:12px}
@media (max-width:600px){.panel{inset-block:auto 0;block-size:60vh;width:100vw;border-inline-start:0;border-block-start:1px solid #ddd}}
.edit{position:fixed;z-index:2147483001;inset-block:0 var(--barh,56px);inset-inline-end:0;width:400px;box-sizing:border-box;display:flex;flex-direction:column;
  background:#fff;color:#141414;border-inline-start:1px solid #ddd;box-shadow:-8px 0 30px rgb(0 0 0/.12);font-size:14px;animation:slidein .22s ease}
.edit.start{inset-inline-end:auto;inset-inline-start:0;border-inline-start:0;border-inline-end:1px solid #ddd}
@keyframes slidein{from{opacity:0;translate:24px 0}to{opacity:1;translate:0 0}}
@media (prefers-reduced-motion:reduce){.edit{animation:none}}
.edit-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px 6px}
.edit-head b{font-size:15px}
.edit-tools{display:flex;gap:2px}
.edit .btn{border-color:#ccc;color:#141414}.edit .btn.main{color:#fff}
.edit .btn.ghost{border-color:transparent;background:transparent;padding:4px 8px;font-size:16px}
.edit .btn.ghost:hover:not(:disabled){background:#f0f0ed}
.edit .btn:disabled{opacity:.4;cursor:default}
.edit-tabs{display:flex;gap:2px;padding:0 10px;border-block-end:1px solid #e2e2df}
.edit-tabs button{all:unset;cursor:pointer;padding:8px 10px;font-weight:600;font-size:13px;color:#5f5f5f;border-block-end:2px solid transparent}
.edit-tabs button[aria-selected=true]{color:#141414;border-block-end-color:#141414}
.edit-tabs button:focus-visible{outline:2px solid #141414;outline-offset:-2px}
.edit-draft{margin:0;padding:8px 12px;background:#faf7f0;border-block-end:1px solid #eee;font-size:13px}
.edit .link{all:unset;cursor:pointer;color:#141414;text-decoration:underline;text-underline-offset:2px;font-weight:600}
.edit-body{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
.edit .muted{color:#6b6b66;font-size:12.5px;margin:0}
.edit .acts{display:flex;flex-wrap:wrap;gap:6px}
.edit-shots{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.shot{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:4px;padding:5px;border:1px solid #e2e2df;border-radius:10px;background:#fff}
.shot:hover{border-color:#141414}.shot.on{border:2px solid #141414;padding:4px}
.shot:focus-visible{outline:2px solid #141414;outline-offset:2px}
.shot img,.shot-none{display:block;width:100%;aspect-ratio:1360/860;object-fit:cover;object-position:top;border-radius:6px;background:#f2efe9}
.shot-none{display:grid;place-items:center;font-size:28px;font-weight:700;color:#8a857c}
.shot-name{font-size:12px;line-height:1.3}
.edit-parts{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
.edit-part{all:unset;box-sizing:border-box;cursor:pointer;display:flex;justify-content:space-between;gap:8px;width:100%;padding:7px 9px;border-radius:8px}
.edit-part:hover,.edit-part:focus-visible{background:#f0f0ed}
.edit-part.on{background:#141414;color:#fff}.edit-part.on .muted{color:#d8d2c8}
.edit-part.off{color:#9a958c}
.edit-partbox{display:flex;flex-direction:column;gap:8px;padding:8px 9px 12px;border-inline-start:2px solid #141414;margin-inline-start:9px}
.edit-next{border:1px dashed #ccc;border-radius:8px;padding:6px 8px;margin:0;opacity:.55}
.edit-next legend{font-size:12px;font-weight:600;padding:0 4px}
.edit-hist{margin:0;padding-inline-start:18px;display:flex;flex-direction:column;gap:4px;font-size:13px}
.edit .panel{position:static;inset:auto;width:auto;box-shadow:none;border:0;padding:0;background:transparent;max-height:none;overflow:visible}
.edit .panel-head .btn{display:none}
.edit .seg{display:inline-flex;flex-wrap:wrap;border:1px solid #ccc;border-radius:999px;overflow:hidden;background:#fff}
.edit .seg button{all:unset;cursor:pointer;padding:5px 11px;font-size:13px;color:#141414;border-inline-start:1px solid #e2e2df}
.edit .seg button:first-child{border-inline-start:0}
.edit .seg button:hover:not(:disabled){background:#f0f0ed}
.edit .seg button[aria-pressed=true]{background:#141414;color:#fff}
.edit .seg button:disabled{color:#b5b0a8;cursor:not-allowed;text-decoration:line-through}
.edit .seg button:focus-visible{outline:2px solid #141414;outline-offset:-2px}
.edit-knob{border:1px solid #e2e2df;border-radius:10px;padding:8px 10px 10px;margin:0;display:flex;flex-direction:column;gap:6px}
.edit-knob legend{font-size:12px;font-weight:700;padding:0 4px}
.edit-row{display:flex;align-items:center;gap:8px;cursor:pointer}
.edit-order{margin:0;padding-inline-start:20px;display:flex;flex-direction:column;gap:2px;font-size:13px}
.edit-order li{display:flex;align-items:center;gap:4px}.edit-order li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.edit-label{display:flex;flex-direction:column;gap:6px}
.edit-label label{display:flex;flex-direction:column;gap:2px;font-size:12px;font-weight:600}
.edit-label input{font:inherit;font-weight:400;font-size:14px;padding:6px 8px;border:1px solid #ccc;border-radius:8px}
.edit-draft{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.edit-dot{color:#8a6fd1}
.edit{inset-block:0}
.edit .btn.small{padding:3px 10px;font-size:12.5px}
.edit .btn.big{padding:9px 22px;font-size:15px;text-align:center}
.edit .btn[aria-pressed=true]:not(.ghost){background:#141414;color:#fff;border-color:#141414}
.edit select{background:#fff;color:#141414;border:1px solid #ccc;border-radius:8px;padding:4px 6px;font:inherit;font-size:13px;max-inline-size:100%}
.edit-brand{font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:#5f5f5f}
.edit-top{display:flex;flex-direction:column;gap:6px;padding:0 12px 8px;border-block-end:1px solid #e2e2df}
.edit-row-who{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.edit-walk{display:flex;flex-direction:column;gap:4px}
.edit-walk .walk-line{position:static;block-size:4px;background:#e2e2df}
.edit-walk .walk-line i{background:#1f7a4d}
.edit-walk-row{display:flex;gap:6px;align-items:center}
.edit-walk-row select{flex:1;min-inline-size:0}
.edit-top .msg{color:#1f5f3b;margin:0;font-size:13px}.edit-top .warn{color:#8f1d14;margin:0;font-size:13px}
.edit-title{display:flex;flex-direction:column;gap:6px;padding:8px 12px;border-block-end:1px solid #e2e2df}
.edit-title b{font-size:16px}
.edit-title .warn{color:#8f1d14;margin:0;font-size:13px}
.edit-onpage{display:flex;flex-direction:column;gap:2px}
.edit-intro h2{margin:0;font-size:20px}
.edit-intro ol{margin:0;padding-inline-start:20px;display:flex;flex-direction:column;gap:6px;font-size:15px}
.edit-intro p{margin:0}
.edit-who{display:flex;flex-direction:column;gap:4px;font-weight:600}
.views{display:flex;flex-direction:column;gap:6px}
.views .vbox{display:flex;flex-direction:column;gap:4px;font-weight:600;font-size:13px}
.views textarea{font:inherit;font-weight:400;padding:6px 8px;border:1px solid #ccc;border-radius:8px}
.sheet-handle{display:flex;align-items:center;justify-content:space-between;gap:8px}
.sheet-grip{flex:1;block-size:5px;max-inline-size:56px;margin-inline:auto;border-radius:99px;background:#cfcfcb}
.peek-row{display:flex;align-items:center;gap:6px;padding:8px 10px}
.peek-pos{font-weight:700;font-size:13px;min-inline-size:44px;text-align:center}
.peek-save{flex:1;min-inline-size:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}
.edgetab{all:unset;cursor:pointer;position:fixed;z-index:2147483001;inset-block:0;inset-inline-end:0;inline-size:32px;display:flex;align-items:center;justify-content:center;
  background:#141414;color:#f4f4f2;font-size:12.5px;font-weight:600;letter-spacing:.03em;box-shadow:-4px 0 14px rgb(0 0 0/.15)}
.edgetab.start{inset-inline-end:auto;inset-inline-start:0}
.edgetab span{writing-mode:vertical-rl;white-space:nowrap}
.edgetab:hover{background:#2a2a2a}.edgetab:focus-visible{outline:2px solid #f0b456;outline-offset:-3px}
@media (max-width:760px){
  .edit.sheet{inset-block:auto 0;inset-inline:0;inline-size:100vw;border:0;border-radius:16px 16px 0 0;box-shadow:0 -8px 24px rgb(0 0 0/.18)}
  .edit.sheet.peek{block-size:auto}
  .edit.sheet.half{block-size:50vh}
  .edit.sheet.full{block-size:92vh}
  .edgetab{inset-block:auto 0;inset-inline:auto 12px;inline-size:auto;block-size:34px;padding:0 14px;border-radius:12px 12px 0 0}
  .edgetab span{writing-mode:horizontal-tb}
}
.edit-btn[aria-pressed=true]{background:#f4f4f2;color:#141414;border-color:#f4f4f2}
@media (max-width:760px){.edit{inset-block:auto var(--barh,56px);block-size:62vh;width:100vw;inset-inline:0;border-inline:0;border-block-start:1px solid #ddd}}

/* Choose fast (1 Dec 2026) */
.fast { display: flex; flex-direction: column; gap: 0.6rem; }
.fast-progress { margin: 0; }
.fast-bar { block-size: 6px; border-radius: 999px; background: var(--line, #ddd); overflow: hidden; }
.fast-bar span { display: block; block-size: 100%; background: currentColor; }
.fast-name { margin: 0.4rem 0 0; font-size: 1.05rem; }
.fast .acts { display: flex; gap: 0.5rem; align-items: center; }

/* What waits for a click stands out (Ben, 1 Dec 2026): bigger version letters, the pick marked in green, a large Save, Choose fast in red. */
.edit .seg button{padding:8px 15px;font-size:15px;font-weight:700;min-inline-size:22px;text-align:center}
.edit .seg button.picked{box-shadow:inset 0 -4px 0 #1a7f37}
.edit .seg button.picked[aria-pressed=true]{box-shadow:inset 0 -4px 0 #4ade80}
.edit .btn.main{padding:10px 18px;font-size:15px;font-weight:700;border-radius:999px;box-shadow:0 2px 0 rgb(0 0 0 / .15)}
.edit-draft{font-size:14px}
.edit-tabs button.fast-tab{background:#141414;color:#fff;border-radius:8px 8px 0 0;border-block-end-color:#141414}
.edit-tabs button.fast-tab[aria-selected=true]{background:#141414;border-block-end-color:#141414}
.fast .shot{outline:2px solid transparent}
.fast .shot:hover,.fast .shot:focus-visible{outline:3px solid #c9222e;outline-offset:2px}

.live-badge{display:inline-block;margin-inline-start:6px;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;vertical-align:middle}
.live-badge.live{background:#dcfce7;color:#14532d}
.live-badge.building{background:#fef3c7;color:#78350f}
.live-badge.lab{background:#efefec;color:#3f3f3f}
.live-badge.cov-live{background:#dcfce7;color:#14532d}
.live-badge.cov-sample{background:#fef3c7;color:#78350f}
.live-badge.cov-none{background:#efefec;color:#3f3f3f}
.board .live-badge{margin-inline-start:0}
.board .chips + .chips{margin-block-start:6px}
.parked{display:inline-flex;gap:8px;align-items:center;margin-inline-start:6px}.parked a{color:inherit;font-weight:600}
.archive-link{margin-inline-start:8px;font-size:12px;color:inherit;opacity:.75}
.shot-wrap{display:flex;flex-direction:column;gap:4px;min-inline-size:0}
.taste-row{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.taste-rank{display:inline-flex;gap:2px;margin-inline-start:auto}
.taste-b{all:unset;cursor:pointer;font-size:11px;line-height:18px;padding:0 6px;border:1px solid #d6d3cc;border-radius:999px;color:#3f3f3f;background:#fff}
.taste-b[aria-pressed=true]{background:#141414;border-color:#141414;color:#fff}
.taste-b:focus-visible{outline:2px solid #c9222e;outline-offset:1px}
.taste-status{display:flex;flex-direction:column;gap:4px;margin-block-end:10px}
.taste-status .seg{border-color:#d6d3cc}.taste-status .seg button{color:#141414;font-size:12px;padding:4px 9px}
.taste-status .seg button+button{border-inline-start-color:#d6d3cc}
.taste-status .seg button[aria-pressed=true]{color:#fff}
.taste-status .seg button:disabled{cursor:default}
.taste-rule{display:flex;flex-direction:column;gap:6px;margin-block:8px}
.taste-form{display:flex;flex-direction:column;gap:6px}
.taste-form label{display:flex;flex-direction:column;gap:2px;font-size:12px}
.taste-form input{font:inherit;padding:5px 8px;border:1px solid #d6d3cc;border-radius:6px}
.index-views{margin-block-end:12px}
.board-t{inline-size:100%;border-collapse:collapse;font-size:13px}
.board-t th,.board-t td{text-align:start;padding:7px 8px;border-block-end:1px solid #3a3a3a;vertical-align:top}
.board-t thead th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;opacity:.75}
.board-needs th{box-shadow:inset 3px 0 0 #f59e0b}
[dir=rtl] .board-needs th{box-shadow:inset -3px 0 0 #f59e0b}
.board-st{display:inline-block;font-size:11px;font-weight:600;padding:1px 8px;border-radius:999px;background:#3a3a3a;color:#e8e8e4}
.board-leaning{background:#fef3c7;color:#78350f}.board-picked{background:#dbeafe;color:#1e3a8a}.board-final{background:#dcfce7;color:#14532d}
.sr{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip:rect(0 0 0 0)}
.rules h2{font-size:16px;margin:18px 0 6px}.rules h3{font-size:13px;margin:16px 0 6px;opacity:.8}
.rule-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.rule-list li{display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:7px 0;border-block-end:1px solid #3a3a3a}
.rule-list li.off{opacity:.55}
.rule-add{display:flex;flex-direction:column;gap:8px;max-inline-size:560px}
.rule-add label{display:flex;flex-direction:column;gap:3px;font-size:12px}
.rule-add input{font:inherit;padding:6px 9px;border:1px solid #3a3a3a;border-radius:6px;background:transparent;color:inherit}
.taste-final-wrap{display:block;margin-block:6px}
.taste-final{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center}
.taste-final-on{display:inline-block;font-size:12px;font-weight:700;padding:2px 9px;border-radius:999px;background:#dcfce7;color:#14532d}
`;
