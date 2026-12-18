/* =========================================================
   Part 3 · 饮食（方案 / 记录 / 食物库 / 外食 / 营养）
   ========================================================= */
const DIET_TABS = [
  {v:'plan', l:'今日方案'},
  {v:'log', l:'饮食记录'},
  {v:'library', l:'食物库'},
  {v:'takeout', l:'外食应酬'},
  {v:'nutrition', l:'营养重点'}
];
const MEAL_ORDER = ['早餐','上午加餐','午餐','下午加餐','晚餐','加餐','夜宵'];
const MEAL_NAMES = ['早餐','上午加餐','午餐','下午加餐','晚餐','加餐'];
function defaultMealForNow(){
  const h = new Date().getHours();
  if(h < 10) return '早餐';
  if(h < 14) return '午餐';
  if(h < 17) return '下午加餐';
  if(h < 21) return '晚餐';
  return '加餐';
}
function waterCardHTML(dateStr){
  const today = todayStr();
  const t = normalizeRecordDate(dateStr || today);
  const isToday = t === today;
  const ci = cycleInfo(), water = state.water[t] || 0, wt = waterTarget(ci);
  const pct = clamp(Math.round(water / wt * 100), 0, 100);
  return `<section class="card">
    <div class="card-title">${ic('drop')} ${isToday ? '今日' : mdLabel(t)}饮水 <span class="badge" style="margin-left:auto" data-water-text data-water-date="${t}">${water} / ${wt} ml</span></div>
    <p class="card-desc">${ci.mode==='pregnant' ? '孕期建议约 1700ml；' : ci.mode==='postpartum' ? '哺乳期建议约 2100ml；' : '日常建议 1500–2000ml；'}少量多次，尿色淡黄更理想。${isToday ? '' : ` 正在查看 ${mdLabel(t)} · ${wkLabel(t)} 的饮水记录。`}</p>
    <div class="bar mt12"><i data-water-fill data-water-date="${t}" style="width:${pct}%"></i></div>
    <div class="row wrap mt12">
      <button class="btn soft sm" data-act="water-add" data-ml="250" data-date="${t}">${ic('drop', 'sm')} +250ml</button>
      <button class="btn ghost sm" data-act="water-add" data-ml="500" data-date="${t}">+500ml</button>
      <button class="btn ghost sm" data-act="water-add" data-ml="-250" data-date="${t}">喝多了，减 250</button>
    </div>
  </section>`;
}

function dietSummaryCard(plan){
  const today = todayStr();
  const summaryDate = ui.dietTab === 'log' ? normalizeRecordDate(ui.dietDate || today) : today;
  const diet = dayDietSummary(summaryDate);
  const recordedLabel = summaryDate === today ? '今日已记' : `${mdLabel(summaryDate)} 已记`;
  return `<div class="stats">
    ${statBox('每日目标', String(r0(plan.effectiveTarget)), plan.modeNote ? plan.modeNote : '按身体数据与周期估算', 'kcal')}
    ${statBox('蛋白目标', String(r0(plan.protG)), `约 ${r1(plan.gp.ppk)} g/kg 体重`, 'g')}
    ${statBox(recordedLabel, String(r0(diet.kcal)), diet.n ? `蛋白 ${r0(diet.pro)} g · ${diet.n} 项` : '暂无记录（不代表没吃）', 'kcal')}
  </div>`;
}

function pageDiet(){
  const plan = calcPlan();
  const ci = plan.ci, meta = ci.phaseInfo;
  if(!DIET_TABS.some(x => x.v === ui.dietTab)) ui.dietTab = 'plan';
  const tabs = `<div class="meal-tabs diet-tabs mt12" role="tablist" aria-label="饮食模块">
    ${DIET_TABS.map(x => `<button class="chip${ui.dietTab===x.v ? ' on' : ''}" data-act="diet-tab" data-v="${x.v}">${x.l}</button>`).join('')}
  </div>`;
  let body = '';
  if(ui.dietTab === 'plan') body = dietPlanTab(plan);
  else if(ui.dietTab === 'log') body = dietLogTab(plan);
  else if(ui.dietTab === 'library') body = dietLibraryTab();
  else if(ui.dietTab === 'takeout') body = dietTakeoutTab(plan);
  else body = dietNutritionTab();

  return `<div class="page">
    <div class="page-head">
      <div><h1 class="page-title">饮食与营养</h1><p class="page-sub">${ci.mode==='cycle' ? `${meta.name} · ${meta.nutritionTag}` : ci.mode==='pregnant' ? '孕期 · 不设减脂缺口，吃够关键营养' : '产后哺乳 · 均衡不节食'}</p></div>
    </div>
    <div class="card">
      ${dietSummaryCard(plan)}
      ${plan.modeNote ? `<p class="small muted mt10">${esc(plan.modeNote)}${plan.hitFloor ? '（已保底到女性安全下限 1200 kcal）' : ''}</p>` : ''}
      ${tabs}
    </div>
    <div class="mt12">${body}</div>
    ${pageFooter()}
  </div>`;
}

