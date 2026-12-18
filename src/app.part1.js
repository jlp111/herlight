/* =========================================================
   她轻计划 v1.0.0 · 女性减脂与周期养护
   单文件离线 · localStorage · 无网络请求 · 无第三方依赖
   ========================================================= */
(function(){
'use strict';

const APP_VERSION = 'v1.2.0';
const BACKUP_SCHEMA_VERSION = 1;
const LS_KEY = 'taqing.plan.v1';
const CYCLE_STAGES = [
  {v:'regular', l:'规律周期'},
  {v:'perimenopause', l:'围绝经期'},
  {v:'postmenopause', l:'已绝经'}
];

/* ---------------- 基础工具 ---------------- */
const $ = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));
const esc = s => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const clamp = (n,a,b) => Math.min(b, Math.max(a, n));
const r0 = n => Math.round(n);
const r1 = n => Math.round(n*10)/10;
const pad2 = n => String(n).padStart(2,'0');
const fmtDate = d => `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
const todayStr = () => fmtDate(new Date());
const parseDay = s => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));
  if(!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(y, mo-1, d);
  if(dt.getFullYear()!==y || dt.getMonth()!==mo-1 || dt.getDate()!==d) return null;
  return dt;
};
const dayNum = s => { const d = parseDay(s); return d ? Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())/86400000 : NaN; };
const addDays = (s, n) => {
  const d = parseDay(s) || new Date();
  const dt = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return fmtDate(dt);
};
const diffDays = (a,b) => Math.round(dayNum(b) - dayNum(a));
const mdLabel = s => { const d = parseDay(s); return d ? `${d.getMonth()+1}月${d.getDate()}日` : '—'; };
const wkLabel = s => { const d = parseDay(s); return d ? ['周日','周一','周二','周三','周四','周五','周六'][d.getDay()] : ''; };
const dateFull = s => { const d = parseDay(s); return d ? `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 · ${wkLabel(s)}` : '—'; };
const normalizeRecordDate = s => { const t = todayStr(); if(!parseDay(s)) return t; return s > t ? t : s; };
const safeNum = (v, fallback) => { const n = parseFloat(v); return Number.isFinite(n) ? n : fallback; };
const uidShort = () => uid().slice(-5).toUpperCase();

/* ---------------- 图标（内联 SVG，离线零依赖） ---------------- */
const HAND_LINE = '<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>';
const ICON_PATHS = {
  home:'<path d="M3.5 10.8 12 3.4l8.5 7.4V20a1 1 0 0 1-1 1h-4.8v-6.2H9.3V21H4.5a1 1 0 0 1-1-1z"/>',
  cycle:'<path d="M20 12a8 8 0 0 1-14.1 4.9"/><path d="M4 12a8 8 0 0 1 14.1-4.9"/><path d="M18.5 3.5v4h-4"/><path d="M5.5 20.5v-4h4"/>',
  bowl:'<path d="M4 11.5h16a8 8 0 0 1-16 0Z"/><path d="M9 7.5c0-1.5 1-2 1.5-3"/><path d="M13 7.5c0-1.5 1-2 1.5-3"/>',
  dumbbell:'<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
  leaf:'<path d="M20 4C12 4 6 8 6 15c0 2 .7 3.7 2 5 6-1 12-4 12-16Z"/><path d="M4 21c2-5 6-9 11-11"/>',
  book:'<path d="M12 6.5C10.2 5.3 7.9 4.8 4.5 4.8v12.6c3.4 0 5.7.5 7.5 1.7 1.8-1.2 4.1-1.7 7.5-1.7V4.8c-3.4 0-5.7.5-7.5 1.7Z"/><path d="M12 6.5v12.6"/><path d="M7.2 8.9c1 .05 1.9.25 2.6.55M7.2 11.7c1 .05 1.9.25 2.6.55M16.8 8.9c-1 .05-1.9.25-2.6.55M16.8 11.7c-1 .05-1.9.25-2.6.55"/>',
  user:'<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-3.6 3.6-5.6 7.5-5.6s6.7 2 7.5 5.6"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  chevR:'<path d="M9 5l7 7-7 7"/>',
  chevL:'<path d="M15 5l-7 7 7 7"/>',
  chevD:'<path d="M5 9l7 7 7-7"/>',
  drop:'<path d="M12 3.5c3.5 4.2 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 2.5-6.3 6-10.5Z"/>',
  heart:'<path d="M12 20s-7.5-4.4-7.5-10A4.5 4.5 0 0 1 12 7.2 4.5 4.5 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z"/>',
  lock:'<rect x="4.5" y="10" width="15" height="10.5" rx="3"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/><path d="M12 14v3"/>',
  eye:'<path d="M2.8 12c2.4-4 5.4-6 9.2-6s6.8 2 9.2 6c-2.4 4-5.4 6-9.2 6s-6.8-2-9.2-6Z"/><circle cx="12" cy="12" r="3.1"/>',
  coverEye:`<defs><mask id="coverEyeMask" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><g fill="none" stroke="#000" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(6.3 12.2) scale(.6) rotate(38) translate(-12 -12)">${HAND_LINE}</g><g transform="translate(17.7 12.2) scale(-.6 .6) rotate(38) translate(-12 -12)">${HAND_LINE}</g></g></mask></defs><circle cx="12" cy="12" r="9" stroke-width="1.8" mask="url(#coverEyeMask)"/><path d="M10.4 16.2c1 .6 2.2.6 3.2 0" stroke-width="1.6" opacity=".6"/><g transform="translate(6.3 12.2) scale(.6) rotate(38) translate(-12 -12)" stroke-width="3">${HAND_LINE}</g><g transform="translate(17.7 12.2) scale(-.6 .6) rotate(38) translate(-12 -12)" stroke-width="3">${HAND_LINE}</g>`,
  sparkles:'<path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  download:'<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
  upload:'<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9"/><path d="M5 19.5h14"/>',
  trash:'<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7"/><path d="M10 11v5M14 11v5"/>',
  edit:'<path d="M4.5 19.5h4L19 9l-4-4L4.5 15.5z"/><path d="M13.5 6.5l4 4"/>',
  shield:'<path d="M12 3.5 19 6v5.5c0 4.5-2.8 7.7-7 9.5-4.2-1.8-7-5-7-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.7v.2"/>',
  play:'<path d="M8 5.5v13l11-6.5z"/>',
  pause:'<path d="M8 5.5v13M16 5.5v13"/>',
  skip:'<path d="M6 5.5v13l8-6.5zM18 5.5v13"/>',
  refresh:'<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4.5h-4.5"/>',
  alert:'<path d="M12 4 21 19.5H3z"/><path d="M12 9.5v4.5M12 16.7v.2"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/>',
  moon:'<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/>',
  flower:'<circle cx="12" cy="12" r="2.2"/><path d="M12 9.8c0-3 1.2-5.3 3-5.3s2.2 2.6 0 4.4M14.2 12c3 0 5.3 1.2 5.3 3s-2.6 2.2-4.4 0M12 14.2c0 3-1.2 5.3-3 5.3s-2.2-2.6 0-4.4M9.8 12c-3 0-5.3-1.2-5.3-3s2.6-2.2 4.4 0"/>',
  sliders:'<path d="M4 7h7M15 7h5M4 17h3M11 17h9"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'
};
function ic(name, cls){
  return `<svg class="ico${cls ? ' '+cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}
/* 品牌标志「月抱微光」：一弯留白的月牙环住一粒暖光，并随身体阶段变化——
   经期微光很小，卵泡期渐亮，排卵期最圆，黄体期收回一点；孕期光点长大，
   产后光点化作另一弯小月亮，与大月牙相对相拥，像一幅温柔的太极。
   只用于顶栏 .brand-mark，不占用通用图标。 */
const BRAND_MOON_PATH = 'M22.8 5.3A10.8 10.8 0 1 0 25.9 23.3 9.6 9.6 0 0 1 22.8 5.3Z';
const BRAND_STATES = {
  menstrual:{r:1.35, label:'月抱微光 · 经期：先留一点微光给自己'},
  follicular:{r:1.65, label:'月抱微光 · 卵泡期：光正一点点亮起来'},
  ovulation:{r:2.15, label:'月抱微光 · 排卵期：今天圆满而明亮'},
  luteal:{r:1.85, label:'月抱微光 · 黄体期：把光收回来一些，慢一点'},
  pregnant:{r:2.8, label:'月抱微光 · 孕期：光点正慢慢长大'},
  postpartum:{smallMoon:true, label:'月抱微光 · 产后：光点长成了另一弯小月亮'},
  postmenopause:{r:1.5, label:'月抱微光 · 绝经后：把光稳稳留在自己身上'}
};
function brandStateKey(ci){
  if(ci && ci.mode === 'pregnant') return 'pregnant';
  if(ci && ci.mode === 'postpartum') return 'postpartum';
  if(ci && ci.phase === 'postmenopause') return 'postmenopause';
  return ci && BRAND_STATES[ci.phase] ? ci.phase : 'follicular';
}
function brandGlyph(ci){
  const key = brandStateKey(ci), meta = BRAND_STATES[key];
  const inner = meta.smallMoon
    ? `<path class="brand-moon brand-moon-small" d="${BRAND_MOON_PATH}" transform="translate(22.3 15.9) rotate(180) scale(.5) translate(-16.884 -15.278)"/>`
    : `<circle class="brand-dot" cx="22.4" cy="12.5" r="${meta.r}"/>`;
  return `<svg class="brand-glyph" data-state="${key}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><title>${meta.label}</title><path class="brand-moon" d="${BRAND_MOON_PATH}" fill="currentColor"/>${inner}</svg>`;
}

