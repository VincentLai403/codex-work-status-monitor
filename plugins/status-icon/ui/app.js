// Mount once per view. Reuse the parent connection, never the prior RPC ids.
function mountStatusPanel(boot,resume=null){
 const lifetime=new AbortController(),monitors=[];
 const on=(node,type,listener)=>node.addEventListener(type,listener,{signal:lifetime.signal});
 function watch(observer){monitors.push(observer);return observer}
 const channel='status-icon.'+crypto.getRandomValues(new Uint32Array(2)).join('.')+'.';
 let updateTimer=0,decoding=0;
 const root=document.getElementById('knot-complete-study'), get=s=>root.querySelector(s);

 // The source template stays in Chinese. Bind static copy once, retaining the same
 // controls and listeners. Never translate file names, user input or HTML.
 let language='zh';
 const strings={
  "工作状态监视":"Codex Status Monitor",
  "工作状态监视设置":"Codex Status Monitor settings",
  "界面语言":"Language",
  "桌面图标":"Desktop icon",
  "开启":"On",
  "关闭":"Off",
  "工作图标、确认提醒和下方状态条":"Task icon, confirmation alert, and status bar",
  "柴犬头像":"Shiba avatar",
  "关闭预览":"Close preview",
  "仅关闭预览":"Close the preview only",
  "解锁预览":"Unlock preview",
  "锁定预览":"Lock preview",
  "仅控制预览位置":"Only affects the preview position",
  "桌面图标已关闭":"Desktop icon is off",
  "预览已关闭":"Preview closed",
  "重新显示预览":"Show preview",
  "悬停可解锁预览":"Hover to unlock",
  "不透明度为零":"Opacity is zero",
  "仅移动预览":"Move preview only",
  "已适配预览区域":"Scaled to fit the preview",
  "预览归位":"Reset preview position",
  "归位":"Reset",
  "选择 PNG、JPG、WebP 或 GIF 动图":"Choose a PNG, JPG, WebP, or animated GIF",
  "预览比例":"Preview scale",
  "实际大小":"Actual size",
  "放大查看":"Zoom in",
  "自定义图片操作":"Custom image controls",
  "内置柴犬":"Shiba avatar",
  "支持 PNG、JPG、WebP、GIF 动图，最大 16 MB":"PNG, JPG, WebP, or animated GIF up to 16 MB",
  "上传图片":"Upload image",
  "移除图片":"Remove image",
  "更换图片":"Change image",
  "从插件移除上传的图片，保留电脑上的原文件":"Remove the image from the plugin and keep the original file on your computer",
  "还没有上传图片":"No image uploaded yet",
  "再次点击，切回已上传的图片":"Click again to switch back to your uploaded image",
  "使用内置柴犬":"Use the built-in Shiba avatar",
  "柴犬敲键盘":"Shiba typing",
  "柴犬趴在键盘上睡觉":"Shiba asleep on the keyboard",
  "显示并行标记":"Parallel indicator visible",
  "显示加速闪电":"Fast mode lightning bolt visible",
  "GIF 损坏或画面过大，请换一张尺寸更小、帧数更少的动图。":"This GIF is damaged or too large. Try a smaller image with fewer frames.",
  "请选择 16 MB 以内的 PNG、JPG、WebP 或 GIF 图片。":"Choose a PNG, JPG, WebP, or GIF up to 16 MB.",
  "真实任务状态":"Live task status",
  "正在连接":"Connecting",
  "点击打开本插件的钩子审核页":"Open the hook review page for this plugin",
  "待核实":"Unverified",
  "刷新连接":"Refresh connection",
  "状态模拟":"Status simulation",
  "只影响面板预览":"Preview only",
  "模拟开关":"Indicators",
  "独立模拟开关":"Individual preview switches",
  "加速":"Fast mode",
  "模拟加速":"Simulate fast mode",
  "推理强度":"Reasoning effort",
  "模拟推理强度":"Show reasoning effort in the preview",
  "并行":"Parallel",
  "模拟并行":"Simulate parallel tasks",
  "只在预览图上显示确认提醒":"Show a confirmation alert in the preview only",
  "提醒":"Alert",
  "模拟确认提醒":"Simulate a confirmation alert",
  "任务状态":"Task state",
  "模拟任务状态":"Simulated task state",
  "空闲":"Idle",
  "工作":"Working",
  "强度档位":"Effort level",
  "轻度":"Low",
  "中":"Medium",
  "高":"High",
  "极高":"Extra High",
  "持续":"Persistent",
  "图标、并行推理与确认提醒设置":"Icon, parallel reasoning, and confirmation alert settings",
  "图标":"Icon",
  "图标来源":"Icon source",
  "星轨":"Star Trail",
  "键盘柴犬":"Keyboard Shiba",
  "自定义图片":"Custom image",
  "工作动效":"Animation",
  "星轨动效":"Star Trail animation",
  "呼吸":"Pulse",
  "旋转":"Spin",
  "图片动效":"Image animation",
  "弹跳":"Bounce",
  "图标颜色":"Icon color",
  "图标同步推理强度颜色":"Match the icon to the reasoning effort color",
  "同步":"Sync",
  "与推理强度同色的预设":"Reasoning effort color presets",
  "自定义图标颜色":"Custom icon color",
  "图标大小":"Icon size",
  "图标大小恢复默认（44）":"Reset icon size to 44",
  "图标大小恢复默认":"Reset icon size",
  "不透明度":"Opacity",
  "呼吸强度":"Pulse intensity",
  "速度":"Speed",
  "默认":"Default",
  "最慢":"Slowest",
  "慢":"Slow",
  "快":"Fast",
  "最快":"Fastest",
  "敲键速度":"Typing speed",
  "睡眠呼吸频率":"Breathing rate",
  "呼吸频率":"Pulse rate",
  "弹跳高度":"Bounce height",
  "并行推理":"Parallel reasoning",
  "桌面显示规则":"Desktop indicators",
  "垂直位置":"Vertical offset",
  "0 最下，50 默认，100 最上":"0 at the bottom, 50 by default, 100 at the top",
  "垂直位置恢复默认（50）":"Reset vertical position to 50",
  "垂直位置恢复默认":"Reset vertical position",
  "整体大小":"Indicator size",
  "并行、推理和加速的整体大小":"Size of the parallel indicator, reasoning effort bar, and fast mode bolt",
  "整体大小恢复默认（100%）":"Reset indicator size to 100%",
  "整体大小恢复默认":"Reset indicator size",
  "日常显示偏好，与状态模拟独立":"Desktop settings are independent of the preview",
  "常驻":"Always",
  "自动":"Auto",
  "关":"Off",
  "并行样式":"Parallel style",
  "圆形":"Circle",
  "花形":"Flower",
  "小胶囊":"Pill",
  "盾牌":"Shield",
  "五角星":"Star",
  "小爪印":"Paw print",
  "并行材质":"Parallel finish",
  "实色":"Solid",
  "磨砂":"Frosted",
  "并行颜色":"Parallel color",
  "同步推理强度条颜色":"Match the reasoning effort bar color",
  "自定义并行颜色":"Custom parallel indicator color",
  "并行透明度":"Transparency",
  "推理材质":"Bar finish",
  "推理透明度":"Bar transparency",
  "彩虹晕染周期":"Rainbow cycle",
  "自定":"Custom",
  "自定义彩虹晕染周期":"Customize the rainbow cycle",
  "推理相对宽度":"Bar width",
  "自定义推理相对宽度":"Customize the relative width of the reasoning effort bar",
  "确认提醒":"Confirmation alert",
  "提醒文字":"Alert text",
  "需要用户确认":"Input needed",
  "感叹号":"Exclamation mark",
  "提醒材质":"Alert finish",
  "提醒颜色":"Alert color",
  "恢复默认红色":"Reset to the default red",
  "提醒同步推理强度颜色":"Match the alert to the reasoning effort color",
  "自定义提醒颜色":"Custom alert color",
  "提醒透明度":"Transparency",
  "收起提示":"Dismiss guidance",
  "主任务开始、结束、中断，子任务开始、结束，会话结束，权限请求和工具调用前后。确认提醒只记录匿名等待标志，不保存请求内容。请在插件详情页核对后决定是否信任。":"Hooks cover task start, completion and interruption, subtask start and completion, session end, permission requests, and events before and after tool calls. Alerts store only an anonymous waiting flag, never the request itself. Review the hooks on the plugin details page before deciding whether to trust them.",
  "跟随并检查":"Track and verify",
  "无颜色，保留原色":"Keep original colors",
  "持续 · 动态彩虹":"Persistent · Animated rainbow",
  "设置已同步":"Settings synced",
  "保存中":"Saving",
  "设置已保存":"Settings saved",
  "保存失败，正在重试":"Could not save settings. Retrying…",
  "未知":"Unknown",
  "快速":"Fast",
  "标准":"Standard",
  "加速模式":"Speed",
  "加速偏好":"Speed preference",
  "对话加速设置":"Thread speed setting",
  "本机面板":"Local panel",
  "桌面已隐藏":"Desktop icon hidden",
  "桌面已锁定":"Desktop icon locked",
  "桌面可拖动":"Drag to move the desktop icon",
  "等待桌面图标":"Waiting for the desktop icon",
  "推理强度待读取，沿用上次配色":"Waiting for effort level, keeping the last color",
  "推理强度待读取":"Waiting for effort level",
  "最近选档":"Last selection",
  "上次推理强度":"Last effort level",
  "等待任务事件":"Waiting for task events",
  "状态待核实":"Status unverified",
  "连接中断":"Disconnected",
  "状态未知":"Unknown status",
  "任务很久未结束，当前状态待核实。":"This task has been running for a long time. Its status is uncertain.",
  "正在自动重连，暂时无法保存。":"Reconnecting automatically. Saving is temporarily unavailable.",
  "桌面状态待核实":"Desktop status unverified",
  "去审核钩子":"Review hooks",
  "有钩子尚未信任或已变更，点击打开本插件详情":"Some hooks are untrusted or have changed. Click to open plugin details.",
  "已审核钩子":"Hooks reviewed",
  "全部钩子均已信任并启用，点击查看详情":"All hooks are trusted and enabled. Click for details.",
  "钩子已停用":"Hooks disabled",
  "全部钩子均已信任，部分或全部已停用，点击查看详情":"All hooks are trusted, but some or all are disabled. Click for details.",
  "暂时无法确认钩子状态，点击打开本插件详情":"Hook status is unavailable. Click to open plugin details.",
  "已审核，等待首次任务。":"Hooks reviewed. Waiting for the first task.",
  "有钩子已停用，任务跟随可能不完整。":"Some hooks are disabled. Task tracking may be incomplete.",
  "尚未收到任务事件，请核对本插件的钩子。":"No task events yet. Check the hooks for this plugin.",
  "如果没有跳转，打开左侧「插件」，选择「工作状态监视」，找到「钩子」。":"If nothing opens, go to Plugins in the sidebar, select 工作状态监视 (Codex Status Monitor), and find Hooks.",
  "连接中断，恢复后自动检查。":"Disconnected. The check will resume when the connection returns.",
  "点击「跟随并检查」开始验证。":"Select Track and verify to start checking.",
  "已收到新任务，正在跟随。":"New task detected. Tracking now.",
  "已收到新任务的开始信号。":"Task start event received.",
  "审核后发一条新消息，图标会自动检查。":"Send a new message after reviewing the hooks. The plugin will check automatically.",
  "只有在 Codex 确认后，钩子才会运行。":"Hooks run only after you approve them in Codex.",
  "正在打开":"Opening",
  "正在请求打开本插件详情。":"Requesting plugin details…",
  "正在打开钩子详情…":"Opening hook details…",
  "已请求打开详情。":"Requested plugin details.",
  "刚刚已请求打开。":"Already requested.",
  "本机无法自动定位。请打开「插件 → 工作状态监视 → 钩子」，或到「设置 → 钩子」找到本插件。":"Could not locate the plugin automatically. Go to Plugins → 工作状态监视 → Hooks, or find this plugin under Settings → Hooks.",
  "未能打开详情。请在左侧「插件」中选择「工作状态监视 → 钩子」。":"Could not open details. In the sidebar, go to Plugins → 工作状态监视 → Hooks.",
  "如未跳转，请打开「插件 → 工作状态监视 → 钩子」":"If nothing opens, go to Plugins → 工作状态监视 → Hooks.",
  "检查中":"Checking",
  "暂时读不到任务状态，正在重试。":"Task status is unavailable. Retrying…",
  "已刷新":"Refreshed",
  "重试检查":"Try again",
  "连接中":"Connecting",
  "已连接":"Connected",
  "重试连接":"Reconnect",
  "从 GitHub 检查新版。点「立即更新」后才下载安装包，验签后替换，保留设置和上一版备份。":"Checks GitHub for updates. Select Update now to download and verify the signed package. Installation preserves your settings and backs up the previous version.",
  "已是最新版":"Up to date",
  "暂时无法连接 GitHub":"Cannot reach GitHub",
  "请使用 Windows 本地安装版":"Use the local Windows installation",
  "暂未找到公开更新清单":"No public update manifest found",
  "发布包暂不可用":"Release package unavailable",
  "发现新版，请手动升级":"Update available. Install manually.",
  "另一处正在更新":"Update in progress elsewhere",
  "版本已变化，请重新检查":"Version changed. Check again.",
  "更新未完成，请重试":"Update incomplete. Try again.",
  "安装包校验失败，已保留原版":"Verification failed. Previous version kept.",
  "更新失败，已恢复原版":"Update failed. Previous version restored.",
  "请保留备份，检查上次安装状态":"Keep the backup and check the last installation.",
  "安装结果待核实，请检查版本":"Installation status unknown. Check the version.",
  "立即更新":"Update now",
  "检查更新":"Check for updates",
  "设置保存后将自动刷新":"The panel will refresh after saving.",
  "正在刷新面板…":"Refreshing panel…",
  "刷新中":"Refreshing",
  "新版界面暂未加载，请重试":"New panel could not load. Try again.",
  "刷新面板":"Refresh panel",
  "此安装包与当前插件接口不兼容，已保留原版":"Incompatible package. Previous version kept.",
  "正在核对已安装的版本":"Checking installed version",
  "重新检查":"Check again",
  "设置正在保存，请稍后再点更新":"Saving settings. Try updating again shortly.",
  "正在下载、验签并安装…":"Downloading, verifying, and installing…",
  "正在检查 GitHub 更新…":"Checking GitHub for updates…",
  "更新中":"Updating",
  "正在切换到新版…":"Switching to the new version…"
 };
 function t(key){
  if(language!=='en')return key;
  if(Object.hasOwn(strings,key))return strings[key];
  if(key.endsWith('档颜色'))return t(key.slice(0,-3))+' color';
  const hooks=/^工作状态监视 · (\d+) 项钩子$/.exec(key);
  if(hooks)return 'Codex Status Monitor · '+hooks[1]+' hooks';
  const prompt=/^(\d+) 项钩子审核提示$/.exec(key);
  if(prompt)return 'Review '+prompt[1]+' hooks';
  const work=/^工作中 · (\d+) 项$/.exec(key);
  if(work)return 'Working · '+work[1]+(work[1]==='1'?' task':' tasks');
  const update=/^(已更新至|发现新版|已是最新版) ([0-9.]+)( · 请核对钩子)?$/.exec(key);
  if(update)return ({已更新至:'Updated to ',发现新版:'Update available · ',已是最新版:'Up to date · '})[update[1]]+
   update[2]+(update[3]?' · Review hooks':'');
  if(key.endsWith(manual))return t(key.slice(0,-manual.length))+' '+t(manual);
  return key;
 }
 const languageGroup=get('.kr-language'),fixedCopy=[],liveCopy=new Map();
 function rememberCopy(){
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   const text=node.data,key=text.trim();
   if(!/[\u4e00-\u9fff]/.test(key)||node.parentElement.closest('.kr-language,.kr-notice-text,.kr-sr'))continue;
   const original=node;
   fixedCopy.push(()=>{if(root.contains(original))original.data=text.replace(key,()=>t(key))});
  }
  for(const el of root.querySelectorAll('[title],[aria-label],[placeholder]')){
   for(const attr of ['title','aria-label','placeholder']){
    const text=el.getAttribute(attr);
    if(text&&/[\u4e00-\u9fff]/.test(text))fixedCopy.push(()=>el.setAttribute(attr,t(text)));
   }
  }
 }
 function setNote(el,source){
  liveCopy.set(el,source);
  const str=typeof source==='function'?source():t(source);
  if(el.textContent!==str)el.textContent=str;
 }
 function applyLanguage(value){
  language=value==='en'?'en':'zh';
  const en=language==='en';
  document.documentElement.lang=root.lang=en?'en':'zh-CN';
  document.title=t('工作状态监视');
  set(languageGroup,Number(en));
  for(const update of fixedCopy)update();
  for(const [el,source] of liveCopy)setNote(el,source);
  if(review.dataset.audit)review.title=t(auditLabels[review.dataset.audit][1]);
 }
 for(const b of languageGroup.children)b.onclick=()=>{
  if(!localState||ended||language===b.dataset.language)return;
  applyLanguage(b.dataset.language);
  change();
 };
 const symbol=get('.kr-symbol'),level=get('.kr-level'),testSwitches=Array.from(root.querySelectorAll('[data-test-signal]')),zoom=get('.kr-scale');
 const picture=get('.kr-picture'),picker=get('.kr-picker'),file=get('.kr-file'),photo=get('.kr-own'),error=get('.kr-error');
 const names=Array.from(level.children,b=>b.textContent),choices={level:6,small:true,pic:3};
 const palette=['#60e0ae','#48d5fa','#548dff','#b383ff','#ff6fac','#ffa348','#ff5474'];
 const modes=get('.kr-count-mode');
 const forms=get('.kr-shapes');
 const plate=get('.kr-stamp')
 const types={circle:[97,97],flower:[99,99],capsule:[120,96],shield:[100,99],star:[107,103],paw:[102,100]};
 const task={count:0,shape:'circle',base:'#343844',baseTone:-1,sync:true,coat:'solid',frosted:25};
 const tint={base:'#343844',baseTone:-1,sync:true}
 const alertDefaults={text:'需要用户确认',icon:true,mat:'solid',alpha:25,base:'#e21d36',baseTone:-1,sync:false}
 const reminder={...alertDefaults}
 const noticeTest=get('.kr-notice-test'),noticeInput=get('#kr-notice-input'),noticeIcon=get('#kr-notice-icon')
 const capsule=get('.kr-notice'),noticeMat=get('.kr-notice-material'),noticeAlpha=get('#kr-notice-alpha')
 const noticeBand=get('.kr-notice-wash'),noticePen=noticeBand.getContext('2d')
 const display={marker:'auto',reason:'auto',bolt:'auto'}
 const policyNames=['always','auto','off']
 const policyRows=Array.from(root.querySelectorAll('.kr-seg[data-signal]'))
 for(const row of policyRows)Array.from(row.children).forEach((b,i)=>b.onclick=()=>{
  display[row.dataset.signal]=policyNames[i];change()
 })
 let shownShape='';