function dietPlanTab(plan){
  const built = mealPlanFor(plan);
  let tK=0, tP=0, tF=0, tC=0;
  for(const m of built){ tK += m.k; tP += m.p; tF += m.f; tC += m.c; }
  const macroCard = `<section class="card">
    <div class="row between top wrap">
      <div class="card-title">${ic('sparkles')} 今日方案</div>
      <button class="btn ghost sm" data-act="swap-plan">${ic('refresh', 'sm')} 换一组午晚餐</button>
    </div>
    <div class="stats mt12">
      ${statBox('基础代谢 BMR', String(r0(plan.bmr)), 'Mifflin-St Jeor 估算', 'kcal')}
      ${statBox('每日消耗 TDEE', String(r0(plan.tdee)), 'BMR × 活动系数', 'kcal')}
      ${statBox('今日目标', String(r0(plan.effectiveTarget)), plan.extra ? `基础 ${r0(plan.baseTarget)} + 周期弹性 ${plan.extra}` : plan.gp.label, 'kcal')}
    </div>
    <div class="grid cols-3 mt12">
      ${statBox('蛋白', String(r0(plan.protG)), '保肌肉、稳饱腹', 'g')}
      ${statBox('脂肪', String(r0(plan.fatG)), '约 ' + r0(plan.gp.fatPct*100) + '% 供能', 'g')}
      ${statBox('碳水', String(r0(plan.carbG)), '优先全谷薯类', 'g')}
    </div>
    <p class="small muted mt10">${plan.hitFloor ? '已触发热量安全下限 1200 kcal：你的 TDEE 偏低，继续压低缺口既不安全也很难坚持。' : '方案按估算生成：实际吃多吃少 10% 都属正常，不用追求每一克精确。'}</p>
  </section>`;

  const mealCards = built.map(m => `<div class="meal-card">
    <div class="meal-head"><h4>${esc(m.name)} <span class="muted" style="font-family:var(--font-body);font-weight:600;font-size:11px">${m.pct}%</span></h4><span class="kc">${r0(m.k)} kcal</span></div>
    <ul class="food-lines">
      ${m.items.map(it => `<li><span>${esc(it.f.name)}</span><span class="g">${it.g} g</span></li>`).join('')}
    </ul>
    <div class="macros"><span>蛋白 ${r0(m.p)}g</span><span>脂肪 ${r0(m.f)}g</span><span>碳水 ${r0(m.c)}g</span></div>
  </div>`).join('');

  const mealsCard = `<section class="card">
    <div class="card-title">${ic('bowl')} 一日三餐怎么搭 <span class="badge" style="margin-left:auto">共 ${r0(tK)} kcal</span></div>
    <p class="card-desc">克数为可食部生/熟估算（米饭、肉类为熟重），烹调油已计入；蔬菜可多不可少。午餐晚餐点「换一组」可循环鸡胸/鱼虾/牛肉/豆腐与米饭/红薯/燕麦。</p>
    <div class="stack mt12">${mealCards}</div>
    <div class="note mt12"><b>实配合计：</b>约 ${r0(tK)} kcal · 蛋白 ${r0(tP)}g · 脂肪 ${r0(tF)}g · 碳水 ${r0(tC)}g。若今天外食，直接跳到「外食应酬」看替换建议。</div>
  </section>`;

  const prep = `<details class="ex-card">
    <summary>${ic('clock')} 周末 60 分钟备餐 & 日常份量小抄<span class="tag">展开</span></summary>
    <div class="ex-body">
      <p><b>周末 60 分钟：</b>① 先煮一锅杂粮饭/蒸红薯（20 分钟）；② 同时腌/切好鸡胸或牛肉分袋冷冻（10 分钟）；③ 洗切 3 种耐放蔬菜，西兰花/胡萝卜焯水（15 分钟）；④ 煮 4–6 个鸡蛋、分装无糖酸奶与坚果（10 分钟）；⑤ 写 3 天菜单，缺什么补什么（5 分钟）。</p>
      <p><b>日常参考：</b>蔬菜约 500g（深色占一半）、水果 200g、奶 300ml、鸡蛋 1 个、鱼禽肉适量；饮水 1500–2000ml（孕期 1700ml，哺乳期 2100ml）。</p>
      <p><b>没时间做饭：</b>选“现成蛋白 + 一份蔬菜 + 一份主食”组合：即食鸡胸/茶叶蛋/无糖酸奶/豆腐 + 便利店沙拉或烫青菜 + 米饭/红薯/玉米。</p>
      <p><b>外食小口诀：</b>先蛋白 → 菜占半盘 → 主食半份或换粗粮 → 酱汁分装、汤少喝。</p>
    </div>
  </details>`;

  return `<div class="diet-layout">
    <div class="stack">${macroCard}${mealsCard}</div>
    <div class="stack">${waterCardHTML(todayStr())}${prep}
      <section class="card soft"><div class="card-title">${ic('heart')} 不完美也能继续</div><p class="card-desc">今天吃了蛋糕、火锅或外卖，都不需要“明天少吃一顿”来补偿。下一顿回到蛋白 + 蔬菜 + 主食的正常结构就好。长期热量过低可能让你更累、月经紊乱、更容易暴食。</p></section>
    </div>
  </div>`;
}