/* ---------------- 周期相位内容 ---------------- */
const PHASES = {
  menstrual: {
    key:'menstrual', name:'月经期', short:'经期', color:'var(--phase-period)', soft:'var(--phase-period-soft)', strong:'var(--accent-strong)', icon:'drop',
    kicker:'慢下来，也没关系',
    tagline:'允许自己低电量：补铁、保暖、睡够，比硬撑更重要。',
    body:'雌激素和孕激素处于低位，疲劳、怕冷、痛经或情绪敏感都可能更明显。经期不是运动禁忌，但可以按感受减量。',
    eat:'补铁 + 维 C：瘦牛肉、鸭血、猪肝（每周 1 次、少量）、菠菜、黑木耳，搭配橙子/彩椒；温热好消化，少酒和浓咖啡。',
    move:'散步、舒缓拉伸、经期瑜伽；若腹痛乏力，前 1–2 天休息也完全可以。',
    care:'热水袋热敷小腹 15–20 分钟（40–45℃），温水泡脚 15 分钟，早一点睡。',
    trainTag:'轻活动 / 可休息',
    nutritionTag:'补铁 · 维C · 温热',
    trainAdvice:'经期第 1–2 天若不舒服：散步 15 分钟或拉伸即可；状态正常也可以做低中强度训练，不必硬停。'
  },
  follicular: {
    key:'follicular', name:'卵泡期', short:'卵泡期', color:'var(--phase-follicular)', soft:'var(--phase-follicular-soft)', strong:'var(--ok)', icon:'leaf',
    kicker:'电量回升，适合发力',
    tagline:'出血结束后，精力通常逐渐回升，把力量课和想突破的事放在这一段。',
    body:'雌激素逐步升高，身体对训练的耐受和恢复往往更好。个体差异很大，以你的记录和感受为准。',
    eat:'优质蛋白 + 复合碳水：鸡蛋、鱼虾、鸡胸、豆制品，配糙米/燕麦/红薯和深色蔬菜，少精制糖。',
    move:'重点力量课可以排在这里：约 22 分钟下肢/上肢力量，每周 2–3 次；有余力再加 30 分钟有氧。',
    care:'趁状态好建立规律：23 点前睡、每天走一走、补钙和维生素 D。',
    trainTag:'重点课优先',
    nutritionTag:'蛋白 · 复合碳水',
    trainAdvice:'状态好可以安排力量 A/B；如果记录显示你这段时间精力更足，可以把稍难的动作放在这里。'
  },
  ovulation: {
    key:'ovulation', name:'排卵期', short:'排卵期', color:'var(--phase-ovulation)', soft:'var(--phase-ovulation-soft)', strong:'var(--warn-ink)', icon:'sun',
    kicker:'状态在线，记得补水',
    tagline:'精力与训练表现通常更好；注意补水，也别把“易孕期”当作避孕。',
    body:'排卵发生在下次月经前约 14 天，预测只是估算，周期不规律时误差更大。可能出现轻微一侧下腹坠胀或分泌物变化。',
    eat:'多蔬菜水果、优质蛋白与全谷；少盐少酒，保持饮水，帮身体减轻水肿感。',
    move:'可以安排力量重点课或稍高强度有氧，但热身和补水做足；不适就降一档。',
    care:'排卵痛通常短暂而轻微；若突发剧烈腹痛、发热或异常出血，请及时就医。',
    trainTag:'可安排重点课',
    nutritionTag:'蔬果 · 蛋白 · 补水',
    trainAdvice:'精力在线时可完成力量 A/B 或 30 分钟有氧；把热身做足，出汗多记得补水。'
  },
  luteal: {
    key:'luteal', name:'黄体期', short:'黄体期', color:'var(--phase-luteal)', soft:'var(--phase-luteal-soft)', strong:'var(--lav)', icon:'moon',
    kicker:'稳住节奏，不对抗食欲',
    tagline:'食欲、腹胀或情绪波动更常见。目标是保持，不是突破；允许 +100–150 kcal 弹性。',
    body:'孕激素升高，部分人会更容易饿、想吃甜食或高油食物，也可能腹胀、乳房胀痛、睡眠变浅。体重短期波动多是水分。',
    eat:'每餐先放蛋白和蔬菜，再吃复合碳水；补镁和钙（坚果、燕麦、豆类、奶制品、深色蔬菜）。想吃甜可以先吃一份蛋白+水果。',
    move:'保持习惯即可：中等强度力量或快走 30 分钟；经前期疲劳就少做一组、降一点重量。',
    care:'少盐少酒、规律睡眠；如果经前情绪明显影响生活，别硬扛，寻求妇科或心理专业评估。',
    trainTag:'保持就好',
    nutritionTag:'稳血糖 · 镁 · 钙',
    trainAdvice:'把目标从“突破”换成“保持”：可以照常练，但允许少做一组、降低重量或改为快走。'
  },
  pregnant: {
    key:'pregnant', name:'孕期', short:'孕期', color:'var(--phase-ovulation)', soft:'var(--phase-ovulation-soft)', strong:'var(--warn-ink)', icon:'flower',
    kicker:'不减肥，只守护',
    tagline:'孕期不设减脂缺口：吃够、动对、按时产检，体重增长交给产科医生一起看。',
    body:'孕期能量需求早孕同孕前，孕中期每日约 +300 kcal，孕晚期约 +450 kcal。具体增重范围与你的孕前 BMI 有关。',
    eat:'叶酸 400μg/天（从备孕前 3 个月开始，遵医嘱）；常吃红肉、每周 1–2 次少量动物血/肝；碘盐 + 海带紫菜；奶 300–500ml；优质蛋白。',
    move:'无运动禁忌证时，建议每周至少 5 天、每次 30 分钟中等强度活动（快走、游泳、固定单车），需先经产科医生评估。',
    care:'每周称重、按时产检；出现阴道出血、宫缩、流液、头晕头痛胸痛等，立即停止活动并就医。',
    trainTag:'先问产科医生',
    nutritionTag:'叶酸 · 铁 · 碘 · 钙',
    trainAdvice:'孕期运动请先经产科医生评估；无禁忌证时以中等强度步行、游泳、固定单车为主。'
  },
  postpartum: {
    key:'postpartum', name:'产后哺乳', short:'产后', color:'var(--phase-follicular)', soft:'var(--phase-follicular-soft)', strong:'var(--ok)', icon:'heart',
    kicker:'慢慢来，你做得很好',
    tagline:'产后恢复没有统一时间表，不用急着瘦回去。吃好、睡够、少责备自己；哺乳期不盲目节食，也不为了下奶硬撑。',
    encourage:'你已经做得很好了。今天哪怕只是好好吃了一顿饭、闭上眼歇了二十分钟，也是在照顾自己。',
    warm:'不是“为母则刚”，你也可以累、可以慢一点；需要帮忙时，就开口说出来。',
    body:'产褥期后按哺乳期膳食安排，保证蛋白、钙、铁、碘和维生素 A；体重下降循序渐进，不追求月减多少斤。',
    eat:'三餐均衡 + 优质蛋白（鱼禽肉蛋奶豆）；奶 300–500ml；每周 1–2 次海产品；适量动物血/肝补铁；少喝多油浓汤。',
    move:'无禁忌证产妇在医生指导下尽早活动；产后 6–8 周经评估后，从每天 15 分钟散步逐步加到 30 分钟，每周 4–5 次。',
    care:'盆底肌放松与呼吸练习可以早开始温和进行；腹直肌分离或漏尿明显，请找产后康复/医生评估。',
    trainTag:'循序渐进',
    nutritionTag:'蛋白 · 钙 · 铁',
    trainAdvice:'产后 6–8 周先完成产科/盆底评估，再从散步 15 分钟开始循序渐进，不要急着做跳跃和高强度训练。'
  },
  postmenopause: {
    key:'postmenopause', name:'绝经后', short:'绝经后', color:'var(--phase-luteal)', soft:'var(--phase-luteal-soft)', strong:'var(--lav)', icon:'moon',
    kicker:'把节奏还给自己',
    tagline:'绝经不是“变老”，只是身体进入新的季节。睡好、吃够蛋白和钙、练一点力量，比盯着体重更重要。',
    body:'雌激素水平下降后，潮热、夜间出汗、睡眠变浅、情绪起伏、骨量流失和心血管风险值得更多关注；这些不是“矫情”，也不需要独自硬扛，明显不适可以看妇科或更年期门诊。',
    eat:'每餐有优质蛋白（鱼禽肉蛋奶豆）；每天奶 300–500ml、深色蔬菜和豆制品，注意钙与维生素 D；少盐少酒、少糖。',
    move:'每周 2–3 次力量训练，配合快走、游泳、骑车或广场舞等有氧；加一点平衡练习，帮助守住肌肉和骨骼。',
    care:'规律睡眠、少烟酒；潮热时可以分层穿衣、保持室温凉爽。绝经后任何阴道出血，都请及时看妇科。',
    trainTag:'力量 · 骨骼 · 睡眠',
    nutritionTag:'蛋白 · 钙 · 维D',
    trainAdvice:'把重点放在力量和平衡：每周 2–3 次循序渐进的抗阻训练，配合快走等有氧；不舒服就减量，不用拼强度。'
  }
};
const phaseMeta = k => PHASES[k] || PHASES.follicular;

/* ---------------- 身体指标计算 ---------------- */
const GOAL_PARAMS = {
  cut:{ppk:1.8, fatPct:0.25, delta:-500, label:'温和减脂'},
  keep:{ppk:1.5, fatPct:0.28, delta:0, label:'维持体重'},
  gain:{ppk:2.0, fatPct:0.25, delta:300, label:'增肌塑形'}
};
const ACTIVITY_OPTS = [
  {v:1.2, l:'久坐少动', d:'几乎不运动'},
  {v:1.375, l:'轻度活动', d:'每周运动 1–3 次'},
  {v:1.55, l:'中度活动', d:'每周运动 3–5 次'},
  {v:1.725, l:'活跃', d:'每周运动 6–7 次'},
  {v:1.9, l:'高强度', d:'体力工作或一天两练'}
];