const petals=Array.from({length:160},(_,i)=>{
 const a=i*Math.PI/80,r=46.5+3.5*Math.cos(8*a)
 return (50+r*Math.cos(a)).toFixed(2)+','+(50+r*Math.sin(a)).toFixed(2)
})
const masks=new Map(['shield','star','paw'].map(key=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 1 1" preserveAspectRatio="none">'+get('#kr-marker-'+key).innerHTML+'</svg>'
 return [key,'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")']
}))
masks.set('flower','url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="'+petals.join(' ')+'"/></svg>')+'")')
 function applyMask(el,key){
  el.dataset.style=key;
  el.style.borderRadius=['circle','capsule'].includes(key)?'999px':'0';
  el.style.maskImage=masks.get(key)||'none';el.style.maskSize='100% 100%';
  el.style.maskRepeat='no-repeat';
 }
 function foreground(hex){
  const [r,g,b]=hex.match(/[0-9a-f]{2}/gi).map(c=>{const n=parseInt(c,16)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4});
  return (.2126*r+.7152*g+.0722*b)>.19?'#11141b':'#ffffff';
 }
 const band=get('.kr-badge-wash'),bandPen=band.getContext('2d');
 const rainbowTone='linear-gradient(112deg,#ffaf98,#f699cb 30%,#afa0ff 55%,#96e8f5 84%,#97f2cb)';
 // Preserve existing manual colors while reordering presets, labels and sync together.
 const levelTones=[0,1,2,5,4,3,6]
 const colors=palette
 const effectiveTone=state=>state.sync?levelTones[choices.level]:state.baseTone;
 const solidTone=state=>effectiveTone(state)===-2?'#ffffff':colors[effectiveTone(state)]||state.base;
 // 空闲与工作分别保留三个模拟开关，日常显示策略不参与模拟。
 const simulations=Array.from({length:2},()=>({bolt:true,reason:true,marker:true}))
 const demo=()=>simulations[Number(task.count>0)]
 for(const box of testSwitches)box.onchange=()=>{demo()[box.dataset.testSignal]=box.checked;render()}
 const markerOn=()=>demo().marker
 const boltOn=()=>demo().bolt
 const barOn=()=>demo().reason
 const isIridescent=()=>markerOn()&&effectiveTone(task)===6
 const iconRainbow=()=>choices.pic===0&&effectiveTone(tint)===6
 let noticeMotion=null
 const noticeRainbow=()=>(noticeTest.checked||noticeMotion?.playState==='running')&&effectiveTone(reminder)===6
 const hasMovingColor=()=>isIridescent()||(barOn()&&choices.level===6)||(task.count>0&&iconRainbow())||noticeRainbow()
 function paintBadgeWave(){if(isIridescent())bandPen.drawImage(wash,0,0)}
 function palettePicker(row,state){
  const sync=row.querySelector('.kr-sync'),tones=row.querySelector('.kr-tones'),mix=row.querySelector('.kr-mixer'),swatch=row.querySelector('.kr-swatch')
  const order=state===tint?[-2,...levelTones]:levelTones
  sync.onclick=()=>{state.sync=!state.sync;change()}
  for(const i of order){
   const b=document.createElement('button')
   b.type='button';b.className='cursor-interaction'
   if(i===-2){
    b.classList.add('kr-plain')
    b.setAttribute('aria-label','无颜色，保留原色')
    b.title='无颜色，保留原色'
    b.style.setProperty('--tone-ink','#fff')
    b.innerHTML='<span class="kr-tone" aria-hidden="true"><svg viewBox="0 0 22 22"><circle cx="11" cy="11" r="8.25"/><path d="M5.2 5.2 16.8 16.8"/></svg></span>'
   }else{
   b.dataset.toneIndex=String(i);
   b.setAttribute('aria-label',i===6?'持续 · 动态彩虹':names[levelTones.indexOf(i)]+'档颜色')
   b.style.setProperty('--tone-ink',i===6?rainbowTone:colors[i])
   b.style.color=i===6?'#131626':foreground(colors[i])
   b.innerHTML='<span class="kr-tone" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="m4 10 4 4 8-9"/></svg></span>'
   }
   b.onclick=()=>{state.sync=false;state.baseTone=i;change()}
   tones.append(b)
  }
  function custom(){state.sync=false;state.base=swatch.value;state.baseTone=-1}
  swatch.oninput=()=>{custom();render()}
  swatch.onchange=()=>{custom();change()}
  return ()=>{
   sync.setAttribute('aria-pressed',String(state.sync))
   if(swatch.value!==state.base)swatch.value=state.base
   mix.style.setProperty('--tone-ink',!state.sync&&state.baseTone===-1?state.base:'#343844')
   mix.style.color=foreground(!state.sync&&state.baseTone===-1?state.base:'#343844')
   mix.dataset.current=String(!state.sync&&state.baseTone===-1)
   Array.from(tones.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(!state.sync&&order[i]===state.baseTone)))
  }
 }
 const iconSettings=get('.kr-tone-row-icon')
 const showIconPalette=palettePicker(iconSettings,tint),showMarkerPalette=palettePicker(get('.kr-color-row'),task)
 const showNoticePalette=palettePicker(get('.kr-notice-colors'),reminder)
 // The reminder switch belongs to the preview only. No simulated task is written to the desktop.
 noticeTest.onchange=()=>render()
 noticeIcon.onchange=()=>{reminder.icon=noticeIcon.checked;change()}
 Array.from(noticeMat.children).forEach((b,i)=>b.onclick=()=>{reminder.mat=materials[i];change()})
 get('.kr-notice-red').onclick=()=>{
   reminder.sync=false;reminder.baseTone=-1;reminder.base=alertDefaults.base;change()
 }
 noticeAlpha.oninput=()=>{reminder.alpha=noticeAlpha.valueAsNumber;renderNotice()}
 noticeAlpha.onchange=change
 const cleanText=value=>Array.from(value.replace(/[\p{Cc}\p{Cs}\u2028-\u202e\u2066-\u2069]/gu,'')).slice(0,16).join('')
 function typeNotice(e){
   if(e.isComposing)return
   const clean=cleanText(noticeInput.value)
   if(noticeInput.value!==clean)noticeInput.value=clean
   dirtyInput=true
   renderNotice(clean);position()
 }
 noticeInput.oninput=typeNotice
 noticeInput.oncompositionend=typeNotice
 noticeInput.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();noticeInput.blur()}}
 function commitNotice(){
   reminder.text=cleanText(noticeInput.value).trim()||alertDefaults.text
   noticeInput.value=alertText()
   dirtyInput=false
   change()
 }
 noticeInput.onchange=commitNotice
 noticeInput.onblur=()=>{if(dirtyInput)commitNotice()}
 function moveNotice(){
   const visible=noticeTest.checked&&s.show&&preview.visible&&s.opacity>0
   capsule.hidden=false
   capsule.setAttribute('aria-hidden',String(!visible))
   capsule.style.visibility=visible?'visible':'hidden'
   if(quiet.matches||!s.show||!preview.visible||!s.opacity){
     noticeMotion?.cancel();noticeMotion=null
     return
   }
   // One reversible timeline, matching the desktop's smoothstep curve and travel.
   if(!noticeMotion){
     if(!visible)return
     noticeMotion=capsule.animate([
       {opacity:0,transform:'translateY(25%)',visibility:'hidden'},
       {opacity:1,transform:'translateY(0)',visibility:'visible'}
     ],{duration:220,easing:'cubic-bezier(.333333,0,.666667,1)',fill:'both'})
     noticeMotion.onfinish=syncWash
   }
   const direction=visible?1:-1
   if(noticeMotion.playbackRate===direction)return
   noticeMotion.playbackRate=direction
   // play() rewinds at an endpoint. Two clicks in the same frame must not rewind.
   const end=visible?220:0
   if(noticeMotion.currentTime===end)noticeMotion.pause()
   else noticeMotion.play()
 }
 function alertText(){return reminder.text===alertDefaults.text?t(alertDefaults.text):reminder.text}
 function renderNotice(text=alertText()){
   const solid=reminder.mat==='solid',rainbow=effectiveTone(reminder)===6
   set(noticeMat,materials.indexOf(reminder.mat))
   if(document.activeElement!==noticeInput&&noticeInput.value!==text)noticeInput.value=text
   get('#kr-notice-count').textContent=Array.from(text).length+'/16'
   noticeIcon.checked=reminder.icon
   get('.kr-notice-mark').toggleAttribute('hidden',!reminder.icon)
   capsule.dataset.icon=String(reminder.icon)
   get('.kr-notice-text').textContent=text.trim()||t(alertDefaults.text)
   get('.kr-notice-opacity').setAttribute('aria-disabled',String(solid))
   noticeAlpha.disabled=solid
   if(noticeAlpha.valueAsNumber!==reminder.alpha)noticeAlpha.valueAsNumber=reminder.alpha
   noticeAlpha.style.setProperty('--fill',reminder.alpha+'%')
   get('.kr-notice-opacity output').textContent=reminder.alpha+'%'
   showNoticePalette()
   const color=solidTone(reminder),[r,g,b]=color.match(/[0-9a-f]{2}/ig).map(n=>parseInt(n,16))
   capsule.style.color=rainbow||.299*r+.587*g+.114*b>154?'#1a1a1a':'white'
   capsule.style.setProperty('--notice-fill',color===alertDefaults.base?'linear-gradient(118deg,#e21d36,#cc102a)':color)
   capsule.style.setProperty('--notice-opacity',solid?1:1-reminder.alpha/100)
   capsule.dataset.material=reminder.mat
   noticeBand.hidden=!rainbow
   if(noticeRainbow())noticePen.drawImage(wash,0,0)
 }
 function adjustGroup(){
  const marker=markerOn(),bolt=boltOn(),bar=barOn();
  const k=activeValue('size')/100;
  symbol.style.setProperty('--group-scale',k);
  const vertical=activeValue('vertical')
  symbol.style.setProperty('--signal-y',(Math.max(0,k-1)*.074+(50-vertical)/50*(vertical<50?.24:.14))+'em');
  const offset=bar?activeValue('width')/2+5.5:(bolt&&marker?2.75:-11)
  symbol.style.setProperty('--signal-offset',offset+'%')
  symbol.style.setProperty('--group-x',(bar?(Number(bolt)-Number(marker))*13.75:0)+'%')
  symbol.dataset.fast=bolt?'on':'off';
  symbol.dataset.multi=String(marker);
  symbol.dataset.bar=bar?'on':'off';
  symbol.dataset.emptyStrip=String(!bar&&!marker&&!bolt)
  for(const row of policyRows)set(row,policyNames.indexOf(display[row.dataset.signal]))
 }
 function renderBadge(){
  symbol.dataset.style=task.shape;
  const [w,h]=types[task.shape];
  const rainbow=effectiveTone(task)===6;
  symbol.style.setProperty('--form-w',w+'%')
  symbol.style.setProperty('--form-h',h+'%')
  symbol.style.setProperty('--badge-ink',rainbow?'transparent':solidTone(task))
  plate.dataset.rainbow=String(rainbow)
  band.hidden=!rainbow
  paintBadgeWave()
  if(shownShape!==task.shape){applyMask(plate,task.shape);shownShape=task.shape}
  set(modes,Number(task.count>0));set(forms,Array.from(forms.children).findIndex(b=>b.dataset.shape===task.shape))
  showMarkerPalette();stylePlate()
 }
 for(const b of forms.children){
  applyMask(b.firstElementChild,b.dataset.shape);
  b.onclick=()=>{task.shape=b.dataset.shape;change()};
 }
 Array.from(modes.children).forEach((b,i)=>b.onclick=()=>{task.count=i;render()})
 const speedNames=['最慢','慢','默认','快','最快']
 const rainbowTimes=[16,12,8.6,5.6,3]
 const breathTimes=[5,3,2,1.4,1]
 const spinTimes=[30,19,12,8,5]
 const stepOf=(list,value)=>list.reduce((best,t,i)=>Math.abs(t-value)<Math.abs(list[best]-value)?i:best,0)
 const toSetting=(k,v)=>k==='pace'?rainbowTimes[v-1]:v
 const toStep=(k,v)=>k==='pace'?stepOf(rainbowTimes,v)+1:v
 const defaults={vertical:50,size:100,pace:rainbowTimes[2],width:54,veil:25};
 const tuning={...defaults},enabled={pace:true,width:true};
 const finish=get('.kr-surface');
 const materials=['solid','frosted'];
 let material='solid';
 const fields=Array.from(root.querySelectorAll('[data-adjust]'),row=>({
  key:row.dataset.adjust,row,track:row.querySelector('input[type="range"]'),label:row.querySelector('output'),toggle:row.querySelector('input[role="switch"]')
 }));
 function activeValue(k){return enabled[k]===false?defaults[k]:tuning[k]}
 function grainLayer(){
  const c=get('.kr-grain'),ctx=c.getContext('2d'),data=ctx.createImageData(c.width,c.height);
  let seed=75431;
  for(let i=0;i<data.data.length;i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   data.data[i]=data.data[i+1]=data.data[i+2]=seed>>>24;data.data[i+3]=255;
  }
  ctx.putImageData(data,0,0)
 }
 grainLayer();
 function tune(){
  const solid=material==='solid';
  set(finish,materials.indexOf(material));
  symbol.dataset.frost=String(material==='frosted');
  symbol.style.setProperty('--visibility',String(solid?1:(100-activeValue('veil'))/100));
  symbol.style.setProperty('--chip-size',activeValue('width')+'%');
  adjustGroup()
  for(const {key,row,track,label,toggle} of fields){
   const n=toStep(key,activeValue(key)),on=enabled[key]!==false;
   const inactive=(key==='pace'&&!(choices.level===6||effectiveTone(task)===6||iconRainbow()||effectiveTone(reminder)===6))||(key==='veil'&&solid);
   row.setAttribute('aria-disabled',String(inactive));
   if(toggle)toggle.disabled=inactive;
   if(track.valueAsNumber!==n)track.valueAsNumber=n;
   track.style.setProperty('--fill',(n-Number(track.min))/(Number(track.max)-Number(track.min))*100+'%');
   track.disabled=!on||inactive;
   const text=key==='pace'?t(speedNames[n-1]):key==='vertical'?String(n):n+'%';
   label.textContent=text;track.setAttribute('aria-valuetext',text);
   if(toggle){toggle.checked=on;toggle.previousElementSibling.textContent=t(on?'自定':'默认')}
  }
 }
 const wash=get('.kr-wash'), ink=wash.getContext('2d',{alpha:false});
 const W=wash.width,H=wash.height,pixels=ink.createImageData(W,H),rgba=pixels.data;
 const quiet=matchMedia('(prefers-reduced-motion:reduce)');
 const hues=[[255,105,173],[162,118,255],[74,190,255],[65,246,201],[255,232,129],[255,143,94]];
 const clouds=hues.map(()=>({})),tau=Math.PI*2;
 let phase=.355,raf=0,stamp=0,onScreen=true;
 function colourField(t){
  const theta=t*tau;
  for(let k=0;k<clouds.length;k++){
   const u=(t+k/clouds.length)%1, a=theta+k*2.21, b=2*theta-k*1.75;
   const c=clouds[k],p=hues[k],q=hues[(k+1)%hues.length];
   const hueMix=.12+.12*Math.sin(b+.6);
   c.x=2.62*u-.81+.054*Math.sin(a)+.046*Math.cos(b);
   c.y=.5+.57*Math.sin(b+.7*k);
   c.lean=.24*Math.sin(a+.35)+.08*Math.cos(b);
   c.bow=.18*Math.sin(b+1.2);
   c.spread=1/(.305+.064*Math.cos(a-.4)+.029*Math.sin(b));
   c.amp=(.87+.28*Math.sin(b-.8)+.14*Math.cos(a+.7))*Math.min(1,Math.sin(Math.PI*u)**2*7);
   c.r=p[0]+(q[0]-p[0])*hueMix;c.g=p[1]+(q[1]-p[1])*hueMix;c.b=p[2]+(q[2]-p[2])*hueMix;
  }
  const glossX=.5+.46*Math.sin(theta+.4),glossY=.5+.44*Math.cos(2*theta);
  let off=0;
  for(let y=0;y<H;y++){
   const ny=y/(H-1);
   for(const c of clouds){
    const dy=ny-c.y;
    c.cx=c.x+dy*c.lean+dy*dy*c.bow;
    c.alpha=c.amp/(1+1.45*dy*dy);
   }
   for(let x=0;x<W;x++){
    const nx=x/(W-1);
    let r=0,g=0,b=0,total=0;
    for(let j=0;j<clouds.length;j++){
     const c=clouds[j],dx=(nx-c.cx)*c.spread;
     const d=1+dx*dx*.32,amount=c.alpha/(d*d*d*d);
     total+=amount;r+=amount*c.r;g+=amount*c.g;b+=amount*c.b;
    }
    const light=.053+.15/(1+13*(nx-glossX)**2+2*(ny-glossY)**2);
    const tint=(1-light)/total;
    rgba[off++]=r*tint+255*light;rgba[off++]=g*tint+251*light;rgba[off++]=b*tint+255*light;rgba[off++]=255;
   }
  }
  ink.putImageData(pixels,0,0);paintBadgeWave();
  if(noticeRainbow())noticePen.drawImage(wash,0,0)
 }
 function animate(now){
  if(!stamp||now-stamp>=1000/35){
   if(stamp)phase=(phase+Math.min(90,now-stamp)/(activeValue("pace")*1000))%1;
   stamp=now;colourField(phase);
  }
  raf=requestAnimationFrame(animate);
 }
 function syncWash(){
  const active=!ended&&hasMovingColor()&&!symbol.hidden&&onScreen&&!document.hidden&&root.isConnected;
  if(!active||quiet.matches){
   cancelAnimationFrame(raf);raf=0;stamp=0;
   if(active)colourField(phase);
  }else if(!raf){colourField(phase);raf=requestAnimationFrame(animate)}
 }
 if('IntersectionObserver' in window){
  const observer=watch(new IntersectionObserver(([entry])=>{if(!ended){onScreen=entry.isIntersecting;syncWash();drawNow()}}));
  observer.observe(root);
 }
 on(quiet,'change',syncWash);
 on(document,'visibilitychange',syncWash);
 let uploaded=false,serial=0,animation=null,savedGif=null,gifStart=0,gifFrame=-1;
 const gifThumb=document.createElement('canvas');
 function useGif(decoded){
   if(decoded.clean){savedGif=decoded.clean;decoded.clean=undefined}
   gifThumb.width=gifThumb.height=decoded.size;
   animation=decoded;gifStart=performance.now();gifFrame=-1;uploaded=true;
 }
 function drawGif(t){
   const {index,bytes}=animation.frame(t-gifStart);
   if(index===gifFrame)return;
   const n=animation.size,c=gifThumb.getContext('2d');
   c.putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer,bytes.byteOffset,bytes.byteLength),n,n),0,0);
   const target=photo.getContext('2d');target.clearRect(0,0,480,480);
   target.drawImage(gifThumb,0,0,480,480);
   gifFrame=index;
 }
 Array.from(level.children).forEach((b,i)=>b.style.setProperty('--swatch',i===6?rainbowTone:palette[levelTones[i]]));
 function set(group,n){group.style.setProperty('--at',n);Array.from(group.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(n===i)))}