function dietTrendDayTotals(t){
  const list = state.dietLogs[t] || [];
  if(!list.length) return null;
  let kcal = 0, pro = 0;
  list.forEach(it => { kcal += +it.kcal || 0; pro += +it.pro || 0; });
  return {kcal, pro, n:list.length};
}
function dietTrendData(anchorDate, plan){
  const anchor = normalizeRecordDate(anchorDate || todayStr());
  const days = [];
  for(let i = 6; i >= 0; i--){
    const date = addDays(anchor, -i);
    days.push({date, total:dietTrendDayTotals(date)});
  }
  const recorded = days.filter(d => d.total);
  const target = +plan.effectiveTarget || 1500;
  const protG = +plan.protG || 0;
  const lo = target * 0.9, hi = target * 1.1;
  const avgKcal = recorded.length ? recorded.reduce((a,d) => a + d.total.kcal, 0) / recorded.length : 0;
  const avgPro = recorded.length ? recorded.reduce((a,d) => a + d.total.pro, 0) / recorded.length : 0;
  const protHit = recorded.filter(d => protG > 0 && d.total.pro >= protG * 0.9).length;
  let statusKey = 'sparse', statusText = '';
  if(!recorded.length){
    statusKey = 'empty';
    statusText = '近 7 天暂无饮食记录；没有记录不代表没吃，想起哪笔就补哪笔。';
  } else if(recorded.length < 3){
    statusText = `目前只记了 ${recorded.length} 天，先不评价高低；慢慢记就能看出自己的节奏。`;
  } else if(avgKcal > hi){
    statusKey = 'high';
    statusText = `近 7 天有记录的日均约 ${r0(avgKcal)} kcal，略高于目标区间（${r0(lo)}–${r0(hi)} kcal）；看看哪几天差别大就好，不用责怪自己。`;
  } else if(avgKcal < lo){
    statusKey = 'low';
    statusText = `近 7 天有记录的日均约 ${r0(avgKcal)} kcal，略低于目标区间（${r0(lo)}–${r0(hi)} kcal）；如果只是漏记不用担心，吃得太少时记得给身体补足能量。`;
  } else {
    statusKey = 'near';
    statusText = `近 7 天有记录的日均约 ${r0(avgKcal)} kcal，在目标附近（目标 ${r0(target)} kcal，参考区间 ${r0(lo)}–${r0(hi)} kcal）。`;
  }
  return {anchor, days, recorded, target, protG, lo, hi, avgKcal, avgPro, protHit, statusKey, statusText};
}
function dietTrendChartSVG(data){
  const {days, target, lo, hi, avgKcal, recorded} = data;
  const W = 640, H = 224, L = 56, R = 18, T = 22, B = 38;
  const plotW = W - L - R, plotH = H - T - B, baseY = H - B;
  const vals = recorded.map(d => d.total.kcal);
  const rawMax = Math.max(hi, ...vals, target, 1) * 1.12;
  const tickCands = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
  let tickStep = tickCands[tickCands.length - 1];
  for(const cand of tickCands){ if(Math.ceil(rawMax / cand) <= 5){ tickStep = cand; break; } }
  const mx = Math.ceil(rawMax / tickStep) * tickStep;
  const y = v => T + plotH * (1 - clamp(v, 0, mx) / mx);
  const slot = plotW / 7;
  const cx = i => L + slot * (i + 0.5);
  const barW = Math.min(36, slot * 0.48);
  const withYear = days[0].date.slice(0,4) !== days[6].date.slice(0,4);
  let grid = '';
  for(let v = 0; v <= mx + 1e-6; v += tickStep){
    const yy = y(v);
    grid += `<line class="chart-grid" x1="${L}" y1="${yy.toFixed(1)}" x2="${W-R}" y2="${yy.toFixed(1)}"/><text class="chart-axis trend-axis" x="${L-8}" y="${(yy+5).toFixed(1)}" text-anchor="end">${r0(v)}</text>`;
  }
  const bandRect = `<rect class="trend-band" x="${L}" y="${y(hi).toFixed(1)}" width="${plotW}" height="${Math.max(1, y(lo) - y(hi)).toFixed(1)}" rx="8"><title>目标参考区间 ${r0(lo)}–${r0(hi)} kcal</title></rect>`;
  const targetLine = `<line class="trend-target-line" x1="${L}" y1="${y(target).toFixed(1)}" x2="${W-R}" y2="${y(target).toFixed(1)}"/>`;
  const avgLine = `<line class="trend-avg-line" x1="${L}" y1="${y(avgKcal).toFixed(1)}" x2="${W-R}" y2="${y(avgKcal).toFixed(1)}"/>`;
  const bars = days.map((d, i) => {
    if(!d.total) return `<circle class="trend-missing-dot" cx="${cx(i).toFixed(1)}" cy="${(baseY-4).toFixed(1)}" r="2.6"><title>${shortDateLabel(d.date, withYear)} · 未记录</title></circle>`;
    const yy = y(d.total.kcal), h = Math.max(2, baseY - yy);
    return `<g><title>${shortDateLabel(d.date, withYear)} · 约 ${r0(d.total.kcal)} kcal · 蛋白 ${r1(d.total.pro)} g</title><rect class="trend-bar" x="${(cx(i)-barW/2).toFixed(1)}" y="${yy.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="8"/></g>`;
  }).join('');
  const xLabels = days.map((d, i) => `<text class="chart-axis trend-axis trend-xlabel${d.total ? '' : ' is-missing'}" x="${cx(i).toFixed(1)}" y="${H-10}" text-anchor="middle">${shortDateLabel(d.date, false)}</text>`).join('');
  return `<div class="chart-wrap trend-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="近 7 天饮食摄入趋势：只画有记录的 ${recorded.length} 天，空白不按 0 计；柱为每日热量，虚线为有记录日均，色带为目标上下 10% 参考区间">
    ${bandRect}${grid}${targetLine}${bars}${avgLine}${xLabels}
  </svg></div>
  <div class="chart-legend small muted">
    <span><i class="lg-bar"></i>每日摄入</span>
    <span><i class="lg-avg"></i>有记录日均</span>
    <span><i class="lg-band"></i>目标 ±10%</span>
    <span>空心点 = 当天未记录，不按 0 计</span>
  </div>`;
}
function dietTrendCardHTML(plan, anchorDate){
  const data = dietTrendData(anchorDate, plan);
  const today = todayStr();
  const has = data.recorded.length > 0;
  const sub = has ? `已记 ${data.recorded.length} 天${data.recorded.length >= 2 ? ` · 日均 ${r0(data.avgKcal)} kcal` : ''}` : '暂无记录 · 不催，想起再补';
  const summary = `<summary>
    <span class="trend-icon">${ic('calendar', 'sm')}</span>
    <span class="trend-title"><b>近 7 天饮食回顾</b><small>${sub}</small></span>
    <span class="badge">${data.anchor === today ? '截至今天' : `截至 ${mdLabel(data.anchor)}`}</span>
    <span class="trend-chev">${ic('chevD', 'sm')}</span>
  </summary>`;
  let body = '';
  if(!has){
    body = `<div class="trend-body"><div class="empty small"><b>近 7 天暂无饮食记录</b>没有记录不代表没吃；不用补得很完整，今天想起哪笔就记哪笔，慢慢就能看出自己的节奏。</div></div>`;
  } else {
    const dots = data.days.map(d => {
      if(!d.total) return `<span class="pd none" title="${shortDateLabel(d.date, false)} · 未记录"></span>`;
      const hit = data.protG > 0 && d.total.pro >= data.protG * 0.9;
      return `<span class="pd ${hit ? 'hit' : 'miss'}" title="${shortDateLabel(d.date, false)} · 蛋白 ${r1(d.total.pro)} g${hit ? '（接近或达到目标）' : ''}"></span>`;
    }).join('');
    const periodLabel = data.anchor === today ? '最近 7 天' : `以 ${mdLabel(data.anchor)} 为期末往前 7 天`;
    body = `<div class="trend-body">
      <div class="trend-summary" id="dietTrendSummary" data-trend="${data.statusKey}">${ic('sparkles', 'sm')}<span>${esc(data.statusText)}</span></div>
      <div class="mt10">${dietTrendChartSVG(data)}</div>
      <div class="trend-stats" id="dietTrendStats">
        <div class="trend-stat"><span>有记录</span><b>${data.recorded.length} / 7 天</b><small>缺记录不按 0 计</small></div>
        <div class="trend-stat"><span>有记录日均</span><b>${r0(data.avgKcal)} kcal</b><small>目标 ${r0(data.target)} kcal</small></div>
        <div class="trend-stat"><span>有记录日均蛋白</span><b>${r1(data.avgPro)} g</b><small>目标 ${r0(data.protG)} g</small></div>
      </div>
      ${data.protG > 0 ? `<div class="trend-prot-row" id="dietTrendProtein">
        <div class="trend-prot-head"><span>蛋白接近或达到目标（≥90%）</span><b>${data.protHit} / ${data.recorded.length} 天</b></div>
        <div class="trend-prot-dots">${dots}</div>
      </div>` : ''}
      <p class="trend-note">${periodLabel}；只统计有记录的日期，缺记录不代表没吃，也不按 0 kcal 计入平均。参考目标按当前每日目标（${r0(data.target)} kcal）估算，仅作生活参考，不是医疗建议。</p>
    </div>`;
  }
  return `<details class="card trend-card" id="dietTrendCard">${summary}${body}</details>`;
}