/* 食物库（每 100g 可食部；k 千卡 / p 蛋白 / f 脂肪 / c 碳水） */
const PLAN_FOOD = {
  chicken:{name:'鸡胸肉(熟)', k:165, p:31, f:3.6, c:0, min:60, max:220},
  fish:{name:'鱼虾', k:99, p:20, f:1.4, c:0.2, min:60, max:220},
  beef:{name:'瘦牛肉', k:180, p:26, f:8, c:0, min:50, max:180},
  tofu:{name:'北豆腐', k:116, p:12, f:4.8, c:3.4, min:60, max:250},
  egg:{name:'鸡蛋(全蛋)', k:144, p:13, f:9, c:1, min:50, max:150},
  yogurt:{name:'无糖酸奶', k:59, p:10, f:0.4, c:3.6, min:100, max:300},
  milk:{name:'牛奶', k:65, p:3.3, f:3.6, c:4.9, min:200, max:500},
  rice:{name:'米饭(熟)', k:116, p:2.6, f:0.3, c:25.9, min:60, max:430},
  oats:{name:'燕麦(干)', k:389, p:16.9, f:6.9, c:66, min:30, max:140},
  potato:{name:'红薯(蒸)', k:90, p:1.6, f:0.1, c:20.7, min:80, max:430},
  veg:{name:'时蔬', k:34, p:3.4, f:0.5, c:4.4, min:0, max:400},
  apple:{name:'苹果', k:54, p:0.2, f:0.2, c:13.5, min:100, max:250},
  banana:{name:'香蕉', k:93, p:1.4, f:0.2, c:22, min:80, max:200},
  nut:{name:'原味坚果', k:607, p:20, f:54, c:20, min:10, max:30},
  oil:{name:'烹调油', k:884, p:0, f:100, c:0, min:0, max:30}
};
function mealsFor(act, goalKey){
  const cut = goalKey === 'cut';
  const main1 = cut ? 'chicken' : 'beef';
  if(act >= 1.725) return [
    {name:'早餐', pct:25, prot:'egg', prot2:'yogurt', carb:'oats', veg:100},
    {name:'上午加餐', pct:10, prot:'milk', carb:'apple', veg:0},
    {name:'午餐', pct:30, prot:main1, carb:'rice', veg:200},
    {name:'下午加餐', pct:10, prot:'nut', carb:'banana', veg:0},
    {name:'晚餐', pct:25, prot:'fish', carb:'potato', veg:200}
  ];
  if(act >= 1.375) return [
    {name:'早餐', pct:25, prot:'egg', prot2:'yogurt', carb:'oats', veg:100},
    {name:'午餐', pct:35, prot:main1, carb:'rice', veg:200},
    {name:'晚餐', pct:30, prot:cut ? 'fish' : 'chicken', carb:'potato', veg:200},
    {name:'加餐', pct:10, prot:'yogurt', carb:'apple', veg:0}
  ];
  return [
    {name:'早餐', pct:30, prot:'egg', prot2:'yogurt', carb:'oats', veg:100},
    {name:'午餐', pct:40, prot:main1, carb:'rice', veg:200},
    {name:'晚餐', pct:30, prot:'fish', carb:'potato', veg:200}
  ];
}
function swappedMeal(m, swap){
  const m2 = Object.assign({}, m);
  if(swap && /午餐|晚餐/.test(m.name)){
    const PROTS = ['chicken','fish','beef','tofu'];
    const CARBS = ['rice','potato','oats'];
    if(PROTS.includes(m.prot)) m2.prot = PROTS[(PROTS.indexOf(m.prot) + swap + 4) % 4];
    if(CARBS.includes(m.carb)) m2.carb = CARBS[(CARBS.indexOf(m.carb) + swap + 3) % 3];
  }
  return m2;
}
function buildMeal(m, plan){
  const r = m.pct / 100;
  const mk = plan.effectiveTarget * r, mp = plan.protG * r, mf = plan.fatG * r;
  const items = [];
  function add(key, grams){
    const f = PLAN_FOOD[key];
    const g = Math.max(f.min, Math.min(Math.round(grams), f.max));
    items.push({f, g});
  }
  function sum(prop){ let t = 0; for(const it of items) t += it.f[prop] * it.g / 100; return t; }
  const p2 = m.prot2 || null;
  add(m.prot, (mp * (p2 ? 0.35 : 1)) / (PLAN_FOOD[m.prot].p / 100));
  if(p2) add(p2, (mp * 0.65) / (PLAN_FOOD[p2].p / 100));
  const vegG = m.veg > 0 ? m.veg : 0;
  const vegK = vegG * PLAN_FOOD.veg.k / 100;
  const rem = mk - sum('k') - vegK;
  const cf = PLAN_FOOD[m.carb];
  if(rem >= cf.k * cf.min / 100 * 0.6) add(m.carb, rem / (cf.k / 100));
  if(vegG > 0) add('veg', vegG);
  const nonVegK = sum('k') - vegK, want = mk - vegK;
  if(nonVegK > 0 && want > 0){
    const sc = Math.max(0.7, Math.min(1.35, want / nonVegK));
    if(Math.abs(sc - 1) > 0.02){
      for(const it of items){
        if(it.f === PLAN_FOOD.veg) continue;
        it.g = Math.round(Math.max(it.f.min, Math.min(it.g * sc, it.f.max)));
      }
    }
  }
  const needF = mf - sum('f');
  if(needF > 1){
    const headroom = mk * 1.06 - sum('k');
    const g = Math.min(Math.round(needF), PLAN_FOOD.oil.max, Math.max(0, Math.floor(headroom / 8.84)));
    if(g > 0) add('oil', g);
  }
  return {name:m.name, pct:m.pct, items, k:sum('k'), p:sum('p'), f:sum('f'), c:sum('c'), targetKcal:mk};
}