const engine=iconAnimation(Path2D),pose=engine.createPose()
const s={custom:false,gptMode:'turn',ownMode:'jump',keyRate:3,sleepRate:3,
 regularSize:44,keyboardSize:44,
 get size(){return choices.pic===3?this.keyboardSize:this.regularSize},
 set size(value){if(choices.pic===3)this.keyboardSize=value;else this.regularSize=value},
 opacity:100,strength:66,jump:34,pulse:2,red:2,turn:12,spin:12,show:true}
const preview={locked:true,visible:true,x:.5,y:.5}
let desktopLocked=true
const all=q=>Array.from(root.querySelectorAll(q))
const play=get('.kr-play'),group=get('.kr-mover'),lock=get('.kr-lock'),canvas=get('.kr-gpt'),ctx=canvas.getContext('2d'),art=get('.kr-art'),home=get('.kr-home'),power=get('.kr-power .kr-seg')
const ownEffects=get('.kr-mine'),baseEffects=get('.kr-standard')
function createShiba(root){
 const el=Object.fromEntries(Array.from(root.querySelectorAll('[data-k]'),node=>[node.dataset.k,node]));
 const snooze=()=>s.sleepRate;
 const ns='http://www.w3.org/2000/svg';
 const limit=n=>Math.min(Math.max(0,n),1),smooth=n=>{n=limit(n);return n*n*(3-2*n)};
 const transform=(node,s)=>node.setAttribute('transform',s),opacity=(node,a)=>node.setAttribute('opacity',limit(a).toFixed(3));
 const signal={tempo:1,stroke:17,head:85,tilt:11};
 const keys=[];
 function keycap(x,y,width,height,tone,side=-1){
   const group=document.createElementNS(ns,'g');
   for(const offset of [2.6,0]){
     const rect=document.createElementNS(ns,'rect');
     for(const [key,value] of Object.entries({x:x-width/2,y:y+offset,width,height,rx:2.7,fill:offset?'#8988b1':tone}))rect.setAttribute(key,value);
     group.append(rect);
   }
   if(side>=0)keys.push({group,side,top:group.lastChild,tone});
   el.keys.append(group);
 }
 for(let n=0;n<9;n++)keycap(40+22*n,181,18,7,n===0?'#ffc369':n===8?'#b2e5de':'#f9f4fe');
 for(let n=0;n<9;n++)keycap(36+23*n,193,19,8,n===8?'#bcadfd':'#faf9ff',n===2?0:n===6?1:-1);
 for(let n=0;n<2;n++){
    keycap(33+190*n,206.5,18,9,n?'#ffd880':'#c2b6ff');
    keycap(56+144*n,206.5,19,9,'#f9f8ff');
    keycap(79+98*n,206.5,19,9,'#f9f8ff');
 }
 keycap(128,206.5,70,9,'#fcfbff');
 const reduced=quiet;
 let bubbleRadius=0,popStart=0;
 let t=0,typing=0,active=false,blend=0,transition=0,from=0,previous=null,lastMotion=0;
 function change(next){
   from=blend;transition=0;active=next;
   if(next){typing=0;popStart=bubbleRadius}
 }
 function pose(dt){
   const reducedMotion=reduced.matches;
   if(!reducedMotion)t+=dt*(active?1:[.55,.76,1,1.27,1.62][snooze()-1]);
   transition+=dt;
   const f=reducedMotion?1:smooth(transition/(active?.54:.72));
   blend=from+((active?1:0)-from)*f;
   const w=blend,s=1-w,breath=reducedMotion?0:Math.sin(t*2.38);
   if(!reducedMotion)typing+=dt*signal.tempo*(1+.10*Math.sin(t*4.6)+.06*Math.cos(t*7.2));
   const cycle=typing*2.42,beat=(offset)=>Math.cos(Math.PI*2*(cycle+offset));
   const punch=w*w,hop=active?4*Math.sin(Math.PI*f)*smooth(f/.72):0;
   const nod=reducedMotion?0:punch*(.95*Math.cos(cycle*4*Math.PI)+1.15*Math.sin(t*3.8));
   const lift=s*(36.5+breath*1.25)-w*11+nod-hop;
   const roll=-signal.tilt*s+(reducedMotion?0:w*(1.4*Math.sin(t*3.15)+.58*beat(.23)));
   const scale=signal.head/100;
   transform(el.head,'translate('+(s*-5.4+w*1.2*Math.sin(t*3.15))+' '+lift+') rotate('+roll+' 128 128) translate(128 165) scale('+(scale*(1+.026*s))+' '+(scale*(1-.069*s))+') translate(-128 -165)');
   const wag=reducedMotion?0:7*Math.exp(-Math.pow(((t+1)%4.9-2)/.115,2));
   transform(el.earL,'rotate('+(-8*s-wag-nod*.65)+' 70 71)');
   transform(el.earR,'rotate('+(-10*s+nod*.65)+' 70 71)');
   transform(el.torso,'translate(0 '+(s*9+nod*.6)+')');
   transform(el.expression,'translate('+(w*1.25*Math.sin(t*3.15))+' '+(4.4*s+nod*.26)+')');
   transform(el.brows,'translate(0 '+(5*s-hop*.26)+')');
   const blink=reducedMotion?0:Math.exp(-Math.pow(((typing+.8)%2.88-1.85)/.054,2));
   const open=smooth((w-.19)/.56)*(1-blink);
   transform(el.eyes,'translate(0 '+(105+2*s)+') scale(1 '+(.05+open*.95)+')');
   opacity(el.eyes,smooth(open*3));opacity(el.lashes,1-smooth(open*3));
   const tongue=smooth((w-.64)/.34);
   transform(el.tongue,'translate(128 136) scale(1 '+(.02+tongue*(.98+nod*.045))+')');opacity(el.tongue,tongue);
   opacity(el.shade,.27-.19*w);
   transform(el.shade,'translate(128 191) scale('+(1-.32*w)+' '+(1-.68*w)+') translate(-128 -191)');
   const hits=[];
   for(let index=0;index<2;index++){
     const dir=index?1:-1,raw=beat(index*.5),up=Math.pow((1-raw)*.5,1.27),hit=smooth((raw-.46)/.48)*punch;
     hits.push(hit);
     const dx=dir*(75-28*w+3.6*up*w+2*Math.sin(typing*6)*w);
     const dy=204+1.6*s-punch*signal.stroke*up+2.2*hit;
     transform(index?el.pawR:el.pawL,'translate('+(128+dx)+' '+dy+') rotate('+(dir*(s*32-w*9+w*up*14))+') scale('+(1+hit*.05)+' '+(1-hit*.06)+')');
   }
   for(const key of keys){const v=hits[key.side];transform(key.group,'translate(0 '+(v*2.45)+')');key.top.setAttribute('fill',v>.32?'#ffe1a1':key.tone)}
   const inflate=active&&!reducedMotion&&popStart>1;
   const pop=inflate?limit((transition-.07)/.18):1;
   const swell=reducedMotion?.62:.5+.5*Math.sin(t*2.38+.35);
   const base=(6.6+9.2*swell)*(1-smooth(w/.16));
   bubbleRadius=active?(inflate?popStart*(1+.13*smooth(transition/.076))*(1-smooth(pop*3.2)):0):base;
   const angle=.342+(reducedMotion?0:.04*Math.sin(t*2.38-.88));
   const place=r=>'translate('+(Math.sin(angle)*r)+' '+(-Math.cos(angle)*r)+')';
   transform(el.bubble,place(bubbleRadius)+' scale('+bubbleRadius/16+')');
   opacity(el.bubble,smooth(bubbleRadius/4));
   transform(el.burst,place(popStart)+' scale('+((.5+.94*Math.sqrt(pop))*popStart/16)+')');
   opacity(el.burst,inflate?smooth(pop/.15)*(1-smooth((pop-.15)/.85)):0);
   opacity(el.sleep,1-smooth(w*4));
   for(let index=0;index<2;index++){
     const z=index?el.z2:el.z1,u=reducedMotion?.36+index*.45:(t*2.38/(2*Math.PI)+.16+.5*index)%1;
     transform(z,'translate('+(157+u*57)+' '+(65-46*u-3*Math.sin(Math.PI*u))+') rotate('+(-13+15*u)+') scale('+(.47+.56*u)+')');
     opacity(z,smooth(u/.18)*smooth((1-u)/.16));
   }
 }

 return {
   pause(){previous=null},
   frame(now,next){
     const speed=s.keyRate;
     if(previous===null){
       active=next;blend=from=Number(active);transition=1;popStart=0;
     }else if(next!==active)change(next);
     else if(!reduced.matches&&now-previous<(active||blend>0?15:31)&&lastMotion===speed)return;
     lastMotion=speed;
     signal.tempo=[.58,.78,1,1.24,1.53][speed-1];
     const dt=previous===null?0:Math.min(.06,Math.max(0,now-previous)*.001);
     previous=now;pose(dt)
   }
 }
}
const keyDog=get('.kr-keydog'),shiba=createShiba(keyDog)
const dogMode=()=>choices.pic===3
const iconOrder=[0,3,2]
const builtIn=get('.kr-use-dog'),removePhoto=get('.kr-delete')
const customSelected=()=>choices.pic===1||choices.pic===2

