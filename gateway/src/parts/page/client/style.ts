export const css = `
:root{color-scheme:light dark;--bg:#f1eee9;--panel:rgba(255,255,255,.86);--ink:#16161a;--soft:#6e6c72;--line:rgba(0,0,0,.09);--accent:#ff6a2b;--accent-ink:#b2410e;--good:#1f9d57;--bad:#e5484d}
@media (prefers-color-scheme:dark){:root{--bg:#0f0f13;--panel:rgba(32,32,38,.86);--ink:#f4f2ee;--soft:#9c9aa2;--line:rgba(255,255,255,.1);--accent-ink:#ffa06e;--good:#34c17a}}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%;overflow:hidden;background:var(--bg);color:var(--ink);font:15px/1.35 -apple-system,system-ui,sans-serif;-webkit-user-select:none;user-select:none}
canvas.view{position:fixed;inset:0;touch-action:none;outline:none}
button,input,textarea{font:inherit;color:inherit}
button{border:0;background:none;padding:0;cursor:pointer}
.panel{background:var(--panel);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);border:.5px solid var(--line);box-shadow:0 6px 24px rgba(0,0,0,.14)}
.modes{position:fixed;top:calc(10px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);display:flex;border-radius:22px;padding:4px;gap:2px}
.modes button{height:36px;padding:0 14px;border-radius:18px;font-weight:600;color:var(--soft);white-space:nowrap}
.modes button[aria-pressed=true]{background:var(--accent);color:#fff}
.foot{position:fixed;left:0;right:0;bottom:calc(12px + env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 12px;pointer-events:none}
.foot>*{pointer-events:auto}
.bar{display:flex;border-radius:24px;padding:4px;gap:2px;max-width:100%;overflow-x:auto}
.bar button{min-height:40px;padding:0 11px;border-radius:20px;font-weight:500;white-space:nowrap}
.bar button[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 20%,transparent);color:var(--accent-ink)}
.bar button.lead{background:var(--accent);color:#fff;font-weight:600}.bar button.lead:disabled{opacity:.6}
.box{border-radius:20px;padding:12px 16px;width:min(420px,100%)}
.row{display:flex;align-items:center;gap:12px;justify-content:space-between}
.row+.row,.row+small,.box>button{margin-top:8px}
.row b{font-size:20px;white-space:nowrap;font-variant-numeric:tabular-nums}
.row b+.soft{text-align:right;font-size:14px}.soft,small{color:var(--soft)}small{display:block;font-size:12px}
.good{color:var(--good)}.bad{color:var(--bad)}
input[type=range]{flex:1;min-width:0;height:28px;margin:0;background:none;-webkit-appearance:none;appearance:none}
input[type=range]::-webkit-slider-runnable-track{height:5px;border-radius:3px;background:color-mix(in srgb,var(--ink) 16%,transparent)}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-9.5px;border-radius:12px;background:var(--accent);box-shadow:0 1px 4px rgba(0,0,0,.3)}
.home{position:fixed;top:calc(12px + env(safe-area-inset-top));right:10px;width:40px;height:40px;border-radius:20px;font-size:18px}
.axes{display:flex;gap:2px}.axes button{width:34px;height:34px;border-radius:17px;font-weight:600;color:var(--soft)}
.axes button[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 20%,transparent);color:var(--accent-ink)}
textarea{width:100%;height:64px;margin:8px 0 0;padding:8px 10px;border-radius:12px;border:.5px solid var(--line);background:color-mix(in srgb,var(--ink) 6%,transparent);resize:none;font-size:16px;-webkit-user-select:text;user-select:text}
.box button.main{width:100%;height:42px;border-radius:21px;background:var(--accent);color:#fff;font-weight:600}
.box button.main:disabled{opacity:.4}
.tag{position:fixed;transform:translate(-50%,-50%);padding:3px 9px;border-radius:12px;font-weight:600;font-size:13px;white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums}
.hint{min-height:2.7em}
.size{font-size:12px;padding:2px 7px;box-shadow:none;color:var(--accent-ink)}
.force{background:#ff4a12;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25);margin-top:-16px}
.swatch{width:14px;height:14px;border-radius:7px;display:inline-block;margin-right:8px;vertical-align:-2px;border:.5px solid var(--line)}
.check{width:100%;display:flex;justify-content:space-between;min-height:36px;align-items:center;text-align:left}
.round{flex:none;width:38px;height:38px;border-radius:19px;background:color-mix(in srgb,var(--ink) 8%,transparent);font-size:14px}.round:disabled{opacity:.3}
.title{flex:1;text-align:center;font-weight:600}.text{margin-top:8px;line-height:1.4}ul{margin:0;padding-left:18px}li+li{margin-top:4px}
.facts{display:grid;grid-template-columns:auto 1fr;gap:6px 16px}.facts span:nth-child(even){text-align:right;font-weight:600}
[hidden]{display:none!important}
`;