/* ---------------- 女性食物库（用于记录与挑选） ---------------- */
const FOOD_LIB = [
  ['米饭','主食',116,2.6,.3,25.9,150,[]],['糙米饭','主食',111,2.6,.9,23,150,['高纤','低GI']],['燕麦(干)','主食',389,16.9,6.9,66,40,['高纤','低GI','高镁']],
  ['全麦面包','主食',246,8.5,3.4,47,50,['高纤','低GI']],['红薯','主食',90,1.6,.1,20.7,150,['高纤','低GI']],['紫薯','主食',82,1.5,.2,19,150,['高纤']],
  ['玉米','主食',112,4,1.2,22.8,120,['高纤']],['山药','主食',57,1.9,.2,12.4,100,['温热']],['小米粥','主食',46,1.4,.7,8.4,250,['温热']],
  ['荞麦面(熟)','主食',104,5.1,.5,21,150,['低GI','高纤']],['意面(熟)','主食',158,5.8,.9,30.9,150,['低GI']],['土豆','主食',77,2,.1,17,150,['高纤']],
  ['藜麦(熟)','主食',120,4.4,1.9,21.3,100,['高镁','高纤','低GI']],['白粥','主食',46,1.1,.3,9.9,250,['温热']],['馒头','主食',223,7,1.1,47,80,[]],
  ['米粉(熟)','主食',109,1.8,.2,24,150,[]],['南瓜','主食',23,.7,.1,5.3,150,['温热']],['芋头','主食',79,2.2,.2,20,100,['高纤']],
  ['鸡胸肉(熟)','蛋白',165,31,3.6,0,100,['高蛋白','低GI']],['鸡腿肉(去皮)','蛋白',177,24,8,0,100,['高蛋白']],['鱼虾','蛋白',99,20,1.4,.2,120,['高蛋白','低GI']],
  ['三文鱼','蛋白',208,20,13,0,100,['高蛋白']],['瘦牛肉','蛋白',180,26,8,0,100,['补铁','高蛋白']],['瘦猪肉','蛋白',143,20,6,1.5,100,['补铁','高蛋白']],
  ['鸡蛋','蛋白',144,13,9,1,50,['高蛋白']],['蛋清','蛋白',52,11,.2,.7,100,['高蛋白','低GI']],['北豆腐','蛋白',116,12,4.8,3.4,100,['补钙','高蛋白']],
  ['南豆腐','蛋白',57,6,2.5,2.4,100,['补钙']],['豆干','蛋白',140,16,8,2,60,['补钙','高蛋白']],['千张','蛋白',244,24,16,6,50,['补钙','高蛋白']],
  ['无糖酸奶','蛋白',59,10,.4,3.6,150,['补钙','高蛋白']],['牛奶','蛋白',65,3.3,3.6,4.9,250,['补钙']],['无糖豆浆','蛋白',31,3,1.6,1.2,300,['低GI']],
  ['毛豆','蛋白',131,13,5,10.5,100,['高镁','高纤']],['鹰嘴豆(熟)','蛋白',164,8.9,2.6,27,80,['高镁','高纤','低GI']],['猪肝','蛋白',129,19,3.5,5,40,['补铁']],
  ['鸭血','蛋白',108,13,.4,0,100,['补铁','高蛋白']],['虾仁','蛋白',93,20,.8,0,100,['高蛋白','低GI']],
  ['西兰花','蔬菜',36,4.1,.6,4.3,150,['高纤','低GI']],['菠菜','蔬菜',28,2.6,.3,4.5,150,['补铁','高镁','高纤']],['油麦菜','蔬菜',15,1.4,.4,2.1,150,['高纤']],
  ['生菜','蔬菜',16,1.4,.2,2.1,150,['高纤']],['上海青','蔬菜',18,1.5,.3,2.9,150,['补钙','高纤']],['番茄','蔬菜',18,.9,.2,3.9,150,['低GI']],
  ['黄瓜','蔬菜',16,.8,.2,2.9,150,['低GI']],['胡萝卜','蔬菜',41,.9,.2,9.6,100,['高纤']],['菌菇','蔬菜',26,2.6,.3,4,120,['高纤']],
  ['泡发木耳','蔬菜',25,.8,.1,6,80,['补铁','高纤']],['海带','蔬菜',13,1.2,.1,2.1,80,['补钙']],['冬瓜','蔬菜',12,.4,.2,2.6,150,['低GI']],
  ['花菜','蔬菜',24,2,.2,4.6,150,['高纤']],['芦笋','蔬菜',22,2.2,.2,3.9,120,['高纤']],['彩椒','蔬菜',26,1,.2,5.6,100,[]],
  ['卷心菜','蔬菜',24,1.5,.2,4.6,150,['高纤']],['茄子','蔬菜',23,1.1,.2,4.9,150,['高纤']],['豆芽','蔬菜',19,1.7,.1,2.6,120,['高纤']],
  ['荷兰豆','蔬菜',30,3.5,.3,4.5,100,['高纤']],['白萝卜','蔬菜',16,.7,.1,3.6,120,['温热']],['莲藕','蔬菜',47,1.2,.1,11.4,100,['高纤']],
  ['苹果','水果',54,.2,.2,13.5,150,['高纤']],['香蕉','水果',93,1.4,.2,22,100,['高镁']],['橙子','水果',48,.9,.1,11.8,150,[]],
  ['蓝莓','水果',57,.7,.3,14.5,80,['高纤']],['草莓','水果',32,1,.3,7.1,120,[]],['猕猴桃','水果',61,1.1,.5,14.5,100,['高纤']],
  ['梨','水果',50,.4,.1,13.3,150,['高纤']],['葡萄','水果',45,.5,.2,10.3,100,[]],['西瓜','水果',31,.6,.1,7.5,200,[]],
  ['桃子','水果',42,.9,.1,10,150,[]],['柚子','水果',42,.8,.2,9.5,150,[]],['红枣(干)','水果',276,3.2,.5,67,15,['补铁']],
  ['核桃','坚果油脂',646,14.9,58.8,19.1,15,['高镁']],['巴旦木','坚果油脂',578,21.2,50.6,21.6,15,['高镁','补钙']],['花生','坚果油脂',574,24.8,44.3,21.7,15,[]],
  ['黑芝麻','坚果油脂',559,19.1,46.1,24,10,['补钙','补铁','高镁']],['花生酱','坚果油脂',600,25,50,20,10,[]],['橄榄油','坚果油脂',899,0,99.9,0,8,[]],
  ['亚麻籽','坚果油脂',534,18.3,42.2,28.9,10,['高纤']],['奇亚籽','坚果油脂',486,16.5,30.7,42.1,10,['高纤','高镁','补钙']],['虾皮','坚果油脂',153,30.7,2.2,2.5,5,['补钙']],
  ['姜枣茶','汤饮甜品',28,.2,0,6.5,200,['温热']],['无糖茶','汤饮甜品',0,0,0,0,250,[]],['黑咖啡','汤饮甜品',2,.3,0,0,240,[]],
  ['拿铁','汤饮甜品',45,2.4,2,4.5,350,['补钙']],['珍珠奶茶','汤饮甜品',90,.8,3,15,500,[]],['85%黑巧','汤饮甜品',592,10,48,32,10,['高镁']],
  ['蛋糕','汤饮甜品',348,5,15,50,80,[]],['薯片','汤饮甜品',548,6,35,50,40,[]],['冰淇淋','汤饮甜品',207,3.5,11,24,80,[]],
  ['苏打饼干','汤饮甜品',408,8,12,65,30,[]],['红豆汤','汤饮甜品',90,4,1,17,200,['温热','补铁']],['酒酿蛋','汤饮甜品',95,4,2,15,200,['温热']]
].map(a => ({n:a[0], cat:a[1], k:a[2], p:a[3], f:a[4], c:a[5], serv:a[6], tags:a[7]}));
/* 食物名称拼音：首次生成用本地拼音库，运行时全部离线计算；支持全拼与首字母搜索 */
const FOOD_PY_CHARS = {"米": "mi", "饭": "fan", "糙": "cao", "燕": "yan", "麦": "mai", "干": "gan", "全": "quan", "面": "mian", "包": "bao", "红": "hong", "薯": "shu", "紫": "zi", "玉": "yu", "山": "shan", "药": "yao", "小": "xiao", "粥": "zhou", "荞": "qiao", "熟": "shu", "意": "yi", "土": "tu", "豆": "dou", "藜": "li", "白": "bai", "馒": "man", "头": "tou", "粉": "fen", "南": "nan", "瓜": "gua", "芋": "yu", "鸡": "ji", "胸": "xiong", "肉": "rou", "腿": "tui", "去": "qu", "皮": "pi", "鱼": "yu", "虾": "xia", "三": "san", "文": "wen", "瘦": "shou", "牛": "niu", "猪": "zhu", "蛋": "dan", "清": "qing", "北": "bei", "腐": "fu", "千": "qian", "张": "zhang", "无": "wu", "糖": "tang", "酸": "suan", "奶": "nai", "浆": "jiang", "毛": "mao", "鹰": "ying", "嘴": "zui", "肝": "gan", "鸭": "ya", "血": "xue", "仁": "ren", "西": "xi", "兰": "lan", "花": "hua", "菠": "bo", "菜": "cai", "油": "you", "生": "sheng", "上": "shang", "海": "hai", "青": "qing", "番": "fan", "茄": "qie", "黄": "huang", "胡": "hu", "萝": "luo", "卜": "bo", "菌": "jun", "菇": "gu", "泡": "pao", "发": "fa", "木": "mu", "耳": "er", "带": "dai", "冬": "dong", "芦": "lu", "笋": "sun", "彩": "cai", "椒": "jiao", "卷": "juan", "心": "xin", "子": "zi", "芽": "ya", "荷": "he", "莲": "lian", "藕": "ou", "苹": "ping", "果": "guo", "香": "xiang", "蕉": "jiao", "橙": "cheng", "蓝": "lan", "莓": "mei", "草": "cao", "猕": "mi", "猴": "hou", "桃": "tao", "梨": "li", "葡": "pu", "萄": "tao", "柚": "you", "枣": "zao", "核": "he", "巴": "ba", "旦": "dan", "黑": "hei", "芝": "zhi", "麻": "ma", "酱": "jiang", "橄": "gan", "榄": "lan", "亚": "ya", "籽": "zi", "奇": "qi", "姜": "jiang", "茶": "cha", "咖": "ka", "啡": "fei", "拿": "na", "铁": "tie", "珍": "zhen", "珠": "zhu", "巧": "qiao", "糕": "gao", "片": "pian", "冰": "bing", "淇": "qi", "淋": "lin", "苏": "su", "打": "da", "饼": "bing", "汤": "tang", "酒": "jiu", "酿": "niang"};
FOOD_LIB.forEach(f => {
  let py = '', ini = '';
  for(const ch of f.n){
    if(/[\u3400-\u9fff]/.test(ch)){
      const p = FOOD_PY_CHARS[ch]; if(!p) continue;
      py += p; ini += p[0];
    } else if(/[a-z0-9]/i.test(ch)){
      const c = ch.toLowerCase(); py += c; ini += c;
    }
  }
  f.py = py; f.ini = ini;
});
const FOOD_TAGS = ['全部','补铁','补钙','高镁','高纤','低GI','温热'];
const FOOD_CATS = ['全部','主食','蛋白','蔬菜','水果','坚果油脂','汤饮甜品'];
const FOOD_CAT_MAP = {'主食':'主食','蛋白':'蛋白','蔬菜':'蔬菜','水果':'水果','奶豆':'蛋白','坚果油脂':'坚果油脂','汤饮甜品':'汤饮甜品'};

/* 外卖/聚餐预案 */
const DISHES = [
  {n:'轻食沙拉（加鸡胸 100g）', k:380, p:35, tip:'酱汁分装，只用 1/3；有烤南瓜/藜麦更耐饿。'},
  {n:'麻辣烫（清汤底）', k:450, p:28, tip:'多菜多豆腐，不拿丸子、宽粉和厚麻酱；先吃菜和蛋白。'},
  {n:'日料烤鱼定食', k:520, p:38, tip:'米饭吃一半，味增汤可喝；避开炸物卷。'},
  {n:'潮汕牛肉锅（清汤）', k:560, p:45, tip:'不喝汤底，沙茶蘸料减半，多涮牛肉和蔬菜。'},
  {n:'中式蒸菜套餐', k:480, p:32, tip:'选蒸档，加一份烫青菜，米饭半份。'},
  {n:'牛肉粉 / 面', k:600, p:30, tip:'面吃一半，汤不喝完，加一份烫青菜更稳血糖。'},
  {n:'烤鸡腿堡套餐', k:650, p:32, tip:'去酱不加芝士，不配薯条；可乐换无糖茶。'},
  {n:'烤肉（瘦牛 + 蔬菜）', k:700, p:48, tip:'不配啤酒和炒饭；生菜包肉，蘸料少一点。'}
];
const CONVENIENCE = [
  {n:'茶叶蛋×2 + 无糖豆浆 300ml + 关东煮（萝卜/豆腐）', k:353, p:23, tip:'关东煮别拿鱼豆腐和天妇罗。'},
  {n:'即食鸡胸 100g + 蔬菜沙拉 + 无糖酸奶 100g', k:237, p:30, tip:'沙拉酱只用 1/3，选油醋汁更好。'},
  {n:'无糖酸奶 150g + 坚果 15g + 苹果 150g', k:261, p:12, tip:'深夜到这个程度就够，别补主食。'}
];
const SOS_SWAPS = [
  {t:'想喝奶茶', s:'无糖茶 / 热牛奶 / 拿铁选无糖；真想要就小杯 + 少糖。'},
  {t:'想吃甜', s:'先吃一份蛋白（鸡蛋/酸奶）+ 水果；还想要就 85% 黑巧 1–2 小格。'},
  {t:'经期嘴馋', s:'热姜枣茶 / 红豆汤小碗 + 坚果几颗；不是意志力差，先睡够。'},
  {t:'深夜饿了', s:'无糖酸奶 + 半根香蕉，或热牛奶；吃完刷牙结束进食。'}
];

