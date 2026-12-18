/* =========================================================
   Part 2 · 通用渲染、首页、周期（经期 / 孕期 / 产后）
   ========================================================= */
const NAV_ITEMS = [
  {id:'home', label:'今日', icon:'home'},
  {id:'cycle', label:'周期', icon:'cycle'},
  {id:'diet', label:'饮食', icon:'bowl'},
  {id:'train', label:'塑形', icon:'dumbbell'},
  {id:'care', label:'养护', icon:'leaf'}
];

function renderTopbar(){
  const t = todayStr();
  const d = parseDay(t);
  const el = $('#topbar');
  if(!el) return;
  el.innerHTML = `
    <div class="brand">
      <span class="brand-mark">${brandGlyph(cycleInfo(t))}</span>
      <div>
        <div class="brand-name">她轻计划</div>
        <div class="brand-sub">女性减脂 · 周期养护</div>
      </div>
    </div>
    <div class="topbar-right">
      <span class="top-date">${d.getMonth()+1}月${d.getDate()}日 ${wkLabel(t)}</span>
      <button class="top-icon-btn" type="button" data-act="privacy-cover" aria-label="遮住屏幕内容" title="遮住屏幕内容">${ic('eye')}</button>
      <button class="me-pill${ui.route==='me' ? ' active' : ''}" data-goto="me" aria-label="我的档案与设置">${ic('user')}<span>我的</span></button>
    </div>`;
}
let privacyShieldReady = false;
function ensurePrivacyShield(){
  const el = $('#privacyShield');
  if(!el) return null;
  if(!privacyShieldReady){
    el.innerHTML = `<div class="privacy-card">
      <span class="privacy-shield-ic">${ic('coverEye')}</span>
      <b>已替你遮住内容</b>
      <p>周期、体重和心情都只在这里。确认周围安全后，再继续。</p>
      <button type="button" class="btn primary" id="privacyReveal">点一下继续</button>
    </div>`;
    el.addEventListener('click', e => {
      if(e.target.closest('#privacyReveal') || e.target === el) hidePrivacyShield();
    });
    privacyShieldReady = true;
  }
  return el;
}
function setPrivacyTopIcon(covered){
  const btn = $('[data-act="privacy-cover"]');
  if(btn) btn.innerHTML = ic(covered ? 'coverEye' : 'eye');
}
function showPrivacyShield(){
  const el = ensurePrivacyShield();
  if(!el) return;
  el.hidden = false;
  document.documentElement.classList.add('privacy-covered');
  setPrivacyTopIcon(true);
  try{ const b = $('#privacyReveal', el); if(b) b.focus({preventScroll:true}); }catch(e){}
}
function hidePrivacyShield(){
  const el = $('#privacyShield');
  if(el) el.hidden = true;
  document.documentElement.classList.remove('privacy-covered');
  setPrivacyTopIcon(false);
}
function initPrivacyShield(){
  ensurePrivacyShield();
  // 切到后台 / 切换 App 时立刻遮住；回来仍保持遮罩，点一下才揭开
  document.addEventListener('visibilitychange', () => {
    if(document.visibilityState === 'hidden') showPrivacyShield();
  });
  window.addEventListener('pagehide', showPrivacyShield);
}
function renderNav(){
  const dt = $('#desktopTabs');
  const bn = $('#bottomNav');
  if(dt) dt.innerHTML = NAV_ITEMS.map(n => `<button class="desktop-tab${ui.route===n.id ? ' on' : ''}" data-goto="${n.id}">${ic(n.icon)}<span>${n.label}</span></button>`).join('');
  if(bn) bn.innerHTML = `<div class="bottomnav-inner">${NAV_ITEMS.map(n => `<button class="nav-item${ui.route===n.id ? ' on' : ''}" data-goto="${n.id}" aria-label="${n.label}">${ic(n.icon)}<span>${n.label}</span></button>`).join('')}</div>`;
}
function renderFooter(){
  return `<p class="footer-note">她轻计划 ${APP_VERSION} · 单文件离线运行，所有记录只保存在本机浏览器<br>内容为健康科普与生活参考，不替代医生、营养师或诊断治疗；孕期、哺乳期、慢病或正在服药请先咨询专业人士。</p>`;
}
function pageFooter(){
  return `<div class="note mt20" style="display:flex;gap:10px;align-items:flex-start">
    <span style="color:var(--ok);flex:none;margin-top:1px">${ic('shield')}</span>
    <div><b>隐私小承诺：</b>无账号、无网络请求、无统计脚本。你的周期、体重、饮食与心情只存在这台设备的浏览器里；清除浏览器数据前，记得先到「我的」导出备份。</div>
  </div>`;
}

/* ---------------- 经期预测文案 ---------------- */
function forecastWhenText(p){
  if(!p || !p.windowStart) return '';
  const from = diffDays(p.today, p.windowStart), to = diffDays(p.today, p.windowEnd);
  if(from <= 0 && to >= 0) return '就在这几天';
  if(from > 0) return from === to ? `${from} 天后` : `约 ${from}–${to} 天后`;
  return `约 ${Math.max(0, to)} 天内`;
}
function forecastState(p){
  if(!p) return 'preliminary';
  if(p.postmenopause) return 'postmenopause';
  if(p.paused) return 'paused';
  return p.formal ? 'formal' : 'preliminary';
}
function forecastBadgeText(ci){
  const p = ci.prediction || (ci.mode === 'cycle' ? cyclePrediction() : null);
  if(!p) return '';
  if(p.postmenopause) return '已绝经 · 不预测经期';
  if(p.paused) return '经期预测已暂停 · 只记录，不催促';
  if(!p.windowStart) return '填写上次月经后开始估算';
  const base = `${p.formal ? '下次经期约' : '下次经期初步估算'} ${mdLabel(p.windowStart)}–${mdLabel(p.windowEnd)} · ${forecastWhenText(p)}`;
  return (p.irregular) ? `${base} · 仅供参考` : base;
}
function forecastBadgeHTML(ci){
  const p = ci.prediction || null;
  if(!p) return '';
  return `<span class="badge pred-badge" data-pred-state="${forecastState(p)}" data-pred-formal="${p.formal ? '1' : '0'}" data-pred-window="${p.windowStart || ''}|${p.windowEnd || ''}" data-window-days="${p.windowDays || 0}" data-complete-cycles="${p.completeCycles || 0}">${esc(forecastBadgeText(ci))}</span>`;
}
function cycleForecastHTML(ci){
  const p = ci.prediction;
  if(!p) return '';
  const stateKey = forecastState(p);
  let main = '', detail = '';
  if(p.postmenopause){
    main = '已绝经：不再估算下次经期，也不显示易孕窗口。';
    detail = '你仍然可以按自己的节奏记录睡眠、情绪、体重和养护；如有明显潮热、失眠或情绪困扰，可以考虑妇科或更年期门诊。';
  } else if(p.paused){
    main = '经期预测已暂停：只记录经量和感受，不估算下次经期，也不显示易孕窗口。';
    detail = '周期很不规律、正在治疗或暂时不想被预测打扰时，这样更轻松。想恢复时，到「周期设置」取消暂停即可。';
  } else if(!p.windowStart){
    main = '还没有可用的经期开始日。';
    detail = '在「周期设置」填入上次月经开始日，就能看到初步估算。';
  } else {
    main = `下次经期预计在 <b>${mdLabel(p.windowStart)} – ${mdLabel(p.windowEnd)}</b>（${p.windowDays} 天窗口），${forecastWhenText(p)}。`;
    if(p.formal){
      detail = `按近 ${p.completeCycles} 个完整周期的中位数估算：周期约 ${p.cycleDays} 天` + (p.sd != null ? `，最近 6 次标准差约 ${r1(p.sd)} 天` : '') + `；不是承诺日期。`;
    } else {
      detail = `目前完整记录 ${p.completeCycles} 个周期，不到 3 个，先用你填的 ${p.manualDays} 天做初步估算；记满 3 个周期后会改用你的个人中位数。`;
    }
    if(p.postmenopause) detail = '';
    else if(p.perimenopause) detail += ' 围绝经期周期波动较大，预测仅作参考。';
    else if(p.irregular) detail += ' 你已标记周期不太规律，预测只作参考。';
  }
  return `<div class="cycle-forecast" id="cycleForecast" data-pred-state="${stateKey}" data-pred-formal="${p.formal ? '1' : '0'}" data-window-days="${p.windowDays || 0}" data-complete-cycles="${p.completeCycles || 0}" data-window="${p.windowStart || ''}|${p.windowEnd || ''}">
    <div class="cf-head">${ic('calendar', 'sm')}<b>经期预测</b><span class="badge ${p.formal && !p.paused ? 'sage' : 'gold'}">${p.postmenopause ? '已绝经' : p.paused ? '已暂停' : p.formal ? '个人中位数' : '初步估算'}</span></div>
    <p class="cf-main">${main}</p>
    <p class="cf-detail">${esc(detail)}</p>
  </div>`;
}

/* ---------------- 通用小组件 ---------------- */
function insightRow(icon, title, text, chi){
  return `<div class="insight"${chi ? ` style="--phase-soft:${chi.soft};--phase-strong:${chi.strong}"` : ''}>
    <span class="ic">${ic(icon)}</span>
    <div><h4>${esc(title)}</h4><p>${esc(text)}</p></div>
  </div>`;
}
function statBox(k, v, n, unit){
  return `<div class="stat"><div class="k">${esc(k)}</div><div class="v">${esc(v)}${unit ? `<small>${esc(unit)}</small>` : ''}</div>${n ? `<div class="n">${esc(n)}</div>` : ''}</div>`;
}
function progressBar(pct, label, right, cls){
  const w = clamp(Math.round(pct), 0, 100);
  return `<div class="bar-row"><span>${esc(label)}</span><span>${esc(right)}</span></div><div class="bar${cls ? ' '+cls : ''}"><i style="width:${w}%"></i></div>`;
}
function phaseStyle(meta){
  return `style="--phase-color:${meta.color};--phase-soft:${meta.soft};--phase-strong:${meta.strong}"`;
}