function dietLogTab(plan){
  const today = todayStr();
  const t = normalizeRecordDate(ui.dietDate || today);
  const isToday = t === today;
  const list = state.dietLogs[t] || [];
  const sum = dayDietSummary(t);
  const pctK = clamp(Math.round(sum.kcal / plan.effectiveTarget * 100), 0, 100);
  const pctP = clamp(Math.round(sum.pro / plan.protG * 100), 0, 100);
  const pctF = clamp(Math.round(sum.fat / plan.fatG * 100), 0, 100);
  const pctC = clamp(Math.round(sum.carb / plan.carbG * 100), 0, 100);
  const over = sum.kcal - plan.effectiveTarget;
  const groups = MEAL_ORDER.map(meal => {
    const items = list.filter(x => x.meal === meal);
    return {meal, items};
  }).filter(g => g.items.length || ['早餐','午餐','晚餐','加餐'].includes(g.meal));

  const logCards = groups.map(g => {
    const kcal = g.items.reduce((a,b) => a + (+b.kcal||0), 0);
    return `<div class="meal-card">
      <div class="meal-head"><h4>${esc(g.meal)}</h4>
        <button class="link-btn" data-act="open-food" data-meal="${esc(g.meal)}" data-date="${t}">${ic('plus', 'sm')} 添加</button>
      </div>
      ${g.items.length ? `<div class="list mt8">${g.items.map(it => `<div class="list-item">
        <div class="grow"><div class="name">${esc(it.name)}</div><div class="meta">${it.grams ? esc(it.grams) + ' g' : '1 份'} · 蛋白 ${r1(it.pro)}g · 脂肪 ${r1(it.fat)}g · 碳水 ${r1(it.carb)}g</div></div>
        <div class="right">${r0(it.kcal)} kcal</div>
        <button class="del-btn" data-act="del-diet" data-id="${esc(it.id)}" data-date="${t}" aria-label="删除 ${esc(it.name)}">${ic('trash', 'sm')}</button>
      </div>`).join('')}</div>` : `<p class="small muted mt8">这一餐暂无记录，不代表没吃；想过之后再补也可以。</p>`}
      ${g.items.length ? `<div class="small muted mt8">小计 ${r0(kcal)} kcal</div>` : ''}
    </div>`;
  }).join('');

  const prevDay = addDays(t, -1);
  const prevCount = (state.dietLogs[prevDay] || []).length;

  const dateCtl = recordDateBarHTML({
    title:'记录日期',
    desc:'默认今天；可以切到之前任意一天补记饮食和饮水。',
    date:t,
    inputId:'dietDateInput',
    changeAct:'diet-date',
    setAct:'set-diet-date'
  });

  const progress = `<section class="card">
    ${dateCtl}
    <div class="divider"></div>
    <div class="row between wrap">
      <div class="card-title">${ic('edit')} ${isToday ? '今日' : mdLabel(t) + ' '}营养进度 ${isToday ? '' : '<span class="badge accent" style="margin-left:6px">补记</span>'}</div>
      <div class="row wrap">
        ${prevCount ? `<button class="btn ghost sm" data-act="copy-yesterday" data-date="${t}">${isToday ? '复制昨日' : '复制前一天'}</button>` : ''}
        <button class="btn primary sm" data-act="open-food" data-meal="${defaultMealForNow()}" data-date="${t}">${ic('plus', 'sm')} 添加食物</button>
      </div>
    </div>
    <div class="mt12">
      ${progressBar(pctK, `热量 ${r0(sum.kcal)} / ${r0(plan.effectiveTarget)} kcal`, over > 0 ? `多 ${r0(over)} kcal` : `还可吃 ${r0(-over)} kcal`)}
      <div class="mt10">${progressBar(pctP, `蛋白 ${r1(sum.pro)} / ${r0(plan.protG)} g`, sum.pro >= plan.protG ? '已达标' : `还差 ${r0(plan.protG - sum.pro)} g`, 'sage')}</div>
      <div class="mt10">${progressBar(pctF, `脂肪 ${r1(sum.fat)} / ${r0(plan.fatG)} g`, `${r0(pctF)}%`, 'gold')}</div>
      <div class="mt10">${progressBar(pctC, `碳水 ${r1(sum.carb)} / ${r0(plan.carbG)} g`, `${r0(pctC)}%`, 'lav')}</div>
    </div>
    <p class="small muted mt10">${over > 0 ? `${isToday ? '今天' : '这一天'}比目标多一点也没关系：身体不是计算器，下一天回到正常三餐即可，不要用少吃/不吃来“惩罚”自己。` : '记录是为了了解自己的规律，不是给自己打分。'}</p>
  </section>`;

  const content = list.length
    ? `<section class="card"><div class="card-title">${ic('bowl')} ${isToday ? '今天' : mdLabel(t) + ' '}吃了什么 <span class="badge" style="margin-left:auto">${list.length} 项</span></div><div class="stack mt12">${logCards}</div></section>`
    : `<section class="card"><div class="empty"><b>${isToday ? '今天' : mdLabel(t) + ' '}暂无饮食记录</b>没有记录不代表没吃或没做好；不用每样都称重，想起哪笔记哪笔就好。<div class="mt10"><button class="btn primary sm" data-act="open-food" data-meal="${defaultMealForNow()}" data-date="${t}">${ic('plus', 'sm')} 记第一口</button></div></div></section>`;

  return `<div class="diet-layout">
    <div class="stack">${progress}${dietTrendCardHTML(plan, t)}${content}</div>
    <div class="stack">${waterCardHTML(t)}
      <section class="card soft"><div class="card-title">${ic('info')} 没时间称重？</div><p class="card-desc">用手掌估算：1 掌心 ≈ 蛋白一份（鸡胸/鱼虾约 100g），1 拳头 ≈ 主食一份（熟米饭约 100–150g），2 拳 ≈ 蔬菜一份，1 拇指 ≈ 油脂一份。先记大致份量，比不记更有用。</p></section>
    </div>
  </div>`;
}