/* ---------------- 塑形与训练 ---------------- */
const WORKOUT_META = {
  A:{name:'力量 A · 下肢 + 核心', short:'力量A', minutes:22, icon:'dumbbell', desc:'臀腿稳定 + 核心抗旋转；经期/黄体期可减组。'},
  B:{name:'力量 B · 上肢 + 核心', short:'力量B', minutes:22, icon:'dumbbell', desc:'推、拉、肩背与核心；办公室久坐很友好。'},
  C:{name:'15 分钟加班版', short:'加班版', minutes:15, icon:'clock', desc:'没时间也不放弃：全身循环 2 轮 + 拉伸。'},
  D:{name:'有氧 30 分钟', short:'有氧', minutes:30, icon:'heart', desc:'快走、慢跑、跳舞或跟练：能说话不能唱歌。'},
  S:{name:'经期舒缓 · 10 分钟', short:'舒缓', minutes:10, icon:'leaf', desc:'慢踏步、猫牛式、轻柔拉伸和慢呼吸；经期累了，只做这个也很好。'}
};
function buildWorkout(type){
  const steps = [];
  const add = (t, sec, kind) => steps.push({t, sec, kind: kind||'work'});
  const block = (title, a, aSec, b, bSec, restSec, rounds) => {
    for(let r=1; r<=rounds; r++){
      add(`${title} · 第 ${r}/${rounds} 轮 · ${a}`, aSec, 'work');
      if(b) add(`${title} · 第 ${r}/${rounds} 轮 · ${b}`, bSec, 'work');
      if(restSec) add(`休息 ${restSec} 秒 · 喝口水、调呼吸`, restSec, 'rest');
    }
  };
  if(type === 'A'){
    add('热身 · 原地踏步', 60); add('热身 · 开合跳（可换原地抬膝）', 60); add('热身 · 肩髋踝绕环', 60);
    block('超级组 1', '深蹲 12–15 次', 45, '臀桥 15–20 次', 45, 40, 3);
    block('超级组 2', '箭步蹲 每侧 8–10 次', 45, '平板支撑', 40, 40, 3);
    block('超级组 3', '鸟狗式 每侧 8 次', 40, '臀桥 15 次（顶峰停 1 秒）', 40, 35, 2);
    add('放松 · 猫牛式', 40, 'rest'); add('放松 · 臀腿拉伸', 40, 'rest'); add('放松 · 慢呼吸 4 轮', 40, 'rest');
  } else if(type === 'B'){
    add('热身 · 原地踏步', 60); add('热身 · 原地抬膝', 60); add('热身 · 肩绕环 + 靠墙天使', 60);
    block('超级组 1', '跪姿俯卧撑 8–12 次', 45, '鸟狗式 每侧 8 次', 45, 40, 3);
    block('超级组 2', '靠墙天使 12 次', 45, '平板支撑', 40, 45, 3);
    block('超级组 3', '跪姿俯卧撑 8 次', 40, '平板支撑 30 秒', 40, 40, 2);
    add('放松 · 猫牛式', 40, 'rest'); add('放松 · 胸肩拉伸', 40, 'rest'); add('放松 · 慢呼吸 4 轮', 40, 'rest');
  } else if(type === 'C'){
    add('热身 · 原地踏步', 60); add('热身 · 关节绕环', 60);
    for(let r=1; r<=3; r++){
      add(`循环 · 第 ${r}/3 轮 · 深蹲 12 次`, 45);
      add(`循环 · 第 ${r}/3 轮 · 跪姿俯卧撑 8 次`, 40);
      add(`循环 · 第 ${r}/3 轮 · 臀桥 15 次`, 45);
      add(`循环 · 第 ${r}/3 轮 · 平板支撑 30–40 秒`, 35);
      if(r < 3) add('休息 60 秒 · 别急着坐下', 60, 'rest');
    }
    add('放松 · 猫牛式', 55, 'rest'); add('放松 · 全身拉伸', 55, 'rest'); add('放松 · 慢呼吸 4 轮', 55, 'rest');
  } else if(type === 'S'){
    add('慢下来 · 原地轻踏步 + 肩颈放松', 90);
    add('猫牛式 · 跟着呼吸慢慢动', 60, 'rest');
    add('婴儿式 · 额头放松（膝盖不适可垫枕）', 60, 'rest');
    add('坐姿胸肩打开 · 靠墙天使慢版', 60, 'rest');
    add('臀腿轻柔拉伸 · 左右各 30 秒', 90, 'rest');
    add('4-4-6 慢呼吸 · 吸气 4 · 停 4 · 呼气 6', 150, 'rest');
    add('4-4-6 慢呼吸 · 肩膀松下来，准备结束', 90, 'rest');
  } else {
    add('快走热身 · 微微出汗', 180);
    add('稳态有氧 · 快走 / 慢跑 / 跳舞 / 跟练', 1440);
    add('拉伸放松 · 小腿 + 臀腿 + 呼吸', 180, 'rest');
  }
  return {type, name: WORKOUT_META[type].name, steps};
}
const EXERCISES = [
  {n:'深蹲', cat:'下肢', tag:'臀腿', how:'双脚与肩同宽或略宽，脚尖微外展；想象向后坐椅子，膝盖朝脚尖方向，臀部发力站起。', wrong:'膝盖内扣、塌腰、脚尖离地。', low:'扶椅背做浅蹲，或从“坐下—站起”开始。'},
  {n:'臀桥', cat:'下肢', tag:'臀腿 / 腰背', how:'仰卧屈膝，脚跟靠近臀部；呼气时夹臀把骨盆抬起，顶峰停 1 秒再缓慢落下。', wrong:'用腰硬顶、骨盆前倾、脚离地。', low:'减小幅度，只抬到腰臀成一直线。'},
  {n:'箭步蹲', cat:'下肢', tag:'臀腿 / 平衡', how:'一脚向前迈一大步，前后膝都约 90°；身体保持直立，前脚发力回到站姿。', wrong:'前膝内扣、步子太小、身体前倾。', low:'扶墙做原地分腿蹲，或后脚垫高降低难度。'},
  {n:'跪姿俯卧撑', cat:'上肢', tag:'胸肩 / 手臂', how:'双手略宽于肩，膝盖着地，从头到膝呈直线；肘部约 45° 弯曲，胸口靠近地面后推起。', wrong:'撅臀、低头、肘部完全外展。', low:'双手扶在桌沿/墙上做上斜俯卧撑。'},
  {n:'平板支撑', cat:'核心', tag:'核心 / 全身', how:'前臂撑地，肘在肩下；收紧腹部和臀部，头—背—臀—脚踝成直线，正常呼吸。', wrong:'塌腰、撅臀、憋气。', low:'双手扶高台做上斜平板，或缩短到 15 秒×3。'},
  {n:'鸟狗式', cat:'核心', tag:'核心 / 腰背', how:'四点跪姿，手在肩下、膝在髋下；同时伸直对侧手和腿到与躯干同高，停 2 秒换边。', wrong:'骨盆左右晃、腰部下塌、抬太高。', low:'先只伸腿，或只伸手，稳定后再对角。'},
  {n:'开合跳', cat:'有氧', tag:'心肺 / 热身', how:'双脚开合跳的同时双臂上举，前脚掌轻柔落地，保持膝微屈。', wrong:'落地太重、膝盖僵直。', low:'改为“左右点步 + 手臂上举”，无跳跃也有效。'},
  {n:'高抬腿', cat:'有氧', tag:'心肺 / 髋', how:'原地快速交替抬膝到髋部高度，核心收紧，前脚掌落地。', wrong:'含胸驼背、身体后仰。', low:'慢速原地抬膝，手扶墙保持平衡。'},
  {n:'原地慢跑', cat:'有氧', tag:'心肺', how:'小步幅原地跑，手臂自然摆动，保持能说短句的强度。', wrong:'步幅过大、憋气冲刺。', low:'原地踏步 + 摆臂。'},
  {n:'爬楼梯', cat:'有氧', tag:'心肺 / 臀腿', how:'上楼时全脚掌踩实，身体微前倾，臀腿发力；下楼建议乘电梯保护膝盖。', wrong:'扶栏杆用力拉、两步并一步冲。', low:'只上不下，1–2 层为一组，量力而行。'},
  {n:'猫牛式', cat:'拉伸', tag:'腰背 / 放松', how:'四点跪姿，吸气抬头拱背（牛式），呼气低头含胸拱背（猫式），缓慢流动 6–8 次。', wrong:'速度太快、脖子僵硬。', low:'幅度缩小，只动骨盆和腰背。'},
  {n:'靠墙天使', cat:'拉伸', tag:'肩背 / 体态', how:'背靠墙站立，后脑、上背、臀部贴墙；手臂像“W”一样贴墙缓慢上滑，再慢慢下拉。', wrong:'耸肩、腰部离墙、用力压肩。', low:'离墙 10cm 做徒手动作，重点找肩胛骨滑动。'}
];
const EX_CATS = ['全部','下肢','上肢','核心','有氧','拉伸'];
const WEEK_PLAN = [
  {wd:1, name:'力量 A', kind:'A'}, {wd:2, name:'碎片活动', kind:'walk'}, {wd:3, name:'休息 / 拉伸', kind:'rest'},
  {wd:4, name:'力量 B', kind:'B'}, {wd:5, name:'休息 / 散步', kind:'rest'}, {wd:6, name:'有氧 30min', kind:'D'}, {wd:0, name:'休息', kind:'rest'}
];