const coarse=matchMedia('(pointer:coarse)')
const coat=get('.kr-coat'),alpha=get('#kr-plate-trans')
const coatNames=materials
let side=100,drag=null,box=null,frameId=0,trackStamp=''
function instantLayout(){
 symbol.setAttribute('data-sizing','')
}
function settleLayout(){
 if(!symbol.hasAttribute('data-sizing'))return
 void symbol.offsetWidth
 symbol.removeAttribute('data-sizing')
}
const frequency=['呼吸频率',1,5,1,'']
const limits={jump:['弹跳高度',10,68,1,'%'],pulse:frequency,red:frequency,spin:['速度',1,5,1,''],turn:['速度',1,5,1,'']}
const timesFor=key=>(key==='turn'||key==='spin')?spinTimes:breathTimes
const mode=()=>s.custom?s.ownMode:s.gptMode
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const rateInputs=all('[data-key-rate]')
for(const input of rateInputs){
 input.oninput=()=>{s[input.dataset.keyRate]=input.valueAsNumber;sliders();drawNow()}
 input.onchange=change
}
function sliders(){
 const shibaOn=dogMode()
 get('.kr-str').hidden=shibaOn
 get('[data-param="extra"]').parentElement.hidden=shibaOn
 for(const input of rateInputs){
  const rate=s[input.dataset.keyRate]
  input.parentElement.hidden=!shibaOn
  if(input.valueAsNumber!==rate)input.valueAsNumber=rate
  input.parentElement.querySelector('output').textContent=t(speedNames[rate-1])
  input.setAttribute('aria-valuetext',t(speedNames[rate-1]))
 }
 const key=mode(),[title,min,max,step,unit]=limits[key],extra=get('[data-param="extra"]')
 get('.kr-what').textContent=t(title);extra.setAttribute('aria-label',t(title))
 extra.min=min;extra.max=max;extra.step=step
 get('.kr-str input').disabled=key==='jump'||key==='spin'
 for(const input of all('[data-param]')){
  const k=input.dataset.param,isSpeed=k==='extra'&&key!=='jump'
  const v=k!=='extra'?s[k]:isSpeed?stepOf(timesFor(key),s[key])+1:s.jump
  if(input.valueAsNumber!==v)input.value=v
  input.style.setProperty('--fill',((v-input.min)/(input.max-input.min)*100)+'%')
  const readout=isSpeed?t(speedNames[v-1]):String(v)+(k==='size'?'':k==='extra'?unit:'%')
  input.parentElement.querySelector('output').textContent=readout
  input.setAttribute('aria-valuetext',readout)
 }
}
function stylePlate(){
 set(coat,coatNames.indexOf(task.coat))
 const frozen=task.coat==='solid'
 get('.kr-badge-alpha').setAttribute('aria-disabled',String(frozen))
 alpha.disabled=frozen
 const n=task.frosted
 if(alpha.valueAsNumber!==n)alpha.valueAsNumber=n
 alpha.style.setProperty('--fill',n+'%')
 get('.kr-badge-alpha output').textContent=n+'%'
 plate.dataset.coat=task.coat
 plate.style.setProperty('--plate-alpha',frozen?'1':(100-n)/100)
}
for(const [i,x] of Array.from(coat.children).entries())x.onclick=()=>{task.coat=coatNames[i];change()}
alpha.oninput=()=>{task.frosted=alpha.valueAsNumber;renderBadge()}
alpha.onchange=change
function position(){
 if(group.hidden)return
 const w=play.clientWidth,h=play.clientHeight,handle=coarse.matches?48:30
 const lift=mode()==='jump'&&s.custom?s.jump/100:0
 const turnPad=mode()==='spin'&&choices.pic===2&&uploaded ? .208 : 0
 // Keep the same avatar bounds throughout both directions of the reminder
 // animation. Measuring the hidden capsule prevents a jump on reversal.
 const k=activeValue('size')/100
 const clearance=1.20+.11*k+.074*Math.max(0,k-1)+.24*Math.max(0,50-activeValue('vertical'))/50
 const bodyHeight=Math.max(1.31,clearance)+turnPad
 const block=bodyHeight+lift+turnPad+.38
 symbol.style.rowGap=(.092+turnPad)+'em'
 const fit=Math.max(12,Math.min((h-handle-4)/block,(w-4)/(1+2*turnPad)))
 const actual=Math.round(!dogMode()?s.size*1.25:s.size<=44?s.size*100/44:100+100*(1-Math.exp((44-s.size)/69))/(1-Math.exp(-76/69)))
 side=Math.min(fit,choices.small?actual:actual+.4*Math.max(0,Math.min(fit,dogMode()?235:fit)-actual))
 const room=side*(lift+turnPad)
 const breadth=barOn()?activeValue('width')/100+(Number(markerOn())+Number(boltOn()))*.29:markerOn()&&boltOn() ? .525 : .26
 const visibleScale=Math.min(k,(w-5)/(side*breadth))
 symbol.style.setProperty('--fit-group',visibleScale)
 const scaled=side<actual-.1||visibleScale<k-.001
 get('.kr-fit-notice').hidden=!scaled||group.hidden
 let topPad=0,noticePad=0
 {
  let unit=Math.max(.25,side/100)
  capsule.style.maxWidth='none'
  capsule.style.fontSize=13.33*unit+'px'
  const available=w-8,width=capsule.offsetWidth
  if(width>available){
   unit*=available/width
   capsule.style.fontSize=13.33*unit+'px'
  }
  capsule.style.maxWidth=Math.max(0,w-6)+'px'
  topPad=38*unit
  noticePad=(capsule.offsetWidth-side)/2
 }
 const safety=Math.max(side*turnPad,side*(visibleScale*breadth-1)/2,noticePad)
 const edge=Math.min((w-side)*.5,Math.max(safety+1,(coarse.matches?50:31)-side/2,3))
 const left=edge,right=Math.max(edge,w-side-edge),top=handle+room+topPad,bottom=Math.max(top,h-side*bodyHeight-1)
 const anchor=clamp(handle+(h-handle-3)*.35-side/2,top,bottom)

 box={left,top,width:right-left,height:bottom-top,anchor,bottom}
 const center=preview.y<=.5?top+2*preview.y*(anchor-top):anchor+(2*preview.y-1)*(bottom-anchor)
 symbol.style.fontSize=side+'px'
 symbol.style.width=group.style.width=side+'px'
 group.style.height=(side*bodyHeight)+'px'
 group.style.setProperty('--lift',room+'px')
 group.style.left=left+box.width*preview.x+'px'
 group.style.top=center+'px'
}
function paint(t){
 frameId=0
 if(ended||!onScreen||group.hidden||document.hidden||!root.isConnected){pose.pause();shiba.pause();return}
 if(dogMode()){
  art.style.opacity=1;art.style.transform='none';
  shiba.frame(t,task.count>0)
  if(!quiet.matches)frameId=requestAnimationFrame(paint)
  return
 }
 shiba.pause()
 const gif=choices.pic===2&&animation;
 if(gif)drawGif(quiet.matches?gifStart:t);
 const p=pose.frame(t,s,task.count>0)
 if(quiet.matches)Object.assign(p,{shape:1,hue:task.count?1:0,weight:1,squash:0,angle:0,up:0})
 if(!s.custom){
  const rainbow=iconRainbow()&&p.hue>0;
  const rgb=solidTone(tint).slice(1).match(/../g).map(x=>Math.round(255+(parseInt(x,16)-255)*p.hue))
  const col=rainbow?'#ffffff':'rgb('+rgb.join(',')+')';
  const drawKey=col+'-'+p.shape+'-'+(rainbow?phase+'-'+p.hue:'')
  if(trackStamp!==drawKey){
   engine.draw(ctx,400,p.shape,col)
   if(rainbow){
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-atop'
    ctx.globalAlpha=p.hue;ctx.drawImage(wash,0,0,400,400);ctx.restore()
   }
   trackStamp=drawKey
  }
 }
 art.style.opacity=p.weight
 art.style.transformOrigin=mode()==='jump'?'50% 100%':'50% 50%'
 art.style.transform=mode()==='jump'?'translateY('+(-side*s.jump*p.up/100)+'px) scale('+(1+.5*p.squash)+','+(1-p.squash)+')':'rotate('+p.angle+'deg)'
 if((p.animate||gif?.count>1)&&!quiet.matches)frameId=requestAnimationFrame(paint)
}
function drawNow(){
 cancelAnimationFrame(frameId)
 paint(performance.now())
}
function renderAppearance(empty){
 s.custom=choices.pic===1||choices.pic===2
 get('.kr-effect').hidden=dogMode()
 group.hidden=symbol.hidden=!s.show||!preview.visible||empty
 moveNotice()
 symbol.dataset.idle=String(!task.count)
 symbol.style.opacity=s.opacity/100
 get('.kr-closed').hidden=s.show||empty
 get('.kr-reopen').hidden=!s.show||preview.visible||empty
 if(group.hidden)get('.kr-fit-notice').hidden=true
 get('.kr-tip').hidden=group.hidden||customSelected()
 get('.kr-tip').textContent=t(s.opacity===0?'不透明度为零':preview.locked?'悬停可解锁预览':'仅移动预览')
 home.hidden=zoom.hidden=group.hidden
 set(power,Number(s.show));power.dataset.active=String(s.show)
 baseEffects.hidden=s.custom;ownEffects.hidden=!s.custom
 for(const target of [baseEffects,ownEffects])set(target,Array.from(target.children).findIndex(b=>b.dataset.motion===(target===baseEffects?s.gptMode:s.ownMode)))
 lock.setAttribute('aria-label',t(preview.locked?'解锁预览':'锁定预览'))
 lock.setAttribute('aria-pressed',String(preview.locked))
 get('.kr-latch').setAttribute('d',preview.locked?'M7 10V7a5 5 0 0 1 10 0v3M12 15v2':'M7 10V7a5 5 0 0 1 10-2M12 15v2')
 group.classList.toggle('free',!preview.locked)
 sliders();position();drawNow()
}
function restoreAppearance(x){
 if(!x||typeof x!=='object')return
 for(const k of ['keyRate','sleepRate'])if(Number.isInteger(x[k]))s[k]=clamp(x[k],1,5)
 if(typeof x.show==='boolean')s.show=x.show
 if(!Number.isFinite(x.regularSize)&&Number.isFinite(x.size))s.regularSize=clamp(x.size,20,120)
 for(const [k,m,M] of [['regularSize',20,120],['keyboardSize',20,120],['opacity',0,100],['strength',0,100],['jump',10,68],['red',1,5],['pulse',1,5]])if(Number.isFinite(x[k]))s[k]=clamp(x[k],m,M)
 for(const k of ['turn','spin','red','pulse']){
  const t=timesFor(k)
  if(Number.isFinite(x[k]))s[k]=t[stepOf(t,x[k])]
 }
 s.gptMode=x.gptMode==='red'?'red':'turn'
 if(['jump','pulse','spin'].includes(x.ownMode))s.ownMode=x.ownMode
}
for(const field of all('[data-param]')){
 field.oninput=()=>{
  const k=field.dataset.param,v=field.valueAsNumber
  if(k==='size')instantLayout()
  if(k==='extra')s[mode()]=mode()==='jump'?v:timesFor(mode())[v-1]
  else s[k]=v
  renderAppearance(false)
  if(k==='size')settleLayout()
 }
 field.onchange=change
}
for(const button of all('[data-motion]'))button.onclick=()=>{s[s.custom?'ownMode':'gptMode']=button.dataset.motion;change()}
for(const button of all('[data-power]'))button.onclick=()=>{s.show=button.dataset.power==='on';if(s.show)preview.visible=true;change()}
// Preview-only interactions never enter the persisted appearance patch.
get('.kr-close').onclick=()=>{preview.visible=false;render();get('.kr-reopen').focus({preventScroll:true})}
get('.kr-reopen').onclick=()=>{preview.visible=true;render()}
home.onclick=()=>{preview.x=.5;preview.y=.5;position()}
lock.onclick=()=>{preview.locked=!preview.locked;renderAppearance(false)}
lock.onkeydown=e=>{
 const delta={ArrowLeft:[-.04,0],ArrowRight:[.04,0],ArrowUp:[0,-.08],ArrowDown:[0,.08]}[e.key]
 if(!delta||preview.locked)return
 e.preventDefault();preview.x=clamp(preview.x+delta[0],0,1);preview.y=clamp(preview.y+delta[1],0,1);position()
}
group.onpointerdown=e=>{
 if(e.target.closest('button')||e.button!==0)return
 if(preview.locked){group.classList.add('peek');return}
 drag={x:e.clientX,y:e.clientY,px:preview.x,py:parseFloat(group.style.top),id:e.pointerId}
 group.setPointerCapture(e.pointerId);group.classList.add('drag');e.preventDefault()
}
group.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId||!box)return
 preview.x=clamp(drag.px+(e.clientX-drag.x)/Math.max(box.width,1),0,1)
 const nextY=clamp(drag.py+e.clientY-drag.y,box.top,box.bottom)
 preview.y=nextY<=box.anchor ? .5-.5*(box.anchor-nextY)/Math.max(.01,box.anchor-box.top):.5+.5*(nextY-box.anchor)/Math.max(.01,box.bottom-box.anchor)
 position()
}
group.onpointerleave=()=>{if(!drag)group.classList.remove('peek')}
group.onpointerup=group.onpointercancel=group.onlostpointercapture=e=>{
 if(!drag||drag.id!==e.pointerId)return
 drag=null;group.classList.remove('drag','peek');position()
}
watch(new ResizeObserver(position)).observe(play)
on(coarse,'change',position)
on(quiet,'change',drawNow)
on(quiet,'change',moveNotice)
on(document,'visibilitychange',drawNow)

 function render(){
  const i=choices.level;
  set(level,i)
  for(const input of testSwitches)input.checked=demo()[input.dataset.testSignal]

  symbol.style.setProperty('--tone',palette[levelTones[i]]);
  tune();
  symbol.dataset.spectrum=String(i===6);
  renderBadge();
  renderNotice();
  iconSettings.hidden=choices.pic!==0;showIconPalette();
  set(picture,customSelected()?2:iconOrder.indexOf(choices.pic));keyDog.toggleAttribute('hidden',!dogMode());
  const own=customSelected(),showPhoto=choices.pic===2&&uploaded,empty=false;
  // Keep compressed GIF bytes while a different source is selected.
  if(!showPhoto&&animation){
    animation=null;gifThumb.width=gifThumb.height=1;
  }else if(showPhoto&&savedGif&&!animation){
    try{useGif(readStatusGif(savedGif,{keepClean:false}))}
    catch{savedGif=null;error.hidden=false}
  }
  get('.kr-gpt').toggleAttribute('hidden',choices.pic!==0);get('.kr-dog').toggleAttribute('hidden',!own||showPhoto);photo.hidden=!showPhoto;
  removePhoto.disabled=!uploaded;
  removePhoto.title=t(uploaded?'从插件移除上传的图片，保留电脑上的原文件':'还没有上传图片');
  get('.kr-choices').hidden=!own;
  picker.hidden=!own;
  builtIn.setAttribute('aria-pressed',String(choices.pic===1));
  builtIn.title=t(choices.pic===1&&uploaded?'再次点击，切回已上传的图片':'使用内置柴犬');
  builtIn.setAttribute('aria-description',builtIn.title);
  renderAppearance(empty);syncWash();
  get('.kr-picker span').textContent=t(uploaded?'更换图片':'上传图片');
  if(!own)error.hidden=true;
  set(zoom,choices.small?0:1)

  const labels=[dogMode()?t(task.count?'柴犬敲键盘':'柴犬趴在键盘上睡觉'):'',t(task.count===0?'空闲':'工作'),
   markerOn()?t('显示并行标记'):'',barOn()?t('推理强度')+(language==='en'?' ':'')+t(names[i]):'',
   boltOn()?t('显示加速闪电'):'',t(choices.small?'实际大小':'放大查看')].filter(Boolean)
  if(noticeTest.checked)labels.push(alertText())
  if(own&&!showPhoto)labels.unshift(t('内置柴犬'))
  get('.kr-sr').textContent=!s.show?t('桌面图标已关闭'):!preview.visible?t('预览已关闭'):labels.join(language==='en'?', ':'，');
 }
 const foldedState={sim:true,icon:true,tasks:true,notice:true}
 const drawers=Array.from(root.querySelectorAll('.kr-fold'))
 function layoutBlocks(){
  for(const btn of drawers){
   const open=foldedState[btn.dataset.block]
   btn.setAttribute('aria-expanded',String(open))
   get('#'+btn.getAttribute('aria-controls')).inert=!open
  }
 }
 for(const btn of drawers)btn.onclick=()=>{
  const name=btn.dataset.block
  foldedState[name]=!foldedState[name];layoutBlocks()
 }
 Array.from(finish.children).forEach((el,i)=>el.onclick=()=>{material=materials[i];change()});
 for(const {key,track,toggle} of fields){
  track.oninput=()=>{
   if(key==='width'||key==='size')instantLayout()
   tuning[key]=toSetting(key,track.valueAsNumber);tune();position();settleLayout()
  };
  track.onchange=()=>{tuning[key]=toSetting(key,track.valueAsNumber);change()};
  if(toggle)toggle.onchange=()=>{enabled[key]=toggle.checked;change()};
 }
 Array.from(level.children).forEach((el,i)=>el.onclick=()=>{choices.level=i;render()});

 Array.from(picture.children).forEach((el,i)=>el.onclick=()=>{serial++;instantLayout();if(i!==2||!customSelected())choices.pic=i===2&&localState?.source==='dog'?1:iconOrder[i];change();settleLayout()});
 builtIn.onclick=()=>{
   serial++;choices.pic=choices.pic===1&&uploaded?2:1;error.hidden=true;change()
 }
 for(const b of all('[data-reset]'))b.onclick=()=>{
    instantLayout();
    if(b.dataset.reset==='icon')s.size=44;
    else tuning[b.dataset.reset]=defaults[b.dataset.reset];
    change();settleLayout()
 }
 picker.onclick=()=>{file.value='';file.click()};
 file.onchange=async()=>{
  const f=file.files[0];if(!f)return;
  decoding++;
  const id=++serial,isGif=f.type==='image/gif'||/\.gif$/i.test(f.name);
  try{
   if(f.size>16*1024*1024)throw Error();
   if(isGif){
     const raw=new Uint8Array(await f.arrayBuffer());
     if(id!==serial||ended)return;
     const decoded=readStatusGif(raw),value='gif:'+toBase64(decoded.clean);
     useGif(decoded);choices.pic=2;pendingPhoto=value;error.hidden=true;change();return;
   }
   if(!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error();
   const pic=await createImageBitmap(f);
   if(id!==serial){pic.close();return}
   const w=pic.width,h=pic.height,z=480/Math.max(w,h);
   const temp=document.createElement('canvas');temp.width=480;temp.height=480;
   const buffer=temp.getContext('2d');buffer.imageSmoothingQuality='high';
   buffer.drawImage(pic,(480-w*z)/2,(480-h*z)/2,w*z,h*z);pic.close();
   const ctx=photo.getContext('2d');ctx.clearRect(0,0,480,480);ctx.drawImage(temp,0,0);
   savedGif=animation=null;uploaded=true;choices.pic=2;pendingPhoto=encodePhoto();error.hidden=true;change();
  }catch{
   if(id===serial&&customSelected()){setNote(error,isGif&&f.size<=16*1024*1024?'GIF 损坏或画面过大，请换一张尺寸更小、帧数更少的动图。':'请选择 16 MB 以内的 PNG、JPG、WebP 或 GIF 图片。');error.hidden=false}
  }finally{decoding--}
 };
  Array.from(zoom.children).forEach((el,i)=>el.onclick=()=>{if(choices.small===(i===0))return;instantLayout();choices.small=i===0;render();settleLayout()});

// The preview owns the task simulation. Persist only validated appearance data.
const host=root,q=get,feedback=q('.store'),signal=q('.signal'),notice=q('.kr-connection')
let needsReload=false,recent='pending',lastSignal={},revision=-1,imageRev=-1
let pendingPhoto,localState,dirtyInput=false,pending=false,writes=false
const sourceKeys=['gpt','dog','custom','keyboard']
const appearanceKeys=['show','ownMode','gptMode','regularSize','keyboardSize','opacity','strength','jump','pulse','red','turn','spin','sleepRate','keyRate']
function encodePhoto(){
 const thumb=document.createElement('canvas')
 thumb.width=thumb.height=192
 const c=thumb.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(photo,0,0,192,192)
 return toBase64(c.getImageData(0,0,192,192).data)
}
function toBase64(bytes){
 let str=''
 for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(str)
}
function loadPhoto(value){
 if(value?.startsWith('gif:')){
   const raw=atob(value.slice(4)),bytes=new Uint8Array(raw.length)
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
   savedGif=bytes;animation=null;uploaded=true;return
 }
 if(![49152,196608].includes(value?.length))return
 const n=value.length===49152?96:192
 const thumb=document.createElement('canvas')
 thumb.width=thumb.height=n
 const c=thumb.getContext('2d'),bytes=c.createImageData(n,n)
 const str=atob(value);if(str.length!==bytes.data.length)return
 for(let i=0;i<str.length;i++)bytes.data[i]=str.charCodeAt(i)
 savedGif=animation=null;c.putImageData(bytes,0,0)
 const dest=photo.getContext('2d');dest.clearRect(0,0,480,480);dest.drawImage(thumb,0,0,480,480);uploaded=true
}
removePhoto.onclick=()=>{
 if(!uploaded||!customSelected())return
 serial++;savedGif=animation=null;uploaded=false;pendingPhoto=null;error.hidden=true;file.value=''
 photo.getContext('2d').clearRect(0,0,480,480);change()
}
const valuesOf=()=>({
 language,
 ...Object.fromEntries(appearanceKeys.map(key=>[key,s[key]])),
 // After removing the active upload, keep the custom picker open with a sample only.
 source:choices.pic===2&&!uploaded?(localState?.source==='custom'?'keyboard':localState?.source||'keyboard'):sourceKeys[choices.pic],
 ...display,vertical:tuning.vertical,signalSize:tuning.size,shape:task.shape,
 iconColor:tint.base,iconTone:tint.baseTone,iconSync:tint.sync,
 markerColor:task.base,markerTone:task.baseTone,markerSync:task.sync,
 noticeText:reminder.text,noticeIcon:reminder.icon,noticeMat:reminder.mat,noticeAlpha:reminder.alpha,
 noticeColor:reminder.base,noticeTone:reminder.baseTone,noticeSync:reminder.sync,
 coat:task.coat,frosted:task.frosted,
 material,veil:tuning.veil,pace:tuning.pace,width:tuning.width,paceOn:enabled.pace,widthOn:enabled.width
})
function applyRemote(res){
 const v=res.values,wasSource=localState?.source
 const pendingChoice=wasSource===v.source&&choices.pic===2&&!uploaded
 revision=res.revision;desktopLocked=v.locked
 if(language!==v.language)applyLanguage(v.language)
 for(const b of languageGroup.children)b.disabled=false
 restoreAppearance(v)
 if(!pendingChoice)choices.pic=Math.max(0,sourceKeys.indexOf(v.source))
 if(res.desktop&&!res.desktop.hasPhoto){savedGif=animation=null;uploaded=false;photo.getContext('2d').clearRect(0,0,480,480)}
 if(res.pixels)loadPhoto(res.pixels)
 if(Number.isSafeInteger(res.imageRev))imageRev=res.imageRev
 Object.assign(tint,{base:v.iconColor,baseTone:v.iconTone,sync:v.iconSync})
 Object.assign(task,{base:v.markerColor,baseTone:v.markerTone,sync:v.markerSync})
 Object.assign(reminder,{text:v.noticeText??alertDefaults.text,icon:v.noticeIcon??true,mat:v.noticeMat??'solid',
  alpha:v.noticeAlpha??25,base:v.noticeColor??alertDefaults.base,baseTone:v.noticeTone??-1,sync:v.noticeSync??false})
 for(const k of ['shape','coat','frosted'])task[k]=v[k]
 for(const k of ['marker','reason','bolt'])display[k]=v[k]
 Object.assign(tuning,{vertical:v.vertical,size:v.signalSize,pace:v.pace,width:v.width,veil:v.veil})
 enabled.pace=v.paceOn;enabled.width=v.widthOn;material=v.material
 localState=valuesOf();localState.source=v.source
 render();setNote(feedback,'设置已同步')
}
function delta(v){
 return Object.fromEntries(Object.entries(v).filter(([k,x])=>x!==localState[k]))
}
// Only coalesced live values cross the bridge. Release commits once, even on slow hosts.
const draggable=new Set('regularSize keyboardSize opacity strength jump pulse red turn spin sleepRate keyRate vertical signalSize frosted veil pace width iconColor markerColor iconTone markerTone iconSync markerSync noticeAlpha noticeColor noticeTone noticeSync'.split(' '))
let liveTimer=0,liveQueued=false,liveInFlight=false,lastLive=-1000
function scheduleLive(delay=0){
 if(ended||!localState||!dirtyInput||!connected)return
 clearTimeout(liveTimer)
 liveTimer=setTimeout(publishLive,Math.max(delay,32-(performance.now()-lastLive)))
}
async function publishLive(){
 if(ended||!localState||!dirtyInput||!connected)return
 if(liveInFlight){liveQueued=true;return}
 if(writes||revision<0){scheduleLive(32);return}
 liveInFlight=true;lastLive=performance.now()
 const set=Object.fromEntries(Object.entries(delta(valuesOf())).filter(([k])=>draggable.has(k)))
 // Returning to the drag's starting point should also redraw immediately.
 if(!Object.keys(set).length)set.opacity=s.opacity
 try{await call('save_appearance',{preview:true,revision,set})}catch{}
 finally{
   liveInFlight=false
   const again=liveQueued;liveQueued=false
   if(dirtyInput&&!ended)scheduleLive(again?0:700)
 }
}
function change(){
 const ending=dirtyInput;render();dirtyInput=false;clearTimeout(liveTimer)
 if(!localState||ended)return
 // A rapid second click may restore the original value before the first save returns.
 pending=writes||!!Object.keys(delta(valuesOf())).length||pendingPhoto!==undefined
 if(pending)save()
 else if(ending&&!writes)call('save_appearance',{preview:true,revision,set:{opacity:s.opacity}}).catch(()=>{})
}
root.addEventListener('input',e=>{if(e.target.matches('input[type=range],input[type=color]'))dirtyInput=true},true)
root.addEventListener('input',e=>{if(e.target.matches('input[type=range],input[type=color]')){if(liveInFlight)liveQueued=true;else scheduleLive()}})
root.addEventListener('change',()=>{dirtyInput=false;clearTimeout(liveTimer)})
for(const name of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(name,e=>{
 if(e.target.matches('input[type=range]'))setTimeout(()=>{if(dirtyInput&&!ended)change()},0)
},true)
async function save(){
 if(writes||ended||!localState||!pending)return
 const sent=valuesOf(),patch=delta(sent),pixels=pendingPhoto
 if(pixels!==undefined)patch.source=sent.source
 pending=false
 if(!Object.keys(patch).length)return
 writes=true;setNote(feedback,'保存中')
 let saved=false
 try{
   let r=await call('save_appearance',{revision,set:patch,pixels})
   if(r.conflict){
     // Rebase just this edit once. Never overwrite a simultaneous desktop close or drag.
     const touched=Object.keys(patch)
     const concurrent=Object.keys(sent).filter(k=>!touched.includes(k)&&r.values[k]!==localState[k])
     r=await call('save_appearance',{revision:r.revision,set:patch,pixels})
     if(r.conflict)throw Error('conflict')
     if(concurrent.length){imageRev=-1;needsReload=true}
   }
   revision=r.revision
   localState=sent
   if(pixels===pendingPhoto){if(pixels!==undefined)imageRev=r.revision;pendingPhoto=undefined}
   setNote(feedback,'设置已保存')
   saved=true
 }catch{pending=true;setNote(feedback,'保存失败，正在重试')}
 finally{
   writes=false
   if(saved){
     if(pending||pendingPhoto!==undefined){pending=true;save()}
     else if(needsReload){revision=-1;needsReload=false;refresh()}
   }
 }
}
function desktopInfo(d){
 const st=lastSignal
 const tier=Number.isInteger(st.level)&&st.level>=0&&st.level<names.length?names[st.level]:'未知'
 const rate=st.fast===true?'快速':st.fast===false?'标准':'未知'
 const label=st.fastSource==='event'?'加速模式':st.fastSource==='thread'?'对话加速设置':'加速偏好'
 const vis=!d?.available?'本机面板':!s.show||!s.opacity?'桌面已隐藏':d.visible?(desktopLocked?'桌面已锁定':'桌面可拖动'):'等待桌面图标'
 setNote(get('.kr-info'),()=>{
  const effort=tier!=='未知'?t('推理强度')+' '+t(tier):t(Number.isInteger(st.displayLevel)?'推理强度待读取，沿用上次配色':'推理强度待读取')
  const info=st.current?' · '+effort+' · '+t(label)+' '+t(rate):display.reason==='always'&&st.level>=0?
   ' · '+t(st.levelSource==='selection'?'最近选档':'上次推理强度')+' '+t(tier):''
  return t(vis)+info
 })
}
function status(state,count,started=0){
 recent=state
 if(Number.isSafeInteger(started)&&started>0)lastStart=started
 if(!guide.hidden)testResult()
 signal.dataset.live=state
 setNote(signal,({working:'工作中 · '+count+' 项',idle:'空闲',pending:'等待任务事件',unknown:'状态待核实',offline:'连接中断'})[state]||'状态未知')
 if(state==='offline')showAudit('unknown')
 const hint=({pending:pendingNote(),unknown:'任务很久未结束，当前状态待核实。',offline:'正在自动重连，暂时无法保存。'})[state]
 if(state==='offline')setNote(get('.kr-info'),'桌面状态待核实')
 notice.hidden=!hint||(!guide.hidden&&state==='pending')
 setNote(notice,hint||'')
}
const entries=new Map();
let rpcId=0,connected=Boolean(resume),target=resume?.target||'*',retry=0;
let ended=false,handshake=null,ongoing=null,missed=0,checking=false,clockTimer=0;
const reconnect=q('.reconnect'),caption=q('.reconnect span');
const availableModes=['inline','fullscreen'];
const send=fields=>window.parent.postMessage({jsonrpc:'2.0',...fields},target);
function rpc(method,params,timeout=5000) {
 return new Promise((ok,fail)=>{
  if(ended)return fail(Error('closed'));
  const id=channel+(++rpcId);
  const timer=setTimeout(()=>{entries.delete(id);fail(Error('timeout'))},timeout);
  entries.set(id,{ok,fail,timer});
  send({id,method,params});
 });
}
let lastHeight=0;
function postHeight(){
 if(!connected||ended||document.documentElement.dataset.strip!=='true')return;
 const height=Math.ceil(host.getBoundingClientRect().height);
 if(height>0&&height<=90&&height!==lastHeight){
   lastHeight=height;send({method:'ui/notifications/size-changed',params:{height}});
 }
}
function insets(h) {
 if(!h)return;
 if(['inline','fullscreen','pip'].includes(h.displayMode)){
   const strip=h.displayMode==='inline';
   if(!strip&&document.documentElement.dataset.strip==='true')queueAudit();
   document.documentElement.dataset.strip=String(strip);
   onScreen=!strip;syncWash();drawNow();
   lastHeight=0;requestAnimationFrame(postHeight);
 }
 const margin=h.safeAreaInsets||{};
 for(const side of ['top','right','bottom','left']){
   const n=margin[side];if(Number.isFinite(n))document.documentElement.style.setProperty('--safe-'+side,Math.max(0,n)+'px');
 }
 if(['light','dark'].includes(h.theme))document.documentElement.style.colorScheme=h.theme;
}
function shutdown(){
 if(ended)return;
 ended=true;connected=false;serial++;auditVersion++;
 lifetime.abort();for(const observer of monitors)observer.disconnect();
 clearTimeout(liveTimer);clearTimeout(retry);clearTimeout(auditTimer);clearTimeout(updateTimer);
 clearInterval(clockTimer);cancelAnimationFrame(raf);cancelAnimationFrame(frameId);
 noticeMotion?.cancel();
 for(const request of entries.values()){clearTimeout(request.timer);request.fail(Error('closed'))}
 entries.clear();
}
on(window,'message',e=>{
 if(e.source!==window.parent||(target!=='*'&&e.origin!==target))return;
 const m=e.data;if(!m||m.jsonrpc!=='2.0')return;
 if(m.method==='ui/notifications/host-context-changed')insets(m.params);
 if(m.method==='ui/resource-teardown'&&m.id!=null){
   shutdown();send({id:m.id,result:{}});return;
 }
 const item=entries.get(m.id);
 if(!item||m.method||(!m.error&&!Object.hasOwn(m,'result')))return;
 if(target==='*'&&/^https?:\/\//.test(e.origin))target=e.origin;
 clearTimeout(item.timer);entries.delete(m.id);
 if(m.error)item.fail(Error('host'));else item.ok(m.result);
});
async function call(name,args={}) {
 // Protocol compatibility with the 0.1.20 host. Only this panel's retired
 // bloom selector is repurposed. Stored legacy animation settings stay intact.
 if(name==='save_appearance'&&args.set?.language!==undefined){
   const {language,...appearance}=args.set;
   if(language!=='en'&&language!=='zh')throw Error('language');
   args={...args,set:{...appearance,bloom:language==='en'?1.6:0.4}};
 }
 const chunk=196608;
 if(name==='save_appearance'&&args.pixels?.length>chunk){
   const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
   const total=args.pixels.length;
   for(let offset=0;offset<total;offset+=chunk){
     const pixels=args.pixels.slice(offset,offset+chunk);
     const r=await call(name,{...args,pixels,part:{id,total,offset}});
     if(offset+pixels.length===total)return r;
     if(r.received!==offset+pixels.length)throw Error('upload');
   }
 }
 const r=await rpc('tools/call',{name,arguments:args},['hook_review_status','open_hook_review'].includes(name)?7500:5000);
 if(r?.isError||!r?.structuredContent)throw Error('tool');
 if(name==='status_snapshot'&&args.includeImage){
   const pieces=[r._meta?.pixels||''],total=r._meta?.imageLength||pieces[0].length;
   if(!Number.isSafeInteger(total)||total<0||total>22369628)throw Error('image length');
   let offset=pieces[0].length;
   while(offset<total){
     const part=await rpc('tools/call',{name,arguments:{...args,imageOffset:offset}});
     const bytes=part?._meta?.pixels;
     if(!bytes||part._meta.imageLength!==total||part.structuredContent?.imageRev!==r.structuredContent.imageRev)throw Error('image changed');
     pieces.push(bytes);offset+=bytes.length;
   }
   if(offset!==total)throw Error('image truncated');
   return {...r.structuredContent,pixels:pieces.join('')||null};
 }
 return r.structuredContent;
}

const review=q('.review'),guide=q('.hook-guide'),probe=q('.probe-result'),route=q('.route'),testFollow=q('.test-follow');
const routeHint=q('.review-route');
const reviewKey='status-icon:review:v1';
const auditLabels={
 pending:['去审核钩子','有钩子尚未信任或已变更，点击打开本插件详情'],
 trusted:['已审核钩子','全部钩子均已信任并启用，点击查看详情'],
 disabled:['钩子已停用','全部钩子均已信任，部分或全部已停用，点击查看详情'],
 unknown:['待核实','暂时无法确认钩子状态，点击打开本插件详情']
};
function pendingNote(){
 return review.dataset.audit==='trusted'?'已审核，等待首次任务。':
   review.dataset.audit==='disabled'?'有钩子已停用，任务跟随可能不完整。':'尚未收到任务事件，请核对本插件的钩子。';
}
function showAudit(state){
 const key=Object.hasOwn(auditLabels,state)?state:'unknown';
 const [label,title]=auditLabels[key];
 review.dataset.audit=key;
 review.title=t(title);
 if(!review.disabled)setNote(q('.review span'),label);
 if(recent==='pending')setNote(notice,pendingNote());
 const status=get('.release-status');
 if(status?.dataset.state==='updated'&&visibleBuild){
   setNote(status.querySelector('span'),'已更新至 '+visibleBuild+(key==='trusted'?'':' · 请核对钩子'));
 }
}
// Do not poll the local CLI on the regular task snapshot timer or in old inline cards.
let auditTimer,auditVersion=0;
function queueAudit(){
 if(ended)return;
 const version=++auditVersion;
 clearTimeout(auditTimer);
 auditTimer=setTimeout(async()=>{
   if(ended||document.hidden)return;
   let state='unknown';
   try{
     await connect();
     if(ended||version!==auditVersion||document.hidden||document.documentElement.dataset.strip==='true')return;
     state=(await call('hook_review_status')).state;
   }catch{}
   if(!ended&&version===auditVersion)showAudit(state);
 },100);
}
const manual='如果没有跳转，打开左侧「插件」，选择「工作状态监视」，找到「钩子」。';
let checkSince=0,lastStart=0;
function rememberReview(t){
 checkSince=t;
 try{if(t)localStorage.setItem(reviewKey,String(t));else localStorage.removeItem(reviewKey)}catch{}
}
function testResult(){
 const ok=recent!=='offline'&&checkSince>0&&lastStart>checkSince;
 probe.dataset.ok=String(ok);
 const msg=recent==='offline'?'连接中断，恢复后自动检查。':
   !checkSince?'点击「跟随并检查」开始验证。':
   ok?(recent==='working'?'已收到新任务，正在跟随。':'已收到新任务的开始信号。'):
   '审核后发一条新消息，图标会自动检查。';
 setNote(probe,msg);
}
function revealGuide(text){
 guide.hidden=false;if(recent==='pending')notice.hidden=true;setNote(route,text);
 review.setAttribute('aria-expanded','true');
 testResult();
}
function hideGuide(){
 guide.hidden=true;routeHint.hidden=true;rememberReview(0);if(recent==='pending')notice.hidden=false;
 review.setAttribute('aria-expanded','false');review.focus({preventScroll:true});
}
try{
 const when=Number(localStorage.getItem(reviewKey));
 if(when>0&&Date.now()>=when&&Date.now()-when<1800000){
    checkSince=when;revealGuide('只有在 Codex 确认后，钩子才会运行。'+manual);
 }else if(when)localStorage.removeItem(reviewKey);
}catch{}
review.setAttribute('aria-expanded',String(!guide.hidden));
async function openPluginDetails(e){
 if(!e.isTrusted||ended||review.disabled)return;
 review.disabled=true;setNote(q('.review span'),'正在打开');
 rememberReview(Date.now());
 revealGuide('正在请求打开本插件详情。');
 routeHint.hidden=false;
 setNote(routeHint,'正在打开钩子详情…');
 try{
   await connect();
   if(ended)return;
   const {result}=await call('open_hook_review');
   if(!guide.hidden)setNote(route,result==='requested'?'已请求打开详情。'+manual:
      result==='busy'?'刚刚已请求打开。'+manual:'本机无法自动定位。请打开「插件 → 工作状态监视 → 钩子」，或到「设置 → 钩子」找到本插件。');
 }catch{if(!guide.hidden)setNote(route,'未能打开详情。请在左侧「插件」中选择「工作状态监视 → 钩子」。')}
 finally{
   review.disabled=false;showAudit(review.dataset.audit);
   if(!ended){
     routeHint.hidden=guide.hidden;
     setNote(routeHint,'如未跳转，请打开「插件 → 工作状态监视 → 钩子」');
     queueAudit();refresh();
   }
 }
}
review.addEventListener('click',openPluginDetails);
q('.guide-close').addEventListener('click',hideGuide);
guide.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();hideGuide()}});
testFollow.addEventListener('click',async()=>{
 if(ended||testFollow.disabled)return;
 testFollow.disabled=true;
 if(!checkSince)rememberReview(Date.now());
 setNote(testFollow,'检查中');const ok=await refresh();testFollow.disabled=false;
 if(!ok&&recent!=='offline')setNote(probe,'暂时读不到任务状态，正在重试。');else testResult();
 setNote(testFollow,ok?'已刷新':'重试检查');
 setTimeout(()=>{if(!ended&&!testFollow.disabled)setNote(testFollow,'跟随并检查')},1200);
});
on(window,'focus',()=>{queueAudit();if(!ended&&!guide.hidden)refresh()});