/* 通用补记日期条：只允许今天及以前 */
function recordDateBarHTML(opts){
  opts = opts || {};
  const today = todayStr();
  const date = normalizeRecordDate(opts.date || today);
  const yest = addDays(today, -1);
  const label = opts.title || '记录日期';
  const desc = opts.desc || '默认今天，也可以切换到之前任意一天补记。';
  return `<div class="date-bar">
    <div class="date-bar-top">
      <div class="date-bar-label">${ic('calendar', 'sm')}<b>${esc(label)}</b><span>${esc(desc)}</span></div>
      <label class="date-field" for="${esc(opts.inputId || 'recordDateInput')}">
        <span class="tiny muted">选择日期</span>
        <input id="${esc(opts.inputId || 'recordDateInput')}" class="input" type="date" value="${date}" max="${today}" data-change="${esc(opts.changeAct || 'record-date')}" aria-label="选择记录日期">
      </label>
    </div>
    <div class="chips date-quick">
      <button type="button" class="chip sm${date===today?' on':''}" data-act="${esc(opts.setAct || 'set-record-date')}" data-v="${today}">今天</button>
      <button type="button" class="chip sm${date===yest?' on':''}" data-act="${esc(opts.setAct || 'set-record-date')}" data-v="${yest}">昨天</button>
      ${date!==today && date!==yest ? `<span class="chip sm on" aria-current="true">${mdLabel(date)} · ${wkLabel(date)}</span>` : ''}
    </div>
  </div>`;
}

/* ---------------- 首页 ---------------- */
const MOODS = [
  {v:'平静', e:'😌'}, {v:'开心', e:'😊'}, {v:'敏感', e:'🥺'}, {v:'烦躁', e:'😤'}, {v:'疲惫', e:'😴'}, {v:'低落', e:'🌧️'}
];
const ENERGY_LABELS = ['','很低','偏低','一般','不错','很足'];
function checkinWarmText(ck){
  if(!ck) return '';
  if(ck.mood === '低落') return '今天心情不好，不用急着振作。先做一件让自己舒服一点的小事；想找人说说，就去说说。';
  if(ck.mood === '疲惫') return '辛苦了。今晚别再给自己加任务，喝口热的、早点休息，剩下的事明天再说。';
  if(ck.mood === '敏感' || ck.mood === '烦躁') return '情绪起伏不是你的错，激素和疲劳都会放大感受。先慢慢呼吸几口，不急着把一切处理好。';
  if(ck.energy != null && ck.energy <= 2) return '今天电量不高，就别硬撑了。能完成最小的一件就很好了，其他可以留到明天。';
  if(ck.sleep != null && ck.sleep < 6) return '昨晚没睡够，今天把节奏放慢一点。今晚早一点放下手机，慢慢补回来。';
  return '';
}
function updateCheckinWarm(){
  const box = $('#checkinWarm'); if(!box) return;
  if(activeCheckinDate() !== todayStr()){ box.hidden = true; return; }
  const txt = checkinWarmText(state.checkins[todayStr()] || {});
  const sp = box.querySelector('span');
  if(sp) sp.textContent = txt;
  box.hidden = !txt;
}

function todayTodos(){
  const t = todayStr();
  const ci = cycleInfo(t), plan = calcPlan(t), meta = ci.phaseInfo;
  const ck = todayCheckin(), water = state.water[t] || 0, diet = dayDietSummary(t);
  const todos = [];
  if(ci.mode === 'pregnant'){
    todos.push({t:'今天记得叶酸 400 μg', s:'从备孕前 3 个月到孕早期；是否继续整个孕期遵医嘱', goto:'cycle'});
    if(!diet.n) todos.push({t:'吃够蛋白和奶，不设减脂缺口', s:'孕中晚期每天奶 300–500ml、鱼禽蛋瘦肉适量', goto:'diet'});
    todos.push({t:ci.valid ? `${ci.stage} · 今天散步 20–30 分钟` : '填写末次月经，查看孕周提醒', s:'无运动禁忌证时，每周至少 5 天、每次 30 分钟中等强度活动', goto:ci.valid ? 'cycle' : 'cycle'});
    if(water < 1000) todos.push({t:'补水：孕期建议约 1700ml', s:'少量多次喝温水，尿色淡黄更理想', act:'water-add', quick:true});
    return todos.slice(0,3);
  }
  if(ci.mode === 'postpartum'){
    todos.push({t:'产后先恢复：不急着节食减重', s:'三餐均衡 + 优质蛋白，奶 300–500ml，少喝多油浓汤', goto:'cycle'});
    todos.push({t:'循序渐进动一动', s:'产后 6–8 周经医生评估后，从散步 15 分钟开始', goto:'train'});
    if(water < 1200) todos.push({t:'哺乳期补水：建议约 2100ml', s:'每次喂奶前后都喝一杯温水', act:'water-add', quick:true});
    return todos.slice(0,3);
  }
  if(ci.phase === 'menstrual'){
    todos.push({t:`经期第 ${ci.day} 天：先照顾自己`, s:'热敷小腹 15 分钟，今天加一份补铁食物；累了就休息', goto:'care'});
  }
  if(!diet.n){
    todos.push({t:'吃一顿有蛋白的正餐', s:`今日约 ${r0(plan.effectiveTarget)} kcal · 蛋白 ${r0(plan.protG)}g；先菜和蛋白，再主食`, goto:'diet'});
  } else if(diet.pro < plan.protG * 0.6){
    todos.push({t:`蛋白还差 ${Math.max(0, r0(plan.protG - diet.pro))} g`, s:'加个鸡蛋、无糖酸奶、豆腐或 100g 鱼虾，饱腹更久', goto:'diet'});
  }
  if(water < 800){
    todos.push({t:`喝够水：还差约 ${Math.max(0, waterTarget(ci) - water)} ml`, s:'现在先喝一杯温水 250ml，别等口渴', act:'water-add', quick:true});
  }
  if(ci.phase === 'luteal'){
    todos.push({t:'黄体期：允许 +120 kcal 弹性', s:'食欲上来很正常：先蛋白+蔬菜，再吃主食，别责怪自己', goto:'diet'});
  }
  const doneToday = state.trainLogs.some(x => x.date === t);
  if(!doneToday && todos.length < 3){
    const moved = ci.phase === 'menstrual' ? '散步或舒缓拉伸 15 分钟'
      : (ci.phase === 'follicular' || ci.phase === 'ovulation') ? '力量 A / B 约 22 分钟'
      : '快走 30 分钟，或力量减组版';
    todos.push({t:`今天动一动：${moved}`, s:'先做 30 秒「今天要不要练」自测，不舒服就休息', goto:'train'});
  }
  if(todos.length < 3) todos.push({t:'今晚 23:00 前放下手机', s:'睡够 7–8 小时，是减脂、情绪和激素的底层设置', goto:'care'});
  if(todos.length < 3) todos.push({t:'记录今天的状态', s:'精力/情绪/睡眠 10 秒打卡，周期会越来越懂你', act:'scroll-checkin'});
  return todos.slice(0,3);
}

function weekTrainCount(){
  const t = todayStr(); const d = parseDay(t); const wd = (d.getDay() + 6) % 7; // 0=Mon
  const mon = addDays(t, -wd), sun = addDays(t, 6 - wd);
  return state.trainLogs.filter(x => x.date >= mon && x.date <= sun).length;
}

function pregDueLine(dueDate){
  const raw = diffDays(todayStr(), dueDate);
  if(raw > 0) return `预产期约 ${dueDate}，还有 ${raw} 天`;
  if(raw === 0) return `今天就是预产期 ${dueDate}，宝宝可能随时发动`;
  return `预产期约 ${dueDate}，宝宝已经多等了 ${-raw} 天，随时可能发动`;
}

function postpartumBridgeHTML(ci){
  if(!ci || !ci.valid || ci.mode !== 'pregnant' || ci.week < 37) return '';
  return `<button type="button" class="birth-bridge" data-act="enter-postpartum">
    <span class="birth-bridge-ic">${ic('heart', 'sm')}</span>
    <span class="birth-bridge-copy"><b>宝宝已经出生了吗？</b><span>足月后宝宝随时可能发动。如果已经<span class="nowrap">出生</span>，点这里进入产后哺乳阶段，慢慢来就好。</span></span>
    <span class="birth-bridge-go">进入产后 ${ic('chevR', 'sm')}</span>
  </button>`;
}

