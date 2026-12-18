/* =========================================================
   Part 5 · 我的（指标计算 / 体重趋势 / 模式设置 / 主题 / 数据备份）
             + 弹层 / 全局事件 / 路由 / 初始化
   ========================================================= */

/* ---------------- 体重趋势 ---------------- */
function weightSeries(){
  const by = {};
  for(const w of state.weights.slice().sort((a,b) => a.date.localeCompare(b.date))) by[w.date] = w;
  return Object.values(by).sort((a,b) => a.date.localeCompare(b.date));
}
function weightRangeLabel(range){
  return range === '90' ? '近 90 天' : range === 'all' ? '全部记录' : '近 30 天';
}
function weightValidSeries(all, metric){
  return metric === 'waist'
    ? all.filter(r => r.waist != null && +r.waist > 0)
    : all.filter(r => Number.isFinite(+r.weight));
}
function weightMovingAvgMap(validAll, metric){
  const key = metric === 'waist' ? 'waist' : 'weight';
  const out = new Map();
  for(let i = 0; i < validAll.length; i++){
    const endDate = validAll[i].date, cutoff = addDays(endDate, -6);
    let sum = 0, n = 0;
    for(let j = i; j >= 0; j--){
      if(validAll[j].date < cutoff) break;
      sum += +validAll[j][key]; n++;
    }
    out.set(endDate, sum / n);
  }
  return out;
}
function weightTrendSummary(all, metric){
  const key = metric === 'waist' ? 'waist' : 'weight';
  const unit = metric === 'waist' ? 'cm' : 'kg';
  const valid = weightValidSeries(all, metric);
  const today = todayStr();
  const recentFrom = addDays(today, -13), prevFrom = addDays(today, -27);
  const records = valid.filter(r => r.date >= prevFrom && r.date <= today);
  const recent = records.filter(r => r.date >= recentFrom);
  const prev = records.filter(r => r.date < recentFrom);
  if(records.length < 4 || recent.length < 2 || prev.length < 2){
    return {state:'sparse', text:'近 4 周记录还少，先不下结论；看 2–4 周整体趋势更有意义，不因为一两次波动下判断。'};
  }
  const avg = arr => arr.reduce((a,b) => a + +b[key], 0) / arr.length;
  const delta = avg(recent) - avg(prev);
  const abs = Math.abs(delta);
  const th = metric === 'waist' ? 0.3 : 0.2;
  const wobble = metric === 'waist'
    ? '腰围会受进食、胀气和测量时间影响，尽量固定时间量。'
    : '可能和水分、周期或称重时间有关，不用急着下结论。';
  if(abs < th) return {state:'flat', text:`近 4 周大致平稳（前 2 周与近 2 周平均相差不到 ${th} ${unit}）；${wobble}`};
  if(delta < 0) return {state:'down', text:`近 4 周平均下降约 ${r1(abs)} ${unit}；只是记录的平均变化，不是承诺速度。${metric === 'waist' ? wobble : ''}`};
  return {state:'up', text: `近 4 周平均上升约 ${r1(abs)} ${unit}，${wobble}`};
}
function shortDateLabel(s, withYear){
  const d = parseDay(s);
  if(!d) return '';
  return withYear ? `${String(d.getFullYear()).slice(2)}/${d.getMonth()+1}/${d.getDate()}` : `${d.getMonth()+1}/${d.getDate()}`;
}
function weightTrendControlsHTML(){
  const range = ['30','90','all'].includes(ui.weightRange) ? ui.weightRange : '30';
  const metric = ui.weightMetric === 'waist' ? 'waist' : 'weight';
  const chip = (act, v, label, on) => `<button type="button" class="chip sm${on ? ' on' : ''}" data-act="${act}" data-v="${v}" aria-pressed="${on ? 'true' : 'false'}">${label}</button>`;
  return `<div class="trend-controls">
    <div class="chips" role="group" aria-label="趋势时间范围">
      ${chip('weight-range', '30', '近 30 天', range === '30')}
      ${chip('weight-range', '90', '近 90 天', range === '90')}
      ${chip('weight-range', 'all', '全部', range === 'all')}
    </div>
    <div class="chips" role="group" aria-label="趋势指标">
      ${chip('weight-metric', 'weight', '体重', metric === 'weight')}
      ${chip('weight-metric', 'waist', '腰围', metric === 'waist')}
    </div>
  </div>`;
}
function niceStepForSpan(raw){
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
  const norm = raw / mag;
  const f = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return f * mag;
}
function weightChartSVG(){
  const mode = ui.weightMetric === 'waist' ? 'waist' : 'weight';
  const range = ['30','90','all'].includes(ui.weightRange) ? ui.weightRange : '30';
  const key = mode === 'waist' ? 'waist' : 'weight';
  const unit = mode === 'waist' ? 'cm' : 'kg';
  const labelName = mode === 'waist' ? '腰围' : '体重';
  const rangeName = weightRangeLabel(range);
  const all = weightSeries();
  const validAll = weightValidSeries(all, mode);
  if(!validAll.length){
    return `<div class="empty"><b>暂无${labelName}记录（不称也没关系）</b>${mode === 'waist'
      ? '腰围是选填项；想记录时用软尺放松、呼气末测量，不必天天量。'
      : '不必天天称；想记录时，选同一时间（如晨起如厕后）每周记 1–3 次，更有参考价值。'}</div>`;
  }
  const today = todayStr();
  const from = range === 'all' ? null : addDays(today, -(range === '90' ? 89 : 29));
  const recs = from ? validAll.filter(r => r.date >= from && r.date <= today) : validAll;
  if(!recs.length){
    return `<div class="empty"><b>${rangeName}暂无${labelName}记录</b>${mode === 'waist' ? '腰围是选填项，不用为了补数据去猜；' : '不用为了补数据去回忆称重；'}可以切换到「近 90 天」或「全部记录」看看之前的数据。</div>`;
  }
  if(recs.length === 1){
    return `<div class="empty"><b>${rangeName}只记录了 1 次：${recs[0][key]} ${unit}</b>再记几次就能看到趋势曲线。${mode === 'waist'
      ? '腰围会受进食、胀气和测量时间影响，尽量固定时间量。'
      : '单日波动 1–3 kg 多是水分与盐分，建议看 2–4 周趋势。'}</div>`;
  }
  const W = 640, H = 220, L = 54, R = 22, T = 26, B = 38;
  const vals = recs.map(r => +r[key]);
  let lo = Math.min(...vals), hiV = Math.max(...vals);
  if(hiV - lo < 1.2){ const mid = (hiV + lo) / 2; lo = mid - 0.6; hiV = mid + 0.6; }
  const tickStep = niceStepForSpan((hiV - lo) / 4);
  const mn = Math.floor(lo / tickStep) * tickStep;
  const mx = Math.ceil(hiV / tickStep) * tickStep;
  const ticks = [];
  for(let v = mn; v <= mx + tickStep * 0.01; v += tickStep) ticks.push(+v.toFixed(4));
  const tickDec = tickStep >= 1 && Math.abs(tickStep - Math.round(tickStep)) < 0.001 ? 0 : 1;
  const minDate = recs[0].date, maxDate = recs[recs.length-1].date;
  const minNum = dayNum(minDate), span = Math.max(1, dayNum(maxDate) - minNum);
  const x = date => L + (W - L - R) * (dayNum(date) - minNum) / span;
  const y = v => T + (H - T - B) * (1 - (v - mn) / (mx - mn));
  const pts = recs.map(r => `${x(r.date).toFixed(1)},${y(+r[key]).toFixed(1)}`).join(' ');
  const area = `M ${x(minDate).toFixed(1)} ${(H-B).toFixed(1)} L ` + recs.map(r => `${x(r.date).toFixed(1)} ${y(+r[key]).toFixed(1)}`).join(' L ') + ` L ${x(maxDate).toFixed(1)} ${(H-B).toFixed(1)} Z`;
  let grid = '';
  for(const v of ticks){
    const yy = y(v);
    grid += `<line class="chart-grid" x1="${L}" y1="${yy.toFixed(1)}" x2="${W-R}" y2="${yy.toFixed(1)}"/><text class="chart-axis" x="${L-8}" y="${(yy+5).toFixed(1)}" text-anchor="end">${v.toFixed(tickDec)}</text>`;
  }
  const avgMap = weightMovingAvgMap(validAll, mode);
  const avgPts = recs.map(r => `${x(r.date).toFixed(1)},${y(avgMap.get(r.date)).toFixed(1)}`).join(' ');
  const dotStep = Math.max(1, Math.ceil(recs.length / 48));
  const dots = recs.map((r,i) => (i % dotStep === 0 || i === recs.length - 1) ? `<circle class="chart-dot" cx="${x(r.date).toFixed(1)}" cy="${y(+r[key]).toFixed(1)}" r="4"/>` : '').join('');
  const withYear = minDate.slice(0,4) !== maxDate.slice(0,4);
  const tickDates = [...new Set([minDate, addDays(minDate, Math.round(span / 2)), maxDate])];
  const xLabels = tickDates.map((d, i) => `<text class="chart-axis" x="${x(d).toFixed(1)}" y="${H-10}" text-anchor="${i === 0 ? 'start' : i === tickDates.length - 1 ? 'end' : 'middle'}">${shortDateLabel(d, withYear)}</text>`).join('');
  const last = recs[recs.length - 1];
  const lastText = `${last[key]} ${unit}`;
  const pillW = 12 + lastText.length * 8.2;
  const lastLabel = `<rect class="chart-last-bg" x="${(W - R - pillW).toFixed(1)}" y="3" width="${pillW.toFixed(1)}" height="19" rx="9.5"/><text class="chart-axis chart-last-label" x="${W - R - 6}" y="17" text-anchor="end">${lastText}</text>`;
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${labelName}趋势图：${rangeName}共 ${recs.length} 条记录，实线为每次记录，虚线为 7 天时间窗移动平均，横轴按真实日期分布">
    <path class="chart-area" d="${area}"/>${grid}<polyline class="chart-avg" points="${avgPts}"/><polyline class="chart-line" points="${pts}"/>${dots}${lastLabel}${xLabels}
  </svg></div>
  <div class="chart-legend small muted">
    <span><i class="lg-line"></i>${labelName}记录</span>
    <span><i class="lg-avg"></i>7 天时间窗平均</span>
    <span>${mode === 'waist' ? '只统计有腰围记录的天，缺记录不补 0' : '单日波动 1–3 kg 正常，看 2–4 周趋势；缺记录不补 0'}</span>
  </div>`;
}

/* ---------------- 我的页 ---------------- */
function calcResultsHTML(){
  const p = state.profile, plan = calcPlan();
  let extraNote = '';
  if(plan.modeNote) extraNote += `<br><b>当前口径：</b>${esc(plan.modeNote)}`;
  if(plan.hitFloor) extraNote += `<br><b>已触发热量安全下限：</b>TDEE 偏低时继续压低缺口不安全，已保底 1200 kcal。`;
  if(plan.ci.mode === 'cycle' && plan.goalKey === 'cut' && plan.bmi >= 18.5){
    extraNote += `<br><b>温和速度：</b>约体重的 0.5%–1%/周，即 ${r1(plan.weeklyLo)}–${r1(plan.weeklyHi)} kg/周；不追求快速掉秤。`;
  }
  if(plan.ci.mode === 'cycle' && plan.bmi < 18.5){
    extraNote += `<br><b>提醒：</b>BMI 偏瘦，当前不执行减脂目标；优先吃够、补铁补钙、规律作息。`;
  }
  return `<div class="stats">
    ${statBox('BMI', plan.bmi.toFixed(1), plan.bmiLabel + '（中国成人标准）', '')}
    ${statBox('体脂率（估算）', plan.bf.toFixed(1), plan.bfNote, '%')}
    ${statBox('基础代谢 BMR', String(r0(plan.bmr)), 'Mifflin-St Jeor 估算', 'kcal')}
    ${statBox('每日消耗 TDEE', String(r0(plan.tdee)), 'BMR × ' + p.activity, 'kcal')}
    ${statBox('每日目标', String(r0(plan.effectiveTarget)), plan.extra ? `含周期弹性 +${plan.extra} kcal` : plan.gp.label, 'kcal')}
    ${statBox('蛋白目标', String(r0(plan.protG)), '约 ' + r1(plan.gp.ppk) + ' g/kg 体重', 'g')}
  </div>
  <div class="note mt12">以上为估算值，只作生活参考，不用于诊断。${extraNote}<br><span class="tiny faint">体脂率：填齐腰/臀/颈围用美国海军法（误差约 ±3%）；未填则用身高体重推算（误差约 ±5%）。女性体脂并非越低越好，过低可能影响月经。</span></div>`;
}
function updateCalcResults(){
  const box = $('#calcResults');
  if(box) box.innerHTML = calcResultsHTML();
  const p = state.profile, bfNote = $('#bfMethodNote');
  if(bfNote) bfNote.textContent = (p.waist && p.hip && p.neck) ? '当前：美国海军法（腰/臀/颈围）' : '当前：身高体重推算；填齐腰、臀、颈围后自动升级为美国海军法';
}
function profileSettingsHTML(){
  const p = state.profile;
  return `<div class="form-grid mt12">
    <div class="field"><label for="pAge">年龄</label><input id="pAge" class="input" type="number" inputmode="numeric" min="12" max="80" value="${p.age}" data-input="profile" data-k="age"></div>
    <div class="field"><label for="pHeight">身高（cm）</label><input id="pHeight" class="input" type="number" inputmode="decimal" min="120" max="220" value="${p.height}" data-input="profile" data-k="height"></div>
    <div class="field"><label for="pWeight">体重（kg）</label><input id="pWeight" class="input" type="number" inputmode="decimal" step="0.1" min="30" max="250" value="${p.weight}" data-input="profile" data-k="weight"></div>
    <div class="field"><label for="pAct">日常活动量</label><select id="pAct" class="input" data-change="profile" data-k="activity">
      ${ACTIVITY_OPTS.map(a => `<option value="${a.v}"${Math.abs(a.v - p.activity) < .001 ? ' selected' : ''}>${esc(a.l)}</option>`).join('')}
    </select></div>
    <div class="field"><label for="pGoal">目标</label><select id="pGoal" class="input" data-change="profile" data-k="goal">
      <option value="cut"${p.goal==='cut'?' selected':''}>温和减脂</option>
      <option value="keep"${p.goal==='keep'?' selected':''}>维持体重</option>
      <option value="gain"${p.goal==='gain'?' selected':''}>增肌塑形</option>
    </select></div>
    <div class="field"><label for="pWaist">腰围（cm，可选）</label><input id="pWaist" class="input" type="number" inputmode="decimal" step="0.1" min="40" max="180" value="${p.waist || ''}" data-input="profile" data-k="waist"></div>
    <div class="field"><label for="pHip">臀围（cm，可选）</label><input id="pHip" class="input" type="number" inputmode="decimal" step="0.1" min="50" max="200" value="${p.hip || ''}" data-input="profile" data-k="hip"></div>
    <div class="field"><label for="pNeck">颈围（cm，可选）</label><input id="pNeck" class="input" type="number" inputmode="decimal" step="0.1" min="20" max="70" value="${p.neck || ''}" data-input="profile" data-k="neck"></div>
    <div class="field span2"><label>体脂估算方式</label><div class="note" id="bfMethodNote" style="padding:9px 11px">${p.waist && p.hip && p.neck ? '当前：美国海军法（腰/臀/颈围）' : '当前：身高体重推算；填齐腰、臀、颈围后自动升级为美国海军法'}</div></div>
  </div>
  <p class="source" style="margin-top:12px">活动量怎么选：久坐少动＝几乎不运动；轻度活动＝每周 1–3 次；中度活动＝每周 3–5 次；活跃＝每周 6–7 次；高强度＝体力工作或一天两练。</p>`;
}
function meModeSettingsHTML(){
  const st = state.settings;
  if(st.mode === 'pregnant'){
    const ci = cycleInfo();
    return `<div class="form-grid mt12">
      <div class="field"><label for="meLmp">末次月经第一天</label><input id="meLmp" class="input" type="date" value="${st.lmp || ''}" data-change="preg-lmp"></div>
      <div class="field"><label for="meDue">预产期（可替代）</label><input id="meDue" class="input" type="date" value="${ci.valid ? ci.dueDate : ''}" data-change="preg-due"></div>
      <div class="field"><label for="mePreWeight">孕前体重（kg，可选）</label><input id="mePreWeight" class="input" type="number" inputmode="decimal" step="0.1" min="30" max="250" value="${state.profile.prePregWeight || ''}" data-input="profile" data-k="prePregWeight"></div>
    </div>
    <p class="source">孕期不设减脂缺口。孕周与增重建议以产科医生校正和检查为准。</p>`;
  }
  if(st.mode === 'postpartum'){
    return `<p class="card-desc mt12">产后恢复期不预测月经，也不设减脂缺口。等第一次产后月经恢复后，切回「月经周期」并填入第一天即可。</p>
    <div class="note mt12">产后 6–8 周先经医生/盆底评估，再逐步恢复活动；哺乳期饮食保证蛋白、钙、铁和碘，不盲目节食。</div>`;
  }
  return `<div class="form-grid mt12">
    <div class="field"><label for="meLast">上次月经开始</label><input id="meLast" class="input" type="date" max="${todayStr()}" value="${st.lastPeriod}" data-change="cycle-lastPeriod"></div>
    <div class="field"><label for="meLen">周期长度（天）</label><input id="meLen" class="input" type="number" inputmode="numeric" min="21" max="60" value="${st.cycleLength}" data-change="cycle-length"></div>
    <div class="field"><label for="mePeriod">经期天数（天）</label><input id="mePeriod" class="input" type="number" inputmode="numeric" min="2" max="10" value="${st.periodLength}" data-change="cycle-periodLength"></div>
    <div class="field"><label for="meStage">周期阶段</label><select id="meStage" class="input" data-change="cycle-stage">${CYCLE_STAGES.map(x => `<option value="${x.v}"${(st.cycleStage||'regular')===x.v?' selected':''}>${x.l}</option>`).join('')}</select></div>
    <div class="field"><label>经期预测</label><label class="toggle" style="min-height:42px"><input type="checkbox" ${st.pausePredict?'checked':''} ${st.cycleStage==='postmenopause'?'disabled':''} data-change="cycle-pause"><i></i><span>暂停经期预测</span></label></div>
    <div class="field"><label>规律情况</label><label class="toggle" style="min-height:42px"><input type="checkbox" ${st.irregular?'checked':''} data-change="cycle-irregular"><i></i><span>我的周期不太规律</span></label></div>
  </div>
  <p class="source">完整记录满 3 个周期后，预测会改用你的个人周期中位数，并给出 3 天或 5 天范围；不能用于避孕。围绝经期、已绝经或暂停预测时只记录、不估算。若停经超过 3 个月（排除怀孕）、周期突然紊乱或经量明显改变，请就医。</p>`;
}
function pageMe(){
  const st = state.settings, p = state.profile;
  const recs = weightSeries();
  const latest = recs[recs.length-1], firstRec = recs[0];
  const diffW = recs.length > 1 ? latest.weight - firstRec.weight : 0;
  const latestWaist = [...recs].reverse().find(r => r.waist)?.waist || p.waist;
  const wMetric = ui.weightMetric === 'waist' ? 'waist' : 'weight';
  const wTrend = weightTrendSummary(recs, wMetric);
  const modeSeg = `<div class="seg" role="tablist" aria-label="模式切换">
    <button class="${st.mode==='cycle'?'on':''}" data-act="set-mode" data-v="cycle">月经周期</button>
    <button class="${st.mode==='pregnant'?'on':''}" data-act="set-mode" data-v="pregnant">孕期</button>
    <button class="${st.mode==='postpartum'?'on':''}" data-act="set-mode" data-v="postpartum">产后哺乳</button>
  </div>`;
  const weightList = recs.slice().reverse().slice(0,6).map(r => `<div class="list-item">
    <span class="grow"><span class="name">${r.weight} kg${r.waist ? ` · 腰围 ${r.waist} cm` : ''}</span><span class="meta">${mdLabel(r.date)} · ${wkLabel(r.date)}</span></span>
    <div class="row-actions">
      <button class="icon-btn" data-act="edit-weight" data-id="${esc(r.id)}" aria-label="修改 ${mdLabel(r.date)} 的体重记录" title="修改">${ic('edit', 'sm')}</button>
      <button class="del-btn" data-act="del-weight" data-id="${esc(r.id)}" aria-label="删除 ${mdLabel(r.date)} 的体重记录" title="删除">${ic('trash', 'sm')}</button>
    </div>
  </div>`).join('');

  return `<div class="page">
    <div class="page-head">
      <div><h1 class="page-title">我的档案</h1><p class="page-sub">身体指标、周期模式、主题与数据备份 · 全部只存本机</p></div>
      <span class="privacy-seal">${ic('lock', 'sm')} 无账号 · 无联网</span>
    </div>
    <div class="stack">
      <section class="card tint" style="display:flex;gap:12px;align-items:flex-start">
        <span style="width:38px;height:38px;border-radius:13px;display:grid;place-items:center;background:var(--surface);color:var(--ok);flex:none">${ic('shield')}</span>
        <div>
          <div class="card-title">你的身体数据，只属于你</div>
          <p class="card-desc">这个页面不会发起任何网络请求，也没有账号和云同步。周期、体重、饮食、情绪全部保存在当前浏览器；清除浏览器数据前，请先导出 JSON 备份。${state.isSample ? ' <b>当前是示例档案（28 岁 / 162cm / 58kg），直接在下面改成你自己的数据即可。</b>' : ''}</p>
        </div>
      </section>

      <section class="card">
        <div class="card-title">${ic('user')} 身体数据与每日目标</div>
        <p class="card-desc">改任意一项都会立即重算。计算为估算，不替代医学评估；孕期/产后会自动切换为不设减脂缺口的口径。</p>
        ${profileSettingsHTML()}
        <div class="divider"></div>
        <div id="calcResults">${calcResultsHTML()}</div>
      </section>

      <div class="two-col">
        <section class="card">
          <div class="card-title">${ic('heart')} 体重与腰围趋势</div>
          <p class="card-desc">可以补记之前任意一天；最新记录会同步到档案里的当前体重/腰围，同一天再记会覆盖当天。横轴按真实日期分布，缺记录不补 0。</p>
          <div class="stats mt12">
            ${statBox('最新体重', latest ? String(latest.weight) : '—', latest ? mdLabel(latest.date) : '暂无记录，不称也没关系', 'kg')}
            ${statBox('较最早变化', recs.length > 1 ? `${diffW > 0 ? '+' : ''}${r1(diffW)}` : '—', recs.length > 1 ? `${mdLabel(firstRec.date)} 至今` : '至少记录 2 次', 'kg')}
            ${statBox('最新腰围', latestWaist ? String(latestWaist) : '—', '软尺放松，呼气末测量', 'cm')}
          </div>
          <div class="mt12">
            ${weightTrendControlsHTML()}
            <div class="trend-summary" id="weightTrendSummary" data-trend="${wTrend.state}">${ic('sparkles', 'sm')}<span>${esc(wTrend.text)}</span></div>
            <div class="mt10">${weightChartSVG()}</div>
          </div>
          <div class="form-grid mt12">
            <div class="field"><label for="wDate">日期</label><input id="wDate" class="input" type="date" value="${todayStr()}" max="${todayStr()}"></div>
            <div class="field"><label for="wWeight">体重（kg）</label><input id="wWeight" class="input" type="number" inputmode="decimal" step="0.1" min="30" max="250" placeholder="如 57.6"></div>
            <div class="field"><label for="wWaist">腰围（cm，可选）</label><input id="wWaist" class="input" type="number" inputmode="decimal" step="0.1" min="40" max="180" placeholder="如 73.5"></div>
            <div class="field" style="justify-content:flex-end"><button class="btn primary" data-act="add-weight">${ic('plus', 'sm')} 记录一次</button></div>
          </div>
          ${recs.length ? `<div class="list mt12">${weightList}</div>` : ''}
        </section>

        <div class="stack">
          <section class="card">
            <div class="card-title">${ic('cycle')} 当前模式与周期设置</div>
            <p class="card-desc">经期模式下也可以在「周期」页顶部点「周期设置」快速调整，或在首页「调周期」直接打开。</p>
            <div class="mt12">${modeSeg}</div>
            ${meModeSettingsHTML()}
          </section>

          <section class="card">
            <div class="card-title">${ic('sparkles')} 主题色</div>
            <p class="card-desc">四种温柔色系，随手切换，不影响任何数据。</p>
            <div class="theme-grid mt12">
              ${THEMES.map(t => `<button class="theme-opt${st.theme===t.id?' on':''}" data-act="set-theme" data-v="${t.id}" aria-label="切换到${t.name}主题">
                <span class="theme-swatch" style="--sw1:${t.sw1};--sw2:${t.sw2}"><span></span></span>${esc(t.name)}
              </button>`).join('')}
            </div>
          </section>
        </div>
      </div>

      <section class="card">
        <div class="card-title">${ic('download')} 数据备份与迁移</div>
        <p class="card-desc">所有记录都在本机 localStorage 中；清理浏览器缓存、换浏览器或换设备后不会跟过去。导出会记录备份时间；导入先校验并展示摘要预览，确认后才替换当前档案。</p>
        ${backupStatusHTML()}
        <div class="row wrap mt12">
          <button class="btn primary sm" data-act="export">${ic('download', 'sm')} 导出 JSON 备份</button>
          <button class="btn sm" data-act="trigger-import">${ic('upload', 'sm')} 导入备份</button>
          <button class="btn danger sm" data-act="confirm-clear">${ic('trash', 'sm')} 清空本机数据</button>
          <input type="file" id="importFile" accept="application/json,.json" class="hide">
        </div>
        <p class="source">不会自动上传，也没有“云同步”开关；导出的文件只保存在你选择的下载目录。</p>
      </section>

      <section class="card soft">
        <div class="card-title">${ic('info')} 关于她轻计划与健康声明</div>
        <div class="care-tab-body mt10">
          <div class="care-block"><h4>版本 ${APP_VERSION} · 单文件离线</h4><p>一个 HTML 文件即可在电脑或手机浏览器打开，无需联网、无需安装、无第三方追踪脚本。数据完全保存在浏览器本地存储中。</p></div>
          <div class="care-block"><h4>内容口径</h4><p>参考《中国居民膳食指南（2022）》及妇幼人群膳食指南、国家卫健委《体重管理指导原则（2024 年版）》、国家卫生健康委妇幼健康中心孕期运动科普、常见女性周期健康科普等公开资料，并结合女性日常体验做了简化。</p></div>
          <div class="care-block"><h4>不是医疗建议</h4><p>本工具不诊断、不治疗，也不能替代医生、注册营养师或心理专业帮助。孕期、哺乳期、青春期、围绝经期、多囊卵巢综合征、进食障碍史、慢病或正在服药者，请在专业人士指导下调整饮食和运动。</p></div>
          <div class="care-block"><h4>安全优先</h4><p>如果减脂让你出现月经明显推迟/量少、持续乏力掉发、暴食催吐或对体重极度焦虑，请立刻停止热量缺口并寻求专业帮助。健康比任何计划都重要。</p></div>
        </div>
      </section>
    </div>
    ${pageFooter()}
  </div>`;
}

function syncProfileFromWeights(){
  const sorted = state.weights.slice().sort((a,b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  if(!latest) return;
  state.profile.weight = latest.weight;
  const lw = sorted.slice().reverse().find(r => r.waist != null && r.waist > 0);
  if(lw) state.profile.waist = lw.waist;
}
function addWeightRecord(){
  const date = $('#wDate') ? $('#wDate').value : '';
  const wRaw = $('#wWeight') ? $('#wWeight').value : '';
  const waistRaw = $('#wWaist') ? $('#wWaist').value : '';
  if(!parseDay(date)){ toast('请选择日期'); return; }
  if(date > todayStr()){ toast('不能补记未来日期'); return; }
  const w = parseFloat(wRaw);
  if(!Number.isFinite(w) || w < 30 || w > 250){ toast('请填写 30–250 kg 之间的体重'); return; }
  let waist = null;
  if(waistRaw !== ''){
    waist = parseFloat(waistRaw);
    if(!Number.isFinite(waist) || waist < 40 || waist > 180){ toast('腰围请填写 40–180 cm，或留空'); return; }
  }
  const existed = state.weights.some(x => x.date === date);
  state.weights = state.weights.filter(x => x.date !== date);
  state.weights.push({id: uid(), date, weight: r1(w), waist: waist != null ? r1(waist) : null});
  syncProfileFromWeights();
  state.isSample = false;
  save();
  toast(existed ? `已更新 ${mdLabel(date)} 的记录` : (date === todayStr() ? '已记录体重与围度' : `已补记 ${mdLabel(date)} 的体重与围度`));
  renderPage(true);
}

/* ---------------- 弹层与 Toast ---------------- */
let sheetCloser = null;
function openSheet(opts){
  if($('#sheetRoot').innerHTML) closeSheet();
  sheetCloser = typeof opts.onClose === 'function' ? opts.onClose : null;
  const root = $('#sheetRoot');
  root.innerHTML = `<div class="sheet-backdrop">
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <div class="sheet-title" id="sheetTitle">${esc(opts.title || '')}</div>
        <button class="sheet-close" data-act="close-sheet" aria-label="关闭">${ic('x', 'sm')}</button>
      </div>
      ${opts.body || ''}
    </div>
  </div>`;
  document.body.style.overflow = 'hidden';
  const bk = $('.sheet-backdrop', root);
  if(bk) bk.addEventListener('click', e => { if(e.target === bk) closeSheet(); });
  if(typeof opts.onMount === 'function') opts.onMount($('.sheet', root));
}
function closeSheet(){
  const root = $('#sheetRoot');
  if(!root || !root.innerHTML){ sheetCloser = null; document.body.style.overflow = ''; return; }
  const fn = sheetCloser; sheetCloser = null;
  root.innerHTML = '';
  document.body.style.overflow = '';
  if(typeof fn === 'function'){ try{ fn(); }catch(e){} }
}
let toastTimer = null;
function toast(msg){
  const el = $('#toast');
  if(!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
}

/* ---------------- 主题 / 导入导出 / 清空 ---------------- */
function applyTheme(){
  const th = state.settings.theme || 'blush';
  document.documentElement.dataset.theme = th;
}
function backupCountMap(o){ return o && typeof o === 'object' ? Object.keys(o).length : 0; }
function backupSummary(s){
  s = s || {};
  const dietItems = Object.values(s.dietLogs || {}).reduce((n, arr) => n + (Array.isArray(arr) ? arr.length : 0), 0);
  const waterDays = Object.values(s.water || {}).filter(v => +v > 0).length;
  return {
    cycleDays: backupCountMap(s.logs),
    checkinDays: backupCountMap(s.checkins),
    waterDays,
    dietItems,
    trainLogs: Array.isArray(s.trainLogs) ? s.trainLogs.length : 0,
    weights: Array.isArray(s.weights) ? s.weights.length : 0,
    careDays: backupCountMap(s.care),
    customFoods: Array.isArray(s.customFoods) ? s.customFoods.length : 0
  };
}
function backupHasOwnData(s){
  if(s && s.isSample === false) return true;
  for(const k of ['logs','checkins','water','dietLogs','care']) if(s && s[k] && Object.keys(s[k]).length) return true;
  return !!(s && ((s.trainLogs||[]).length || (s.weights||[]).length || (s.customFoods||[]).length));
}
function formatBackupTime(iso){
  const d = new Date(iso);
  if(!Number.isFinite(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function backupStatusHTML(){
  const iso = state.lastBackupAt;
  let title = '还没有导出过备份', note = '', warn = false;
  if(!iso){
    if(backupHasOwnData(state)){
      note = '当前记录只在这台设备的浏览器里。建议现在导出一次 JSON 留档；以后每 1–2 周或有新记录时顺手导一次。';
      warn = true;
    } else {
      note = '现在还是示例档案；等你开始记录自己的数据后，记得导出第一次备份。';
    }
  } else {
    const d = new Date(iso), days = Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
    title = `上次备份：${days === 0 ? '今天' : days === 1 ? '昨天' : `${days} 天前`}`;
    if(days >= 14){ note = `已经 ${days} 天没有新备份了。这期间如果有新记录，可以顺手导出一次。`; warn = true; }
    else note = '换设备或清理浏览器前，再导出最新的一份即可；导入前会先给你看摘要预览。';
  }
  return `<div class="backup-status${warn ? ' warn' : ''}" id="backupStatus" data-last-backup="${esc(iso || '')}">
    <div class="bs-line">${ic('shield', 'sm')}<b>${esc(title)}</b>${iso ? `<span class="tiny muted">${esc(formatBackupTime(iso))}</span>` : ''}</div>
    <p class="tiny muted">${esc(note)}</p>
  </div>`;
}
function exportData(){
  const now = new Date();
  state.lastBackupAt = now.toISOString();
  const payload = Object.assign({}, state, {
    app:'她轻计划',
    schemaVersion:BACKUP_SCHEMA_VERSION,
    appVersion:APP_VERSION,
    exportedAt:now.toISOString(),
    summary:backupSummary(state)
  });
  save();
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `她轻计划-备份-${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  toast('已导出 JSON 备份，上次备份时间已更新');
  if(ui.route === 'me') renderPage(true);
}
function isPlainObj(v){ return !!v && typeof v === 'object' && !Array.isArray(v); }
function validateBackup(raw){
  if(!isPlainObj(raw)) return {ok:false, error:'文件内容不是有效的 JSON 对象'};
  if(raw.app != null && raw.app !== '她轻计划') return {ok:false, error:'这不是「她轻计划」的备份文件'};
  if(raw.schemaVersion != null){
    const v = Number(raw.schemaVersion);
    if(!Number.isFinite(v) || v < 1) return {ok:false, error:'备份格式版本无法识别'};
    if(v > BACKUP_SCHEMA_VERSION) return {ok:false, error:'这份备份来自更新版本，请先升级应用后再导入'};
  }
  if(!isPlainObj(raw.profile) || !isPlainObj(raw.settings)) return {ok:false, error:'备份缺少档案或周期设置，可能不是完整备份'};
  if(!['cycle','pregnant','postpartum'].includes(raw.settings.mode)) return {ok:false, error:'备份里的模式设置无效'};
  for(const k of ['logs','checkins','water','dietLogs','care']) if(raw[k] != null && !isPlainObj(raw[k])) return {ok:false, error:'备份里的记录格式损坏（' + k + '）'};
  for(const k of ['trainLogs','weights','customFoods']) if(raw[k] != null && !Array.isArray(raw[k])) return {ok:false, error:'备份里的列表格式损坏（' + k + '）'};
  if(raw.logs && Object.values(raw.logs).some(x => !isPlainObj(x))) return {ok:false, error:'备份里的经期记录格式损坏'};
  for(const [k, arr] of Object.entries(raw.dietLogs || {})){ if(!Array.isArray(arr)) return {ok:false, error:'备份里的饮食记录格式损坏'}; }
  if(raw.weights && raw.weights.some(x => !isPlainObj(x) || !parseDay(x.date) || !Number.isFinite(+x.weight))) return {ok:false, error:'备份里的体重记录格式损坏'};
  const next = normalizeState(raw);
  next.isSample = false;
  next.lastBackupAt = (typeof raw.exportedAt === 'string' && Number.isFinite(Date.parse(raw.exportedAt))) ? raw.exportedAt : new Date().toISOString();
  return {
    ok:true, next, summary:backupSummary(next),
    meta:{
      legacy: raw.schemaVersion == null,
      schemaVersion: raw.schemaVersion == null ? 0 : Number(raw.schemaVersion),
      appVersion: typeof raw.appVersion === 'string' ? raw.appVersion : '旧版备份',
      exportedAt: (typeof raw.exportedAt === 'string' && Number.isFinite(Date.parse(raw.exportedAt))) ? raw.exportedAt : null
    }
  };
}
function openImportPreviewSheet(result){
  const sm = result.summary, meta = result.meta;
  const fields = [
    ['周期/经期记录', sm.cycleDays, '天'], ['每日状态', sm.checkinDays, '天'], ['饮水记录', sm.waterDays, '天'],
    ['饮食记录', sm.dietItems, '项'], ['训练记录', sm.trainLogs, '次'], ['体重记录', sm.weights, '条'],
    ['养护记录', sm.careDays, '天'], ['自建食物', sm.customFoods, '种']
  ];
  const body = `<div class="sheet-body">
    <div class="note sage">${ic('shield', 'sm')} <b>文件已通过基础校验。</b>确认后会<b>完整替换</b>当前档案，不会自动合并；确认前可以再点取消。</div>
    <div class="card soft mt12">
      <div class="row between wrap"><span class="small muted">备份来源</span><b>${esc(meta.appVersion)}${meta.legacy ? ' · 旧版 JSON' : ` · 格式 v${meta.schemaVersion}`}</b></div>
      <div class="row between wrap mt6"><span class="small muted">导出时间</span><b>${meta.exportedAt ? esc(formatBackupTime(meta.exportedAt)) : '未标注'}</b></div>
    </div>
    <div class="grid cols-2 mt12" id="importSummary">
      ${fields.map(([label, value, unit]) => `<div class="stat"><div class="k">${esc(label)}</div><div class="v">${value}<small>${unit}</small></div></div>`).join('')}
    </div>
    <div class="note warn mt12"><b>先留个底：</b>如果当前浏览器里已经有你的真实记录，建议先取消、导出当前备份，再回来导入这份文件。</div>
  </div>
  <div class="sheet-foot">
    <button class="btn ghost sm" type="button" data-act="close-sheet">取消</button>
    <button class="btn primary sm" type="button" id="importConfirm" style="flex:1">确认导入并替换当前档案</button>
  </div>`;
  openSheet({title:'导入备份预览', body, onMount(sheet){
    $('#importConfirm', sheet).addEventListener('click', () => applyImportedBackup(result));
  }});
}
function applyImportedBackup(result){
  state = result.next;
  save();
  clearAllSavedTimers();
  applyTheme();
  ui.route = 'me'; ui.dietTab = 'plan';
  resetRecordDateStates();
  try{ history.replaceState(null, '', '#/me'); }catch(err){}
  closeSheet();
  renderPage(false);
  toast('导入成功，已恢复备份中的档案');
}
function handleImportFile(e){
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if(!file) return;
  if(file.size > 3 * 1024 * 1024){ toast('文件太大，可能不是本应用的备份'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    let raw;
    try{
      raw = JSON.parse(String(reader.result || ''));
    }catch(err){
      toast('导入失败：文件不是有效的 JSON');
      return;
    }
    const check = validateBackup(raw);
    if(!check.ok){ toast('导入失败：' + check.error); return; }
    openImportPreviewSheet(check);
  };
  reader.onerror = () => toast('读取文件失败，请再试一次');
  reader.readAsText(file);
}
function openClearSheet(){
  openSheet({
    title:'清空本机数据？',
    body:`<div class="sheet-body">
      <div class="note danger"><b>此操作不可撤销。</b>会删除这台浏览器里的档案、周期、饮食、训练、体重和养护记录，并恢复为示例状态。建议先导出备份。</div>
      <div class="row wrap mt16">
        <button class="btn sm" data-act="export">${ic('download', 'sm')} 先导出备份</button>
        <button class="btn ghost sm" data-act="close-sheet">再想想</button>
      </div>
    </div>
    <div class="sheet-foot"><button class="btn danger" data-act="do-clear" style="flex:1">${ic('trash', 'sm')} 确认清空所有记录</button></div>`
  });
}
function clearAllData(){
  try{ localStorage.removeItem(LS_KEY); }catch(e){}
  clearAllSavedTimers();
  state = defaultState();
  save();
  applyTheme();
  closeSheet();
  ui.route = 'home'; ui.dietTab = 'plan'; ui.careTab = 'period'; ui.exCat = '全部'; ui.calMonth = todayStr().slice(0,7);
  resetRecordDateStates();
  try{ history.replaceState(null, '', '#/home'); }catch(e){}
  renderPage(false);
  toast('已清空本机数据，恢复为示例档案');
}

/* ---------------- 页面渲染与路由 ---------------- */
const PAGES = {home:pageHome, cycle:pageCycle, diet:pageDiet, train:pageTrain, care:pageCare, me:pageMe};
function bindMePage(){
  const inp = $('#importFile');
  if(inp) inp.addEventListener('change', handleImportFile);
}
function renderPage(preserveScroll){
  if(!PAGES[ui.route]) ui.route = 'home';
  const y = window.scrollY;
  renderTopbar();
  renderNav();
  const main = $('#main');
  main.innerHTML = PAGES[ui.route]();
  if(ui.route === 'diet' && ui.dietTab === 'library') renderFoodList();
  if(ui.route === 'me') bindMePage();
  if(preserveScroll) window.scrollTo(0, y);
  else window.scrollTo(0, 0);
}
function deferRender(preserveScroll){
  // change 事件常在输入框失焦时触发；同步替换整页 DOM 会让 Chromium 在 blur 流程中抛错
  setTimeout(() => { renderPage(preserveScroll !== false); }, 0);
}
function stopEnginesBeforeNavigate(){
  if($('#sheetRoot').innerHTML) closeSheet();
  stopTimerSilently();
  stopBreath(true);
}
function resetRecordDateStates(){
  const t = todayStr();
  ui.dietDate = t;
  ui.careDate = t;
  ui.checkinDate = t;
}
function resetRecordDateFor(route){
  const t = todayStr();
  if(route === 'diet') ui.dietDate = t;
  else if(route === 'care') ui.careDate = t;
  else if(route === 'home') ui.checkinDate = t;
}
function navigate(route, tab){
  if(!PAGES[route]) route = 'home';
  if(tab && route === 'diet') ui.dietTab = tab;
  resetRecordDateFor(route);
  if(route === ui.route){
    renderPage(true);
    return;
  }
  stopEnginesBeforeNavigate();
  ui.route = route;
  if(route === 'cycle') ui.calMonth = todayStr().slice(0,7);
  const target = '#/' + route;
  try{ history.pushState(null, '', target); }catch(e){ try{ location.hash = target; }catch(_){} }
  renderPage(false);
}
function syncFromHash(){
  const r = (location.hash || '').replace(/^#\/?/, '') || 'home';
  const nr = PAGES[r] ? r : 'home';
  if(nr !== ui.route){
    stopEnginesBeforeNavigate();
    ui.route = nr;
    resetRecordDateFor(nr);
    if(nr === 'cycle') ui.calMonth = todayStr().slice(0,7);
    renderPage(false);
  }
}

/* ---------------- 表单 / 资料更新 ---------------- */
function applyProfileField(el){
  const k = el.dataset.k;
  if(!k) return;
  let v;
  if(k === 'goal'){ v = el.value; if(!['cut','keep','gain'].includes(v)) return; }
  else if(k === 'activity'){ v = parseFloat(el.value); if(!Number.isFinite(v)) return; }
  else {
    if(el.value === ''){
      if(k === 'prePregWeight'){ state.profile[k] = null; state.isSample = false; save(); updateCalcResults(); }
      else if(['waist','hip','neck'].includes(k)){ state.profile[k] = 0; state.isSample = false; save(); updateCalcResults(); }
      return;
    }
    v = parseFloat(el.value);
    if(!Number.isFinite(v)) return;
    const ranges = {age:[12,80], height:[120,220], weight:[30,250], waist:[40,180], hip:[50,200], neck:[20,70], prePregWeight:[30,250]};
    if(ranges[k]) v = clamp(v, ranges[k][0], ranges[k][1]);
    if(k === 'age') v = Math.round(v);
  }
  state.profile[k] = v;
  state.isSample = false;
  save();
  updateCalcResults();
}

/* ---------------- 全局事件 ---------------- */
document.addEventListener('click', e => {
  const goEl = e.target.closest('[data-goto]');
  if(goEl){
    e.preventDefault();
    navigate(goEl.dataset.goto, goEl.dataset.tab);
    return;
  }
  const el = e.target.closest('[data-act]');
  if(!el) return;
  const act = el.dataset.act;
  switch(act){
    case 'close-sheet': closeSheet(); break;
    case 'open-cycle-settings': openCycleSettingsSheet(); break;
    case 'open-preg-settings': openPregSettingsSheet(); break;
    case 'enter-postpartum': {
      if($('#sheetRoot').innerHTML) closeSheet();
      state.settings.mode = 'postpartum';
      state.isSample = false;
      save();
      toast('已进入产后哺乳阶段 · 慢慢来，你做得很好');
      if(ui.route === 'cycle') renderPage(false); else navigate('cycle');
      break;
    }
    case 'period-start': markPeriodStart(); break;
    case 'open-day': openDaySheet(el.dataset.date || todayStr()); break;
    case 'set-mode': {
      const v = el.dataset.v;
      if(!['cycle','pregnant','postpartum'].includes(v)) break;
      state.settings.mode = v;
      state.isSample = false;
      save();
      toast(v === 'cycle' ? '已切换到月经周期模式' : v === 'pregnant' ? '已切换到孕期模式 · 不设减脂缺口' : '已切换到产后哺乳模式');
      renderPage(false);
      break;
    }
    case 'cal-prev': ui.calMonth = shiftMonth(ui.calMonth || todayStr().slice(0,7), -1); renderPage(true); break;
    case 'cal-next': ui.calMonth = shiftMonth(ui.calMonth || todayStr().slice(0,7), 1); renderPage(true); break;
    case 'cal-today': ui.calMonth = todayStr().slice(0,7); renderPage(true); break;
    case 'set-energy': {
      const n = +el.dataset.v;
      const ck = ensureCheckin(activeCheckinDate()); ck.energy = n; state.isSample = false; save();
      const box = el.closest('.chips');
      if(box) $$('.chip', box).forEach(x => x.classList.toggle('on', x === el));
      updateCheckinWarm();
      break;
    }
    case 'set-mood': {
      const v = el.dataset.v;
      const ck = ensureCheckin(activeCheckinDate()); ck.mood = v; state.isSample = false; save();
      const box = el.closest('.chips');
      if(box) $$('.chip', box).forEach(x => x.classList.toggle('on', x === el));
      updateCheckinWarm();
      break;
    }
    case 'water-add': addWater(+(el.dataset.ml || 250), el.dataset.date || todayStr()); break;
    case 'set-diet-date': ui.dietDate = normalizeRecordDate(el.dataset.v); renderPage(true); break;
    case 'set-care-date': ui.careDate = normalizeRecordDate(el.dataset.v); renderPage(true); break;
    case 'set-checkin-date': ui.checkinDate = normalizeRecordDate(el.dataset.v); renderPage(true); break;
    case 'scroll-checkin': {
      const c = $('#checkinCard'); if(c) c.scrollIntoView({behavior:'smooth', block:'center'});
      break;
    }
    case 'diet-tab': ui.dietTab = el.dataset.v || 'plan'; renderPage(true); break;
    case 'swap-plan': state.dietPrefs.swap = (state.dietPrefs.swap + 1) % 4; save(); renderPage(true); toast('已换一组午晚餐搭配'); break;
    case 'open-food': openFoodSheet({meal: el.dataset.meal, index: el.dataset.index != null && el.dataset.index !== '' ? +el.dataset.index : null, custom: el.dataset.custom === '1', date: el.dataset.date}); break;
    case 'del-diet': {
      const t = normalizeRecordDate(ui.dietDate || todayStr());
      state.dietLogs[t] = (state.dietLogs[t] || []).filter(x => x.id !== el.dataset.id);
      if(!state.dietLogs[t].length) delete state.dietLogs[t];
      save(); renderPage(true); toast(t === todayStr() ? '已删除这条记录' : `已从 ${mdLabel(t)} 删除这条记录`);
      break;
    }
    case 'copy-yesterday': {
      const t = normalizeRecordDate(ui.dietDate || todayStr()), y = addDays(t, -1);
      const src = state.dietLogs[y] || [];
      if(!src.length){ toast(t === todayStr() ? '昨天没有饮食记录可复制' : `${mdLabel(y)} 没有饮食记录可复制`); break; }
      const cur = state.dietLogs[t] || [];
      state.dietLogs[t] = cur.concat(src.map(x => Object.assign({}, x, {id: uid()})));
      save(); renderPage(true); toast(t === todayStr() ? `已复制昨日 ${src.length} 项记录` : `已复制 ${mdLabel(y)} 的 ${src.length} 项记录到 ${mdLabel(t)}`);
      break;
    }
    case 'food-cat': ui.foodCat = el.dataset.v || '全部'; renderPage(true); break;
    case 'food-tag': ui.foodTag = el.dataset.v || '全部'; renderPage(true); break;
    case 'care-toggle': toggleCare(el.dataset.id); break;
    case 'care-tab': ui.careTab = el.dataset.v || 'period'; renderCareTabBody(); break;
    case 'breath-toggle': toggleBreath(); break;
    case 'open-train-log': openTrainLogSheet(); break;
    case 'edit-train-log': openTrainLogSheet(el.dataset.id); break;
    case 'del-train-log': {
      const rec = state.trainLogs.find(x => x.id === el.dataset.id);
      if(!rec){ break; }
      state.trainLogs = state.trainLogs.filter(x => x.id !== el.dataset.id);
      save(); renderPage(true); toast(`已删除 ${mdLabel(rec.date)} · ${rec.name || '训练'} 记录`);
      break;
    }
    case 'start-workout': startWorkout(el.dataset.type || 'A'); break;
    case 'gentle-ease': closeSheet(); startWorkout('S'); break;
    case 'gentle-rest': closeSheet(); toast('好，今天先把自己接住。喝口热的，早点睡。'); break;
    case 'gentle-continue': { const t = gentlePlannedType || 'A'; closeSheet(); startWorkout(t); break; }
    case 'timer-toggle': timerToggle(); break;
    case 'timer-skip': timerSkip(); break;
    case 'timer-jump': timerJumpTo(parseInt(el.dataset.i, 10)); break;
    case 'timer-end': timerFinish(false); break;
    case 'discard-timer': openDiscardTimerSheet(el.dataset.type || 'A'); break;
    case 'discard-timer-yes': {
      const type = el.dataset.type || 'A';
      if(timerState && timerState.type === type){
        if(timerState.interval) clearInterval(timerState.interval);
        timerState = null;
      }
      clearSavedTimer(type);
      closeSheet();
      toast(`已放弃「${WORKOUT_META[type] ? WORKOUT_META[type].name : '这次训练'}」的进度`);
      renderPage(true);
      break;
    }
    case 'quiz-check': quizAdvice(); break;
    case 'ex-cat': {
      ui.exCat = el.dataset.v || '全部';
      $$('[data-act="ex-cat"]').forEach(b => b.classList.toggle('on', b.dataset.v === ui.exCat));
      renderExList();
      break;
    }
    case 'weight-range': {
      const v = ['30','90','all'].includes(el.dataset.v) ? el.dataset.v : '30';
      if(ui.weightRange === v) break;
      ui.weightRange = v; renderPage(true);
      break;
    }
    case 'weight-metric': {
      const v = el.dataset.v === 'waist' ? 'waist' : 'weight';
      if(ui.weightMetric === v) break;
      ui.weightMetric = v; renderPage(true);
      break;
    }
    case 'add-weight': addWeightRecord(); break;
    case 'edit-weight': {
      const rec = state.weights.find(x => x.id === el.dataset.id);
      if(!rec){ break; }
      const dEl = $('#wDate'), wEl = $('#wWeight'), waEl = $('#wWaist');
      if(dEl) dEl.value = rec.date;
      if(wEl) wEl.value = rec.weight;
      if(waEl) waEl.value = rec.waist != null ? rec.waist : '';
      const btn = $('[data-act="add-weight"]');
      if(btn) btn.innerHTML = `${ic('edit', 'sm')} 更新这一天`;
      if(wEl && wEl.scrollIntoView){ try{ wEl.scrollIntoView({behavior:'smooth', block:'center'}); }catch(e){} }
      if(wEl) try{ wEl.focus({preventScroll:true}); }catch(e){}
      toast(`已填入 ${mdLabel(rec.date)}，修改后点「更新这一天」`);
      break;
    }
    case 'del-weight': {
      state.weights = state.weights.filter(x => x.id !== el.dataset.id);
      syncProfileFromWeights();
      save(); renderPage(true); toast('已删除这条体重记录');
      break;
    }
    case 'set-theme': {
      const v = el.dataset.v;
      if(!THEMES.some(t => t.id === v)) break;
      state.settings.theme = v;
      state.isSample = false;
      save(); applyTheme(); renderPage(true);
      toast(`已切换主题：${THEMES.find(t => t.id === v).name}`);
      break;
    }
    case 'privacy-cover': showPrivacyShield(); break;
    case 'export': exportData(); break;
    case 'trigger-import': { const f = $('#importFile'); if(f) f.click(); break; }
    case 'confirm-clear': openClearSheet(); break;
    case 'do-clear': clearAllData(); break;
    default: break;
  }
});

document.addEventListener('change', e => {
  const el = e.target;
  if(el.matches('[data-quiz]')){
    const lbl = el.closest('[data-quiz-item]');
    if(lbl) lbl.classList.toggle('on', el.checked);
    return;
  }
  if(el.matches('[data-change="profile"]')){ applyProfileField(el); return; }
  const act = el.dataset.change;
  if(!act) return;
  if(act === 'checkin-sleep'){
    const d = activeCheckinDate();
    const ck = ensureCheckin(d);
    if(el.value === '') delete ck.sleep;
    else ck.sleep = clamp(safeNum(el.value, 7.5), 0, 16);
    state.isSample = false;
    save();
    updateCheckinWarm();
    toast(el.value === '' ? '已清除睡眠记录' : (d === todayStr() ? '已记录昨晚睡眠' : `已记录 ${mdLabel(d)} 的睡眠`));
    return;
  }
  if(act === 'diet-date' || act === 'care-date' || act === 'checkin-date'){
    if(!parseDay(el.value)){ toast('请选择有效日期'); deferRender(true); return; }
    const today = todayStr();
    const d = normalizeRecordDate(el.value);
    if(el.value > today) toast('不能补记未来日期');
    if(act === 'diet-date') ui.dietDate = d;
    else if(act === 'care-date') ui.careDate = d;
    else ui.checkinDate = d;
    deferRender(true);
    return;
  }
  const st = state.settings;
  if(act === 'cycle-lastPeriod'){
    if(!parseDay(el.value)){ toast('请选择有效日期'); deferRender(true); return; }
    if(el.value > todayStr()){ toast('上次月经开始日不能晚于今天'); deferRender(true); return; }
    st.lastPeriod = el.value; state.isSample = false; save(); deferRender(true);
    toast('已更新上次月经开始日');
  } else if(act === 'cycle-length'){
    st.cycleLength = clamp(Math.round(safeNum(el.value, st.cycleLength)), 21, 60);
    state.isSample = false; save(); deferRender(true);
  } else if(act === 'cycle-periodLength'){
    st.periodLength = clamp(Math.round(safeNum(el.value, st.periodLength)), 2, 10);
    state.isSample = false; save(); deferRender(true);
  } else if(act === 'cycle-irregular'){
    st.irregular = !!el.checked; state.isSample = false; save(); deferRender(true);
  } else if(act === 'cycle-stage'){
    st.cycleStage = CYCLE_STAGES.some(x => x.v === el.value) ? el.value : 'regular';
    if(st.cycleStage === 'postmenopause') st.pausePredict = true;
    else if(st.cycleStage === 'regular') st.pausePredict = false;
    state.isSample = false; save(); deferRender(true);
    toast('已更新周期阶段');
  } else if(act === 'cycle-pause'){
    st.pausePredict = !!el.checked; state.isSample = false; save(); deferRender(true);
    toast(el.checked ? '已暂停经期预测，只记录不催促' : '已恢复经期预测');
  } else if(act === 'preg-lmp'){
    if(!parseDay(el.value)){ toast('请选择有效日期'); deferRender(true); return; }
    st.lmp = el.value; state.isSample = false; save(); deferRender(true);
    toast('已更新末次月经');
  } else if(act === 'preg-due'){
    if(!parseDay(el.value)){ toast('请选择有效日期'); deferRender(true); return; }
    st.lmp = addDays(el.value, -280); state.isSample = false; save(); deferRender(true);
    toast('已按预产期换算末次月经');
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if(el.matches('[data-input="profile"]')){ applyProfileField(el); return; }
  if(el.matches('[data-input="food-query"]')){
    ui.foodQuery = el.value;
    renderFoodList();
    return;
  }
});

document.addEventListener('keydown', e => {
  if(e.key === 'Escape' && $('#sheetRoot') && $('#sheetRoot').innerHTML) closeSheet();
});

/* ---------------- 初始化 ---------------- */
function init(){
  let hadRaw = true;
  try{ hadRaw = !!localStorage.getItem(LS_KEY); }catch(e){}
  state = loadState();
  if(!hadRaw) save();
  applyTheme();
  const initial = (location.hash || '').replace(/^#\/?/, '');
  ui.route = PAGES[initial] ? initial : 'home';
  ui.calMonth = todayStr().slice(0,7);
  if(!location.hash){
    try{ history.replaceState(null, '', '#/' + ui.route); }catch(e){}
  }
  window.addEventListener('hashchange', syncFromHash);
  initPrivacyShield();
  renderPage(false);
}
init();

})();