// A received view is never a URL or a command. Match six fixed UTF-8 assets to
// the exact release signed by the publisher, even if the bridge or cache is stale.
const viewFiles=['ui/panel.tpl','ui/style.css','ui/gif.js','ui/motion.js','ui/app.js','assets/icon.svg'];
async function verifyPanel(info){
 const envelope=await rpc('tools/call',{name:'read_installed_panel',arguments:{}},13000);
 const meta=envelope?.structuredContent,bundle=envelope?._meta?.panel;
 if(envelope?.isError||meta?.version!==info.version||meta?.revision!==info.viewRevision||!bundle)throw Error('stale');
 const {manifest,rows,assets}=bundle,{v,sha,size,tree,proof}=manifest;
 const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 if(v!==info.version||!hex(tree)||!hex(sha)||!hex(info.viewRevision)||!Number.isSafeInteger(size)||size<=0||size>16777216||
    !Array.isArray(rows)||rows.length>128||!rows.every(r=>Array.isArray(r)&&r.length===2&&typeof r[0]==='string'&&hex(r[1])))throw Error('receipt');
 const enc=new TextEncoder(),decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
 const key=await crypto.subtle.importKey('spki',decode(boot.key),'Ed25519',false,['verify']);
 const message=[boot.policy,v,'codex-status-monitor-'+v+'-windows-x64.zip',size,sha,tree,''].join('\n');
 if(!await crypto.subtle.verify('Ed25519',key,decode(proof),enc.encode(message))||await hash(JSON.stringify(rows))!==tree)throw Error('signature');
 const table=new Map(rows),subset=[];
 if(table.size!==rows.length||Object.keys(assets).length!==viewFiles.length)throw Error('assets');
 for(const path of viewFiles){
   const s=assets[path];
   if(typeof s!=='string'||s.length>524288||await hash(s)!==table.get(path))throw Error('asset');
   subset.push([path,table.get(path)]);
 }
 if(await hash(JSON.stringify(subset))!==info.viewRevision)throw Error('view');
 return assets;
}
function prepareView(assets,count){
 const mark='%'.repeat(2),token=name=>mark+name+mark;
 const source=assets['ui/panel.tpl'].replace(token('SCRIPT'),'').replace(token('CSS'),'')
  .replaceAll(token('HOOK_COUNT'),String(count)).replace(token('UPDATES'),'true')
  .replace(token('VIEW'),document.body.dataset.view).replace(token('LEGACY'),document.documentElement.dataset.strip)
  .replace(token('BRAND'),()=>assets['assets/icon.svg'].replace('<svg ','<svg class="kr-brand" aria-hidden="true" '));
 const template=document.createElement('template');
 template.innerHTML=source;
 const main=template.content.querySelector('main#knot-complete-study');
 if(template.content.querySelectorAll('main').length!==1||!main?.querySelector('.release-status')||!main.querySelector('.reconnect')||
    main.querySelector('iframe,script,object,embed,link,base,form')||!main.querySelector('.review'))throw Error('view');
 // The verified module registers its mount function before the existing UI is touched.
 // No network scripts, no eval and no changes to the host's content security policy.
 const script=document.createElement('script'),api={};
 script.statusBridge=api;
 script.textContent='(()=>{\n'+assets['ui/gif.js']+'\n'+assets['ui/motion.js']+'\n'+assets['ui/app.js']+
   '\ndocument.currentScript.statusBridge.start=mountStatusPanel;\n})();';
 try{document.body.append(script)}finally{script.remove()}
 if(typeof api.start!=='function')throw Error('loader');
 return {main,style:assets['ui/style.css'],mount:api.start};
}
function editing(){
 return writes||pending||dirtyInput||liveInFlight||drag||decoding||pendingPhoto!==undefined;
}
let failedView='',refreshStatus=()=>{};
async function refreshView(info){
 if(ended||!info||!/^(\d{1,5}\.){2}\d{1,5}$/.test(info.version)||!info.viewRevision||(info.viewRevision===boot.revision&&info.hookCount===boot.count))return false;
 if(failedView===info.version){refreshStatus('refresh',info.version);return true}
 if(editing()){refreshStatus('settling',info.version);return true}
 refreshStatus('switching',info.version);
 try{
   const assets=await verifyPanel(info);
   if(ended||document.hidden||editing())return true;
   const count=info.hookCount;
   if(!Number.isSafeInteger(count)||count<0||count>128)throw Error('hooks');
   const view=prepareView(assets,count),style=document.querySelector('head style[data-status-sheet]');
   if(!style||!root.isConnected||ended)throw Error('closed');
   const before=style.textContent;
   const state={target,scroll:document.scrollingElement?.scrollTop||0};
   style.textContent=view.style;
   root.replaceWith(view.main);
   try{
     view.mount({...boot,version:info.version,count,revision:info.viewRevision},state);
   }catch(e){
     state.cancel?.();view.main.replaceWith(root);style.textContent=before;throw e;
   }
   shutdown();
 }catch{
   if(!ended){failedView=info.version;refreshStatus('refresh',info.version)}
 }
 return true;
}