function pageHome(){
  const t = todayStr();
  const ci = cycleInfo(t), plan = calcPlan(t), meta = ci.phaseInfo;
  const water = state.water[t] || 0, wt = waterTarget(ci), ck = todayCheckin(), diet = dayDietSummary(t);
  let hero = '';
  if(ci.mode === 'cycle' && ci.postmenopause){
    hero = `<section class="hero" ${phaseStyle(meta)}>
      <div class="hero-inner">
        <span class="hero-kicker">${ic('moon')} 绝经后模式 · 今日 · ${wkLabel(t)}</span>
        <h1 class="hero-title">今天也好好<em>照顾自己</em></h1>
        <p class="hero-desc">${esc(meta.tagline)}</p>
        <div class="hero-meta">
          <span class="phase-pill">${esc(meta.trainTag)}</span>
          <span class="badge">${esc(meta.nutritionTag)}</span>
          <span class="badge">不预测经期</span>
        </div>
        <div class="hero-actions">
          <button class="btn primary" data-goto="care">${ic('leaf')} 去养护清单</button>
          <button class="btn" data-act="scroll-checkin">${ic('heart')} 记录今天状态</button>
          <button class="btn ghost" data-act="open-cycle-settings">${ic('sliders')} 周期与阶段设置</button>
        </div>
      </div>
    </section>`;
  } else if(ci.mode === 'cycle'){
    const pct = ci.valid ? ci.progress : 20;
    hero = `<section class="hero has-orbit" ${phaseStyle(meta)}>
      <div class="hero-inner">
        <div class="hero-orbit"><span class="orbit-ring" style="--p:${pct}%"></span><div class="orbit-center"><b>Day ${ci.day}</b><span>周期第 ${ci.day} 天</span></div></div>
        <span class="hero-kicker">${ic('sparkles')} 今日 · ${wkLabel(t)} · 周期第 ${ci.day} 天</span>
        <h1 class="hero-title">今天在<em>${meta.name}</em></h1>
        <p class="hero-desc">${esc(meta.tagline)}</p>
        <div class="hero-meta">
          <span class="phase-pill">${esc(meta.trainTag)}</span>
          <span class="badge">${esc(meta.nutritionTag)}</span>
          ${forecastBadgeHTML(ci)}
          <button type="button" class="badge badge-action" data-act="open-cycle-settings" aria-label="调整周期设置">${ic('sliders', 'sm')} 调周期</button>
        </div>
        <div class="hero-actions">
          ${ci.day <= state.settings.periodLength
            ? `<button class="btn primary" data-act="open-day" data-date="${t}">${ic('drop')} 记录经量与感受</button>`
            : `<button class="btn primary" data-act="period-start">${ic('drop')} 来姨妈了</button>`}
          <button class="btn" data-act="open-day" data-date="${t}">${ic('edit')} 记录今天</button>
          <button class="btn ghost" data-goto="cycle">周期详情 ${ic('chevR', 'sm')}</button>
        </div>
      </div>
    </section>`;
  } else if(ci.mode === 'pregnant'){
    const pct = ci.valid ? ci.progress : 0;
    const pregOverdue = ci.valid && diffDays(t, ci.dueDate) <= 0;
    const pregFullTerm = ci.valid && ci.week >= 37;
    hero = `<section class="hero has-orbit" ${phaseStyle(meta)}>
      <div class="hero-inner">
        <div class="hero-orbit"><span class="orbit-ring" style="--p:${pct}%"></span><div class="orbit-center"><b>${ci.valid ? 'W'+ci.week : '—'}</b><span>${ci.valid ? '孕周' : '待填写'}</span></div></div>
        <span class="hero-kicker">${ic('flower')} 孕期模式 · ${ci.valid ? esc(ci.stage) : '待填写孕周'}</span>
        <h1 class="hero-title">${ci.valid ? `孕 <em>${ci.week} 周 ${ci.wd} 天</em>` : '先填写<em>孕周</em>'}</h1>
        <p class="hero-desc">${ci.valid ? `${pregDueLine(ci.dueDate)}。${pregOverdue ? '你已经很辛苦了，放轻松、按时产检、留意胎动；有情况随时联系产科。' : '孕期不设减脂缺口，吃够、动对、按时产检。'}` : '在周期页填写末次月经或预产期，就能看到孕周、营养与运动提醒。'}</p>
        <div class="hero-meta">
          <span class="badge gold">不设减脂缺口</span>
          <span class="badge">叶酸 400 μg / 天</span>
          <span class="badge">${ci.valid ? esc(P2M[ci.stageKey].kcal) : '能量按孕周调整'}</span>
        </div>
        <div class="hero-actions">
          <button class="btn primary" data-goto="cycle">${ic('flower')} 孕期提醒</button>
          ${ci.valid ? `<button class="btn" data-act="start-workout" data-type="D">${ic('clock')} 30 分钟散步计时</button>` : ''}
          ${pregFullTerm ? '' : `<button type="button" class="link-btn hero-birth-link" data-act="enter-postpartum">宝宝出生了？去产后 ${ic('chevR', 'sm')}</button>`}
        </div>
      </div>
    </section>`;
  } else {
    hero = `<section class="hero" ${phaseStyle(meta)}>
      <div class="hero-inner">
        <span class="hero-kicker">${ic('heart')} 产后哺乳模式 · 给自己多一点时间</span>
        <h1 class="hero-title">你辛苦了，<em>慢慢来就好</em></h1>
        <p class="hero-desc">${esc(meta.tagline)}</p>
        <p class="hero-warm">${ic('heart', 'sm')} ${esc(meta.encourage)}</p>
        <div class="hero-meta"><span class="badge sage">不急着减脂</span><span class="badge">循序渐进活动</span><span class="badge">补铁 · 钙 · 碘</span></div>
        <div class="hero-actions">
          <button class="btn primary" data-goto="cycle">${ic('heart')} 产后恢复要点</button>
          <button class="btn" data-goto="care">${ic('leaf')} 今日养护</button>
        </div>
      </div>
    </section>`;
  }

  const todos = todayTodos();
  const todoHTML = todos.map((td, i) => {
    const attrs = td.act ? `data-act="${td.act}"` : `data-goto="${td.goto || 'home'}"`;
    return `<button class="todo" ${attrs}>
      <span class="idx">${i+1}</span>
      <span class="grow"><span class="t">${esc(td.t)}</span><span class="s">${esc(td.s)}</span></span>
      <span class="arr">${ic(td.quick ? 'plus' : 'chevR', 'sm')}</span>
    </button>`;
  }).join('');

  const ckDate = normalizeRecordDate(ui.checkinDate || t);
  const ckIsToday = ckDate === t;
  const ckYesterday = addDays(t, -1);
  const ckView = ckIsToday ? ck : (state.checkins[ckDate] || {});
  const ckWater = state.water[ckDate] || 0;
  const ckPct = clamp(Math.round(ckWater / wt * 100), 0, 100);
  const ckWarm = ckIsToday ? checkinWarmText(ckView) : '';
  const checkinHTML = `<section class="card" id="checkinCard">
    <div class="card-title">${ic('heart')} ${ckIsToday ? '今日状态' : `${mdLabel(ckDate)} 状态`} <span class="badge">仅存本机</span></div>
    <p class="card-desc">${ckIsToday ? '10 秒打卡，帮你看见周期里的规律。' : `正在补记 ${mdLabel(ckDate)} · ${wkLabel(ckDate)} 的状态；可以补精力、心情、睡眠和饮水。`}</p>
    <div class="date-mini">
      <div class="chips">
        <button class="chip sm${ckDate===t?' on':''}" data-act="set-checkin-date" data-v="${t}">今天</button>
        <button class="chip sm${ckDate===ckYesterday?' on':''}" data-act="set-checkin-date" data-v="${ckYesterday}">昨天</button>
        ${ckDate!==t && ckDate!==ckYesterday ? `<span class="chip sm on" aria-current="true">${mdLabel(ckDate)}</span>` : ''}
      </div>
      <label class="date-field" for="checkinDateInput">
        <span class="tiny muted">选择日期</span>
        <input id="checkinDateInput" class="input" type="date" value="${ckDate}" max="${t}" data-change="checkin-date" aria-label="选择状态记录日期">
      </label>
    </div>
    <div class="field mt12">
      <span class="lab">${ckIsToday ? '现在精力如何？' : '当天精力如何？'}</span>
      <div class="chips">
        ${[1,2,3,4,5].map(n => `<button class="chip sm${ckView.energy===n?' on':''}" data-act="set-energy" data-v="${n}" aria-label="精力 ${n} 分">${n} · ${ENERGY_LABELS[n]}</button>`).join('')}
      </div>
    </div>
    <div class="field mt10">
      <span class="lab">${ckIsToday ? '此刻心情' : '当天心情'}</span>
      <div class="chips">
        ${MOODS.map(m => `<button class="chip sm${ckView.mood===m.v?' on':''}" data-act="set-mood" data-v="${m.v}">${m.e} ${m.v}</button>`).join('')}
      </div>
    </div>
    <div id="checkinWarm" class="checkin-warm"${ckWarm ? '' : ' hidden'}>${ic('heart', 'sm')}<span>${esc(ckWarm)}</span></div>
    <div class="row mt12 wrap" style="align-items:flex-end;gap:12px">
      <div class="field" style="flex:1 1 130px;min-width:120px">
        <label for="ciSleep">${ckIsToday ? '昨晚睡了几小时' : '前一晚睡了几小时'}</label>
        <input id="ciSleep" class="input" type="number" inputmode="decimal" min="0" max="14" step="0.5" placeholder="如 7.5" value="${ckView.sleep!=null ? esc(ckView.sleep) : ''}" data-change="checkin-sleep">
      </div>
      <div class="field" style="flex:1.2 1 160px;min-width:140px">
        <span class="lab">${ckIsToday ? '今日饮水' : '当日饮水'} <span data-water-text data-water-date="${ckDate}">${ckWater} / ${wt} ml</span></span>
        <div class="bar" style="margin-top:8px"><i data-water-fill data-water-date="${ckDate}" style="width:${ckPct}%"></i></div>
      </div>
    </div>
    <div class="row mt12 between">
      <button class="btn soft sm" data-act="water-add" data-ml="250" data-date="${ckDate}">${ic('drop', 'sm')} +250ml</button>
      <button class="btn ghost sm" data-act="water-add" data-ml="500" data-date="${ckDate}">+500ml</button>
    </div>
  </section>`;

  const kcalPct = clamp(Math.round(diet.kcal / plan.effectiveTarget * 100), 0, 100);
  const proPct = clamp(Math.round(diet.pro / plan.protG * 100), 0, 100);
  const dietHTML = `<section class="card">
    <div class="card-title">${ic('bowl')} 今日饮食
      <button class="link-btn" data-goto="diet" data-tab="plan" style="margin-left:auto">看方案 ${ic('chevR', 'sm')}</button>
    </div>
    <div class="row top mt12" style="gap:14px">
      <div class="progress-ring" style="--p:${kcalPct}"><div><b>${r0(diet.kcal)}</b><span>/ ${r0(plan.effectiveTarget)} kcal</span></div></div>
      <div style="flex:1;min-width:0">
        ${progressBar(kcalPct, `热量 · 目标 ${r0(plan.effectiveTarget)} kcal`, `已记 ${r0(diet.kcal)} kcal`)}
        <div class="mt10">${progressBar(proPct, `蛋白 · 目标 ${r0(plan.protG)} g`, `已记 ${r0(diet.pro)} g`, 'sage')}</div>
      </div>
    </div>
    <p class="small muted mt10">${plan.modeNote ? esc(plan.modeNote) : `每日记录是了解自己的工具，不是考试；吃多一顿不会破坏计划。`}</p>
    <div class="row mt12 wrap">
      <button class="btn soft sm" data-goto="diet" data-tab="log">${ic('plus', 'sm')} 记一顿</button>
      <button class="btn ghost sm" data-goto="diet" data-tab="log">${ic('edit', 'sm')} 看看吃了什么</button>
    </div>
  </section>`;

  const wc = weekTrainCount();
  const wd = new Date().getDay();
  const todayPlan = WEEK_PLAN.find(x => x.wd === wd) || {name:'休息', kind:'rest'};
  const trainHTML = `<section class="card">
    <div class="card-title">${ic('dumbbell')} 本周塑形
      <button class="link-btn" data-goto="train" style="margin-left:auto">去训练 ${ic('chevR', 'sm')}</button>
    </div>
    <div class="stats mt12" style="grid-template-columns:repeat(2,minmax(0,1fr))">
      ${statBox('本周完成', String(wc), '建议每周 3 次，不追求天天练', '次')}
      ${statBox('今天建议', ci.mode === 'pregnant' ? '先问医生' : ci.mode === 'postpartum' ? '散步恢复' : meta.trainTag, '按状态调整，不舒服就休息')}
    </div>
    <p class="small muted mt10">${ci.mode === 'cycle' ? `周计划今天：${todayPlan.name}。${meta.trainAdvice}` : meta.trainAdvice}</p>
  </section>`;

  const privacyHTML = `<section class="card soft">
    <div class="row between wrap">
      <div class="card-title">${ic('shield')} 为什么可以放心记？</div>
      <span class="privacy-seal">${ic('lock', 'sm')} 本地离线</span>
    </div>
    <p class="card-desc">不需要注册，不连服务器，不收集设备信息。周期、体重、饮食和情绪记录都只保存在当前浏览器；想换设备时用「我的 → 导出备份」即可。</p>
  </section>`;

  return `<div class="page">
    <div class="home-layout">
      <div class="hero-card">${hero}${ci.mode === 'pregnant' ? postpartumBridgeHTML(ci) : ''}</div>
      <div class="home-col">
        <section class="card">
          <div class="card-title">${ic('sparkles')} 今天只做 3 件事</div>
          <p class="card-desc">不用一次改完所有习惯，今天先把这三件做好。</p>
          <div class="list mt12">${todoHTML}</div>
        </section>
        ${checkinHTML}
      </div>
      <div class="home-col">
        ${dietHTML}
        ${trainHTML}
        ${privacyHTML}
      </div>
    </div>
    ${pageFooter()}
  </div>`;
}