/* ---------------- 养生调理 ---------------- */
const CARE_CHECKS = [
  {id:'sleep', t:'今晚 23:00 前放下手机', s:'睡够 7–8 小时，比多练一组更重要'},
  {id:'move', t:'每坐 45–60 分钟起身走 2 分钟', s:'接水、拉伸、看看远处'},
  {id:'sun', t:'出门晒 10–15 分钟太阳', s:'帮助维生素 D 合成，也帮情绪充电'},
  {id:'warm', t:'经期/怕冷：热敷或泡脚 15 分钟', s:'水温 40℃ 左右，别烫伤；糖尿病/下肢血管问题先问医生'},
  {id:'breath', t:'做 1 轮舒缓呼吸', s:'吸气 4 秒 — 停 4 秒 — 呼气 6 秒'}
];
const CARE_TABS = {
  period:{name:'经期暖养', icon:'drop', items:[
    {h:'热敷小腹', p:'40–45℃ 热水袋或热毛巾，每次 15–20 分钟，隔着衣物防烫伤。对痛经的舒适感有帮助；如果疼痛越来越重或止痛药也压不住，请就医排查。'},
    {h:'温水泡脚', p:'40℃ 左右、15–20 分钟即可，水位过踝。糖尿病、下肢静脉问题或皮肤破损者先咨询医生；泡完擦干保暖。'},
    {h:'一杯温热的', p:'怕冷、没有血糖问题时，可以喝淡姜枣茶或红豆汤（少糖）。它们是食物，不是药；胃不舒服或容易上火就减量。'},
    {h:'吃得“暖”一点', p:'猪肝、鸭血、瘦牛肉、菠菜、黑木耳配橙子/彩椒补铁；三餐规律，少酒、少浓咖啡，冰饮按自己肠胃感受来，不必被“禁忌”绑架。'}
  ]},
  pms:{name:'经前舒心', icon:'flower', items:[
    {h:'先稳血糖', p:'经前容易馋甜和高油：每餐先吃蛋白和蔬菜，再吃主食；把甜食安排到正餐后，通常比空腹吃更不容易失控。'},
    {h:'少盐少酒少咖啡因', p:'经前 1 周减少重口外卖、酒精和过量咖啡，有助于减轻水肿、乳房胀和睡眠变浅。'},
    {h:'陈皮玫瑰饮（日常辅助）', p:'陈皮 1–2 片 + 玫瑰花 2–3 朵，温水冲泡。孕期、哺乳期或正在服药请先问医生；胃酸多、易腹泻者减少。'},
    {h:'给自己 10 分钟', p:'慢走、听歌、腹式呼吸或写两句情绪记录。如果经前情绪低落/焦虑明显影响工作生活，或每次都需要硬扛，建议看妇科或心理专业。'}
  ]},
  daily:{name:'日常气血', icon:'leaf', items:[
    {h:'补铁优先吃“血红素铁”', p:'瘦红肉、鸭血、猪肝（每周 1 次、20–50g 即可）吸收率更高；搭配维 C 的蔬果；饭后 1 小时内尽量不喝浓茶和咖啡。'},
    {h:'补钙别只靠骨头汤', p:'奶 300ml、无糖酸奶、豆腐/豆干、芝麻、小鱼小虾和深色蔬菜更实在；规律晒太阳或按医嘱补维生素 D。'},
    {h:'红枣桂圆要适量', p:'红枣/桂圆糖分高，当甜味点缀 2–3 颗就好，不能代替补铁治疗；贫血要靠铁剂/饮食并在医生指导下复查。'},
    {h:'气血不是靠“补品”堆出来的', p:'睡够 7–8 小时、每周 2–3 次力量训练、吃够蛋白，比任何昂贵补品更基础。不要自行服用中成药或偏方。'}
  ]},
  sleep:{name:'睡眠安神', icon:'moon', items:[
    {h:'固定起床时间', p:'比强迫自己早睡更有效：每天同一时间起床，白天晒点太阳，夜里更容易困。'},
    {h:'睡前 1 小时降速', p:'调暗灯光、洗个温水澡或泡脚、把明天的事写下来；咖啡因尽量下午 2 点前喝完。'},
    {h:'4-4-6 舒缓呼吸', p:'吸气 4 秒、停 4 秒、呼气 6 秒，做 8–10 轮；如果头晕或不适，恢复自然呼吸，别勉强。'},
    {h:'别把“睡不够”当成意志力问题', p:'长期失眠、打鼾憋醒、白天严重疲倦，建议就医评估；经前睡眠变差常见，但不该长期硬扛。'}
  ]}
};
const RED_FLAGS = [
  '月经停止 3 个月以上（排除怀孕），或周期突然变得非常不规律',
  '经量突然明显增多、经期超过 8 天、非经期出血，或痛经越来越重',
  '持续头晕、眼前发黑、心慌、掉发明显或怕冷乏力（建议查血常规/铁蛋白/甲状腺）',
  '体重快速下降、暴食后催吐/过度运动、对体重极度焦虑',
  '经前情绪低落、焦虑或失控感明显影响生活',
  '孕期：阴道出血、宫缩、流液、头晕头痛胸痛、胎动异常'
];

/* ---------------- 孕期/产后 ---------------- */
const PREG_WEIGHT = [
  {key:'low', l:'孕前 BMI < 18.5（偏瘦）', lo:11, hi:16},
  {key:'normal', l:'孕前 BMI 18.5–23.9（正常）', lo:8, hi:14},
  {key:'over', l:'孕前 BMI 24–27.9（超重）', lo:7, hi:11},
  {key:'obese', l:'孕前 BMI ≥ 28（肥胖）', lo:5, hi:9}
];
const PREG_NUTRITION = [
  {t:'叶酸 400 μg / 天', s:'从计划怀孕前 3 个月开始，至少持续至孕早期；具体是否继续整个孕期遵医嘱。'},
  {t:'铁：常吃含铁食物', s:'每天 1–2 个鸡蛋、50–100g 瘦肉；每周 1–2 次动物血或肝脏，每次 20–50g；配维 C 蔬果。'},
  {t:'碘盐 + 富碘食物', s:'坚持吃加碘盐；每周 1–2 次海带、紫菜或裙带菜（甲状腺疾病请先问医生）。'},
  {t:'钙：奶 300–500ml', s:'孕中晚期每天奶 300–500ml；豆腐、芝麻、绿叶菜也是好来源；需要时遵医嘱补钙。'},
  {t:'维生素 D & 蛋白', s:'日晒不足时遵医嘱补维 D；孕中晚期适量增加鱼、禽、蛋、瘦肉，支持宝宝生长。'},
  {t:'孕吐时别硬吃“标准餐”', s:'少量多餐，保证每天至少约 130g 碳水（如粥、面条、苏打饼干）；吃不下或体重下降明显要就医。'}
];
const PREG_AVOID = [
  '禁烟酒、远离二手烟；咖啡因每天不超过约 200mg（约 1 杯拿铁）',
  '不吃生鱼生肉、流心蛋、未杀菌奶及冷切熟食；生熟分开、彻底加热',
  '避免高汞鱼（鲨鱼、剑鱼、方头鱼、大眼金枪鱼），三文鱼/鳕鱼/虾可适量',
  '动物肝脏按量（每次 20–50g），不要天天吃或额外吃动物肝制品；补充剂先问产科医生',
  '不自行喝中药、花草茶或减肥/排毒类产品；任何减脂缺口都不适合孕期'
];
const P2M = {
  early:{l:'孕早期（<14 周）', kcal:'能量同孕前，不额外增加', tip:'重点叶酸、碘、铁；孕吐明显就少量多餐，先保证主食。'},
  mid:{l:'孕中期（14–27 周）', kcal:'每日约 +300 kcal', tip:'增加奶、鱼、禽、蛋、瘦肉；开始规律记录体重。'},
  late:{l:'孕晚期（≥28 周）', kcal:'每日约 +450 kcal', too:'', tip:'继续优质蛋白和钙铁；关注胎动，按产检安排监测。'}
};
function pregWeightRange(bmi){
  if(bmi < 18.5) return PREG_WEIGHT[0];
  if(bmi < 24) return PREG_WEIGHT[1];
  if(bmi < 28) return PREG_WEIGHT[2];
  return PREG_WEIGHT[3];
}

/* ---------------- 主题 ---------------- */
const THEMES = [
  {id:'blush', name:'初樱', sw1:'#d9839b', sw2:'#fbe0e6'},
  {id:'cream', name:'杏桃', sw1:'#d39566', sw2:'#f9e6d5'},
  {id:'lavender', name:'雾紫', sw1:'#9f92bb', sw2:'#eae4f5'},
  {id:'dusk', name:'夜莓', sw1:'#e69bb2', sw2:'#452c39'}
];