function schedule(){
 clearTimeout(retry);
 if(ended||document.hidden)return;
 const delay=missed?[350,750,1500,3000,6000,10000][Math.min(5,missed-1)]:(recent==='idle'||recent==='pending')&&display.reason==='always'?500:1100;
 retry=setTimeout(sync,delay);
}
async function connect(){
 if(connected)return;
 if(!handshake)handshake=(async()=>{
   const init=await rpc('ui/initialize',{protocolVersion:'2026-01-26',appInfo:{name:'status-icon',version:boot.version},appCapabilities:{availableDisplayModes:availableModes}},3200);
   if(ended)return;
   insets(init?.hostContext);
   send({method:'ui/notifications/initialized',params:{}});
   connected=true;postHeight();
 })().finally(()=>{handshake=null});
 await handshake;
}
function sync(){
 if(ended||document.hidden)return Promise.resolve(false);
 if(ongoing)return ongoing;
 clearTimeout(retry);
 ongoing=(async()=>{
   try{
     await connect();
     if(ended)return false;
     const r=await call('status_snapshot');
     if(ended)return false;
     if(!Number.isSafeInteger(r.revision)||!r.values||!['working','idle','pending','unknown'].includes(r.state))throw Error('snapshot');
     if(!writes&&!drag&&!pending&&!dirtyInput&&r.revision>revision){
       const next=r.desktop?.hasPhoto&&(r.imageRev!==imageRev||!uploaded)?await call('status_snapshot',{includeImage:true}):r;
       if(!writes&&!drag&&!pending&&!dirtyInput&&next.revision>revision)applyRemote(next);
     }
     if(await refreshView(r.runtime)){
       if(!ended){
         desktopInfo(r.desktop);status(r.state,r.active,r.started);missed=0;lastGood=Date.now();
         if(!writes&&pending)save();
       }
       return false;
     }
     lastSignal=r.signal||{};
     observeRelease(r.runtime);
     desktopInfo(r.desktop);status(r.state,r.active,r.started);lastGood=Date.now();missed=0;
     if(!writes&&pending)save();
     return true;
   }catch{
     if(!ended){
       missed++;
       if(!lastGood||Date.now()-lastGood>4000||checking)status('offline',0);
     }
     return false;
   }
 })().finally(()=>{ongoing=null;schedule()});
 return ongoing;
}
function refresh(){return sync()}
reconnect.addEventListener('click',async()=>{
 if(ended||checking)return;
 failedView='';checking=true;reconnect.disabled=true;setNote(caption,'连接中');
 queueAudit();
 const ok=await sync();
 if(ended)return;
 setNote(caption,ok?'已连接':'重试连接');
 reconnect.disabled=false;checking=false;
 if(ok)setTimeout(()=>{if(!checking&&!ended)setNote(caption,'刷新连接')},1400);
});