/* ---------------- 周期页 ---------------- */
function monthLabel(m){ const [y,mo]=m.split('-'); return `${y}年${+mo}月`; }
function shiftMonth(m, delta){
  const [y,mo] = m.split('-').map(Number);
  const d = new Date(y, mo-1+delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth()+1)}`;
}
function buildCalendar(monthStr){
  const [y,m] = monthStr.split('-').map(Number);
  const first = new Date(y, m-1, 1);
  const startWd = (first.getDay() + 6) % 7;
  const start = new Date(y, m-1, 1 - startWd);
  const today = todayStr();
  let cells = '';
  for(let i=0;i<42;i++){
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const ds = fmtDate(d);
    const out = d.getMonth() !== m-1;
    const log = state.logs[ds];
    const flow = log && log.flow ? +log.flow : 0;
    const pred = !flow && dayIsPeriod(ds) && state.settings.mode === 'cycle';
    const fert = dayIsFertile(ds) && !pred && !flow;
    const cls = ['cal-cell'];
    if(out) cls.push('out');
    if(flow >= 1) cls.push('flow' + clamp(flow,1,3));
    else if(pred) cls.push('pred');
    if(fert) cls.push('fertile');
    if(ds === today) cls.push('today');
    const marks = [];
    if(log && (flow > 1 || (log.symptoms && log.symptoms.length) || log.note)) marks.push('mk');
    if(log && log.symptoms && log.symptoms.length) marks.push('mk sym');
    cells += `<button class="${cls.join(' ')}" data-act="open-day" data-date="${ds}" aria-label="${mdLabel(ds)}，${out ? '下月' : '本月'}${flow ? '，已记录经量'+flow : pred ? '，预测经期' : ''}">
      <span class="d">${d.getDate()}</span><span class="marks">${marks.map(c => `<i class="${c}"></i>`).join('')}</span>
    </button>`;
  }
  return `<div class="cal-grid">
    ${['一','二','三','四','五','六','日'].map(x => `<div class="cal-wd">${x}</div>`).join('')}
    ${cells}
  </div>`;
}

function cycleGuideHTML(){
  if(!state.isSample) return '';
  return `<button type="button" class="cycle-guide" data-act="open-cycle-settings">
    <span class="guide-ic">${ic('sparkles', 'sm')}</span>
    <span class="guide-copy"><b>现在显示的是示例周期</b><span>填上你的上次月经开始日和周期长度，预测才会贴合你</span></span>
    <span class="guide-go">去设置 ${ic('chevR', 'sm')}</span>
  </button>`;
}

function openCycleSettingsSheet(){
  const st = state.settings;
  const today = todayStr();
  const body = `
    <div class="sheet-body">
      <p class="card-desc">按你的真实节奏填，保存后立刻更新周期日、预测和饮食运动建议。不确定是否正常？<button type="button" class="link-btn" id="cySheetRef">看正常周期参考 ${ic('chevR', 'sm')}</button></p>
      <div class="field mt12">
        <label for="cySheetLast">上次月经开始日</label>
        <div class="cy-date-row">
          <input id="cySheetLast" class="input" type="date" max="${today}" value="${st.lastPeriod}">
          <button type="button" class="btn sm" id="cySheetToday">今天</button>
        </div>
        <span class="hint">从这次月经来潮第一天算起；之后点「来姨妈了」会自动更新。</span>
      </div>
      <div class="form-grid mt12">
        <div class="field">
          <label for="cySheetLen">周期长度</label>
          <div class="stepper">
            <button type="button" class="step-btn" data-target="cySheetLen" data-step="-1" aria-label="周期长度减 1 天">${ic('minus', 'sm')}</button>
            <input id="cySheetLen" class="step-input" type="number" inputmode="numeric" min="21" max="60" value="${st.cycleLength}">
            <span class="step-unit">天</span>
            <button type="button" class="step-btn" data-target="cySheetLen" data-step="1" aria-label="周期长度加 1 天">${ic('plus', 'sm')}</button>
          </div>
          <span class="hint">多数 24–38 天，偶尔波动也正常</span>
        </div>
        <div class="field">
          <label for="cySheetPeriod">经期天数</label>
          <div class="stepper">
            <button type="button" class="step-btn" data-target="cySheetPeriod" data-step="-1" aria-label="经期天数减 1 天">${ic('minus', 'sm')}</button>
            <input id="cySheetPeriod" class="step-input" type="number" inputmode="numeric" min="2" max="10" value="${st.periodLength}">
            <span class="step-unit">天</span>
            <button type="button" class="step-btn" data-target="cySheetPeriod" data-step="1" aria-label="经期天数加 1 天">${ic('plus', 'sm')}</button>
          </div>
          <span class="hint">多数 3–7 天，2–8 天都常见</span>
        </div>
      </div>
      <div class="field mt12">
        <span class="lab">所处阶段</span>
        <div class="chips" id="cyStageChips" role="group" aria-label="周期阶段">
          ${CYCLE_STAGES.map(x => `<button type="button" class="chip sm cy-stage-chip${(st.cycleStage||'regular')===x.v?' on':''}" data-v="${x.v}">${x.l}</button>`).join('')}
        </div>
        <span class="hint" id="cyStageHint"></span>
      </div>
      <label class="toggle cy-toggle mt12">
        <input type="checkbox" id="cySheetPause" ${st.pausePredict ? 'checked' : ''}>
        <i></i><span>暂停经期预测（只记录，不估算下次经期）</span>
      </label>
      <label class="toggle cy-toggle mt8">
        <input type="checkbox" id="cySheetIrregular" ${st.irregular ? 'checked' : ''}>
        <i></i><span>我的周期不太规律（预测仅供参考）</span>
      </label>
      <div class="note mt12">周期 24–38 天、经期 2–8 天都常见；相邻周期相差一般不超过 7–9 天。预测只作生活参考，不能用于避孕或判断排卵；连续 3 个周期以上紊乱、停经 3 个月以上（排除怀孕）或经量明显变化，请就医。</div>
    </div>
    <div class="sheet-foot">
      <button type="button" class="btn ghost sm" data-act="close-sheet">取消</button>
      <button type="button" class="btn primary sm" id="cySheetSave" style="flex:1">保存周期设置</button>
    </div>`;
  openSheet({title:'周期设置', body, onMount(sheet){
    const dateEl = $('#cySheetLast', sheet), lenEl = $('#cySheetLen', sheet), perEl = $('#cySheetPeriod', sheet), irrEl = $('#cySheetIrregular', sheet), pauseEl = $('#cySheetPause', sheet), stageHint = $('#cyStageHint', sheet);
    let stage = st.cycleStage || 'regular';
    const stageHints = {
      regular:'按你的记录估算下次经期；完整记录满 3 个周期后，会改用你的个人中位数。',
      perimenopause:'围绝经期周期波动较大，预测只作参考；可以随时勾选暂停预测。',
      postmenopause:'不再预测经期，也不显示易孕窗口；周期页会切换为绝经后养护提醒。'
    };
    function syncStageUI(){
      $$('.cy-stage-chip', sheet).forEach(b => b.classList.toggle('on', b.dataset.v === stage));
      if(stage === 'postmenopause'){ pauseEl.checked = true; pauseEl.disabled = true; }
      else pauseEl.disabled = false;
      stageHint.textContent = stageHints[stage] || '';
    }
    $$('.cy-stage-chip', sheet).forEach(b => b.addEventListener('click', () => {
      const prev = stage;
      stage = b.dataset.v;
      if(stage === 'postmenopause') pauseEl.checked = true;
      else if(prev === 'postmenopause') pauseEl.checked = false;
      syncStageUI();
    }));
    syncStageUI();
    $$('.step-btn', sheet).forEach(btn => btn.addEventListener('click', () => {
      const inp = $('#' + btn.dataset.target, sheet);
      if(!inp) return;
      inp.value = clamp(Math.round(safeNum(inp.value, +inp.min)) + (+btn.dataset.step), +inp.min, +inp.max);
    }));
    $$('.step-input', sheet).forEach(inp => inp.addEventListener('blur', () => {
      inp.value = clamp(Math.round(safeNum(inp.value, +inp.min)), +inp.min, +inp.max);
    }));
    $('#cySheetToday', sheet).addEventListener('click', () => { dateEl.value = today; });
    $('#cySheetRef', sheet).addEventListener('click', () => {
      closeSheet();
      setTimeout(() => {
        const el = $('#normalCycle');
        if(!el) return;
        el.scrollIntoView({behavior:'smooth', block:'start'});
        el.classList.add('flash');
        setTimeout(() => el.classList.remove('flash'), 1500);
      }, 80);
    });
    $('#cySheetSave', sheet).addEventListener('click', () => {
      const d = dateEl.value;
      if(!parseDay(d)){ toast('请选择上次月经开始日期'); dateEl.focus(); return; }
      if(d > today){ toast('上次月经开始日不能晚于今天'); dateEl.focus(); return; }
      st.lastPeriod = d;
      st.cycleLength = clamp(Math.round(safeNum(lenEl.value, st.cycleLength)), 21, 60);
      st.periodLength = clamp(Math.round(safeNum(perEl.value, st.periodLength)), 2, 10);
      st.irregular = !!irrEl.checked;
      st.cycleStage = stage;
      st.pausePredict = stage === 'postmenopause' ? true : !!pauseEl.checked;
      state.isSample = false;
      save();
      closeSheet();
      toast('已保存周期设置，预测已更新');
      renderPage(true);
    });
  }});
}

function openPregSettingsSheet(){
  const p = state.profile;
  const ci = cycleInfo();
  const lmpVal = state.settings.lmp || '';
  const dueVal = ci.valid ? ci.dueDate : '';
  const pregFullTerm = ci.valid && ci.week >= 37;
  const body = `
    <div class="sheet-body">
      <p class="card-desc">填末次月经或预产期任意一项，修改后自动保存并更新孕周。预产期按末次月经 + 280 天估算，实际以产科医生校正为准。</p>
      <div class="form-grid mt12">
        <div class="field"><label for="pregLmp">末次月经第一天</label><input id="pregLmp" class="input" type="date" value="${lmpVal}" data-change="preg-lmp"></div>
        <div class="field"><label for="pregDue">预产期（可替代）</label><input id="pregDue" class="input" type="date" value="${dueVal}" data-change="preg-due"></div>
        <div class="field span2"><label for="preWeight">孕前体重（kg，可选）</label><input id="preWeight" class="input" type="number" inputmode="decimal" step="0.1" placeholder="用于算增重范围" value="${p.prePregWeight || ''}" data-input="profile" data-k="prePregWeight"></div>
      </div>
      <p class="source">如月经不规律或已做过早孕超声，请以产科医生根据超声校正的孕周为准。</p>
      <div class="preg-birth-line${pregFullTerm ? ' hide' : ''}"><span>宝宝已经出生了？</span><button type="button" class="link-btn" data-act="enter-postpartum">进入产后哺乳阶段 ${ic('chevR', 'sm')}</button></div>
    </div>
    <div class="sheet-foot">
      <button type="button" class="btn primary" data-act="close-sheet" style="flex:1">完成</button>
    </div>`;
  openSheet({title:'孕周设置', body, onMount(sheet){
    const lmpEl = $('#pregLmp', sheet), dueEl = $('#pregDue', sheet);
    const syncBirthLine = cur => {
      const line = $('.preg-birth-line', sheet);
      if(line) line.classList.toggle('hide', !cur.valid || cur.week >= 37);
    };
    if(lmpEl && dueEl){
      lmpEl.addEventListener('change', () => {
        if(!parseDay(lmpEl.value)) return;
        setTimeout(() => {
          const cur = cycleInfo();
          if(cur.valid) dueEl.value = cur.dueDate;
          syncBirthLine(cur);
        }, 0);
      });
      dueEl.addEventListener('change', () => {
        if(!parseDay(dueEl.value)) return;
        setTimeout(() => {
          const cur = cycleInfo();
          lmpEl.value = state.settings.lmp || '';
          syncBirthLine(cur);
        }, 0);
      });
    }
  }, onClose(){ renderPage(true); }});
}

function recentLogsCard(){
  const keys = Object.keys(state.logs).sort().reverse().slice(0, 6);
  if(!keys.length){
    return `<section class="card"><div class="card-title">${ic('edit')} 最近记录</div><div class="empty mt12"><b>暂无经期记录</b>没有记录不代表身体有问题；想记时，点日历里的任意一天记下经量、痛经和心情。</div></section>`;
  }
  const flowText = ['无','少','中','多'];
  const items = keys.map(k => {
    const l = state.logs[k] || {};
    const bits = [];
    if(l.flow) bits.push('经量 ' + flowText[clamp(+l.flow,0,3)]);
    if(l.pain) bits.push('痛感 ' + l.pain + '/4');
    if(l.symptoms && l.symptoms.length) bits.push(l.symptoms.slice(0,2).join('、'));
    if(l.mood) bits.push(l.mood);
    if(l.sleep) bits.push('睡 ' + l.sleep + 'h');
    return `<button class="list-item" data-act="open-day" data-date="${k}" style="text-align:left">
      <span class="grow"><span class="name">${mdLabel(k)} · ${wkLabel(k)}</span><span class="meta">${esc(bits.join(' · ') || '有记录')}${l.note ? ' · ' + esc(l.note.slice(0,16)) : ''}</span></span>
      <span class="right">${ic('chevR', 'sm')}</span>
    </button>`;
  }).join('');
  return `<section class="card"><div class="card-title">${ic('edit')} 最近记录 <span class="badge" style="margin-left:auto">${keys.length} 条</span></div><div class="list mt12">${items}</div></section>`;
}

function normalCycleCard(ci){
  const st = state.settings;
  const pred = (ci && ci.prediction) || cyclePrediction();
  const formal = !!pred.formal;
  const len = formal ? pred.cycleDays : (+st.cycleLength || 28);
  const plen = +st.periodLength || 5;
  const lenOk = len >= 24 && len <= 38;
  const plenOk = plen >= 2 && plen <= 8;
  const hasVariation = pred.variation != null;
  const varOk = !hasVariation || pred.variation <= 9;
  const inRange = lenOk && plenOk && varOk;
  const lenNote = len < 24 ? '短于 24 天，先记录观察' : len > 38 ? '长于 38 天，先记录并留意' : '在 24–38 天常见范围';
  const plenNote = plen < 2 ? '短于 2 天，先记录观察' : plen > 8 ? '超过 8 天，建议妇科评估' : '在 2–8 天常见范围';
  const markedIrregular = !!st.irregular || st.cycleStage === 'perimenopause';
  const badge = markedIrregular
    ? `<span class="badge gold">${st.cycleStage === 'perimenopause' && !st.irregular ? '围绝经期 · 波动较大' : '已标记“不太规律”'}</span>`
    : inRange ? '<span class="badge sage">在常见范围</span>' : '<span class="badge gold">有一项偏离常见范围</span>';
  const lenSource = formal ? `按近 ${pred.completeCycles} 个完整周期的中位数估算` : `当前填写值；完整记录 3 个周期后改用个人中位数`;
  const varText = hasVariation
    ? `<div class="norm-me-row"><span>周期波动</span><b>${pred.variation} 天</b><em class="${varOk ? '' : 'warn'}">${varOk ? '在 ≤9 天常见范围' : '超过 9 天，先记录观察'}</em></div>`
    : `<div class="norm-me-row"><span>周期波动</span><b>待记录</b><em>完整记录 2 个周期后显示</em></div>`;
  return `<section class="card norm-card" id="normalCycle">
    <div class="card-title">${ic('cycle')} 正常周期长什么样</div>
    <p class="card-desc">从月经第 1 天算到下次月经来之前：平均约 28–29 天，但不是人人 28 天，也不是每个月必须同一天。</p>
    <div class="norm-grid">
      <div class="norm-cell"><span class="norm-k">周期长度</span><b>24–38<small>天</small></b><span class="norm-s">平均约 28–29 天；比“刚好 28 天”更重要的是长期稳定</span></div>
      <div class="norm-cell"><span class="norm-k">经期时长</span><b>2–8<small>天</small></b><span class="norm-s">多数 3–7 天，前 1–2 天量偏多很常见</span></div>
      <div class="norm-cell"><span class="norm-k">一次经量</span><b>5–80<small>ml</small></b><span class="norm-s">不用精确称量，和以往比明显变多/变少更要紧</span></div>
      <div class="norm-cell"><span class="norm-k">周期规律</span><b>≤9<small>天</small></b><span class="norm-s">相邻周期相差 7–9 天以内多属常见，偶尔波动也正常</span></div>
    </div>
    <div class="norm-me${inRange && !markedIrregular ? '' : ' warn'}">
      <div class="norm-me-head"><span>${ic('user', 'sm')} 对照我的周期</span>${badge}</div>
      <div class="norm-me-row"><span>周期长度</span><b>${len} 天</b><em class="${lenOk ? '' : 'warn'}">${lenNote}${formal ? '（个人中位数）' : ''}</em></div>
      <div class="norm-me-row"><span>经期时长</span><b>${plen} 天</b><em class="${plenOk ? '' : 'warn'}">${plenNote}</em></div>
      ${varText}
      <p class="tiny muted" style="margin:8px 0 0">${lenSource}${hasVariation ? `；近 ${pred.recentCycleLengths.length} 次记录中位数为 ${pred.cycleDays} 天` : ''}。参考卡片不用于诊断。</p>
      ${markedIrregular ? `<p class="norm-warn">你已标记“周期不太规律”：建议连续记录 3 个周期以上；如果伴随经量、痛经明显变化，或周期长期短于 24 天 / 长于 38 天，建议去妇科评估，不用自己吓自己。</p>` : ''}
    </div>
    <div class="norm-flow">
      <div class="norm-flow-head"><b>正常周期地图</b><span>以 28 天周期、5 天经期为例</span></div>
      <div class="norm-bar" role="img" aria-label="正常 28 天周期示意：第 1 到 5 天经期，第 6 到 13 天卵泡期，约第 14 天排卵，第 15 到 28 天黄体期">
        <i class="seg-period"></i><i class="seg-follicular"></i><i class="seg-ovulation"></i><i class="seg-luteal"></i>
      </div>
      <div class="norm-flow-labels">
        <span><i style="background:var(--phase-period)"></i>经期<b>第 1–5 天</b></span>
        <span><i style="background:var(--phase-follicular)"></i>卵泡期<b>第 6–13 天</b></span>
        <span><i style="background:var(--phase-ovulation)"></i>排卵<b>约第 14 天</b></span>
        <span><i style="background:var(--phase-luteal)"></i>黄体期<b>第 15–28 天</b></span>
      </div>
      <p class="norm-note">排卵发生在下次月经前约 14 天，不是所有人都在第 14 天；黄体期约 12–14 天、比较稳定。周期提前或推迟，多半是排卵前的卵泡期长短在变。</p>
    </div>
    <div class="norm-notes">
      <div class="care-block"><h4>${ic('heart', 'sm')} 这些波动很常见，不用吓自己</h4><p>经前 1–2 周轻微腹胀、乳房胀、食欲或情绪起伏、容易累，经期头 1–2 天轻度痛经、量偏多，都很常见。压力大、熬夜、旅行、生病、突然节食或猛加运动，都可能让一次月经提前或延后；偶尔一次波动，先观察 2–3 个周期。</p></div>
      <div class="care-block"><h4>${ic('alert', 'sm')} 什么时候建议看妇科</h4><p>连续 3 个周期短于 24 天或长于 38 天、周期突然变得很不规律、停经 3 个月以上（排除怀孕）；经期超过 8 天、每 1–2 小时就湿透一片卫生巾、排出大于 2.5 cm 的血块、非经期出血或绝经后出血，或痛经越来越重、影响生活。</p></div>
    </div>
    <p class="source">参考：FIGO 正常月经参数（2018）与我国《异常子宫出血诊断与治疗指南（2022 更新版）》；范围仅作参考，长期稳定、对生活影响小，比“刚好 28 天”更重要，不能替代医生诊断。</p>
  </section>`;
}

function pageCycle(){
  const st = state.settings;
  const ci = cycleInfo();
  const modeSeg = `<div class="seg mode-seg" role="tablist" aria-label="模式切换">
    <button class="${st.mode==='cycle'?'on':''}" data-act="set-mode" data-v="cycle" role="tab" aria-selected="${st.mode==='cycle'}">月经周期</button>
    <button class="${st.mode==='pregnant'?'on':''}" data-act="set-mode" data-v="pregnant" role="tab" aria-selected="${st.mode==='pregnant'}">孕期</button>
    <button class="${st.mode==='postpartum'?'on':''}" data-act="set-mode" data-v="postpartum" role="tab" aria-selected="${st.mode==='postpartum'}">产后哺乳</button>
  </div>`;
  const modeHead = (sub, action='') => `<div class="cycle-head">
      <div class="cycle-head-row">
        <h1 class="page-title">周期与节律</h1>
        ${action}
      </div>
      ${modeSeg}
      <p class="page-sub">${sub}</p>
    </div>`;

  if(st.mode === 'pregnant'){
    return `<div class="page">
      ${modeHead('孕期模式 · 不设减脂缺口，用温柔的方式记录变化', `<button type="button" class="btn soft sm cycle-set-btn" data-act="open-preg-settings">${ic('sliders', 'sm')} 孕周设置</button>`)}
      ${pregnancyView(ci)}
      ${pageFooter()}
    </div>`;
  }
  if(st.mode === 'postpartum'){
    return `<div class="page">
      ${modeHead('产后哺乳模式 · 先顾好自己，再慢慢找回身体节奏')}
      ${postpartumView()}
      ${pageFooter()}
    </div>`;
  }
  if(st.cycleStage === 'postmenopause'){
    return `<div class="page">
      ${modeHead('绝经后 · 不预测经期，把注意力放回睡眠、骨骼和心情', `<button type="button" class="btn soft sm cycle-set-btn" data-act="open-cycle-settings">${ic('sliders', 'sm')} 周期设置</button>`)}
      ${postmenopauseView(ci)}
      ${pageFooter()}
    </div>`;
  }

  const meta = ci.phaseInfo;
  const pred = ci.prediction;
  const cm = ui.calMonth || todayStr().slice(0,7);
  const today = todayStr();
  const cal = `<section class="card calendar-wrap">
    <div class="cal-head">
      <div><div class="cal-month">${monthLabel(cm)}</div><div class="tiny muted">点任意日期记录经量、痛经、情绪</div></div>
      <div class="cal-nav">
        <button data-act="cal-prev" aria-label="上个月">${ic('chevL', 'sm')}</button>
        <button data-act="cal-today" aria-label="回到本月" title="回到本月">${ic('calendar', 'sm')}</button>
        <button data-act="cal-next" aria-label="下个月">${ic('chevR', 'sm')}</button>
      </div>
    </div>
    ${buildCalendar(cm)}
    <div class="cal-legend">
      ${pred.paused ? '' : '<span><i class="lg period"></i>预测经期（估算日）</span>'}
      <span><i class="lg flow"></i>已记录经量</span>
      ${pred.paused ? '' : '<span><i class="lg ov"></i>易孕窗口（估算）</span>'}
      <span><i class="lg today"></i>今天</span>
      <span><i class="dot" style="width:5px;height:5px;background:var(--gold)"></i>有症状/备注</span>
    </div>
    ${cycleForecastHTML(ci)}
    <div class="note mt12">经期、排卵期、黄体期是平均规律，不是必须遵守的“时间表”。${pred.paused ? '预测已暂停期间，日历上只显示你实际记录的经量。' : '预测会随压力、作息和周期长度变化而偏移，不用于避孕。'}</div>
  </section>`;

  const actionCard = `<section class="card tint">
    <div class="card-title">${ic('drop')} 今天感觉怎么样？</div>
    <p class="card-desc">${ci.day <= st.periodLength ? `经期第 ${ci.day} 天。记下经量和痛感，比“应该怎样”更有用。` : `今天是周期第 ${ci.day} 天（${meta.name}）。如果姨妈提前来了，点下面按钮更新即可。`}</p>
    <div class="row mt12 wrap">
      <button class="btn primary sm" data-act="period-start">${ic('drop', 'sm')} ${ci.day <= st.periodLength ? '更新这次经期开始为今天' : '来姨妈了'}</button>
      <button class="btn sm" data-act="open-day" data-date="${today}">${ic('edit', 'sm')} 记录今天</button>
    </div>
  </section>`;

  const careMini = `<section class="card">
    <div class="card-title">${ic('leaf')} 经期温柔养护</div>
    <div class="care-tab-body mt10">
      <div class="care-block"><h4>${ic('heart', 'sm')} 热敷 + 睡够</h4><p>40–45℃ 热水袋敷小腹 15–20 分钟，隔衣物防烫伤；今晚早一点睡。疼痛越来越重或止痛药无效，请就医。</p></div>
      <div class="care-block"><h4>${ic('bowl', 'sm')} 补铁不是喝红糖水</h4><p>红肉、鸭血、少量猪肝 + 维 C 蔬果更实在；少酒、少浓咖啡，冰饮按自己肠胃感受来。</p></div>
    </div>
    <button class="btn soft sm mt10" data-goto="care">去「养护」看完整调理 ${ic('chevR', 'sm')}</button>
  </section>`;

  const insightHTML = `<section class="card" ${phaseStyle(meta)}>
    <div class="row between top wrap">
      <div>
        <span class="badge accent">周期第 ${ci.day} 天</span>
        <h2 class="card-title mt8">${esc(meta.kicker)}</h2>
      </div>
      <span class="phase-pill">${esc(meta.name)} · ${esc(meta.trainTag)}</span>
    </div>
    <div class="phase-insight mt12">
      ${insightRow('heart', '身体在发生什么', meta.body, meta)}
      ${insightRow('bowl', '怎么吃更舒服', meta.eat, meta)}
      ${insightRow('dumbbell', '怎么动', meta.move, meta)}
      ${insightRow('leaf', '怎么养', meta.care, meta)}
    </div>
    <p class="source">内容参考：《中国居民膳食指南（2022）》、国家卫健委《体重管理指导原则（2024 年版）》及女性周期健康科普；个体差异很大，以你的身体感受和医生建议为先。</p>
  </section>`;

  return `<div class="page">
    ${modeHead(pred.paused ? `经期预测已暂停 · 经期约 ${st.periodLength} 天 · 只记录，不催促` : pred.formal ? `个人周期约 ${pred.cycleDays} 天（近 ${pred.completeCycles} 个周期中位数） · 经期约 ${st.periodLength} 天 · 预测仅供参考，不用于避孕` : `周期初步按 ${pred.cycleDays} 天估算（已完整记录 ${pred.completeCycles}/3 个周期） · 经期约 ${st.periodLength} 天 · 不用于避孕`, `<button type="button" class="btn soft sm cycle-set-btn" data-act="open-cycle-settings">${ic('sliders', 'sm')} 周期设置</button>`)}
    <div class="stack">
      ${cycleGuideHTML()}
      <div class="cycle-layout">
        <div class="stack">${cal}${actionCard}${normalCycleCard(ci)}</div>
        <div class="stack">${insightHTML}${careMini}${recentLogsCard()}</div>
      </div>
    </div>
    ${pageFooter()}
  </div>`;
}

function pregnancyView(ci){
  const p = state.profile;
  const rawPre = p.prePregWeight || p.weight;
  const preBmi = rawPre / Math.pow(p.height/100, 2);
  const range = pregWeightRange(preBmi);
  const pm = ci.valid ? P2M[ci.stageKey] : P2M.early;
  const meta = phaseMeta('pregnant');
  const pregOverdue = ci.valid && diffDays(todayStr(), ci.dueDate) < 0;
  const noneCard = !ci.valid ? `<div class="note warn mt12"><b>先补上孕周信息：</b>填写末次月经第一天或预产期（二者填一个即可），页面会自动换算。</div>` : '';
  const hero = `<section class="hero has-orbit" ${phaseStyle(meta)}>
    <div class="hero-inner">
      <div class="hero-orbit"><span class="orbit-ring" style="--p:${ci.valid ? ci.progress : 0}%"></span><div class="orbit-center"><b>${ci.valid ? 'W'+ci.week : '—'}</b><span>${ci.valid ? '孕周' : '待填写'}</span></div></div>
      <span class="hero-kicker">${ic('flower')} 孕期模式 · ${ci.valid ? esc(ci.stage) : '待填写孕周'}</span>
      <h2 class="hero-title">${ci.valid ? `孕 <em>${ci.week} 周 ${ci.wd} 天</em>` : '一起记录<em>孕周</em>'}</h2>
      <p class="hero-desc">${ci.valid ? `${pregDueLine(ci.dueDate)}。${pregOverdue ? '你已经很辛苦了，放轻松、按时产检、留意胎动；有情况随时联系产科。' : pm.tip}` : '孕期不设减脂缺口。填写孕周后，会显示对应的能量、营养与运动提醒。'}</p>
      <div class="hero-meta">
        <span class="badge gold">不设减脂缺口</span>
        <span class="badge">${ci.valid ? esc(pm.l) : ''}</span>
        <span class="badge">${esc(pm.kcal)}</span>
      </div>
      ${noneCard}
    </div>
  </section>`;

  const weightCard = `<section class="card">
    <div class="card-title">${ic('heart')} 孕期体重增长参考</div>
    <p class="card-desc">${esc(range.l)}${p.prePregWeight ? '' : '（未填孕前体重，暂按当前体重估算）'}。单胎孕期总增重参考约 <b>${range.lo}–${range.hi} kg</b>。</p>
    <div class="stats mt12">
      ${statBox('孕前 BMI', preBmi.toFixed(1), '中国成人标准', '')}
      ${statBox('建议总增重', `${range.lo}–${range.hi}`, '单胎 · 以产科医生为准', 'kg')}
      ${statBox('当前阶段', ci.valid ? ci.stage : '待填写', ci.valid ? pm.kcal : '')}
    </div>
    <div class="note mt12">孕早期增重通常不超过 2kg；建议每周固定时间称重并记录。双胎、孕前 BMI 特殊或医生有其他嘱咐时，以产科意见为准。</div>
  </section>`;

  const nutriCard = `<section class="card">
    <div class="card-title">${ic('bowl')} 孕期营养重点</div>
    <div class="care-tab-body mt10">
      ${PREG_NUTRITION.map((x,i) => `<div class="care-block"><h4><span class="badge accent">${i+1}</span> ${esc(x.t)}</h4><p>${esc(x.s)}</p></div>`).join('')}
    </div>
  </section>`;

  const moveCard = `<section class="card">
    <div class="card-title">${ic('dumbbell')} 孕期怎么动</div>
    <p class="card-desc">如果产科医生没有运动禁忌：建议每周至少 5 天、每次 30 分钟中等强度活动，累计 150 分钟/周，可有氧 + 抗阻结合。运动前先做专业评估。</p>
    <div class="care-tab-body mt12">
      <div class="care-block"><h4>${ic('check', 'sm')} 适合大多数孕妈妈</h4><p>快走、游泳、固定式单车、孕妇瑜伽、轻量抗阻；以“微微出汗、能说话不能唱歌”为度，量力而行。</p></div>
      <div class="care-block"><h4>${ic('x', 'sm')} 避免这些</h4><p>身体接触、容易摔倒或撞击腹部的运动，潜水、高海拔、高温瑜伽/热环境运动；孕晚期避免长时间仰卧。</p></div>
      <div class="care-block"><h4>${ic('alert', 'sm')} 立即停止并就医</h4><p>阴道出血、宫缩、胎膜早破/流液、呼吸困难、头晕、头痛、胸痛、小腿肿痛、肌肉无力影响平衡。</p></div>
    </div>
    <div class="row mt12 wrap"><button class="btn soft sm" data-act="start-workout" data-type="D">${ic('clock', 'sm')} 散步 30 分钟计时</button><span class="tiny muted">仅作计时，是否能运动请先问产科医生</span></div>
  </section>`;

  const avoidCard = `<section class="card">
    <div class="card-title">${ic('shield')} 饮食与生活安全清单</div>
    <div class="care-tab-body mt10">
      ${PREG_AVOID.map(x => `<div class="care-block"><p style="margin-top:0">${ic('check', 'sm')} ${esc(x)}</p></div>`).join('')}
    </div>
    <div class="note danger mt12"><b>记住：</b>孕期不需要、也不应该做减脂缺口。任何体重或血糖问题，请交给产科医生或注册营养师制定个体化方案。</div>
  </section>`;

  return `<div class="stack">
      ${hero}
      ${postpartumBridgeHTML(ci)}
      <div class="two-col">
        ${weightCard}
        ${nutriCard}
        ${moveCard}
        ${avoidCard}
        <section class="card soft">
          <div class="card-title">${ic('heart')} 产检与心情</div>
          <div class="care-tab-body mt10">
            <div class="care-block"><h4>按时产检，不自行加药</h4><p>把叶酸、铁、钙、维生素 D 等补充剂清单给产科医生看，避免重复或过量。任何中药、花草茶、减肥/排毒产品先问医生。</p></div>
            <div class="care-block"><h4>情绪起伏不是你的错</h4><p>孕期激素变化会放大情绪。和伴侣、朋友或医生说说；若持续低落、焦虑、失眠明显，请主动寻求专业帮助。</p></div>
            <div class="care-block"><h4>本页只是生活提醒</h4><p>孕周、体重增长和营养建议均为一般科普参考，不能替代产检与个体化医嘱。</p></div>
          </div>
        </section>
      </div>
      ${pageFooter()}
    </div>`;
}

function postpartumView(){
  const meta = phaseMeta('postpartum');
  return `<div class="stack">
    <section class="hero" ${phaseStyle(meta)}>
      <div class="hero-inner">
        <span class="hero-kicker">${ic('heart')} 产后哺乳 · 慢慢来，你做得很好</span>
        <h2 class="hero-title">不用急着<em>恢复原样</em></h2>
        <p class="hero-desc">${esc(meta.tagline)}</p>
        <p class="hero-warm">${ic('heart', 'sm')} ${esc(meta.warm)}</p>
        <div class="hero-meta"><span class="badge sage">不设减脂缺口</span><span class="badge">蛋白 · 钙 · 铁 · 碘</span><span class="badge">循序渐进活动</span></div>
        <div class="hero-actions">
          <button class="btn primary" data-act="start-workout" data-type="D">${ic('clock')} 散步 30 分钟计时</button>
          <button class="btn" data-goto="me">${ic('edit')} 记录体重</button>
          <button class="btn ghost" data-goto="care">养护清单 ${ic('chevR', 'sm')}</button>
        </div>
      </div>
    </section>
    <div class="two-col">
      <section class="card">
        <div class="card-title">${ic('bowl')} 怎么吃：均衡，不暴食也不节食</div>
        <div class="care-tab-body mt10">
          <div class="care-block"><h4>三餐 + 蛋白 + 奶</h4><p>${esc(meta.eat)}</p></div>
          <div class="care-block"><h4>汤不是越浓越下奶</h4><p>多喝水、多喝清汤，但少喝多油浓汤；乳汁分泌更依赖勤吸吮、充分休息和心情放松。</p></div>
          <div class="care-block"><h4>不要用减肥药/代餐硬扛</h4><p>哺乳期需要持续营养供给；如需减重，请在医生或营养师指导下缓慢进行。</p></div>
        </div>
      </section>
      <section class="card">
        <div class="card-title">${ic('dumbbell')} 怎么动：先评估，再进阶</div>
        <div class="care-tab-body mt10">
          <div class="care-block"><h4>从散步开始</h4><p>${esc(meta.move)}</p></div>
          <div class="care-block"><h4>先看盆底和腹直肌</h4><p>漏尿、下坠感、腹痛或腹直肌分离明显时，先做产后康复评估；不要急着卷腹、跳跃和高强度训练。</p></div>
          <div class="care-block"><h4>哺乳期补水</h4><p>每天约 2100ml 水，每餐有清汤；咖啡因适量（宝宝 3 个月内尤其注意），不吸烟、不饮酒。</p></div>
        </div>
      </section>
    </div>
    <section class="card">
      <div class="card-title">${ic('alert')} 这些情况请及时就医</div>
      <div class="care-tab-body mt10">
        ${RED_FLAGS.slice(0,5).map(x => `<div class="care-block"><p style="margin-top:0">${ic('alert', 'sm')} ${esc(x)}</p></div>`).join('')}
        <div class="care-block"><p style="margin-top:0">${ic('alert', 'sm')} 产后：发热、恶露异味/大量出血、伤口红肿渗液、明显漏尿或下坠感、情绪持续低落</p></div>
      </div>
    </section>
    <section class="card soft">
      <div class="card-title">${ic('info')} 何时切换回「月经周期」模式</div>
      <p class="card-desc">产后第一次恢复月经后，可在上方切换回「月经周期」，把那次月经第一天填入即可继续记录。哺乳期月经可能推迟且不规律，期间仍可能排卵，预测不能用于避孕。</p>
    </section>
    ${pageFooter()}
  </div>`;
}

function postmenopauseView(ci){
  const meta = phaseMeta('postmenopause');
  return `<div class="stack">
    <section class="hero" ${phaseStyle(meta)}>
      <div class="hero-inner">
        <span class="hero-kicker">${ic('moon')} 绝经后模式 · 换一种方式照顾自己</span>
        <h2 class="hero-title">把节奏<em>还给自己</em></h2>
        <p class="hero-desc">${esc(meta.tagline)}</p>
        <div class="hero-meta">
          <span class="badge">不预测经期</span>
          <span class="badge">${esc(meta.nutritionTag)}</span>
          <span class="badge">${esc(meta.trainTag)}</span>
        </div>
        <div class="hero-actions">
          <button class="btn primary" data-act="open-cycle-settings">${ic('sliders')} 周期与阶段设置</button>
          <button class="btn" data-goto="care">${ic('leaf')} 养护清单</button>
          <button class="btn ghost" data-goto="train">力量与平衡 ${ic('chevR', 'sm')}</button>
        </div>
      </div>
    </section>
    <div class="two-col">
      <section class="card" ${phaseStyle(meta)}>
        <div class="card-title">${ic('heart')} ${esc(meta.kicker)}</div>
        <div class="phase-insight mt10">
          ${insightRow('heart', '身体正在经历什么', meta.body, meta)}
          ${insightRow('bowl', '怎么吃更舒服', meta.eat, meta)}
          ${insightRow('dumbbell', '怎么动', meta.move, meta)}
          ${insightRow('leaf', '怎么养', meta.care, meta)}
        </div>
      </section>
      <div class="stack">
        <section class="card">
          <div class="card-title">${ic('alert')} 这些情况请及时就医</div>
          <div class="care-tab-body mt10">
            <div class="care-block"><p style="margin-top:0">${ic('alert', 'sm')} 绝经后任何阴道出血、明显异常分泌物或持续下腹痛</p></div>
            <div class="care-block"><p style="margin-top:0">${ic('alert', 'sm')} 潮热盗汗、失眠、情绪低落或焦虑明显影响生活，不用硬扛，可以看妇科或更年期门诊</p></div>
            <div class="care-block"><p style="margin-top:0">${ic('alert', 'sm')} 活动时胸闷胸痛、头晕或骨折风险明显增加时，请及时就医评估</p></div>
          </div>
        </section>
        <section class="card soft">
          <div class="card-title">${ic('info')} 如果症状很轻或你还想记录</div>
          <p class="card-desc">绝经后不需要盯着周期天数。把注意力放在睡眠、蛋白和钙、力量训练和心情上就好；如果以后想重新记录经期或切换到其他阶段，点「周期设置」改回来即可。</p>
        </section>
      </div>
    </div>
  </div>`;
}

/* ---------------- 经期日记录抽屉 ---------------- */
const SYMPTOMS = ['痛经','腰酸','乳房胀痛','腹胀','头痛','乏力','情绪波动','长痘','失眠','食欲增加','恶心','便秘'];
const FLOW_LABELS = ['无','少','中','多'];
const PAIN_LABELS = ['无','轻微','中等','明显','严重'];

function openDaySheet(dateStr){
  const existing = state.logs[dateStr] || {};
  const draft = {
    flow: existing.flow != null ? +existing.flow : (dayIsPeriod(dateStr) && state.settings.mode==='cycle' ? 2 : 0),
    pain: existing.pain != null ? +existing.pain : 0,
    symptoms: Array.isArray(existing.symptoms) ? existing.symptoms.slice() : [],
    mood: existing.mood || '',
    energy: existing.energy || 0,
    sleep: existing.sleep != null ? existing.sleep : '',
    note: existing.note || ''
  };
  const hasExisting = !!state.logs[dateStr];
  const dateObj = parseDay(dateStr);
  const ciForDay = cycleInfo(dateStr);

  const body = `
    <div class="sheet-body">
      <div class="row wrap" style="gap:6px;margin-bottom:12px">
        <span class="badge accent">${wkLabel(dateStr)}</span>
        ${ciForDay.mode==='cycle' ? `<span class="badge">周期第 ${ciForDay.day} 天</span>` : `<span class="badge">${ciForDay.phaseInfo.name}</span>`}
        <span class="badge">记录只保存在本机</span>
      </div>
      <div class="field">
        <span class="lab">经量（点击选择）</span>
        <div class="chips" id="flowChips">
          ${FLOW_LABELS.map((l,i) => `<button type="button" class="chip${draft.flow===i?' on':''}" data-v="${i}">${l}</button>`).join('')}
        </div>
      </div>
      <div class="field mt12">
        <span class="lab">痛经/下腹不适程度</span>
        <div class="chips" id="painChips">
          ${PAIN_LABELS.map((l,i) => `<button type="button" class="chip${draft.pain===i?' on':''}" data-v="${i}">${i} · ${l}</button>`).join('')}
        </div>
      </div>
      <div class="field mt12">
        <span class="lab">身体感受（可多选）</span>
        <div class="chips" id="symChips">
          ${SYMPTOMS.map(s => `<button type="button" class="chip sm${draft.symptoms.includes(s)?' on':''}" data-v="${esc(s)}">${esc(s)}</button>`).join('')}
        </div>
      </div>
      <div class="form-grid mt12">
        <div class="field">
          <span class="lab">心情</span>
          <div class="chips" id="moodChips">
            ${MOODS.map(m => `<button type="button" class="chip sm${draft.mood===m.v?' on':''}" data-v="${esc(m.v)}">${m.e} ${esc(m.v)}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <span class="lab">精力</span>
          <div class="chips" id="dayEnergyChips">
            ${[1,2,3,4,5].map(n => `<button type="button" class="chip sm${draft.energy===n?' on':''}" data-v="${n}">${n}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label for="daySleep">昨晚睡眠（小时）</label>
          <input id="daySleep" class="input" type="number" inputmode="decimal" step="0.5" min="0" max="16" placeholder="如 7.5" value="${draft.sleep}">
        </div>
      </div>
      <div class="field mt12">
        <label for="dayNote">想记点什么（可选）</label>
        <textarea id="dayNote" class="input" maxlength="200" placeholder="例如：第二天量大、热敷后好一些…">${esc(draft.note)}</textarea>
      </div>
      <div class="note mt12">如果痛经严重到影响上学/工作、止痛药也压不住，或经量突然明显增多，请及时看妇科，不要只靠记录硬扛。</div>
    </div>
    <div class="sheet-foot">
      ${hasExisting ? `<button class="btn danger sm" id="dayClear">清除</button>` : ''}
      <button class="btn sm" id="dayStart">设为经期开始日</button>
      <button class="btn primary sm" id="daySave" style="flex:1">保存记录</button>
    </div>`;

  openSheet({title:`${mdLabel(dateStr)} · ${wkLabel(dateStr)}`, body, onClose:null, onMount(sheet){
    const bindChips = (sel, multi, setVal) => {
      const box = $(sel, sheet);
      box.addEventListener('click', e => {
        const b = e.target.closest('button[data-v]');
        if(!b) return;
        if(multi){
          const v = b.dataset.v;
          const i = draft.symptoms.indexOf(v);
          if(i >= 0) draft.symptoms.splice(i,1); else draft.symptoms.push(v);
          b.classList.toggle('on');
        } else {
          $$('button[data-v]', box).forEach(x => x.classList.remove('on'));
          b.classList.add('on');
          setVal(b.dataset.v);
        }
      });
    };
    bindChips('#flowChips', false, v => draft.flow = +v);
    bindChips('#painChips', false, v => draft.pain = +v);
    bindChips('#symChips', true);
    bindChips('#moodChips', false, v => draft.mood = v);
    bindChips('#dayEnergyChips', false, v => draft.energy = +v);
    const readInputs = () => {
      draft.sleep = $('#daySleep', sheet).value ? clamp(safeNum($('#daySleep', sheet).value, 0), 0, 16) : '';
      draft.note = $('#dayNote', sheet).value.trim().slice(0,200);
    };
    $('#daySave', sheet).addEventListener('click', () => {
      readInputs();
      const rec = {};
      if(draft.flow) rec.flow = draft.flow;
      if(draft.pain) rec.pain = draft.pain;
      if(draft.symptoms.length) rec.symptoms = draft.symptoms.slice();
      if(draft.mood) rec.mood = draft.mood;
      if(draft.energy) rec.energy = draft.energy;
      if(draft.sleep !== '') rec.sleep = draft.sleep;
      if(draft.note) rec.note = draft.note;
      if(Object.keys(rec).length) state.logs[dateStr] = rec; else delete state.logs[dateStr];
      save(); closeSheet(); toast('已保存这一天的记录'); renderPage(true);
    });
    $('#dayStart', sheet).addEventListener('click', () => {
      readInputs();
      state.settings.mode = 'cycle';
      state.settings.lastPeriod = dateStr;
      if(!draft.flow) draft.flow = 2;
      const rec = Object.assign({}, state.logs[dateStr] || {}, {flow: draft.flow});
      if(draft.pain) rec.pain = draft.pain;
      if(draft.symptoms.length) rec.symptoms = draft.symptoms.slice();
      if(draft.mood) rec.mood = draft.mood;
      if(draft.energy) rec.energy = draft.energy;
      if(draft.sleep !== '') rec.sleep = draft.sleep;
      if(draft.note) rec.note = draft.note;
      state.logs[dateStr] = rec;
      save(); closeSheet(); toast('已把这天设为经期开始日'); renderPage(true);
    });
    const clearBtn = $('#dayClear', sheet);
    if(clearBtn) clearBtn.addEventListener('click', () => {
      delete state.logs[dateStr];
      save(); closeSheet(); toast('已清除这天的记录'); renderPage(true);
    });
  }});
}

/* 来姨妈快捷操作 */
function markPeriodStart(){
  const t = todayStr();
  const rec = Object.assign({}, state.logs[t] || {}, {flow: (state.logs[t] && state.logs[t].flow) || 2});
  state.settings.mode = 'cycle';
  state.settings.lastPeriod = t;
  state.logs[t] = rec;
  save();
  toast('已记录：这次经期从今天开始');
  renderPage(true);
}