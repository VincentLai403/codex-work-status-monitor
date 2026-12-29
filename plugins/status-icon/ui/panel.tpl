<!doctype html>
<html lang="zh-CN" data-strip="%%LEGACY%%"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>工作状态监视</title>
<style data-status-sheet>%%CSS%%</style></head>
<body data-view="%%VIEW%%"><main id="knot-complete-study">
<section class="kr-sheet" aria-label="工作状态监视设置">
 <svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden" focusable="false">
  <defs>
   <clipPath id="kr-marker-shield" clipPathUnits="objectBoundingBox"><path transform="scale(.01)" d="M47 2Q50 0 53 2Q69 11 91 14Q96 15 96 20V42C96 68 78 87 53 98Q50 100 47 98C22 87 4 68 4 42V20Q4 15 9 14Q31 11 47 2Z"/></clipPath>
   <clipPath id="kr-marker-star" clipPathUnits="objectBoundingBox"><path transform="scale(.01)" d="M45 5Q50-3 55 5L69 29 95 34Q103 36 97 43L79 63 82 91Q83 99 75 96L50 84 25 96Q17 99 18 91L21 63 3 43Q-3 36 5 34L31 29Z"/></clipPath>
   <clipPath id="kr-marker-paw" clipPathUnits="objectBoundingBox">
    <ellipse cx="12" cy="36" rx="10" ry="15" transform="scale(.01) rotate(-26 12 36)"/><ellipse cx="36" cy="16" rx="10.5" ry="15.5" transform="scale(.01) rotate(-10 36 16)"/>
    <ellipse cx="64" cy="16" rx="10.5" ry="15.5" transform="scale(.01) rotate(10 64 16)"/><ellipse cx="88" cy="36" rx="10" ry="15" transform="scale(.01) rotate(26 88 36)"/>
    <path transform="scale(.01)" d="M50 35C66 35 69 48 82 60C97 73 93 98 73 98C63 98 58 94 50 94C42 94 37 98 27 98C7 98 3 73 18 60C31 48 34 35 50 35Z"/>
   </clipPath>
  </defs>
 </svg>
<header class="kr-head">%%BRAND%%<h2>工作状态监视</h2>
 <div class="release-status" data-enabled="%%UPDATES%%" hidden><span role="status" aria-live="polite"></span><button type="button">检查更新</button></div>
 <div class="kr-top-controls">
 <div class="kr-seg kr-language" role="group" aria-label="界面语言" style="--at:0">
  <button type="button" class="cursor-interaction" data-language="zh" lang="zh-CN" aria-pressed="true" disabled>中文</button>
  <button type="button" class="cursor-interaction" data-language="en" lang="en" aria-pressed="false" disabled>English</button>
 </div>
 <div class="kr-power"><div class="kr-seg enabled" role="group" aria-label="桌面图标">
  <button type="button" class="cursor-interaction" data-power="off" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>关闭</button>
  <button type="button" class="cursor-interaction" data-power="on" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v10M6 5.3a9 9 0 1 0 12 0"/></svg>开启</button>
 </div></div>
 </div>