/* ---------------- 状态与持久化 ---------------- */
function defaultState(){
  const t = todayStr();
  return {
    v:1,
    isSample:true,
    profile:{age:28, height:162, weight:58, waist:74, hip:94, neck:32, activity:1.375, goal:'cut', prePregWeight:null},
    settings:{theme:'blush', mode:'cycle', cycleLength:28, periodLength:5, lastPeriod:addDays(t,-9), lmp:addDays(t,-9), irregular:false, cycleStage:'regular', pausePredict:false},
    logs:{},          // 周期日记录: date -> {flow,pain,symptoms,mood,energy,sleep,note}
    checkins:{},      // 每日状态: date -> {energy,mood,sleep}
    water:{},         // date -> ml
    dietLogs:{},      // date -> [{id,meal,name,grams,kcal,pro,fat,carb}]
    trainLogs:[],     // [{id,date,type,name,minutes}]
    care:{},          // date -> {done:[ids]}
    weights:[],       // [{id,date,weight,waist}]
    customFoods:[],   // [{id,name,kcal,pro,fat,carb}] 每 1 份的自建食物
    lastBackupAt:null,
    dietPrefs:{swap:0}
  };
}
let state = defaultState();
let ui = {
  route: 'home',
  dietDate: null,        // 饮食/饮水补记日期，null 表示今天
  careDate: null,        // 养护清单补记日期
  checkinDate: null,     // 每日状态补记日期
  calMonth: null,        // 'YYYY-MM'
  dietTab: 'plan',       // plan | log | library | takeout | nutrition
  foodCat: '全部',
  foodQuery: '',
  foodTag: '全部',
  exCat: '全部',
  careTab: 'period',
  breathRun: false,
  chartRange: 'all',
  weightRange: '30',     // 30 | 90 | all
  weightMetric: 'weight' // weight | waist
};

function normalizeState(raw){
  const def = defaultState();
  const s = (raw && typeof raw === 'object') ? raw : {};
  const out = Object.assign({}, def, s);
  out.v = 1;
  out.profile = Object.assign({}, def.profile, s.profile || {});
  const p = out.profile;
  p.age = clamp(Math.round(safeNum(p.age, 28)), 12, 80);
  p.height = clamp(safeNum(p.height, 162), 120, 220);
  p.weight = clamp(safeNum(p.weight, 58), 30, 250);
  p.waist = clamp(safeNum(p.waist, 74), 40, 180);
  p.hip = clamp(safeNum(p.hip, 94), 50, 200);
  p.neck = clamp(safeNum(p.neck, 32), 20, 70);
  p.activity = ACTIVITY_OPTS.some(a => Math.abs(a.v - safeNum(p.activity,1.375)) < .001) ? safeNum(p.activity,1.375) : 1.375;
  p.goal = ['cut','keep','gain'].includes(p.goal) ? p.goal : 'cut';
  p.prePregWeight = p.prePregWeight ? clamp(safeNum(p.prePregWeight, p.weight), 30, 250) : null;
  out.settings = Object.assign({}, def.settings, s.settings || {});
  const st = out.settings;
  if(!THEMES.some(t => t.id === st.theme)) st.theme = 'blush';
  if(!['cycle','pregnant','postpartum'].includes(st.mode)) st.mode = 'cycle';
  st.cycleLength = clamp(Math.round(safeNum(st.cycleLength, 28)), 21, 60);
  st.periodLength = clamp(Math.round(safeNum(st.periodLength, 5)), 2, 10);
  if(!parseDay(st.lastPeriod)) st.lastPeriod = def.settings.lastPeriod;
  if(!parseDay(st.lmp)) st.lmp = parseDay(st.lmp) || def.settings.lmp;
  st.irregular = !!st.irregular;
  if(!CYCLE_STAGES.some(x => x.v === st.cycleStage)) st.cycleStage = 'regular';
  st.pausePredict = !!st.pausePredict;
  if(st.cycleStage === 'postmenopause') st.pausePredict = true;
  else if(!s.settings || typeof s.settings.pausePredict !== 'boolean') st.pausePredict = false;
  out.logs = (s.logs && typeof s.logs === 'object') ? s.logs : {};
  out.checkins = (s.checkins && typeof s.checkins === 'object') ? s.checkins : {};
  out.water = (s.water && typeof s.water === 'object') ? s.water : {};
  out.dietLogs = (s.dietLogs && typeof s.dietLogs === 'object') ? s.dietLogs : {};
  out.care = (s.care && typeof s.care === 'object') ? s.care : {};
  out.trainLogs = Array.isArray(s.trainLogs) ? s.trainLogs.filter(x => x && x.date) : [];
  out.weights = Array.isArray(s.weights) ? s.weights.filter(x => x && parseDay(x.date) && Number.isFinite(+x.weight)) : [];
  out.customFoods = Array.isArray(s.customFoods) ? s.customFoods
    .filter(x => x && typeof x.name === 'string' && x.name.trim() && Number.isFinite(+x.kcal))
    .slice(0, 100)
    .map(x => ({id: x.id || uid(), name: String(x.name).trim().slice(0, 24), kcal: clamp(Math.round(+x.kcal), 0, 5000), pro: clamp(r1(safeNum(x.pro, 0)), 0, 300), fat: clamp(r1(safeNum(x.fat, 0)), 0, 300), carb: clamp(r1(safeNum(x.carb, 0)), 0, 500)})) : [];
  out.lastBackupAt = (typeof s.lastBackupAt === 'string' && Number.isFinite(Date.parse(s.lastBackupAt))) ? s.lastBackupAt : null;
  out.dietPrefs = Object.assign({swap:0}, s.dietPrefs || {});
  out.dietPrefs.swap = ((Math.round(safeNum(out.dietPrefs.swap,0)) % 4) + 4) % 4;
  if(typeof s.isSample !== 'boolean') out.isSample = false;
  return out;
}
function loadState(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  }catch(e){
    return defaultState();
  }
}
function save(){
  try{
    localStorage.setItem(LS_KEY, JSON.stringify(state));
    return true;
  }catch(e){
    toast('浏览器存储空间不足，请到「我的」导出备份后清理');
    return false;
  }
}