function foodSearchScore(f, q){
  const name = f.n.toLowerCase();
  if(name === q) return 0;
  if(name.startsWith(q)) return 1;
  if(name.includes(q)) return 2;
  if(f.tags.some(t => t.toLowerCase().includes(q))) return 3;
  if(f.cat.includes(q)) return 4;
  const k = q.replace(/\s+/g, '');
  if(/^[a-z0-9]+$/.test(k)){
    if(f.py.startsWith(k)) return 0;
    if(f.ini.startsWith(k)) return 1;
    if(f.py.includes(k)) return 5;
    if(f.ini.includes(k)) return 6;
  }
  return 99;
}
function customFoodObj(c, idx){
  return {n:c.name, k:Math.round(c.kcal), p:r1(c.pro||0), f:r1(c.fat||0), c:r1(c.carb||0), serv:1, cat:'自建', tags:['自建'], py:'', ini:'', custom:true, customId:c.id, idx};
}
function allFoodEntries(){
  const lib = FOOD_LIB.map((f, idx) => ({f, idx}));
  const custom = (state.customFoods || []).map((c, j) => {
    const idx = FOOD_LIB.length + j;
    return {f: customFoodObj(c, idx), idx};
  });
  return lib.concat(custom);
}
function foodAt(index){
  if(index == null || !Number.isFinite(+index)) return null;
  index = +index;
  if(index >= 0 && index < FOOD_LIB.length) return FOOD_LIB[index] || null;
  const c = (state.customFoods || [])[index - FOOD_LIB.length];
  return c ? customFoodObj(c, index) : null;
}
function frequentFoods(limit){
  const stats = new Map();
  Object.keys(state.dietLogs || {}).sort().forEach(date => {
    (state.dietLogs[date] || []).forEach(it => {
      if(!it || !it.name) return;
      const cur = stats.get(it.name) || {count:0, last:''};
      cur.count++; cur.last = date;
      stats.set(it.name, cur);
    });
  });
  const byName = new Map(allFoodEntries().map(e => [e.f.n, e]));
  return Array.from(stats.entries()).map(([name, v]) => {
    const e = byName.get(name);
    return e ? Object.assign({}, e, {count:v.count, last:v.last}) : null;
  }).filter(Boolean).sort((a, b) => b.count - a.count || (a.last < b.last ? 1 : -1)).slice(0, limit || 5);
}
function searchFoodLib(query){
  const q = (query || '').trim().toLowerCase();
  const entries = allFoodEntries();
  if(!q) return entries;
  const out = [];
  entries.forEach(({f, idx}) => {
    const sc = foodSearchScore(f, q);
    if(sc < 99) out.push({f, idx, s:sc, i:idx});
  });
  out.sort((a, b) => a.s - b.s || a.i - b.i);
  return out.map(({f, idx}) => ({f, idx}));
}
function filteredFoodLib(){
  const q = (ui.foodQuery || '').trim().toLowerCase();
  const cat = ui.foodCat || '全部';
  const tag = ui.foodTag || '全部';
  return searchFoodLib(q).filter(({f}) => {
    if(cat !== '全部' && f.cat !== cat) return false;
    if(tag !== '全部' && !f.tags.includes(tag)) return false;
    return true;
  });
}
function renderFoodList(){
  const box = $('#foodList');
  if(!box) return;
  const res = filteredFoodLib();
  const count = $('#foodCount');
  if(count) count.textContent = `共 ${res.length} 种食物（每 100g 参考值）`;
  if(!res.length){
    box.innerHTML = `<div class="empty"><b>没有找到匹配的食物</b>换个关键词，或直接点右上角「自定义食物」记录。</div>`;
    return;
  }
  box.innerHTML = res.map(({f, idx}) => `<button class="food-row" data-act="open-food" data-index="${idx}">
    <span class="grow">
      <span class="name">${esc(f.n)}${f.tags.length ? ' ' + f.tags.slice(0,3).map(t => `<span class="badge ${t==='补铁'?'rose':t==='补钙'?'gold':t==='温热'?'gold':t==='低GI'?'sage':t==='自建'?'accent':''}" style="font-size:9.5px;padding:1px 6px">${esc(t)}</span>`).join('') : ''}</span>
      <span class="meta">${f.custom ? `自建 · 每份约 ${f.k} kcal · 蛋白 ${f.p}g` : `每100g：${f.k} kcal · 蛋白 ${f.p}g · 脂肪 ${f.f}g · 碳水 ${f.c}g · 参考份量 ${f.serv}g`}</span>
    </span>
    <span class="kcal">${f.k}<span class="tiny faint"> ${f.custom ? 'kcal/份' : 'kcal'}</span></span>
    <span class="add">+</span>
  </button>`).join('');
}
function dietLibraryTab(){
  const res = filteredFoodLib();
  const freq = frequentFoods(5);
  return `<section class="card">
    <div class="card-title">${ic('leaf')} 女性食物库 <span class="badge" style="margin-left:auto">${res.length} 种${(state.customFoods||[]).length ? `（含自建 ${(state.customFoods||[]).length}）` : ''}</span></div>
    <p class="card-desc">按女性补铁、补钙、高纤、低 GI 等需求打了标签；搜索支持中文、拼音全拼和首字母（如 jxr → 鸡胸肉，bc → 菠菜）。数值为常见食物参考值，品牌和做法不同会有差异。</p>
    <div class="field mt12">
      <label for="foodSearch" style="position:absolute;left:-9999px">搜索食物</label>
      <input id="foodSearch" class="input" type="search" placeholder="搜食物：鸡胸、菠菜，或首字母 jxr、bc" value="${esc(ui.foodQuery)}" data-input="food-query" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
    </div>
    ${freq.length ? `<div class="freq-block" id="freqFoods">
      <div class="freq-head"><span>${ic('sparkles', 'sm')} 常吃</span><span class="tiny muted">按饮食记录出现次数，点一下直接填份量</span></div>
      <div class="chips">${freq.map(x => `<button type="button" class="chip sm freq-chip" data-act="open-food" data-index="${x.idx}" data-meal="${defaultMealForNow()}">${esc(x.f.n)} <span class="freq-n">×${x.count}</span></button>`).join('')}</div>
    </div>` : ''}
    <div class="meal-tabs filter-tabs mt10" aria-label="食物分类">
      ${FOOD_CATS.map(c => `<button class="chip sm${ui.foodCat===c?' on':''}" data-act="food-cat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>
    <div class="meal-tabs filter-tabs mt6" aria-label="营养标签">
      ${FOOD_TAGS.map(t => `<button class="chip sm${ui.foodTag===t?' on':''}" data-act="food-tag" data-v="${esc(t)}">${t==='全部' ? '全部标签' : esc(t)}</button>`).join('')}
    </div>
    <div class="row between mt10 wrap">
      <span class="small muted" id="foodCount">共 ${res.length} 种食物（每 100g 参考值）</span>
      <button class="link-btn" data-act="open-food" data-custom="1" data-meal="${defaultMealForNow()}">${ic('plus', 'sm')} 自定义食物</button>
    </div>
    <div class="list mt10" id="foodList"></div>
    <p class="source">数值参考《中国食物成分表》常见口径，仅用于估算；特殊医学用途配方、补剂请遵医嘱。</p>
  </section>`;
}

function dietTakeoutTab(plan){
  const built = mealPlanFor(plan);
  const lunch = built.find(m => m.name === '午餐') || {k: plan.effectiveTarget * 0.35};
  const dinner = built.find(m => m.name === '晚餐') || {k: plan.effectiveTarget * 0.3};
  const lunchK = r0(lunch.k), dinnerK = r0(dinner.k);
  const ranked = DISHES.slice().sort((a,b) => Math.abs(a.k - lunchK) - Math.abs(b.k - lunchK)).slice(0,4);
  const formula = [
    ['1', '先点一份蛋白', '鸡胸/鱼虾/瘦牛肉/豆腐/鸡蛋，至少 1 掌心；优先蒸、煮、烤、清汤。'],
    ['2', '蔬菜占一半', '麻辣烫多拿绿叶菜、菌菇、豆腐；轻食沙拉酱汁分装，只用 1/3。'],
    ['3', '主食半份或换粗粮', '米饭/面吃一半，或换玉米、红薯、杂粮饭；不拿宽粉、丸子、炒饭当主食。'],
    ['4', '酱料和汤做减法', '沙茶/麻酱/芝士/炸物少碰；汤底不喝，饮料换无糖茶或气泡水。']
  ];
  return `<div class="stack">
    <section class="card">
      <div class="card-title">${ic('sparkles')} 点单 4 步公式</div>
      <p class="card-desc">外食不用“非黑即白”，记住顺序，按预算挑最合适的那一份。</p>
      <div class="grid cols-2 mt12">
        ${formula.map(x => `<div class="care-block"><h4><span class="badge accent">${x[0]}</span> ${esc(x[1])}</h4><p>${esc(x[2])}</p></div>`).join('')}
      </div>
    </section>
    <section class="card">
      <div class="card-title">${ic('bowl')} 按你的预算点单</div>
      <div class="stats mt12">
        ${statBox('午餐预算', String(lunchK), '按方案午餐估算', 'kcal')}
        ${statBox('晚餐预算', String(dinnerK), '按方案晚餐估算', 'kcal')}
        ${statBox('全天口径', String(r0(plan.effectiveTarget)), '不用每餐都精确', 'kcal')}
      </div>
      <div class="stack mt12">
        ${ranked.map(d => {
          const over = d.k - lunchK;
          const mark = over > lunchK*0.15 ? `比午餐预算多 ${r0(over)} kcal：分一半或晚饭清淡些`
            : over < -lunchK*0.15 ? `比午餐预算少 ${r0(-over)} kcal：下午可补酸奶/水果`
            : '贴近午餐预算';
          return `<div class="dish-card"><h4>${esc(d.n)}<span>${d.k} kcal · 蛋白 ${d.p}g</span></h4><p>${mark}<br>${esc(d.tip)}</p></div>`;
        }).join('')}
      </div>
    </section>
    <section class="card">
      <div class="card-title">${ic('clock')} 便利店 / 加班应急</div>
      <div class="stack mt12">
        ${CONVENIENCE.map(it => {
          const diff = dinnerK - it.k;
          const note = diff >= 150 ? `距晚餐预算还有 ${r0(diff)} kcal，可再加一份主食` : diff <= -120 ? `比晚餐预算高 ${r0(-diff)} kcal，减半或分两餐` : '贴合晚餐预算';
          return `<div class="dish-card"><h4>${esc(it.n)}<span>${it.k} kcal · 蛋白 ${it.p}g</span></h4><p>${note}；${esc(it.tip)}</p></div>`;
        }).join('')}
      </div>
    </section>
    <section class="card">
      <div class="card-title">${ic('heart')} 聚餐 / 应酬不慌</div>
      <div class="care-tab-body mt10">
        <div class="care-block"><h4>赴约前</h4><p>出门前先喝一杯水，吃一小份无糖酸奶或几颗坚果，避免饿到失控。</p></div>
        <div class="care-block"><h4>席间</h4><p>先夹蔬菜和蛋白，再吃主食；酒能少则少；火锅/烤肉多涮多烤瘦蛋白和蔬菜，少喝含糖饮料。</p></div>
        <div class="care-block"><h4>第二天</h4><p>恢复平常三餐，多喝水，正常动一动；不要断食或加倍运动“还债”。体重短期上浮多是盐和水分。</p></div>
      </div>
    </section>
    <section class="card">
      <div class="card-title">${ic('sparkles')} 嘴馋急救 4 选 1</div>
      <p class="card-desc">尤其是黄体期/经前期容易馋：先问是饿、累、压力大，还是只是想吃。</p>
      <div class="sos-grid mt12">
        ${SOS_SWAPS.map(x => `<div class="sos"><b>${esc(x.t)}</b><span>${esc(x.s)}</span></div>`).join('')}
      </div>
    </section>
  </div>`;
}

const NUTRI_FOCUS = [
  {t:'铁', tag:'补铁', color:'rose', s:'经期失血、孕期和哺乳期需求增加。优先血红素铁：瘦红肉、鸭血、猪肝（每周 1 次、20–50g）；搭配橙子/彩椒/绿叶菜中的维 C。饭后 1 小时内少喝浓茶咖啡。', warn:'如果持续乏力、头晕、掉发，先查血常规和铁蛋白；不要自行长期大剂量补铁。'},
  {t:'钙 + 维生素 D', tag:'骨骼', color:'gold', s:'奶 300ml、无糖酸奶、豆腐/豆干、芝麻、小鱼小虾、深色蔬菜。每天晒 10–15 分钟太阳；日晒不足或孕期按医嘱补维生素 D。', warn:'骨头汤钙很少、脂肪不少，不是补钙主力。'},
  {t:'镁 + 维生素 B6', tag:'经前舒缓', color:'lav', s:'全谷、燕麦、豆类、坚果、深色蔬菜、85% 黑巧。经前期食欲和情绪波动时，用复合碳水 + 蛋白 + 镁食物稳住血糖。', warn:'补充剂不是必需，食物优先；长期大剂量 B6 可能有神经毒性。'},
  {t:'优质蛋白', tag:'保肌肉', color:'accent', s:'鸡蛋、鱼虾、鸡胸、瘦牛肉、奶、豆腐、豆类。减脂期按约 1.5–1.8 g/kg 体重摊到三餐，每餐约 1 掌心；有助于保肌肉和饱腹。', warn:'肾功能异常者请按医生建议调整蛋白摄入。'},
  {t:'膳食纤维', tag:'稳血糖', color:'sage', s:'蔬菜约 500g/天（深色一半）、水果 200g、全谷杂豆、菌菇海藻。纤维帮助饱腹、排便和血糖平稳。', warn:'增加纤维时同时多喝水，避免一下子加太多导致腹胀。'},
  {t:'Omega-3', tag:'抗炎', color:'gold', s:'每周 2 次鱼虾，优先三文鱼、鳕鱼、沙丁鱼等；亚麻籽、奇亚籽、核桃提供植物来源。孕期选低汞鱼。', warn:'鱼油补充剂可能与抗凝药相互作用，服用前问医生。'}
];
function dietNutritionTab(){
  return `<div class="stack">
    <section class="card">
      <div class="card-title">${ic('heart')} 女性一生的营养重点</div>
      <p class="card-desc">不靠昂贵补品：把铁、钙、蛋白、纤维和 omega-3 放进日常三餐，比追“网红超级食物”更实在。</p>
      <div class="two-col mt12">
        ${NUTRI_FOCUS.map(x => `<div class="care-block">
          <h4><span class="badge ${x.color}">${esc(x.tag)}</span> ${esc(x.t)}</h4>
          <p>${esc(x.s)}</p>
          <p class="tiny faint" style="margin-top:5px">${esc(x.warn)}</p>
        </div>`).join('')}
      </div>
    </section>
    <section class="card">
      <div class="card-title">${ic('shield')} 补剂与“养生网红”避坑</div>
      <div class="care-tab-body mt12">
        <div class="care-block"><h4>优先食物，按需补剂</h4><p>叶酸（备孕/孕期）、维生素 D、钙、铁等是否需要补、补多少，最好结合饮食、孕周和检查结果，由医生/营养师决定。</p></div>
        <div class="care-block"><h4>不建议买的东西</h4><p>左旋肉碱、CLA、酵素、减肥茶、排毒丸、暴汗服：没有可靠减脂获益，可能带来腹泻、心悸、月经紊乱或肝肾负担。</p></div>
        <div class="care-block"><h4>经期/孕期不自行喝药茶</h4><p>花草茶、中药、偏方不是“天然就安全”。孕期、哺乳期、正在服药或有甲状腺/肝肾问题时，先问专业医生。</p></div>
      </div>
      <p class="source">参考：《中国居民膳食指南（2022）》及妇幼人群膳食指南、国家卫健委《体重管理指导原则（2024 年版）》、中国营养学会科普资料。以上为一般健康信息，不替代个体化医疗建议。</p>
    </section>
  </div>`;
}

/* 更新指定日期的饮水 UI（不重绘页面） */
function updateWaterUI(dateStr){
  const t = normalizeRecordDate(dateStr || todayStr());
  const ci = cycleInfo(), wt = waterTarget(ci), water = state.water[t] || 0;
  $$('[data-water-text]').forEach(el => {
    if(!el.dataset.waterDate || el.dataset.waterDate === t) el.textContent = `${water} / ${wt} ml`;
  });
  $$('[data-water-fill]').forEach(el => {
    if(!el.dataset.waterDate || el.dataset.waterDate === t) el.style.width = clamp(Math.round(water / wt * 100), 0, 100) + '%';
  });
}
function addWater(delta, dateStr){
  const today = todayStr();
  const t = normalizeRecordDate(dateStr || today);
  const next = clamp((state.water[t] || 0) + delta, 0, 5000);
  if(next <= 0) delete state.water[t]; else state.water[t] = next;
  save();
  updateWaterUI(t);
  if(delta > 0) toast(t === today ? `已记录 +${delta}ml 水` : `已为 ${mdLabel(t)} 记录 +${delta}ml 水`);
  else toast(t === today ? `已减 ${-delta}ml` : `已为 ${mdLabel(t)} 减 ${-delta}ml`);
}

/* ---------------- 添加食物抽屉 ---------------- */
function openFoodSheet(opts){
  opts = opts || {};
  let meal = opts.meal || defaultMealForNow();
  let index = (typeof opts.index === 'number') ? opts.index : null;
  let query = '';
  let custom = !!opts.custom;
  const recordDate = normalizeRecordDate(opts.date || todayStr());
  const isBackfill = recordDate !== todayStr();
  const dateBadge = isBackfill ? ` · ${mdLabel(recordDate)}` : '';

  openSheet({
    title:'添加食物',
    body:`<div id="foodSheetContent" style="display:flex;flex-direction:column;min-height:0;flex:1"></div>`,
    onMount(sheet){
      const content = $('#foodSheetContent', sheet);
      const titleEl = $('.sheet-title', sheet);

      function mealPills(){
        return `<div class="meal-tabs">${MEAL_NAMES.map(m => `<button type="button" class="chip sm${meal===m?' on':''}" data-meal="${esc(m)}">${esc(m)}</button>`).join('')}</div>`;
      }
      function bindMeals(root, redraw){
        $$('[data-meal]', root).forEach(b => b.addEventListener('click', () => {
          meal = b.dataset.meal;
          $$('[data-meal]', root).forEach(x => x.classList.toggle('on', x.dataset.meal === meal));
          if(redraw) redraw();
        }));
      }

      function drawPick(){
        titleEl.textContent = '添加食物' + dateBadge;
        const list = searchFoodLib(query).map(({f, idx}) => ({f, i: idx})).slice(0, 40);
        content.innerHTML = `<div class="sheet-body">
          <div class="field"><span class="lab">加到哪一餐</span>${mealPills()}</div>
          ${isBackfill ? `<div class="note sage mt10">${ic('calendar', 'sm')} 正在补记 <b>${mdLabel(recordDate)} · ${wkLabel(recordDate)}</b> 的饮食，保存后会记到这一天。</div>` : ''}
          ${custom ? `
            <div class="card soft mt12">
              <div class="card-title">${ic('edit')} 自定义食物</div>
              <div class="form-grid mt10">
                <div class="field span2"><label for="cfName">名称</label><input id="cfName" class="input" maxlength="20" placeholder="例如：家里的杂粮饭"></div>
                <div class="field"><label for="cfKcal">热量（kcal/份）</label><input id="cfKcal" class="input" type="number" inputmode="numeric" min="0" max="2000" placeholder="300"></div>
                <div class="field"><label for="cfPro">蛋白（g/份）</label><input id="cfPro" class="input" type="number" inputmode="decimal" min="0" max="200" placeholder="20"></div>
              </div>
              <label class="check-item mt10" style="padding:8px 10px">
                <input type="checkbox" id="cfSave" checked style="position:absolute;opacity:0;pointer-events:none">
                <span class="box">${ic('check', 'sm')}</span>
                <span class="grow"><span class="t">保存到「我的食物」，下次直接选</span></span>
              </label>
              <button class="btn primary sm mt10" type="button" id="cfAdd">${ic('plus', 'sm')} 记入这一餐</button>
              <button class="link-btn mt6" type="button" id="cfBack">← 从食物库选择</button>
            </div>
          ` : `
            <div class="field mt12">
              <input class="input" type="search" id="fsSearch" aria-label="搜索食物" placeholder="搜食物：鸡胸、菠菜，或首字母 jxr、bc" value="${esc(query)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
            </div>
            <div class="row between mt10">
              <span class="small muted">点选一种食物填份量</span>
              <button class="link-btn" type="button" id="fsCustom">${ic('plus', 'sm')} 自定义食物</button>
            </div>
            <div class="list mt8">
              ${list.length ? list.map(({f, i}) => `<button type="button" class="food-row" data-pick="${i}">
                <span class="grow"><span class="name">${esc(f.n)}${f.custom ? ' <span class="badge accent" style="font-size:9.5px;padding:1px 6px">自建</span>' : ''}</span><span class="meta">${f.custom ? `每份约 ${f.k} kcal · 蛋白 ${f.p}g · 1 份` : `每100g · 蛋白 ${f.p}g · 份量 ${f.serv}g`}</span></span>
                <span class="kcal">${f.k} ${f.custom ? 'kcal/份' : 'kcal'}</span><span class="add">+</span>
              </button>`).join('') : `<div class="empty"><b>没找到</b>换关键词，或点「自定义食物」。</div>`}
            </div>
          `}
        </div>`;
        bindMeals(content);
        if(custom){
          $('#cfBack', content).addEventListener('click', () => { custom = false; drawPick(); });
          $('#cfSave', content).addEventListener('change', e => {
            const lbl = e.target.closest('.check-item'); if(lbl) lbl.classList.toggle('on', e.target.checked);
          });
          $('#cfAdd', content).addEventListener('click', () => {
            const name = $('#cfName', content).value.trim();
            const kcal = safeNum($('#cfKcal', content).value, -1);
            const pro = safeNum($('#cfPro', content).value, 0);
            if(!name){ toast('先写个食物名称'); return; }
            if(kcal < 0 || kcal > 2000){ toast('请填写 0–2000 之间的热量'); return; }
            if($('#cfSave', content).checked){
              const exists = (state.customFoods || []).find(c => c.name === name);
              if(exists){ exists.kcal = Math.round(kcal); exists.pro = Math.max(0, pro); }
              else {
                if(!Array.isArray(state.customFoods)) state.customFoods = [];
                state.customFoods.push({id:uid(), name, kcal:Math.round(kcal), pro:Math.max(0, pro), fat:0, carb:0});
              }
            }
            addDietItem({meal, name, grams:0, kcal:Math.round(kcal), pro:Math.max(0, pro), fat:0, carb:0}, recordDate);
          });
        } else {
          const search = $('#fsSearch', content);
          search.addEventListener('input', () => {
            query = search.value;
            const pos = search.selectionStart;
            drawPick();
            const s2 = $('#fsSearch', content);
            if(s2){ s2.focus(); try{ s2.setSelectionRange(pos, pos); }catch(e){} }
          });
          $('#fsCustom', content).addEventListener('click', () => { custom = true; drawPick(); });
          $$('[data-pick]', content).forEach(b => b.addEventListener('click', () => {
            index = +b.dataset.pick;
            drawAmount();
          }));
        }
      }

      function drawAmount(){
        const f = foodAt(index);
        if(!f){ drawPick(); return; }
        const isCustom = !!f.custom;
        const base = isCustom ? 1 : 100;
        titleEl.textContent = (isCustom ? '填写份数' : '填写份量') + dateBadge;
        let amount = isCustom ? 1 : f.serv;
        const calc = () => {
          const a = isCustom ? clamp(safeNum(amount, 1), 0.25, 20) : clamp(safeNum(amount, f.serv), 1, 1500);
          return {a, kcal: f.k * a / base, pro: f.p * a / base, fat: f.f * a / base, carb: f.c * a / base};
        };
        const c = calc();
        const quick = isCustom ? [[.5,'半份'],[1,'1 份'],[1.5,'1.5 份'],[2,'2 份']] : [[.5,'半份'],[1,'1 份'],[1.5,'1.5 份'],[2,'2 份']];
        content.innerHTML = `<div class="sheet-body">
          <button type="button" class="link-btn" id="faBack">${ic('chevL', 'sm')} 换一种食物</button>
          <div class="card soft mt10">
            <div class="row between top">
              <div><div class="card-title">${esc(f.n)}</div><div class="small muted mt4">${isCustom ? `自建 · 每份约 ${f.k} kcal · 蛋白 ${f.p}g` : `每100g：${f.k} kcal · 蛋白 ${f.p}g · 脂肪 ${f.f}g · 碳水 ${f.c}g`}</div></div>
              <span class="badge accent">${f.custom ? '我的食物' : f.cat}</span>
            </div>
          </div>
          <div class="field mt12"><span class="lab">加到哪一餐</span>${mealPills()}</div>
          <div class="form-grid mt12">
            <div class="field span2"><label for="faGram">${isCustom ? '吃了多少份（1 份 = 保存时填的份量）' : '吃了多少克（可食部）'}</label>
              <input id="faGram" class="input" type="number" inputmode="decimal" min="${isCustom ? '0.25' : '1'}" max="${isCustom ? '20' : '1500'}" step="${isCustom ? '0.25' : '1'}" value="${amount}">
            </div>
          </div>
          <div class="chips mt10">
            ${quick.map(([k,l]) => `<button type="button" class="chip sm" data-f="${k}">${l}${isCustom ? '' : ' · ' + Math.round(f.serv*k) + 'g'}</button>`).join('')}
          </div>
          <div class="note mt12" id="faPreview"></div>
        </div>
        <div class="sheet-foot">
          <button class="btn ghost sm" type="button" id="faCancel">取消</button>
          <button class="btn primary sm" type="button" id="faConfirm" style="flex:1">加入${esc(meal)}</button>
        </div>`;
        const updatePreview = () => {
          const cur = calc();
          $('#faPreview', content).innerHTML = `<b>这 ${isCustom ? r1(cur.a) + ' 份' : cur.a + ' g'}：</b>约 ${r0(cur.kcal)} kcal · 蛋白 ${r1(cur.pro)} g · 脂肪 ${r1(cur.fat)} g · 碳水 ${r1(cur.carb)} g`;
        };
        updatePreview();
        bindMeals(content, () => {
          const cb = $('#faConfirm', content);
          if(cb) cb.textContent = '加入' + meal;
        });
        $('#faBack', content).addEventListener('click', drawPick);
        $('#faCancel', content).addEventListener('click', closeSheet);
        $('#faGram', content).addEventListener('input', e => {
          amount = e.target.value;
          updatePreview();
        });
        $$('[data-f]', content).forEach(b => b.addEventListener('click', () => {
          amount = isCustom ? +b.dataset.f : Math.round(f.serv * +b.dataset.f);
          $('#faGram', content).value = amount;
          updatePreview();
        }));
        $('#faConfirm', content).addEventListener('click', () => {
          const cur = calc();
          addDietItem({meal, name:f.n, grams:isCustom ? 0 : cur.a, kcal:cur.kcal, pro:cur.pro, fat:cur.fat, carb:cur.carb}, recordDate);
        });
      }

      if(index != null && foodAt(index)) drawAmount(); else drawPick();
    }
  });
}
function addDietItem(item, dateStr){
  const today = todayStr();
  const t = normalizeRecordDate(dateStr || today);
  if(!Array.isArray(state.dietLogs[t])) state.dietLogs[t] = [];
  state.dietLogs[t].push({
    id: uid(), meal:item.meal, name:item.name,
    grams: Math.round(+item.grams || 0),
    kcal: r0(item.kcal), pro: r1(item.pro), fat: r1(item.fat), carb: r1(item.carb)
  });
  state.isSample = false;
  save();
  closeSheet();
  ui.dietTab = 'log';
  ui.dietDate = t;
  toast(t === today ? `已加入${item.meal} · ${item.name}` : `已为 ${mdLabel(t)} 加入${item.meal} · ${item.name}`);
  renderPage(true);
}