let visibleBuild='',notifyRelease=()=>{};
function observeRelease(info){
 if(!info||!/^(\d{1,5}\.){2}\d{1,5}$/.test(info.version)||info.version===visibleBuild)return;
 if(!Array.isArray(info.palette)||info.palette.length!==7||!info.palette.every(c=>/^#[0-9a-f]{6}$/i.test(c)))return;
 const prior=visibleBuild;
 visibleBuild=info.version;root.dataset.runtime=info.version;
 palette.splice(0,palette.length,...info.palette);
 Array.from(level.children).forEach((b,i)=>b.style.setProperty('--swatch',i===6?rainbowTone:palette[levelTones[i]]));
 for(const b of root.querySelectorAll('button[data-tone-index]')){
   const i=Number(b.dataset.toneIndex);
   if(Number.isInteger(i)&&i>=0&&i<6){b.style.setProperty('--tone-ink',palette[i]);b.style.color=foreground(palette[i])}
 }
 render();
 root.dataset.viewBuild=info.version;
 if(prior){showAudit('unknown');notifyRelease(info.version);queueAudit()}
}

if(resume)resume.cancel=shutdown;
root.dataset.viewBuild=boot.version;
rememberCopy();applyLanguage('zh');layoutBlocks();render();sync();queueAudit()
on(document,'visibilitychange',()=>{if(!document.hidden){refresh();queueAudit()}})
watch(new ResizeObserver(postHeight)).observe(root)
on(window,'online',refresh)

function setupUpdatePanel(){
 const box=get('.release-status'),label=box.querySelector('span'),action=box.querySelector('button');
 if(box.dataset.enabled!=='true')return;
 const tooltip='从 GitHub 检查新版。点「立即更新」后才下载安装包，验签后替换，保留设置和上一版备份。';
 fixedCopy.push(()=>{box.title=t(tooltip)});
 box.title=t(tooltip);
 let next='',running=false,terminal=false,seen=0;
 const text={
    current:'已是最新版',offline:'暂时无法连接 GitHub',unconfigured:'请使用 Windows 本地安装版',unpublished:'暂未找到公开更新清单',missing:'发布包暂不可用',manual:'发现新版，请手动升级',busy:'另一处正在更新',
    stale:'版本已变化，请重新检查',failed:'更新未完成，请重试',
    invalid:'安装包校验失败，已保留原版',restored:'更新失败，已恢复原版',
    recovery:'请保留备份，检查上次安装状态',unknown:'安装结果待核实，请检查版本'
 };
 function draw(info){
   next='';box.hidden=false;
   const state=info.state;
   box.dataset.state=state;
   if(state==='available'){
     next=info.id;setNote(label,'发现新版 '+info.version);setNote(action,'立即更新');
   }else if(state==='updated'){
     terminal=false;action.hidden=false;
     setNote(label,'已更新至 '+info.version+(review.dataset.audit==='trusted'?'':' · 请核对钩子'));
     setNote(action,'检查更新');
   }else if(state==='switching'||state==='settling'){
     setNote(label,state==='settling'?'设置保存后将自动刷新':'正在刷新面板…');
     action.hidden=false;action.disabled=true;setNote(action,'刷新中');
   }else if(state==='refresh'){
     setNote(label,'新版界面暂未加载，请重试');
     action.hidden=false;action.disabled=false;setNote(action,'刷新面板');
   }else if(state==='host'||state==='switchPending'){
     setNote(label,state==='host'?'此安装包与当前插件接口不兼容，已保留原版':'正在核对已安装的版本');
     action.hidden=false;action.disabled=false;setNote(action,state==='host'?'重新检查':'刷新面板');
   }else{
     setNote(label,text[state]||text.offline);
     if(state==='current')setNote(label,'已是最新版 '+info.version);
     setNote(action,['current','unconfigured'].includes(state)?'检查更新':'重新检查');
     if(state==='recovery'){terminal=true;action.hidden=true}
   }
 }
 let viewState='';
 refreshStatus=(state,version)=>{
   viewState=state;
   if(!ended&&box.dataset.state!==state)draw({state,version});
 };
 notifyRelease=v=>{if(!running&&!viewState)draw({state:'updated',version:v})};
 function visible(){return !ended&&!document.hidden&&document.documentElement.dataset.strip!=='true'}
 async function update(install){
   if(!visible()||running||terminal||viewState)return;
   const id=next;if(install&&!id)return;
   if(install&&editing()){
     setNote(label,'设置正在保存，请稍后再点更新');return;
   }
   running=true;action.disabled=true;clearTimeout(updateTimer);
   box.hidden=false;box.dataset.state='working';
   setNote(label,install?'正在下载、验签并安装…':'正在检查 GitHub 更新…');
   setNote(action,install?'更新中':'检查中');
   try{
     await connect();
     const reply=await rpc('tools/call',{name:install?'install_update':'check_update',arguments:install?{id}:{}},install?138000:45000);
     if(reply?.isError||!reply?.structuredContent)throw Error('tool');
     const result=reply.structuredContent;
     if(ended||viewState)return;
     if(result.state==='updated'||result.state==='switchPending'){
       setNote(label,'正在切换到新版…');
       for(let n=0;n<14&&!ended&&!viewState&&visibleBuild!==result.version;n++){
         await sync();
         if(visibleBuild!==result.version)await new Promise(done=>setTimeout(done,150));
       }
       if(ended||viewState)return;
       result.state=visibleBuild===result.version?'updated':'refresh';
     }
     if(!ended)draw(result);
   }catch{if(!ended&&!viewState)draw({state:install?'unknown':'offline'})}
   finally{
     seen=Date.now();running=false;action.disabled=['settling','switching'].includes(viewState);
     if(!ended&&!terminal&&!viewState)updateTimer=setTimeout(()=>update(false),6*3600000);
   }
 }
 function auto(){if(visible()&&Date.now()-seen>=6*3600000)update(false)}
 action.addEventListener('click',event=>{
   if(!event.isTrusted||running||ended)return;
   if(['switchPending','refresh'].includes(box.dataset.state)){
     failedView='';viewState='';
     action.disabled=true;setNote(label,'正在刷新面板…');
     sync().then(ok=>{
       if(ended||viewState)return;
       action.disabled=false;
       if(!ok)draw({state:'refresh'});else update(false);
     });
     return;
   }
   update(Boolean(next));
 });
 on(document,'visibilitychange',auto);
 watch(new MutationObserver(auto)).observe(document.documentElement,{attributes:true,attributeFilter:['data-strip']});
 sync().then(ok=>{
   if(ended||viewState)return;
   if(resume&&ok&&visibleBuild===boot.version){
     draw({state:'updated',version:visibleBuild});
     seen=Date.now();updateTimer=setTimeout(()=>update(false),6*3600000);
     if(document.scrollingElement)document.scrollingElement.scrollTop=resume.scroll;
     postHeight();
   }else auto();
 });
}
setupUpdatePanel();

}