</header>
 <div class="kr-layout">
 <div class="kr-view">
 <div class="kr-stage" aria-label="工作图标、确认提醒和下方状态条">
  <div class="kr-play"><div class="kr-mover">
  <div class="kr-symbol" data-fast="on" aria-hidden="true">
   <div class="kr-notice" hidden>
    <span class="kr-notice-fill"><canvas class="kr-notice-wash" width="112" height="24" hidden></canvas></span>
    <svg class="kr-notice-mark" viewBox="0 0 24 24" aria-hidden="true"><path fill="white" fill-rule="evenodd" d="M12 0a12 12 0 1 0 0 24A12 12 0 0 0 12 0ZM10.5 6a1.5 1.5 0 0 1 3 0v7a1.5 1.5 0 0 1-3 0ZM12 16a1.6 1.6 0 1 1 0 3.2A1.6 1.6 0 0 1 12 16Z"/></svg>
    <span class="kr-notice-text"></span>
   </div>
   <div class="kr-art">
    <canvas class="kr-gpt" width="400" height="400"></canvas>
    <svg class="kr-keydog" hidden viewBox="0 0 256 256" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="kr-ks-honey" x2="0" y2="1">
          <stop stop-color="#ffbd65"/><stop offset=".45" stop-color="#f9a041"/><stop offset=".9" stop-color="#e8802d"/>
        </linearGradient>
        <linearGradient id="kr-ks-ear" x2=".23" y2=".94">
          <stop stop-color="#ffba62"/><stop offset="1" stop-color="#ec8734"/>
        </linearGradient>
        <linearGradient id="kr-ks-biscuit" x2="0" y2="1">
          <stop stop-color="#fffdf0"/><stop offset=".73" stop-color="#fff3d8"/><stop offset="1" stop-color="#f7d49e"/>
        </linearGradient>
        <radialGradient id="kr-ks-bubble-glaze" cx=".32" cy=".28" r=".74">
          <stop stop-color="#f1ffff" stop-opacity=".89"/>
          <stop offset=".5" stop-color="#b7efff" stop-opacity=".57"/>
          <stop offset=".83" stop-color="#7fd8ff" stop-opacity=".74"/>
          <stop offset="1" stop-color="#7cabe9" stop-opacity=".92"/>
        </radialGradient>
        <linearGradient id="kr-ks-eye" x2="0" y2="1">
          <stop stop-color="#321f25"/><stop offset=".64" stop-color="#402730"/><stop offset="1" stop-color="#713f2c"/>
        </linearGradient>
        <linearGradient id="kr-ks-cover" x2="0" y2="1">
          <stop stop-color="#bebee9"/><stop offset="1" stop-color="#a3a4db"/>
        </linearGradient>
        <path id="kr-ks-skull" d="M37 85C47 54 79 34 128 34S209 54 219 85C222 95 230 104 230 119C230 151 191 168 128 168S26 151 26 119C26 104 34 95 37 85Z"/>
        <clipPath id="kr-ks-mask"><use href="#kr-ks-skull"/></clipPath>
        <g id="kr-ks-pin">
          <path d="M40 88C31 66 32 30 39 15Q42 8 51 10C70 14 92 30 103 52L86 84Z" fill="url(#kr-ks-ear)" stroke="#492e2b" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M47 64C44 52 44 35 48 27Q49 23 54 25Q76 35 84 58Z" fill="#9a4f35"/>
          <path d="M48 67Q44 42 52 34Q64 36 75 56L63 66Z" fill="#ffa289"/>
          <path d="M40 46Q39 29 44 18Q46 14 52 16L63 21Q50 17 47 23Q42 33 40 46" fill="#ffe0a1"/>
        </g>
        <g id="kr-ks-sock">
          <path d="M-20 -23C-19 -34 -12 -42 0 -42C12 -42 19 -33 20 -23C25 -8 17 1 0 1S-25 -8 -20 -23Z" fill="url(#kr-ks-biscuit)" stroke="#492e2b" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M-17 -26C-16 -33 -10 -39 0 -39C9 -39 16 -32 17 -26Q8 -32 2 -26Q-7 -30 -17 -26" fill="#f3ac5d"/>
          <path d="M-8 -10Q-10 -5 -8 -1M7 -10Q9 -6 7 -1" fill="none" stroke="#885439" stroke-width="2.9" stroke-linecap="round"/>
        </g>
        <g id="kr-ks-open">
          <ellipse rx="10.8" ry="12.7" fill="url(#kr-ks-eye)"/>
          <ellipse cx="-3.7" cy="-5" rx="3.35" ry="3.7" fill="#fffef8"/>
          <ellipse cx="4.1" cy="5" rx="1.65" ry="1.65" fill="#ffda92"/>
        </g>
        <path id="kr-ks-shut" d="M-12 -2Q-1 7 12 -1" stroke="#492b26" stroke-width="5.2" stroke-linecap="round" fill="none"/>
        <path id="kr-ks-blush" d="M-13 -3C-9 -7 8 -8 13 -3C21 5 2 9 -9 6Q-19 3 -13 -3Z" fill="#f99178" opacity=".79"/>
        <path id="kr-ks-zzz" d="M-8 -8H8L-8 8H8" stroke-width="4.8"/>
      </defs>
      <ellipse cx="128" cy="239" rx="113" ry="7.7" fill="#34203e" opacity=".12"/>
      <g data-k="torso">
        <path d="M45 199Q42 158 83 134H173Q214 158 211 199Z" fill="#e58937" class="ink"/>
        <path d="M76 198Q80 157 128 151Q176 157 180 198Z" fill="url(#kr-ks-biscuit)"/>
        <path d="M71 160Q128 193 185 160L176 147H80Z" fill="#ad652c" opacity=".21"/>
      </g>
      <g data-k="keyboard" stroke="#3d3342" stroke-width="5.4" stroke-linejoin="round">
        <path d="M14 215L242 215V227Q242 239 229 239H27Q14 239 14 227Z" fill="#747bb6"/>
        <path d="M26 183Q28 176 37 176H219Q228 176 230 183L242 214Q246 226 231 226H25Q10 226 14 214Z" fill="url(#kr-ks-cover)"/>
        <path d="M19 217Q19 221 27 221H229Q235 221 237 217" fill="none" stroke="#d2d5ff" stroke-width="3" stroke-linecap="round"/>
        <g class="keys" data-k="keys"></g>
      </g>
      <ellipse data-k="shade" cx="128" cy="193" rx="80" ry="13" fill="#7e4d3b" opacity=".2"/>
      <g data-k="pawL" transform="translate(55 204) rotate(-18)"><use href="#kr-ks-sock"/></g>
      <g data-k="pawR" transform="translate(201 204) rotate(18)"><use href="#kr-ks-sock"/></g>
      <g data-k="head" transform="translate(-6 36) rotate(-11 128 128) translate(128 165) scale(.87 .79) translate(-128 -165)">
        <g data-k="earL"><use href="#kr-ks-pin"/></g>
        <g transform="translate(256 0) scale(-1 1)"><g data-k="earR"><use href="#kr-ks-pin"/></g></g>
        <use href="#kr-ks-skull" fill="url(#kr-ks-honey)"/>
        <g clip-path="url(#kr-ks-mask)">
          <path d="M23 115C32 144 73 153 128 153C186 153 210 135 234 100L236 166L127 182L22 166Z" fill="#d86d1b" opacity=".6"/>
          <path d="M24 117Q35 105 58 112C88 124 93 121 108 111Q128 96 148 111C163 121 168 124 198 112Q221 105 232 117L237 176H20Z" fill="url(#kr-ks-biscuit)"/>
          <path d="M35 142Q49 154 78 157Q127 167 179 156Q206 151 221 142L218 167H40Z" fill="#edb880" opacity=".36"/>
          <path d="M82 47Q122 29 171 46Q144 40 120 43Q96 46 82 47" fill="#ffdc8b"/>
          <path d="M69 53L77 49" stroke="#ffdf9c" stroke-width="4.6" stroke-linecap="round"/>
        </g>
        <path d="M81 42Q102 34 128 34T175 42M40 77C36 86 26 104 26 119C26 151 65 168 128 168S230 151 230 119C230 104 220 86 216 77" fill="none" class="ink"/>
        <g data-k="expression" transform="translate(0 5)">
          <g data-k="brows" fill="#fff4d5">
            <ellipse cx="87" cy="79" rx="11.3" ry="6.8" transform="rotate(-15 87 79)"/>
            <ellipse cx="169" cy="79" rx="11.3" ry="6.8" transform="rotate(15 169 79)"/>
          </g>
          <use href="#kr-ks-blush" x="58" y="122"/><use href="#kr-ks-blush" x="198" y="122"/>
          <g data-k="eyes" transform="translate(0 105)" opacity="0">
            <use href="#kr-ks-open" x="83"/><use href="#kr-ks-open" x="173"/>
          </g>
          <g data-k="lashes" transform="translate(0 105)">
            <use href="#kr-ks-shut" x="83"/><use href="#kr-ks-shut" transform="translate(173 0) scale(-1 1)"/>
          </g>
          <g data-k="tongue" transform="translate(128 136)" opacity="0">
            <path d="M-11 -2Q-11 15 0 15Q11 15 11 -2Z" fill="#f58680" stroke="#482a28" stroke-width="3.7" stroke-linejoin="round"/>
            <path d="M-6 8Q0 3 6 8Q1 16 -6 8Z" fill="#ffb1a3"/>
          </g>
          <path d="M128 124V130M111.5 133Q120 140 128 130Q136 140 144.5 133" stroke="#492e2b" stroke-width="4.6" stroke-linecap="round" fill="none"/>
          <path d="M115 118C115 111 141 111 141 118C141 123 133 129 128 129C123 129 115 123 115 118" fill="#3c2628"/>
          <path d="M121 117Q123 116 126 116" stroke="#a27c6b" stroke-width="2.5" stroke-linecap="round" fill="none"/>
          <g transform="translate(134.5 119)" pointer-events="none">
            <g data-k="bubble" transform="translate(6 -12) scale(.82)">
              <circle r="16" fill="url(#kr-ks-bubble-glaze)" stroke="#56779b" stroke-width="2.6"/>
              <path d="M-10 -5Q-8 -10 -2 -11" fill="none" stroke="#ffffff" stroke-width="3.8" stroke-linecap="round"/>
              <circle cx="-11" cy=".6" r="1.65" fill="#f9ffff"/>
              <path d="M5 11Q10 9 11 4" fill="none" stroke="#dffbff" stroke-width="2.6" stroke-linecap="round"/>
            </g>
            <g data-k="burst" opacity="0" fill="none" stroke-linecap="round" stroke="#c4f3ff" stroke-width="3.6">
              <path d="M-12 -8l-4 -3M1 -14l1 -6M12 -6l5 -2M11 6l4 4"/>
            </g>
          </g>
        </g>
      </g>
      <g data-k="sleep" class="sleeping">
        <use href="#kr-ks-zzz" data-k="z1" transform="translate(189 28) scale(.6)"/>
        <use href="#kr-ks-zzz" data-k="z2" transform="translate(214 15) scale(.8)"/>
      </g>
    </svg>
    <svg class="kr-dog" viewBox="0 0 120 120" hidden aria-label="柴犬头像" style="stroke:none">
     <path fill="#b05c29" d="M13 61Q4 22 14 10Q24 4 46 25Q60 22 74 25Q97 4 106 10Q115 18 107 62Z"/>
     <path fill="#ed9847" d="M12 60Q7 22 15 12Q21 8 47 28H75Q100 8 105 12Q113 24 108 60Z"/>
     <path fill="#763e2b" d="M19 47Q14 27 19 21Q24 19 39 36M101 47Q106 27 101 21Q96 19 81 36"/>
     <path fill="#ed9847" d="M14 51Q25 24 60 24T106 51L114 74C119 93 86 111 60 111S1 93 6 74Z"/>
     <path fill="#fff1d5" d="M6 76Q14 68 24 71Q38 77 46 68Q60 57 74 68Q82 77 96 71Q106 68 114 76Q116 91 87 105Q60 118 33 105Q4 91 6 76Z"/>
     <g fill="#402e26"><ellipse cx="35" cy="61" rx="5" ry="6"/><ellipse cx="85" cy="61" rx="5" ry="6"/><path d="M51 75Q48 69 60 69T69 75Q60 87 51 75Z"/></g>
     <g fill="#fff3d7"><ellipse cx="39" cy="48" rx="6" ry="3.6"/><ellipse cx="81" cy="48" rx="6" ry="3.6"/></g>
     <path d="M51 87Q60 90 69 87L67 95Q60 105 53 95Z" fill="#ed7974"/>
     <path d="M60 80V84Q53 93 46 84M60 84Q67 93 74 84" fill="none" stroke="#432e25" stroke-width="3.2"/>
    </svg>
    <canvas width="480" height="480" class="kr-own" hidden></canvas>
   </div>
   <div class="kr-indicator"><svg class="kr-bolt" viewBox="0 0 32 32" aria-hidden="true" shape-rendering="geometricPrecision"><path d="M18.1 1.39C19.37-.16 21.86.99 21.31 2.96L18.88 11.7H25.13C26.93 11.7 27.79 13.78 26.65 15.16L13.9 30.61C12.63 32.16 10.14 31.01 10.69 29.04L13.12 20.3H6.87C5.07 20.3 4.21 18.22 5.35 16.84Z"/></svg><span class="kr-chip"><canvas class="kr-wash" width="112" height="24"></canvas><canvas class="kr-grain" width="72" height="16"></canvas></span><span class="kr-count-badge"><span class="kr-badge-fit"><span class="kr-stamp"><canvas class="kr-badge-wash" width="112" height="24" hidden></canvas></span></span></span></div>
  </div>
    <div class="kr-tools"><button type="button" class="kr-close cursor-interaction" aria-label="关闭预览" title="仅关闭预览"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <button type="button" class="kr-lock cursor-interaction" aria-label="解锁预览" title="仅控制预览位置" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path class="kr-latch" d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></svg></button></div>
  </div></div>
   <div class="kr-closed" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2l20 20M8 5a11 11 0 0 1 4-.7c5 0 9 5 10 7.7a18 18 0 0 1-3 4M4 7l-2 5q10 14 15 6M9 10a3 3 0 0 0 4 4"/></svg>桌面图标已关闭</div>
   <button type="button" class="kr-reopen cursor-interaction" hidden>重新显示预览</button>
  <span class="kr-tip">悬停可解锁预览</span>
  <span class="kr-fit-notice" hidden>已适配预览区域</span>
  <button type="button" class="kr-home cursor-interaction" aria-label="预览归位" title="预览归位"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.8"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/></svg>归位</button>
  <input type="file" hidden class="kr-file" accept="image/png,image/jpeg,image/webp,image/gif,.gif" aria-label="选择 PNG、JPG、WebP 或 GIF 动图">
  <div class="kr-scale kr-seg" role="group" aria-label="预览比例">
   <button type="button" class="cursor-interaction" data-zoom="actual" aria-pressed="true">实际大小</button>
   <button type="button" class="cursor-interaction" data-zoom="large" aria-pressed="false">放大查看</button>
  </div>
 </div>
 <div class="kr-choices" role="group" aria-label="自定义图片操作" hidden>
  <button type="button" class="kr-use-dog" aria-pressed="false">内置柴犬</button>
  <button type="button" class="kr-picker cursor-interaction" title="支持 PNG、JPG、WebP、GIF 动图，最大 16 MB" hidden><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 13V2M5.4 6.6 10 2l4.6 4.6M2.5 12v4Q2.5 18 4.5 18h11q2 0 2-2v-4"/></svg><span>上传图片</span></button>
  <button type="button" class="kr-delete" disabled><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M7 5V3h6v2M5 5l.7 11a1.4 1.4 0 0 0 1.4 1.3h5.8a1.4 1.4 0 0 0 1.4-1.3L15 5M8.5 8.5v5.5m3-5.5v5.5"/></svg>移除图片</button>
 </div>
 <div class="kr-error" hidden role="alert"></div>
 <div class="kr-host" aria-label="真实任务状态">
   <div class="kr-live"><strong class="signal" role="status">正在连接</strong><span class="store" role="status"></span>
    <button type="button" class="review" data-audit="unknown" aria-expanded="false" aria-controls="hook-guide" title="点击打开本插件的钩子审核页"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.7c-2.3 1.7-5.4 2.8-8 3.4v5.3c0 4.6 3.3 7.8 8 10 4.7-2.2 8-5.4 8-10V6.1c-2.6-.6-5.7-1.7-8-3.4Z"/><path d="m8.5 11.8 2.3 2.4 4.9-5"/></svg><span>待核实</span></button>
    <button type="button" class="reconnect"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8.1 8.1 0 0 0-13.8-3.8L4 8.5M4 4v4.5h4.5M4 14a8.1 8.1 0 0 0 13.8 3.8L20 15.5M20 20v-4.5h-4.5"/></svg><span>刷新连接</span></button>
   </div>
   <div class="review-route" role="status" hidden></div>
   <div class="kr-info" role="status"></div>
   <div class="kr-connection" hidden></div>
 </div>
  <section class="kr-block kr-mock" aria-labelledby="kr-title-sim">
   <h3 class="kr-heading kr-simtitle" id="kr-title-sim"><button type="button" class="kr-fold cursor-interaction" data-block="sim" aria-controls="kr-drawer-sim" aria-expanded="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12c3.1-5.1 6.4-7 10-7s6.9 1.9 10 7c-3.1 5.1-6.4 7-10 7s-6.9-1.9-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>状态模拟<small>只影响面板预览</small><svg class="kr-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button></h3>
   <div class="kr-drawer" id="kr-drawer-sim"><div class="kr-drawer-body">
  <div class="kr-row">
   <div class="kr-label">模拟开关</div>
   <div class="kr-test-switches" role="group" aria-label="独立模拟开关">
    <label class="kr-enable cursor-interaction">加速<input type="checkbox" role="switch" aria-label="模拟加速" data-test-signal="bolt" checked class="cursor-interaction"></label>
    <label class="kr-enable cursor-interaction">推理强度<input type="checkbox" role="switch" aria-label="模拟推理强度" data-test-signal="reason" checked class="cursor-interaction"></label>
    <label class="kr-enable cursor-interaction">并行<input type="checkbox" role="switch" aria-label="模拟并行" data-test-signal="marker" checked class="cursor-interaction"></label>
    <label class="kr-enable cursor-interaction" title="只在预览图上显示确认提醒">提醒<input type="checkbox" role="switch" aria-label="模拟确认提醒" class="kr-notice-test cursor-interaction" checked></label>
   </div>
  </div>
  <div class="kr-row kr-simulation">
   <div class="kr-label">任务状态</div>
    <div class="kr-seg kr-count-mode" style="--n:2;--at:0" role="group" aria-label="模拟任务状态">
     <button class="cursor-interaction" type="button" aria-pressed="true">空闲</button>
     <button class="cursor-interaction" type="button" aria-pressed="false">工作</button>

    </div>
  </div>
  <div class="kr-row">
   <div class="kr-label" id="kr-strength-name">强度档位</div>
   <div class="kr-seg kr-level" style="--n:7;--at:6" role="group" aria-labelledby="kr-strength-name">
    <button class="cursor-interaction" type="button" aria-pressed="false">轻度</button>
    <button class="cursor-interaction" type="button" aria-pressed="false">中</button>
    <button class="cursor-interaction" type="button" aria-pressed="false">高</button>
    <button class="cursor-interaction" type="button" aria-pressed="false">极高</button>
    <button class="cursor-interaction" type="button" aria-pressed="false">Max</button>
    <button class="cursor-interaction" type="button" aria-pressed="false">Ultra</button>
    <button class="cursor-interaction" type="button" aria-pressed="true">持续</button>
   </div>
  </div>

   </div></div>
  </section>
 </div>
 <div class="kr-controls" aria-label="图标、并行推理与确认提醒设置" role="region" tabindex="0">
  <section class="kr-block kr-block-icon" aria-labelledby="kr-title-icon">
   <h3 class="kr-heading" id="kr-title-icon"><button type="button" class="kr-fold cursor-interaction" data-block="icon" aria-controls="kr-drawer-icon" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="9" cy="9" r="1.7"/><path d="m4 17 4.5-4 3.4 3 4.8-5 4.3 4.3"/></svg>图标<svg class="kr-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button></h3>
   <div class="kr-drawer" id="kr-drawer-icon" inert><div class="kr-drawer-body">
  <div class="kr-row">
   <div class="kr-label" id="kr-picture-name">图标来源</div>
   <div class="kr-seg kr-picture" style="--n:3;--at:1" role="group" aria-labelledby="kr-picture-name">
    <button class="cursor-interaction" type="button" aria-pressed="false">星轨</button>
    <button class="cursor-interaction" type="button" aria-pressed="true">键盘柴犬</button>
    <button class="cursor-interaction" type="button" aria-pressed="false">自定义图片</button>
   </div>
  </div>
 <div class="kr-row kr-effect"><span class="kr-label">工作动效</span><div class="kr-seg kr-standard" role="group" aria-label="星轨动效">
  <button class="cursor-interaction" type="button" data-motion="red" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="9" opacity=".6"/></svg>呼吸</button>
  <button class="cursor-interaction" type="button" data-motion="turn" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 1 0-2 8m2-14v6h-6"/></svg>旋转</button>
 </div><div class="kr-seg kr-mine" role="group" aria-label="图片动效" hidden><button class="cursor-interaction" type="button" data-motion="pulse"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="9" opacity=".6"/></svg>呼吸</button><button class="cursor-interaction" type="button" data-motion="jump"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6.5" r="4"/><path d="M12 13v3m-3-3 3 3 3-3M5 21h14"/></svg>弹跳</button><button class="cursor-interaction" type="button" data-motion="spin" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 1 0-2 8m2-14v6h-6"/></svg>旋转</button></div></div>
   <div class="kr-row kr-tone-row-icon">
    <div class="kr-label" id="kr-icon-colors">图标颜色</div>
    <div class="kr-palette" role="group" aria-labelledby="kr-icon-colors">
     <button type="button" class="kr-sync cursor-interaction" aria-label="图标同步推理强度颜色" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 9a8 8 0 0 0-13.6-3.2L4 8.5M4 4v5h5m-5 6a8 8 0 0 0 13.6 3.2l2.4-2.7M20 20v-5h-5"/></svg>同步</button>
     <div class="kr-tones" role="group" aria-label="与推理强度同色的预设"></div>
     <label class="kr-mixer cursor-interaction">
      <span class="kr-square" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m14 5 4.6 4.6M5 19l4-.8 11-11a2.25 2.25 0 0 0-3.2-3.2l-11 11L5 19ZM5 19l-1 1"/></svg></span>
      <input class="kr-swatch cursor-interaction" aria-label="自定义图标颜色" type="color" value="#343844">
     </label>
    </div>
   </div>
 <div class="kr-tune">
  <div class="kr-size-row"><label for="kr-main-size">图标大小</label><output for="kr-main-size"></output><input id="kr-main-size" data-param="size" type="range" class="kr-range cursor-interaction" min="20" max="120" step="2" value="44" aria-label="图标大小"><button type="button" class="kr-reset" data-reset="icon" title="图标大小恢复默认（44）" aria-label="图标大小恢复默认"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v5h5M4.8 9.4A8 8 0 1 1 5 16"/></svg></button></div>
  <label>不透明度<output></output><input data-param="opacity" type="range" class="kr-range cursor-interaction" min="0" max="100" value="100" aria-label="不透明度"></label>
  <label class="kr-str">呼吸强度<output></output><input data-param="strength" type="range" class="kr-range cursor-interaction" min="0" max="100" value="80" aria-label="呼吸强度"></label>
  <label><span class="kr-what">速度</span><output>默认</output><input data-param="extra" type="range" class="kr-range cursor-interaction" min="1" max="5" step="1" value="3" aria-label="速度"></label>
  <label class="kr-key-rate" hidden>敲键速度<output>默认</output><input data-key-rate="keyRate" type="range" class="kr-range cursor-interaction" min="1" max="5" step="1" value="3" aria-label="敲键速度"></label>
  <label class="kr-key-rate" hidden>睡眠呼吸频率<output>默认</output><input data-key-rate="sleepRate" type="range" class="kr-range cursor-interaction" min="1" max="5" step="1" value="3" aria-label="睡眠呼吸频率"></label>
 </div>
   </div></div>
  </section>
  <section class="kr-block kr-block-tasks kr-combined" aria-labelledby="kr-title-tasks">
   <h3 class="kr-heading kr-simtitle" id="kr-title-tasks"><button type="button" class="kr-fold cursor-interaction" data-block="tasks" aria-controls="kr-drawer-tasks" aria-expanded="true"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="8" width="14" height="8" rx="4"/><circle cx="20" cy="12" r="2"/></svg>并行推理<small>桌面显示规则</small><svg class="kr-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button></h3>
   <div class="kr-drawer" id="kr-drawer-tasks"><div class="kr-drawer-body">
  <div class="kr-row kr-custom-row kr-vertical" data-adjust="vertical">
   <label for="kr-vertical-track" class="kr-label">垂直位置</label>
   <div class="kr-field">
    <input class="kr-range cursor-interaction" id="kr-vertical-track" aria-label="垂直位置" title="0 最下，50 默认，100 最上" type="range" min="0" max="100" step="1" value="50">
    <output for="kr-vertical-track">50</output>
    <button type="button" class="kr-reset" data-reset="vertical" title="垂直位置恢复默认（50）" aria-label="垂直位置恢复默认"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v5h5M4.8 9.4A8 8 0 1 1 5 16"/></svg></button>
   </div>
  </div>
  <div class="kr-row kr-custom-row kr-whole" data-adjust="size">
   <label for="kr-size-track" class="kr-label">整体大小</label>
   <div class="kr-field">
    <input class="kr-range cursor-interaction" id="kr-size-track" aria-label="并行、推理和加速的整体大小" type="range" min="60" max="240" step="1" value="100">
    <output for="kr-size-track">100%</output>
    <button type="button" class="kr-reset" data-reset="size" title="整体大小恢复默认（100%）" aria-label="整体大小恢复默认"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v5h5M4.8 9.4A8 8 0 1 1 5 16"/></svg></button>
   </div>
  </div>
  <div class="kr-components" role="group" aria-label="日常显示偏好，与状态模拟独立">
   <div class="kr-policy"><span class="kr-label" id="kr-policy-marker">并行</span>
    <div class="kr-seg" data-signal="marker" role="group" aria-labelledby="kr-policy-marker" style="--n:3;--at:1">
     <button type="button" class="cursor-interaction" aria-pressed="false">常驻</button>
     <button type="button" class="cursor-interaction" aria-pressed="true">自动</button>
     <button type="button" class="cursor-interaction" aria-pressed="false">关</button>
    </div>
   </div>
   <div class="kr-policy"><span class="kr-label" id="kr-policy-reason">推理强度</span>
    <div class="kr-seg" data-signal="reason" role="group" aria-labelledby="kr-policy-reason" style="--n:3;--at:1">
     <button type="button" class="cursor-interaction" aria-pressed="false">常驻</button>
     <button type="button" class="cursor-interaction" aria-pressed="true">自动</button>
     <button type="button" class="cursor-interaction" aria-pressed="false">关</button>
    </div>
   </div>
   <div class="kr-policy"><span class="kr-label" id="kr-policy-bolt">加速</span>
    <div class="kr-seg" data-signal="bolt" role="group" aria-labelledby="kr-policy-bolt" style="--n:3;--at:1">
     <button type="button" class="cursor-interaction" aria-pressed="false">常驻</button>
     <button type="button" class="cursor-interaction" aria-pressed="true">自动</button>
     <button type="button" class="cursor-interaction" aria-pressed="false">关</button>
    </div>
   </div>
  </div>
  <div class="kr-styling kr-subgroup" id="kr-styles">
   <div class="kr-row">
    <div class="kr-label">并行样式</div>
    <div class="kr-seg kr-shapes" style="--n:6;--at:0" role="group" aria-label="并行样式">
  <button class="cursor-interaction" type="button" data-shape="circle" aria-pressed="true" aria-label="圆形"><span class="kr-key" aria-hidden="true"></span></button>
  <button class="cursor-interaction" type="button" data-shape="flower" aria-pressed="false" aria-label="花形"><span class="kr-key" aria-hidden="true"></span></button>
  <button class="cursor-interaction" type="button" data-shape="capsule" aria-pressed="false" aria-label="小胶囊"><span class="kr-key" aria-hidden="true"></span></button>
  <button class="cursor-interaction" type="button" data-shape="shield" aria-pressed="false" aria-label="盾牌"><span class="kr-key" aria-hidden="true"></span></button>
  <button class="cursor-interaction" type="button" data-shape="star" aria-pressed="false" aria-label="五角星"><span class="kr-key" aria-hidden="true"></span></button>
  <button class="cursor-interaction" type="button" data-shape="paw" aria-pressed="false" aria-label="小爪印"><span class="kr-key" aria-hidden="true"></span></button>
    </div>
   </div>
   <div class="kr-row kr-coat-row"><span class="kr-label">并行材质</span>
    <div class="kr-seg kr-coat" role="group" style="--n:2;--at:0" aria-label="并行材质">
     <button class="cursor-interaction" type="button" aria-pressed="true">实色</button>
     <button class="cursor-interaction" type="button" aria-pressed="false">磨砂</button>
    </div>
   </div>
   <div class="kr-row kr-color-row">
    <div class="kr-label" id="kr-tone-title">并行颜色</div>
    <div class="kr-palette" role="group" aria-labelledby="kr-tone-title">
     <button type="button" class="kr-sync cursor-interaction" aria-label="同步推理强度条颜色" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 9a8 8 0 0 0-13.6-3.2L4 8.5M4 4v5h5m-5 6a8 8 0 0 0 13.6 3.2l2.4-2.7M20 20v-5h-5"/></svg>同步</button>
     <div class="kr-tones" role="group" aria-label="与推理强度同色的预设"></div>
     <label class="kr-mixer cursor-interaction">
      <span class="kr-square" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m14 5 4.6 4.6M5 19l4-.8 11-11a2.25 2.25 0 0 0-3.2-3.2l-11 11L5 19ZM5 19l-1 1"/></svg></span>
      <input class="kr-swatch cursor-interaction" aria-label="自定义并行颜色" type="color" value="#343844">
     </label>
    </div>
   </div>
   <div class="kr-row kr-badge-alpha"><label class="kr-label" for="kr-plate-trans">并行透明度</label><div class="kr-field"><input class="kr-range cursor-interaction" id="kr-plate-trans" type="range" min="0" max="100" step="1" value="25"><output for="kr-plate-trans">25%</output></div></div>
  </div>
  <div class="kr-subgroup" id="kr-bar-settings">
  <div class="kr-row">
   <div class="kr-label" id="kr-surface-name">推理材质</div>
   <div class="kr-seg kr-surface" style="--n:2;--at:0" role="group" aria-labelledby="kr-surface-name">
    <button type="button" class="cursor-interaction" aria-pressed="true">实色</button>
    <button type="button" class="cursor-interaction" aria-pressed="false">磨砂</button>
   </div>
  </div>
  <div class="kr-row kr-custom-row" data-adjust="veil">
   <label for="kr-veil-track" class="kr-label">推理透明度</label>
   <div class="kr-field">
    <input class="kr-range cursor-interaction" id="kr-veil-track" aria-label="推理透明度" type="range" min="0" max="100" step="1" value="25">
    <output for="kr-veil-track"></output>
   </div>
  </div>
  <div class="kr-row kr-custom-row" data-adjust="pace">
   <label for="kr-pace-track" class="kr-label">彩虹晕染周期</label>
   <div class="kr-field">
    <input class="kr-range cursor-interaction" id="kr-pace-track" aria-label="彩虹晕染周期" type="range" min="1" max="5" step="1" value="3">
    <output for="kr-pace-track"></output>
    <label class="kr-enable cursor-interaction"><span aria-hidden="true">自定</span><input type="checkbox" role="switch" aria-label="自定义彩虹晕染周期" aria-controls="kr-pace-track" class="cursor-interaction" checked></label>
   </div>
  </div>
  <div class="kr-row kr-custom-row" data-adjust="width">
   <label for="kr-width-track" class="kr-label">推理相对宽度</label>
   <div class="kr-field">
    <input class="kr-range cursor-interaction" id="kr-width-track" aria-label="推理相对宽度" type="range" min="35" max="75" step="1" value="54">
    <output for="kr-width-track"></output>
    <label class="kr-enable cursor-interaction"><span aria-hidden="true">自定</span><input type="checkbox" role="switch" aria-label="自定义推理相对宽度" aria-controls="kr-width-track" class="cursor-interaction" checked></label>
   </div>
  </div>
  </div>
   </div></div>
  </section>
  <section class="kr-block kr-block-notice" aria-labelledby="kr-title-notice">
   <h3 class="kr-heading kr-simtitle" id="kr-title-notice"><button type="button" class="kr-fold cursor-interaction" data-block="notice" aria-controls="kr-drawer-notice" aria-expanded="true"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.25"/><path d="M12 7v6m0 3.5v.1"/></svg>确认提醒<svg class="kr-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button></h3>
   <div class="kr-drawer" id="kr-drawer-notice"><div class="kr-drawer-body">
    <div class="kr-row">
     <label class="kr-label" for="kr-notice-input">提醒文字</label>
     <div class="kr-notice-editor"><div class="kr-notice-entry">
      <input type="text" id="kr-notice-input" placeholder="需要用户确认" aria-describedby="kr-notice-count" autocomplete="off" spellcheck="false">
      <output id="kr-notice-count" for="kr-notice-input">6/16</output></div>
      <label class="kr-enable cursor-interaction">感叹号<input type="checkbox" id="kr-notice-icon" role="switch" checked></label>
     </div>
    </div>
    <div class="kr-row"><span class="kr-label">提醒材质</span>
     <div class="kr-seg kr-notice-material" role="group" style="--n:2;--at:0" aria-label="提醒材质">
      <button class="cursor-interaction" type="button" aria-pressed="true">实色</button>
      <button class="cursor-interaction" type="button" aria-pressed="false">磨砂</button>
     </div>
    </div>
    <div class="kr-row kr-notice-colors">
     <div class="kr-label" id="kr-notice-colors">提醒颜色<button class="kr-reset kr-notice-red" type="button" aria-label="恢复默认红色" title="恢复默认红色"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v5h5M4.8 9.4A8 8 0 1 1 5 16"/></svg></button></div>
     <div class="kr-palette" role="group" aria-labelledby="kr-notice-colors">
      <button type="button" class="kr-sync cursor-interaction" aria-label="提醒同步推理强度颜色" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 9a8 8 0 0 0-13.6-3.2L4 8.5M4 4v5h5m-5 6a8 8 0 0 0 13.6 3.2l2.4-2.7M20 20v-5h-5"/></svg>同步</button>
      <div class="kr-tones" role="group" aria-label="与推理强度同色的预设"></div>
      <label class="kr-mixer cursor-interaction">
       <span class="kr-square" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m14 5 4.6 4.6M5 19l4-.8 11-11a2.25 2.25 0 0 0-3.2-3.2l-11 11L5 19ZM5 19l-1 1"/></svg></span>
       <input class="kr-swatch cursor-interaction" aria-label="自定义提醒颜色" type="color" value="#e21d36">
      </label>
     </div>
    </div>
    <div class="kr-row kr-custom-row kr-notice-opacity">
     <label class="kr-label" for="kr-notice-alpha">提醒透明度</label>
     <div class="kr-field"><input class="kr-range cursor-interaction" id="kr-notice-alpha" type="range" min="0" max="100" step="1" value="25" disabled><output for="kr-notice-alpha">25%</output></div>
    </div>
   </div></div>
  </section>
 </div>
 </div>
   <section id="hook-guide" class="hook-guide" aria-label="%%HOOK_COUNT%% 项钩子审核提示" hidden>
    <div><strong>工作状态监视 · %%HOOK_COUNT%% 项钩子</strong><button class="guide-close" type="button">收起提示</button></div>
    <p>主任务开始、结束、中断，子任务开始、结束，会话结束，权限请求和工具调用前后。确认提醒只记录匿名等待标志，不保存请求内容。请在插件详情页核对后决定是否信任。</p>
    <p class="route"></p><div><span role="status" class="probe-result"></span><button type="button" class="test-follow">跟随并检查</button></div>
   </section>
 <div class="kr-sr" aria-live="polite" aria-atomic="true"></div>
</section>
</main><script>%%SCRIPT%%</script></body></html>