/* ---------------- 周期引擎 ----------------
   预测口径（参考公开周期统计研究并本地实现）：
   · 相邻两次经期开始日相差 15–90 天，才算一个完整周期；
   · 完整周期满 3 个后，取最近 6 个周期的中位数作为个人周期长度；
     不满 3 个时用你在周期设置里填的周期长度，并标「初步估算」；
   · 下次经期给范围不给单日：近 6 个周期标准差 < 1.5 天且规律，给 ±1 天（3 天窗口），否则给 ±2 天（5 天窗口）；
   · 周期不规律、围绝经期、暂停预测或已绝经时不显示易孕窗口，也不估算下次经期；
   · 预测只作生活参考，不能用于避孕或判断排卵。
---------------------------------------------------------------- */
function medianNums(arr){
  if(!arr.length) return null;
  const s = arr.slice().sort((a,b) => a-b), mid = Math.floor(s.length/2);
  return s.length % 2 ? s[mid] : (s[mid-1] + s[mid]) / 2;
}
function stdDevNums(arr){
  if(arr.length < 2) return null;
  const mean = arr.reduce((a,b) => a+b, 0) / arr.length;
  return Math.sqrt(arr.reduce((a,b) => a + (b-mean)*(b-mean), 0) / arr.length);
}
function periodRangesFromLogs(){
  const st = state.settings;
  const dates = Object.keys(state.logs || {})
    .filter(d => state.logs[d] && +state.logs[d].flow >= 1 && parseDay(d))
    .sort();
  let ranges = [];
  for(const d of dates){
    const last = ranges[ranges.length - 1];
    if(last && diffDays(last.end, d) <= 1) last.end = d;
    else ranges.push({start:d, end:d});
  }
  if(parseDay(st.lastPeriod)){
    const lp = st.lastPeriod;
    const covered = ranges.some(r => r.start <= lp && lp <= r.end);
    if(!covered) ranges.push({start:lp, end:addDays(lp, Math.max(0, st.periodLength - 1))});
  }
  ranges.sort((a,b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
  const merged = [];
  for(const r of ranges){
    const last = merged[merged.length - 1];
    if(last && diffDays(last.end, r.start) <= 1) last.end = r.end > last.end ? r.end : last.end;
    else merged.push({start:r.start, end:r.end});
  }
  return merged;
}
function cyclePrediction(dateStr){
  const st = state.settings;
  const today = dateStr || todayStr();
  const ranges = periodRangesFromLogs().filter(r => r.start <= today);
  const starts = ranges.map(r => r.start);
  const complete = [];
  for(let i = 1; i < starts.length; i++){
    const gap = diffDays(starts[i-1], starts[i]);
    if(gap >= 15 && gap <= 90) complete.push(gap);
  }
  const recent = complete.slice(-6);
  const formal = complete.length >= 3;
  const manual = clamp(Math.round(safeNum(st.cycleLength, 28)), 21, 60);
  const med = medianNums(recent);
  const cycleDays = (formal && med != null) ? clamp(Math.round(med), 15, 90) : manual;
  const sd = recent.length >= 2 ? stdDevNums(recent) : null;
  const variation = recent.length >= 2 ? Math.max(...recent) - Math.min(...recent) : null;
  const postmenopause = st.cycleStage === 'postmenopause';
  const paused = postmenopause || !!st.pausePredict;
  const perimenopause = st.cycleStage === 'perimenopause';
  const irregular = !!st.irregular || perimenopause;
  const halfWindow = (formal && sd != null && sd < 1.5 && !irregular) ? 1 : 2;
  const lastStart = starts.length ? starts[starts.length - 1] : null;
  let nextStart = null, windowStart = null, windowEnd = null, daysToNext = null;
  if(!paused && lastStart){
    nextStart = addDays(lastStart, cycleDays);
    let guard = 0;
    // 预测日已经明显过去且没有新记录：滚到下一个未来周期，不给过期日期
    while(diffDays(nextStart, today) > 2 && guard++ < 36) nextStart = addDays(nextStart, cycleDays);
    windowStart = addDays(nextStart, -halfWindow);
    windowEnd = addDays(nextStart, halfWindow);
    daysToNext = diffDays(today, nextStart);
  }
  return {
    lastStart, today, cycleDays, manualDays:manual, completeCycles:complete.length,
    recentCycleLengths:recent, formal, sd, variation, halfWindow, windowDays:halfWindow*2+1,
    nextStart, windowStart, windowEnd, daysToNext, paused, postmenopause, perimenopause, irregular,
    source: formal ? 'history' : 'manual'
  };
}
function cycleInfo(dateStr){
  const d = dateStr || todayStr();
  const st = state.settings, p = state.profile;
  if(st.mode === 'pregnant'){
    const lmp = parseDay(st.lmp) ? st.lmp : null;
    if(!lmp){
      return {mode:'pregnant', valid:false, phase:'pregnant', phaseInfo:phaseMeta('pregnant'), day:0, week:0, wd:0, stageKey:'early', stage:'孕早期', dueDate:null};
    }
    const days = Math.max(0, diffDays(lmp, d));
    const week = Math.floor(days/7), wd = days % 7;
    const stageKey = days < 98 ? 'early' : (days < 196 ? 'mid' : 'late');
    const stage = stageKey === 'early' ? '孕早期' : stageKey === 'mid' ? '孕中期' : '孕晚期';
    return {
      mode:'pregnant', valid:true, phase:'pregnant', phaseInfo:phaseMeta('pregnant'),
      days, week, wd, stageKey, stage, lmp, dueDate:addDays(lmp, 280),
      progress: clamp(Math.round(days/280*100), 0, 100),
      preBmi: p.prePregWeight ? p.prePregWeight / Math.pow(p.height/100, 2) : null
    };
  }
  if(st.mode === 'postpartum'){
    return {mode:'postpartum', valid:true, phase:'postpartum', phaseInfo:phaseMeta('postpartum'), phaseKey:'postpartum'};
  }
  const pred = cyclePrediction(d);
  if(st.cycleStage === 'postmenopause'){
    return {
      mode:'cycle', valid:true, paused:true, postmenopause:true, perimenopause:false,
      phase:'postmenopause', phaseKey:'postmenopause', phaseInfo:phaseMeta('postmenopause'),
      day:null, cycleLength:null, configuredCycleLength:st.cycleLength, periodLength:st.periodLength,
      cycleStage:'postmenopause', irregular:true, prediction:pred, progress:4
    };
  }
  const L = pred.cycleDays;
  const lastStart = pred.lastStart || st.lastPeriod;
  const diff = diffDays(lastStart, d);
  const cd = ((diff % L) + L) % L + 1;
  const ov = Math.max(st.periodLength + 1, L - 14);
  let phase = 'luteal';
  if(cd <= st.periodLength) phase = 'menstrual';
  else if(cd < Math.max(st.periodLength + 1, ov - 1)) phase = 'follicular';
  else if(cd <= ov + 1) phase = 'ovulation';
  return {
    mode:'cycle', valid:true, phase, phaseKey:phase, phaseInfo:phaseMeta(phase),
    day:cd, cycleLength:L, configuredCycleLength:st.cycleLength, periodLength:st.periodLength, ovulationDay:ov,
    daysToNext:pred.daysToNext, nextStart:pred.nextStart,
    windowStart:pred.windowStart, windowEnd:pred.windowEnd,
    paused:pred.paused, formal:pred.formal, completeCycles:pred.completeCycles, halfWindow:pred.halfWindow,
    irregular:pred.irregular, perimenopause:pred.perimenopause, cycleStage:st.cycleStage,
    prediction:pred, progress: clamp(Math.round(cd/L*100), 4, 100)
  };
}
function dayIsPeriod(dateStr){
  const st = state.settings;
  if(st.mode !== 'cycle' || st.cycleStage === 'postmenopause') return false;
  const ci = cycleInfo(dateStr);
  if(ci.paused || ci.day == null) return false;
  return ci.day <= st.periodLength;
}
function dayIsFertile(dateStr){
  const st = state.settings;
  if(st.mode !== 'cycle' || st.cycleStage === 'postmenopause') return false;
  const ci = cycleInfo(dateStr);
  if(ci.paused || ci.day == null) return false;
  return ci.day >= ci.ovulationDay - 2 && ci.day <= ci.ovulationDay + 1;
}

/* ---------------- 身体与饮食目标计算 ---------------- */
function calcPlan(dateStr){
  const p = state.profile;
  const d = dateStr || todayStr();
  const ci = cycleInfo(d);
  const w = p.weight, h = p.height, age = p.age, act = p.activity;
  const bmr = 10*w + 6.25*h - 5*age - 161;
  const tdee = bmr * act;
  let goalKey = p.goal;
  let gp = GOAL_PARAMS[goalKey];
  let extra = 0, hitFloor = false, target = 0;
  let modeNote = '';
  if(ci.mode === 'pregnant'){
    goalKey = 'keep';
    gp = {ppk:1.5, fatPct:0.28, delta:ci.stageKey === 'late' ? 450 : ci.stageKey === 'mid' ? 300 : 0, label:'孕期营养'};
    target = tdee + gp.delta;
    modeNote = ci.stageKey === 'late' ? '孕晚期每日约 +450 kcal，不设减脂缺口' : ci.stageKey === 'mid' ? '孕中期每日约 +300 kcal，不设减脂缺口' : '孕早期能量同孕前，不设减脂缺口';
  } else if(ci.mode === 'postpartum'){
    goalKey = 'keep';
    gp = {ppk:1.6, fatPct:0.28, delta:300, label:'产后哺乳'};
    target = tdee + 300;
    modeNote = '哺乳期不主动减脂：维持能量 + 约 300 kcal，具体遵医嘱/营养师';
  } else {
    target = tdee + gp.delta;
    if(goalKey === 'cut' && target < 1200){
      target = 1200; hitFloor = true;
    }
    if(goalKey === 'cut' && ci.phase === 'luteal'){
      extra = 120;
      modeNote = '黄体期弹性 +120 kcal（可选，不是必须吃满）';
    } else if(goalKey === 'cut' && ci.phase === 'menstrual'){
      modeNote = '经期不额外加缺口：不舒服就吃到维持，优先补铁和睡眠';
    }
    if(p.bmiWarn) modeNote = '';
    if(goalKey === 'cut' && bmiValue(w,h) < 18.5){
      goalKey = 'keep'; gp = GOAL_PARAMS.keep; target = tdee; extra = 0; hitFloor = false;
      modeNote = 'BMI 偏瘦：不建议继续减脂，已切换为维持体重';
    }
  }
  const baseTarget = target;
  const effectiveTarget = Math.max(1100, target + extra);
  const protG = w * gp.ppk;
  let fatG = effectiveTarget * gp.fatPct / 9;
  let carbG = (effectiveTarget - protG*4 - fatG*9) / 4;
  if(carbG < 60){
    carbG = 60;
    fatG = Math.max(25, (effectiveTarget - protG*4 - carbG*4) / 9);
  }
  const bmi = bmiValue(w, h);
  let bf, bfNote;
  if(p.waist && p.hip && p.neck && p.waist + p.hip > p.neck + 10 && p.neck < p.waist){
    const wIn = p.waist/2.54, hIn = p.hip/2.54, nIn = p.neck/2.54, htIn = h/2.54;
    bf = 495 / (1.29579 - 0.35004*Math.log10(wIn + hIn - nIn) + 0.22100*Math.log10(htIn)) - 450;
    bf = clamp(bf, 2, 65);
    bfNote = '美国海军法 · 误差约 ±3%';
  } else {
    bf = clamp(1.20*bmi + 0.23*age - 5.4, 2, 65);
    bfNote = '身高体重推算 · 误差约 ±5%';
  }
  const weeklyLo = w * 0.005, weeklyHi = w * 0.01;
  return {
    bmr, tdee, bmi, bmiLabel: bmi<18.5?'偏瘦':bmi<24?'正常':bmi<28?'超重':'肥胖',
    bf, bfNote, baseTarget, effectiveTarget, extra, protG, fatG, carbG, gp, goalKey,
    hitFloor, modeNote, ci, weeklyLo, weeklyHi
  };
}
function bmiValue(w,h){ return w / Math.pow(h/100, 2); }

function mealPlanFor(plan){
  const ci = plan.ci;
  const goalForMeals = ci.mode === 'cycle' ? plan.goalKey : 'keep';
  const base = mealsFor(state.profile.activity, goalForMeals);
  const swap = state.dietPrefs.swap || 0;
  return base.map(m => buildMeal(swappedMeal(m, swap), plan));
}
function dayDietSummary(dateStr){
  const list = state.dietLogs[dateStr] || [];
  const sum = {kcal:0, pro:0, fat:0, carb:0, n:list.length};
  for(const it of list){
    sum.kcal += +it.kcal||0; sum.pro += +it.pro||0; sum.fat += +it.fat||0; sum.carb += +it.carb||0;
  }
  return sum;
}
function waterTarget(ci){
  if(ci && ci.mode === 'pregnant') return 1700;
  if(ci && ci.mode === 'postpartum') return 2100;
  return 1600;
}
function todayCheckin(){
  return state.checkins[todayStr()] || {};
}
function todayLog(){
  return state.logs[todayStr()] || {};
}
function activeCheckinDate(){
  return normalizeRecordDate(ui.checkinDate || todayStr());
}
function ensureCheckin(dateStr){
  const k = normalizeRecordDate(dateStr || todayStr());
  if(!state.checkins[k] || typeof state.checkins[k] !== 'object') state.checkins[k] = {};
  return state.checkins[k];
}
function careForDate(dateStr){
  const k = normalizeRecordDate(dateStr || todayStr());
  if(!state.care[k]) state.care[k] = {done:[]};
  if(!Array.isArray(state.care[k].done)) state.care[k].done = [];
  return state.care[k];
}
function careToday(){
  return careForDate(todayStr());
}