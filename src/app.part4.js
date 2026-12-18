/* =========================================================
   Part 4 · 塑形（计划 / 自测 / 跟练计时 / 动作库）与养护（清单 / 呼吸 / 调理）
   ========================================================= */
function exListHTML(){
  const cat = ui.exCat || '全部';
  const list = EXERCISES.filter(e => cat === '全部' || e.cat === cat);
  if(!list.length) return `<div class="empty">这个分类暂时没有动作。</div>`;
  return list.map(e => `<details class="ex-card">
    <summary><span class="dot" style="background:var(--accent)"></span>${esc(e.n)}<span class="tag">${esc(e.cat)} · ${esc(e.tag)}</span></summary>
    <div class="ex-body">
      <p><b>怎么做：</b>${esc(e.how)}</p>
      <p><b>常见错误：</b>${esc(e.wrong)}</p>
      <p><b>低冲击替代：</b>${esc(e.low)}</p>
    </div>
  </details>`).join('');
}
function renderExList(){
  const box = $('#exList');
  if(box) box.innerHTML = exListHTML();
}

/* ---------------- 训练记录：手动补记 / 修改 / 删除 ---------------- */
const TRAIN_LOG_TYPES = [
  {v:'A', short:'力量A', name:WORKOUT_META.A.name, minutes:22},
  {v:'B', short:'力量B', name:WORKOUT_META.B.name, minutes:22},
  {v:'C', short:'15分钟版', name:WORKOUT_META.C.name, minutes:15},
  {v:'D', short:'有氧', name:WORKOUT_META.D.name, minutes:30},
  {v:'walk', short:'散步', name:'散步', minutes:30},
  {v:'yoga', short:'瑜伽拉伸', name:'瑜伽 / 拉伸', minutes:20},
  {v:'custom', short:'其他运动', name:'', minutes:30}
];
function openTrainLogSheet(logId){
  const log = logId ? state.trainLogs.find(x => x.id === logId) : null;
  if(logId && !log){ toast('没有找到这条训练记录'); return; }
  const today = todayStr();
  const presetMatch = log ? TRAIN_LOG_TYPES.find(t => t.v === log.type) : null;
  let type = log ? (presetMatch ? presetMatch.v : 'custom') : (state.settings.mode === 'cycle' ? 'A' : 'walk');
  const initName = log ? (log.name || '') : '';
  const initDate = log ? log.date : today;
  const initMinutes = log ? log.minutes : ((TRAIN_LOG_TYPES.find(t => t.v === type) || {}).minutes || 30);
  const isEdit = !!log;
  openSheet({
    title: isEdit ? '修改训练记录' : '补记一次训练',
    body: `<div class="sheet-body">
      <div class="note">${ic('calendar', 'sm')} ${isEdit ? `正在修改 ${mdLabel(initDate)} 的记录，保存后会覆盖原记录。` : '可以补记之前任意一天，也可以记录今天已完成的运动。'}</div>
      <div class="field mt12"><label for="tlDate">日期</label><input id="tlDate" class="input" type="date" value="${initDate}" max="${today}"></div>
      <div class="field mt12"><span class="lab">练了什么</span>
        <div class="meal-tabs train-type-tabs" id="tlTypes">${TRAIN_LOG_TYPES.map(t => `<button type="button" class="chip sm${t.v===type?' on':''}" data-tl-type="${t.v}">${esc(t.short)}</button>`).join('')}</div>
      </div>
      <div class="field mt12" id="tlNameField"${type==='custom'?'':' hidden'}><label for="tlName">运动名称</label><input id="tlName" class="input" maxlength="20" placeholder="例如：游泳、普拉提、跳舞" value="${esc(initName)}"></div>
      <div class="form-grid mt12">
        <div class="field"><label for="tlMin">时长（分钟）</label><input id="tlMin" class="input" type="number" inputmode="numeric" min="1" max="240" value="${esc(initMinutes)}"></div>
      </div>
      <p class="small muted mt10">这里只用于记录已完成的活动，不会改变周期预测或训练方案。</p>
    </div>
    <div class="sheet-foot">
      <button class="btn ghost sm" type="button" data-act="close-sheet">取消</button>
      <button class="btn primary sm" type="button" id="tlSave" style="flex:1">${isEdit ? '保存修改' : '保存记录'}</button>
    </div>`,
    onMount(sheet){
      const dateEl = $('#tlDate', sheet), minEl = $('#tlMin', sheet), nameWrap = $('#tlNameField', sheet), nameEl = $('#tlName', sheet);
      $$('[data-tl-type]', sheet).forEach(btn => btn.addEventListener('click', () => {
        type = btn.dataset.tlType;
        $$('[data-tl-type]', sheet).forEach(x => x.classList.toggle('on', x === btn));
        const preset = TRAIN_LOG_TYPES.find(t => t.v === type);
        if(minEl && preset) minEl.value = preset.minutes;
        if(type === 'custom'){
          if(nameWrap) nameWrap.hidden = false;
          if(nameEl) nameEl.focus();
        } else {
          if(nameWrap) nameWrap.hidden = true;
        }
      }));
      $('#tlSave', sheet).addEventListener('click', () => {
        const d = dateEl ? dateEl.value : '';
        if(!parseDay(d)){ toast('请选择有效日期'); return; }
        if(d > todayStr()){ toast('不能补记未来日期'); return; }
        const mins = Math.round(safeNum(minEl ? minEl.value : '', 0));
        if(mins < 1 || mins > 240){ toast('时长请填写 1–240 分钟'); return; }
        const preset = TRAIN_LOG_TYPES.find(t => t.v === type);
        let name = preset ? preset.name : '';
        if(type === 'custom'){
          name = (nameEl ? nameEl.value : '').trim();
          if(!name){ toast('请填写运动名称'); return; }
        }
        const record = {date:d, type, name, minutes:mins};
        if(log) state.trainLogs = state.trainLogs.map(x => x.id === log.id ? Object.assign({}, x, record) : x);
        else state.trainLogs.push(Object.assign({id:uid()}, record));
        state.isSample = false;
        save();
        closeSheet();
        toast(log ? `已修改 ${mdLabel(d)} · ${name}` : `已补记 ${mdLabel(d)} · ${name} ${mins} 分钟`);
        renderPage(true);
      });
    }
  });
}
function trainHistoryCardHTML(limit){
  const history = state.trainLogs.slice().sort((a,b) => (b.date + (b.id||'')).localeCompare(a.date + (a.id||''))).slice(0, limit || 8);
  return `<section class="card">
    <div class="row between wrap">
      <div class="card-title">${ic('clock')} 最近练过</div>
      <button class="btn soft sm" data-act="open-train-log">${ic('plus', 'sm')} 补记一次</button>
    </div>
    <p class="card-desc">可以补记之前日期的训练，也能修改或删除已有记录。</p>
    ${history.length ? `<div class="list mt12">${history.map(x => `<div class="list-item">
      <div class="grow"><div class="name">${esc(x.name || '训练')}</div><div class="meta">${mdLabel(x.date)} · ${wkLabel(x.date)} · ${x.minutes} 分钟</div></div>
      <div class="row-actions">
        <button class="icon-btn" data-act="edit-train-log" data-id="${esc(x.id)}" aria-label="修改 ${esc(x.name || '训练')} 记录" title="修改">${ic('edit', 'sm')}</button>
        <button class="del-btn" data-act="del-train-log" data-id="${esc(x.id)}" aria-label="删除 ${esc(x.name || '训练')} 记录" title="删除">${ic('trash', 'sm')}</button>
      </div>
    </div>`).join('')}</div>` : `<div class="empty mt12"><b>暂无训练记录（不代表没动过）</b>跟练完成后会自动记一笔；散步、做家务或以前的训练，也可以点「补记一次」。</div>`}
  </section>`;
}

function pageTrain(){
  const ci = cycleInfo(), meta = ci.phaseInfo;
  const t = todayStr();
  if(ci.mode === 'pregnant') return pageTrainSpecial('pregnant');
  if(ci.mode === 'postpartum') return pageTrainSpecial('postpartum');

  const d = parseDay(t);
  const monOffset = (d.getDay() + 6) % 7;
  const mon = addDays(t, -monOffset);
  const weekCells = [1,2,3,4,5,6,0].map((wd, i) => {
    const ds = addDays(mon, i);
    const p = WEEK_PLAN.find(x => x.wd === wd) || {name:'休息', kind:'rest'};
    const done = state.trainLogs.some(x => x.date === ds);
    const names = {A:'力量A', B:'力量B', C:'15min', D:'有氧', walk:'散步', yoga:'瑜伽', custom:'运动', rest:'休息'};
    const cls = ['week-day'];
    if(ds === t) cls.push('today');
    if(done) cls.push('done');
    if(p.kind === 'rest') cls.push('rest');
    return `<div class="${cls.join(' ')}"><span class="wd">${['周一','周二','周三','周四','周五','周六','周日'][i]}</span><b>${names[p.kind] || esc(p.name)}</b></div>`;
  }).join('');

  const wc = weekTrainCount();
  const planCard = `<section class="card">
    <div class="row between wrap">
      <div class="card-title">${ic('calendar')} 本周节律</div>
      <span class="badge accent">已完成 ${wc} 次</span>
    </div>
    <p class="card-desc"><span class="badge">示例安排 · 非训练处方</span> 建议每周 3 次：2 次力量 + 1 次有氧，其余天散步/休息。不追求天天练，恢复到下一次还想练更重要。</p>
    <div class="week-grid mt12">${weekCells}</div>
  </section>`;

  const quickTypes = ci.phase === 'menstrual' ? ['S','D','C'] : ['A','B','D'];
  const savedStore = loadTimerStore();
  const workoutCards = ['A','B','C','D','S'].map(k => {
    const w = WORKOUT_META[k];
    const saved = savedTimerInfo(k, savedStore);
    return `<div class="workout-card">
      <span class="wicon">${ic(w.icon)}</span>
      <div class="grow">
        <h4>${esc(w.name)} <span class="badge" style="margin-left:4px">${w.minutes} min</span></h4>
        <div class="meta">${esc(w.desc)}</div>
      </div>
      <button class="btn primary sm" data-act="start-workout" data-type="${k}">${ic('play', 'sm')} ${saved ? '继续 · ' + fmtClock(saved.remain) : '开始'}</button>
    </div>`;
  }).join('');

  const quizCard = `<section class="card">
    <div class="card-title">${ic('heart')} 30 秒自测：今天要不要练？</div>
    <p class="card-desc">勾选符合你今天的选项，不用硬扛，也不用因为休息而内疚。</p>
    <div class="list mt12" id="quizList">
      ${[
        ['fever','发热、明显咳嗽/全身酸痛，或医生建议暂停运动'],
        ['sleep','昨晚睡不足 6 小时，今天很疲惫'],
        ['period','经期第 1–2 天，且腹痛/乏力明显'],
        ['pain','关节刺痛、受伤部位痛，或运动时头晕胸痛']
      ].map(q => `<label class="check-item" data-quiz-item>
        <input type="checkbox" data-quiz="${q[0]}" style="position:absolute;opacity:0;pointer-events:none">
        <span class="box">${ic('check', 'sm')}</span>
        <span class="grow"><span class="t">${esc(q[1])}</span></span>
      </label>`).join('')}
    </div>
    <button class="btn soft sm mt12" data-act="quiz-check">${ic('sparkles', 'sm')} 给我今天的建议</button>
    <div id="quizResult" class="mt10"></div>
  </section>`;

  const historyCard = trainHistoryCardHTML();

  const lib = `<section class="card">
    <div class="card-title">${ic('book')} 动作库 <span class="badge" style="margin-left:auto">${EXERCISES.length} 个动作</span></div>
    <p class="card-desc">每个动作都有要领、常见错误和低冲击替代；膝关节、腰部不适时先选替代版。</p>
    <div class="meal-tabs mt12">
      ${EX_CATS.map(c => `<button class="chip sm${ui.exCat===c?' on':''}" data-act="ex-cat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}
    </div>
    <div class="stack mt12" id="exList">${exListHTML()}</div>
  </section>`;

  return `<div class="page">
    <div class="page-head">
      <div><h1 class="page-title">塑形与训练</h1><p class="page-sub">${esc(meta.name)} · ${esc(meta.trainTag)} · 力量训练帮你留住肌肉，不是让你变壮</p></div>
    </div>
    <div class="stack">
      ${timerResumeCardHTML()}
      <section class="card tint" ${phaseStyle(meta)}>
        <div class="row between top wrap">
          <div><span class="badge accent">今天怎么动</span><h2 class="card-title mt8">${esc(meta.kicker)}</h2></div>
          <span class="phase-pill">${esc(meta.trainTag)}</span>
        </div>
        <p class="card-desc mt8" style="font-size:13px;color:var(--text)">${esc(meta.trainAdvice)}</p>
        <div class="row wrap mt10">${quickTypes.map(k => `<button class="btn soft sm" data-act="start-workout" data-type="${k}">${ic('play', 'sm')} ${esc(WORKOUT_META[k].short)} · ${WORKOUT_META[k].minutes}min</button>`).join('')}</div>
        ${ci.phase === 'menstrual' ? `<p class="gentle-note">${ic('heart', 'sm')}<span>下班后已经很累的话，不用硬撑；换 10 分钟舒缓，或者今天先休息，都算照顾自己。</span></p>` : ''}
      </section>
      <div class="two-col">
        <div class="stack">${planCard}${historyCard}</div>
        <div class="stack">${quizCard}${lib}</div>
      </div>
      <section class="card">
        <div class="card-title">${ic('dumbbell')} 选一个开始跟练</div>
        <p class="card-desc">跟着倒计时练，自动记录时长；动作不熟先看下面动作库。不舒服随时停。</p>
        <div class="stack mt12">${workoutCards}</div>
      </section>
      <section class="card soft">
        <div class="card-title">${ic('info')} 关于塑形的 3 个真相</div>
        <div class="care-tab-body mt10">
          <div class="care-block"><h4>力量训练不会轻易变“壮”</h4><p>女性睾酮水平远低于男性，规律力量训练更可能让线条紧致、代谢更稳。每周 2–3 次、每次 20–30 分钟就有意义。</p></div>
          <div class="care-block"><h4>别只盯体重</h4><p>看腰围、臀围、衣服松紧和力量进步。体重 1–3kg 的短期波动，多是经期/盐分/碳水引起的水分变化。</p></div>
          <div class="care-block"><h4>经期不是训练禁区</h4><p>状态好可以照常练；痛经、量多、乏力时改为散步/拉伸或休息。长期高强度 + 热量过低可能让月经紊乱。</p></div>
        </div>
      </section>
    </div>
    ${pageFooter()}
  </div>`;
}

function pageTrainSpecial(mode){
  const meta = phaseMeta(mode);
  const isP = mode === 'pregnant';
  const t = todayStr();
  const savedD = savedTimerInfo('D');
  const walkLabel = savedD ? `继续散步 · 剩 ${fmtClock(savedD.remain)}` : '散步 30 分钟计时';
  return `<div class="page">
    <div class="page-head">
      <div><h1 class="page-title">塑形与训练</h1><p class="page-sub">${isP ? '孕期模式 · 先问产科医生，再开始活动' : '产后哺乳模式 · 先恢复，再逐步进阶'}</p></div>
    </div>
    <div class="stack">
      ${timerResumeCardHTML(['D'])}
      <section class="card tint" ${phaseStyle(meta)}>
        <span class="badge accent">${isP ? '孕期安全活动' : '产后恢复活动'}</span>
        <h2 class="card-title mt8">${isP ? '无禁忌证：每周 150 分钟中等强度' : '从散步 15 分钟开始，慢慢来'}</h2>
        <p class="card-desc mt8" style="color:var(--text);font-size:13px">${esc(meta.trainAdvice)}</p>
        <div class="row wrap mt12">
          <button class="btn primary sm" data-act="start-workout" data-type="D">${ic('clock', 'sm')} ${walkLabel}</button>
          <button class="btn sm" data-goto="${isP ? 'cycle' : 'care'}">${isP ? '看孕期提醒' : '看养护清单'}</button>
        </div>
        <p class="gentle-note">${ic('heart', 'sm')}<span>${isP ? '孕期不用每天达标：今天不想动，就好好休息；只走 10 分钟，也算照顾了自己。' : '先顾好自己：哪怕只走 5 分钟，或者今天只想睡一会儿，都可以。恢复不用赶进度。'}</span></p>
      </section>
      <div class="two-col">
        <section class="card">
          <div class="card-title">${ic('heart')} ${isP ? '孕期活动要点' : '产后活动要点'}</div>
          <div class="care-tab-body mt10">
            ${isP ? `
              <div class="care-block"><h4>先评估</h4><p>开始或继续运动前，请产科医生评估有无禁忌证；无禁忌证建议每周至少 5 天、每次 30 分钟中等强度活动，如快走、游泳、固定单车。</p></div>
              <div class="care-block"><h4>强度怎么把握</h4><p>微微出汗、呼吸加快、能说话不能唱歌；运动后稍疲劳，休息 10 分钟能恢复。不要追求大汗淋漓和力竭。</p></div>
              <div class="care-block"><h4>避免</h4><p>身体接触、容易摔倒、撞击腹部、潜水、高海拔、高温环境（热瑜伽）；孕晚期避免长时间仰卧。</p></div>
            ` : `
              <div class="care-block"><h4>先过评估关</h4><p>产后 6–8 周经产科/盆底评估后，再逐步开始规律有氧；有腹直肌分离、漏尿、盆腔下坠感时，先做康复。</p></div>
              <div class="care-block"><h4>循序渐进</h4><p>从每天 15 分钟散步开始，逐渐增加到 30 分钟，每周 4–5 次；适应后再在专业指导下加入轻量抗阻和核心训练。</p></div>
              <div class="care-block"><h4>别急着卷腹/跳跃</h4><p>产后早期避免高强度跳跃、仰卧起坐和重负荷；哺乳期注意补水、蛋白和钙的摄入。</p></div>
            `}
          </div>
        </section>
        <section class="card">
          <div class="card-title">${ic('alert')} 立即停止并就医的信号</div>
          <div class="care-tab-body mt10">
            ${(isP
              ? ['阴道出血、宫缩、胎膜早破或流液','呼吸困难、头晕、头痛、胸痛','小腿肿痛、肌肉无力影响平衡','胎动异常或医生交代的其他情况']
              : ['恶露突然增多/异味、大量出血或发热','伤口红肿渗液、持续腹痛','明显漏尿、下坠感或头晕胸痛','情绪持续低落、对什么都提不起劲']
            ).map(x => `<div class="care-block"><p style="margin-top:0">${ic('alert', 'sm')} ${esc(x)}</p></div>`).join('')}
          </div>
        </section>
      </div>
      ${trainHistoryCardHTML(5)}
      <section class="card">
        <div class="card-title">${ic('book')} 温和动作库（拉伸 / 体态）</div>
        <p class="card-desc">先选猫牛式、靠墙天使这类温和动作；如有不适立即停止。</p>
        <div class="stack mt12">${EXERCISES.filter(e => e.cat === '拉伸').map(e => `<details class="ex-card"><summary>${esc(e.n)}<span class="tag">${esc(e.cat)} · ${esc(e.tag)}</span></summary><div class="ex-body"><p><b>怎么做：</b>${esc(e.how)}</p><p><b>常见错误：</b>${esc(e.wrong)}</p><p><b>低冲击替代：</b>${esc(e.low)}</p></div></details>`).join('')}</div>
      </section>
      <section class="card soft"><div class="card-title">${ic('info')} 温馨提示</div><p class="card-desc">本页不提供孕期/产后减脂处方。体重管理请结合产检、医生或营养师意见；不自行做热量缺口或高强度训练。</p></section>
    </div>
    ${pageFooter()}
  </div>`;
}

/* ---------------- 训练计时器 ---------------- */
const TIMER_LS_KEY = 'taqing.timer.v1';
let timerState = null;
function fmtClock(sec){
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${pad2(m)}:${pad2(s)}`;
}
function fmtElapsedText(sec){
  sec = Math.max(0, Math.round(sec));
  if(sec < 60) return `${sec} 秒`;
  const m = Math.floor(sec / 60), s = sec % 60;
  return s ? `${m} 分 ${s} 秒` : `${m} 分钟`;
}
function loadTimerStore(){
  try{
    const o = JSON.parse(localStorage.getItem(TIMER_LS_KEY) || '{}');
    if(!o || typeof o !== 'object') return {};
    const out = {};
    ['A','B','C','D','S'].forEach(k => {
      const x = o[k];
      if(!x || typeof x !== 'object') return;
      const steps = buildWorkout(k).steps || [];
      if(!steps.length) return;
      const idx = Math.floor(clamp(safeNum(x.idx, 0), 0, steps.length - 1));
      const remain = Math.floor(clamp(safeNum(x.remain, steps[idx].sec), 1, steps[idx].sec));
      const elapsed = Math.max(0, Math.floor(safeNum(x.elapsed, 0)));
      const total = steps.reduce((a,b) => a + b.sec, 0);
      const marks = steps.map((_, i) => {
        if(i >= idx) return null;
        return Array.isArray(x.marks) && x.marks[i] === 'skipped' ? 'skipped' : 'done';
      });
      out[k] = {idx, remain, elapsed, total, marks, savedAt: Math.max(0, Math.floor(safeNum(x.savedAt, 0)))};
    });
    return out;
  }catch(e){ return {}; }
}
function saveTimerStore(store){
  try{
    if(!store || !Object.keys(store).length) localStorage.removeItem(TIMER_LS_KEY);
    else localStorage.setItem(TIMER_LS_KEY, JSON.stringify(store));
  }catch(e){}
}
function savedTimerInfo(type, store){
  store = store || loadTimerStore();
  const saved = store[type];
  if(!saved) return null;
  const steps = buildWorkout(type).steps || [];
  if(!steps.length || saved.idx < 0 || saved.idx >= steps.length) return null;
  const remainStep = Math.floor(clamp(safeNum(saved.remain, steps[saved.idx].sec), 1, steps[saved.idx].sec));
  const remain = remainStep + steps.slice(saved.idx + 1).reduce((a,b) => a + b.sec, 0);
  const total = steps.reduce((a,b) => a + b.sec, 0);
  return {
    idx: saved.idx,
    remainStep,
    remain,
    elapsed: Math.max(0, saved.elapsed || 0),
    total,
    stepsCount: steps.length,
    pct: clamp(Math.round((total - remain) / total * 100), 0, 100),
    marks: Array.isArray(saved.marks) ? saved.marks.slice() : null,
    savedAt: saved.savedAt || 0
  };
}
function saveTimerSnapshot(){
  if(!timerState) return;
  const store = loadTimerStore();
  store[timerState.type] = {
    idx: timerState.idx,
    remain: Math.max(1, Math.floor(timerState.remain)),
    elapsed: Math.max(0, timerState.elapsed),
    total: timerState.total,
    marks: (timerState.marks || []).map(m => m === 'done' || m === 'skipped' ? m : null),
    savedAt: Date.now()
  };
  saveTimerStore(store);
}
function clearSavedTimer(type){
  const store = loadTimerStore();
  if(Object.prototype.hasOwnProperty.call(store, type)){
    delete store[type];
    saveTimerStore(store);
  }
}
function clearAllSavedTimers(){
  try{ localStorage.removeItem(TIMER_LS_KEY); }catch(e){}
  if(timerState && timerState.interval) clearInterval(timerState.interval);
  timerState = null;
}
function pauseTimerAndSave(notify){
  if(!timerState) return;
  if(timerState.interval){ clearInterval(timerState.interval); timerState.interval = null; }
  if(timerState.running) timerState.running = false;
  saveTimerSnapshot();
  if(notify) toast('已暂停并保留进度 · 回来点「继续」接着练');
}
function timerResumeCardHTML(types){
  const allow = types || ['A','B','C','D','S'];
  const store = loadTimerStore();
  const items = allow.map(k => {
    const info = savedTimerInfo(k, store);
    return info ? {k, info} : null;
  }).filter(Boolean).sort((a,b) => b.info.savedAt - a.info.savedAt);
  if(!items.length) return '';
  return `<section class="card tint resume-card">
    <div class="card-title">${ic('clock')} 上次还没练完</div>
    <p class="card-desc">进度已保存在本机。点「继续」从停下的地方接着练，不想练了也可以放弃。</p>
    <div class="stack mt10">
      ${items.map(({k, info}) => {
        const w = WORKOUT_META[k];
        return `<div class="resume-row" data-resume-type="${k}">
          <div class="grow">
            <div class="row between wrap"><b>${esc(w.name)}</b><span class="badge accent">剩 ${fmtClock(info.remain)}</span></div>
            <div class="small muted mt4">已练 ${fmtElapsedText(info.elapsed)} · 第 ${info.idx + 1}/${info.stepsCount} 步 · 完成 ${info.pct}%</div>
            <div class="bar mt6"><i style="width:${info.pct}%"></i></div>
          </div>
          <div class="resume-actions">
            <button class="btn primary sm" data-act="start-workout" data-type="${k}">${ic('play', 'sm')} 继续</button>
            <button class="btn ghost sm" data-act="discard-timer" data-type="${k}">放弃</button>
          </div>
        </div>`;
      }).join('')}
    </div>
  </section>`;
}
function openDiscardTimerSheet(type){
  const info = savedTimerInfo(type);
  if(!info) return;
  const name = WORKOUT_META[type].name;
  openSheet({
    title: '放弃这次训练进度？',
    body: `<div class="sheet-body">
      <div class="note warn"><b>「${esc(name)}」还没练完：</b>已练 ${fmtElapsedText(info.elapsed)}，还剩 ${fmtClock(info.remain)}。放弃后这段进度不会记入训练记录。</div>
    </div>
    <div class="sheet-foot">
      <button class="btn ghost" data-act="close-sheet" style="flex:1">继续保留</button>
      <button class="btn danger" data-act="discard-timer-yes" data-type="${type}" style="flex:1">${ic('trash', 'sm')} 放弃进度</button>
    </div>`
  });
}
function timerSheetHTML(resumed){
  return `<div class="sheet-body timer-sheet-body">
    <div class="timer-box">
      ${resumed ? `<div class="resume-hint">${ic('refresh', 'sm')} 已接着上次进度继续</div>` : ''}
      <div class="timer-ring" id="timerRing"><div class="t-inner">
        <div class="time" id="timerTime">00:00</div>
        <div class="step" id="timerStep"></div>
      </div></div>
      <div class="timer-ctrl" role="group" aria-label="训练控制">
        <button class="timer-action primary" data-act="timer-toggle" id="timerPauseBtn">${ic('pause', 'sm')} 暂停</button>
        <button class="timer-action" data-act="timer-skip">${ic('skip', 'sm')} 跳过</button>
        <button class="timer-action quiet" data-act="timer-end">提前结束</button>
      </div>
      <div class="timer-next" id="timerNext"></div>
    </div>
    <div class="step-panel">
      <div class="step-panel-head"><span>动作安排</span><span class="step-count" id="timerStepMeta"></span></div>
      <ul class="step-list" id="timerStepList"></ul>
      <p class="source timer-source">动作宁慢勿快，保持呼吸；头晕、胸痛、关节刺痛等不适立即停止。孕期/产后请先经医生评估。</p>
    </div>
  </div>`;
}
function timerRemainingAll(){
  if(!timerState) return 0;
  let rem = timerState.remain;
  for(let i = timerState.idx + 1; i < timerState.steps.length; i++) rem += timerState.steps[i].sec;
  return rem;
}
function updateTimerUI(){
  if(!timerState) return;
  const sheet = $('#sheetRoot .sheet');
  if(!sheet) return;
  const st = timerState.steps[timerState.idx];
  const remAll = timerRemainingAll();
  const pct = timerState.total > 0 ? clamp((timerState.total - remAll) / timerState.total * 100, 0, 100) : 0;
  const ring = $('#timerRing', sheet); if(ring) ring.style.setProperty('--p', pct.toFixed(1));
  const tm = $('#timerTime', sheet); if(tm) tm.textContent = fmtClock(timerState.remain);
  const ts = $('#timerStep', sheet); if(ts) ts.textContent = st ? st.t : '';
  const tn = $('#timerNext', sheet); if(tn){
    const nxt = timerState.steps[timerState.idx + 1];
    tn.textContent = nxt ? `下一步：${nxt.t}` : '最后一步 · 坚持一下，快完成了';
  }
  const btn = $('#timerPauseBtn', sheet);
  if(btn) btn.innerHTML = timerState.running ? `${ic('pause', 'sm')} 暂停` : `${ic('play', 'sm')} 继续`;
  const meta = $('#timerStepMeta', sheet);
  if(meta) meta.textContent = `第 ${timerState.idx + 1} / ${timerState.steps.length} 步`;
  const list = $('#timerStepList', sheet);
  if(list){
    const marks = timerState.marks || [];
    const flash = timerState.lastDone;
    const key = `${timerState.idx}|${marks.join(',')}|${flash == null ? '' : flash}`;
    if(list.dataset.renderKey !== key){
      list.dataset.renderKey = key;
      const cur = timerState.idx;
      list.innerHTML = timerState.steps.map((s, i) => {
        const mark = marks[i];
        const cls = [i === cur ? 'cur' : mark === 'done' ? 'done' : mark === 'skipped' ? 'skipped' : '', i === flash ? 'just-done' : '', s.kind === 'rest' ? 'rest' : ''].filter(Boolean).join(' ');
        const markHtml = `<span class="step-mark">${i === cur || !mark ? i + 1 : ic(mark === 'done' ? 'check' : 'skip', 'sm')}</span>`;
        const nameHtml = `<span class="step-name">${esc(s.t)}</span>`;
        const sideHtml = `<span class="step-side"><span class="step-dur">${fmtClock(s.sec)}</span>${i < cur ? `<span class="step-redo" aria-hidden="true">${ic('refresh', 'sm')}</span>` : ''}</span>`;
        if(i < cur){
          const stateText = mark === 'skipped' ? '已跳过，' : mark === 'done' ? '已完成，' : '';
          return `<li class="${cls}"><button type="button" class="step-row" data-act="timer-jump" data-i="${i}" aria-label="${stateText}重新做第 ${i+1} 步：${esc(s.t)}" title="点击重做这一步">${markHtml}${nameHtml}${sideHtml}</button></li>`;
        }
        return `<li class="${cls}"><div class="step-row">${markHtml}${nameHtml}${sideHtml}</div></li>`;
      }).join('');
      timerState.lastDone = null;
      const curLi = $('li.cur', list);
      if(curLi && curLi.scrollIntoView) { try{ curLi.scrollIntoView({block:'nearest'}); }catch(e){} }
      syncStepListFade(list);
    }
  }
}
function syncStepListFade(list){
  if(!list) return;
  const overflow = list.scrollHeight > list.clientHeight + 2;
  list.classList.toggle('is-overflow', overflow);
  list.classList.toggle('at-end', overflow && list.scrollTop + list.clientHeight >= list.scrollHeight - 4);
}
function timerTick(){
  if(!timerState || !timerState.running) return;
  timerState.elapsed++;
  timerState.remain--;
  if(timerState.remain <= 0) timerNextStep('done');
  else {
    if(timerState.elapsed % 5 === 0) saveTimerSnapshot();
    updateTimerUI();
  }
}
function timerNextStep(reason){
  if(!timerState) return;
  if(reason === 'done'){
    timerState.marks[timerState.idx] = 'done';
    timerState.lastDone = timerState.idx;
  } else if(reason === 'skip'){
    timerState.marks[timerState.idx] = 'skipped';
    timerState.lastDone = null;
  }
  if(timerState.idx + 1 >= timerState.steps.length){
    timerFinish(true);
    return;
  }
  timerState.idx++;
  timerState.remain = timerState.steps[timerState.idx].sec;
  saveTimerSnapshot();
  updateTimerUI();
}
function timerStartInterval(){
  if(!timerState) return;
  clearInterval(timerState.interval);
  timerState.interval = setInterval(timerTick, 1000);
}
function timerToggle(){
  if(!timerState) return;
  timerState.running = !timerState.running;
  if(timerState.running){
    timerStartInterval();
    saveTimerSnapshot();
  } else {
    clearInterval(timerState.interval);
    timerState.interval = null;
    saveTimerSnapshot();
  }
  updateTimerUI();
}
function timerSkip(){
  if(!timerState) return;
  timerNextStep('skip');
}
function timerJumpTo(i){
  if(!timerState) return;
  if(!Number.isInteger(i) || i < 0 || i >= timerState.idx) return;
  for(let k = i; k < timerState.steps.length; k++) timerState.marks[k] = null;
  timerState.idx = i;
  timerState.remain = timerState.steps[i].sec;
  timerState.lastDone = null;
  saveTimerSnapshot();
  updateTimerUI();
  toast(`已回到第 ${i+1} 步 · 重新计时`);
}
function timerFinish(completed){
  if(!timerState) return;
  const ts = timerState;
  clearInterval(ts.interval);
  clearSavedTimer(ts.type);
  const minutes = completed ? Math.max(1, Math.round(ts.total / 60)) : Math.max(0, Math.round(ts.elapsed / 60));
  timerState = null;
  if(completed || ts.elapsed >= 30){
    const logMinutes = completed ? minutes : Math.max(1, minutes);
    state.trainLogs.push({id: uid(), date: todayStr(), type: ts.type, name: WORKOUT_META[ts.type].name, minutes: logMinutes});
    save();
    const liveCi = cycleInfo();
    const endNote = ts.type === 'S' ? ' · 照顾自己，也算数'
      : liveCi.mode === 'postpartum' ? ' · 慢慢来，你已经很好'
      : (liveCi.mode === 'cycle' && liveCi.phase === 'menstrual') ? ' · 经期也好好照顾了自己' : '';
    toast(`已记录：${WORKOUT_META[ts.type].name} · ${logMinutes} 分钟${endNote}`);
    closeSheet();
    renderPage(true);
  } else {
    toast('已结束本次训练，下次再来');
    closeSheet();
    renderPage(true);
  }
}
function stopTimerSilently(){
  if(timerState){
    if(timerState.interval) clearInterval(timerState.interval);
    saveTimerSnapshot();
  }
  timerState = null;
}
let gentlePlannedType = 'A';
function periodTiredReasons(){
  const ci = cycleInfo(todayStr());
  if(!ci || ci.mode !== 'cycle' || ci.phase !== 'menstrual') return [];
  const ck = todayCheckin() || {};
  const reasons = [];
  if(ck.energy != null && ck.energy <= 2) reasons.push(`精力只有 ${ck.energy} 分`);
  if(ck.sleep != null && ck.sleep < 6) reasons.push(`昨晚只睡了 ${ck.sleep} 小时`);
  if(['疲惫','低落','敏感','烦躁'].includes(ck.mood)) reasons.push(`心情是「${ck.mood}」`);
  return reasons;
}
function openPeriodGentleSheet(type){
  gentlePlannedType = type;
  const reasons = periodTiredReasons().slice(0,2);
  const reasonHtml = reasons.length ? reasons.map(r => `<span class="nowrap">${esc(r)}</span>`).join('，') : '你看起来有点累';
  openSheet({
    title: '今天先不急着练',
    body: `<div class="sheet-body">
      <div class="gentle-card">
        <span class="gentle-card-ic">${ic('heart')}</span>
        <div>
          <b>今天是经期，${reasonHtml}。</b>
          <p>身体已经在轻声提醒你了。经期不用靠运动证明自己：想动，就换成 10 分钟舒缓；不想动，今天休息也完全没关系。</p>
        </div>
      </div>
    </div>
    <div class="sheet-foot gentle-foot">
      <button class="btn primary" data-act="gentle-ease">${ic('leaf', 'sm')} 换成 10 分钟舒缓</button>
      <button class="btn" data-act="gentle-rest">今天先休息</button>
      <button class="link-btn gentle-original" data-act="gentle-continue">还是按原计划开始</button>
    </div>`
  });
}
function startWorkout(type){
  if(!WORKOUT_META[type]) return;
  if(state.settings.mode !== 'cycle' && type !== 'D'){
    toast(state.settings.mode === 'pregnant' ? '孕期请先问产科医生，可用散步计时' : '产后先以散步恢复为主');
    return;
  }
  if(['A','B','D'].includes(type) && state.settings.gentleDate !== todayStr() && !savedTimerInfo(type) && periodTiredReasons().length){
    state.settings.gentleDate = todayStr();
    save();
    openPeriodGentleSheet(type);
    return;
  }
  if(timerState) pauseTimerAndSave(false);
  const wk = buildWorkout(type);
  const total = wk.steps.reduce((a,b) => a + b.sec, 0);
  const saved = savedTimerInfo(type);
  if(saved){
    const savedMarks = Array.isArray(saved.marks) && saved.marks.length === wk.steps.length ? saved.marks.slice() : null;
    const marks = savedMarks || wk.steps.map((_, i) => i < saved.idx ? 'done' : null);
    timerState = {type, steps:wk.steps, idx:saved.idx, remain:saved.remainStep, elapsed:saved.elapsed, total, running:true, interval:null, marks, lastDone:null};
  } else {
    timerState = {type, steps:wk.steps, idx:0, remain:wk.steps[0].sec, elapsed:0, total, running:true, interval:null, marks:wk.steps.map(() => null), lastDone:null};
  }
  saveTimerSnapshot();
  openSheet({
    title: wk.name,
    body: timerSheetHTML(!!saved),
    onClose(){
      if(!timerState) return;
      pauseTimerAndSave(true);
      timerState = null;
      if(ui.route === 'train') renderPage(true);
    },
    onMount(){
      const stepList = $('#timerStepList');
      if(stepList) stepList.addEventListener('scroll', () => syncStepListFade(stepList), {passive:true});
      updateTimerUI();
      timerStartInterval();
      if(saved) toast('已接着上次进度继续');
    }
  });
}
window.addEventListener('pagehide', () => { if(timerState) saveTimerSnapshot(); });
document.addEventListener('visibilitychange', () => {
  if(document.hidden && timerState && timerState.running){
    pauseTimerAndSave(false);
    updateTimerUI();
  }
});

/* ---------------- 养护页 ---------------- */
let breathState = null;
function careTabHTML(tabKey){
  const tab = CARE_TABS[tabKey] || CARE_TABS.period;
  return tab.items.map(x => `<div class="care-block"><h4>${ic(tab.icon, 'sm')} ${esc(x.h)}</h4><p>${esc(x.p)}</p></div>`).join('');
}
function renderCareTabBody(){
  const body = $('#careTabBody');
  if(body) body.innerHTML = careTabHTML(ui.careTab);
  $$('[data-act="care-tab"]').forEach(b => b.classList.toggle('on', b.dataset.v === ui.careTab));
}
function pageCare(){
  const tabKey = CARE_TABS[ui.careTab] ? ui.careTab : 'period';
  const today = todayStr();
  const cDate = normalizeRecordDate(ui.careDate || today);
  const isToday = cDate === today;
  const care = careForDate(cDate);
  const doneCount = CARE_CHECKS.filter(c => care.done.includes(c.id)).length;
  const pct = clamp(Math.round(doneCount / CARE_CHECKS.length * 100), 0, 100);
  const careDateCtl = recordDateBarHTML({
    title:'清单日期',
    desc:'默认今天；可以切到之前任意一天补记或修改养护打卡。',
    date:cDate,
    inputId:'careDateInput',
    changeAct:'care-date',
    setAct:'set-care-date'
  });
  return `<div class="page">
    <div class="page-head">
      <div><h1 class="page-title">养护与调理</h1><p class="page-sub">不追求“补”，先把睡眠、保暖、情绪和呼吸照顾好</p></div>
      <span class="badge sage">${ic('leaf', 'sm')} 日常养护</span>
    </div>
    <div class="stack">
      <section class="card">
        ${careDateCtl}
        <div class="divider"></div>
        <div class="row between wrap">
          <div class="card-title">${ic('check')} ${isToday ? '今日养护清单' : mdLabel(cDate) + ' 养护清单'} ${isToday ? '' : '<span class="badge accent" style="margin-left:6px">补记</span>'}</div>
          <span class="badge accent" data-care-count>${doneCount} / ${CARE_CHECKS.length}</span>
        </div>
        <p class="card-desc">${isToday ? '不用全部打勾，选 1–2 件今天能做到的就好。清单按日期分开保存。' : `正在补记 ${mdLabel(cDate)} · ${wkLabel(cDate)} 的养护打卡；不会影响今天的清单。`}</p>
        <div class="bar mt10"><i data-care-fill style="width:${pct}%"></i></div>
        <div class="list mt12">
          ${CARE_CHECKS.map(c => `<button class="check-item${care.done.includes(c.id)?' on':''}" data-act="care-toggle" data-id="${c.id}">
            <span class="box">${ic('check', 'sm')}</span>
            <span class="grow"><span class="t">${esc(c.t)}</span><span class="s">${esc(c.s)}</span></span>
          </button>`).join('')}
        </div>
      </section>

      <div class="two-col">
        <section class="card">
          <div class="card-title">${ic('leaf')} 4-4-6 舒缓呼吸 <span class="badge" style="margin-left:auto">2 分钟</span></div>
          <p class="card-desc">吸气 4 秒 → 停 4 秒 → 呼气 6 秒。帮肩颈和神经系统慢下来；若头晕或不适，恢复自然呼吸。</p>
          <div class="breath-wrap">
            <div class="breath-circle" id="breathCircle"><b id="breathText">准备好了吗<small>点下面开始 8 轮</small></b></div>
            <div class="row wrap" style="justify-content:center">
              <button class="btn primary sm" data-act="breath-toggle" id="breathBtn">${ic('play', 'sm')} 开始 2 分钟呼吸</button>
              <span class="small muted" id="breathMeta">0 / 8 轮</span>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-title">${ic('flower')} 温柔调理小方</div>
          <p class="card-desc">偏中医生活方式的日常调理，只做辅助，不是药物；孕期/哺乳期/慢病/服药者先问医生。</p>
          <div class="meal-tabs mt12">
            ${Object.keys(CARE_TABS).map(k => `<button class="chip sm${tabKey===k?' on':''}" data-act="care-tab" data-v="${k}">${esc(CARE_TABS[k].name)}</button>`).join('')}
          </div>
          <div class="care-tab-body mt12" id="careTabBody">${careTabHTML(tabKey)}</div>
        </section>
      </div>

      <section class="card">
        <div class="card-title">${ic('alert')} 身体在提醒你：别只靠“调理”硬扛</div>
        <p class="card-desc">出现以下情况，请到妇科/内分泌/心理等专业科室评估，不要自行吃补剂、药茶或中成药。</p>
        <div class="care-tab-body mt12">
          ${RED_FLAGS.map(x => `<div class="care-block"><p style="margin-top:0">${ic('alert', 'sm')} ${esc(x)}</p></div>`).join('')}
        </div>
      </section>

      <section class="card soft">
        <div class="card-title">${ic('info')} 关于“养生”的三个原则</div>
        <div class="care-tab-body mt10">
          <div class="care-block"><h4>舒服，比“禁忌”重要</h4><p>能不能喝冰饮、吃辣，先看你自己的肠胃和痛经感受；不需要被网上的“经期绝对不能吃 XX”吓到。</p></div>
          <div class="care-block"><h4>食物不是药</h4><p>红枣、桂圆、红糖、花草茶都不能替代补铁、止痛或治疗疾病；贫血要查血常规和铁蛋白，按医嘱处理。</p></div>
          <div class="care-block"><h4>不要自行长期喝中药/药茶</h4><p>尤其孕期、哺乳期、肝肾功能异常或正在吃抗凝药、激素药时；需要中医调理请找正规医院中医科辨证。</p></div>
        </div>
      </section>
    </div>
    ${pageFooter()}
  </div>`;
}
function activeCareDate(){
  return normalizeRecordDate(ui.careDate || todayStr());
}
function toggleCare(id){
  const care = careForDate(activeCareDate());
  const i = care.done.indexOf(id);
  if(i >= 0) care.done.splice(i,1); else care.done.push(id);
  save();
  const btn = $(`[data-act="care-toggle"][data-id="${id}"]`);
  if(btn) btn.classList.toggle('on', care.done.includes(id));
  const doneCount = CARE_CHECKS.filter(c => care.done.includes(c.id)).length;
  const cnt = $('[data-care-count]'); if(cnt) cnt.textContent = `${doneCount} / ${CARE_CHECKS.length}`;
  const fill = $('[data-care-fill]'); if(fill) fill.style.width = clamp(Math.round(doneCount / CARE_CHECKS.length * 100), 0, 100) + '%';
}

/* 呼吸练习 */
function breathSetPhase(phase){
  const circle = $('#breathCircle'), txt = $('#breathText'), meta = $('#breathMeta');
  if(!circle || !txt) return;
  circle.classList.remove('run','hold','out');
  if(phase === 'in'){ circle.classList.add('run'); txt.innerHTML = `吸气<small>4 秒 · 鼻子慢慢吸</small>`; }
  else if(phase === 'hold'){ circle.classList.add('hold'); txt.innerHTML = `停一停<small>4 秒 · 放松肩膀</small>`; }
  else { circle.classList.add('out'); txt.innerHTML = `缓缓呼气<small>6 秒 · 嘴巴慢慢呼</small>`; }
  if(meta && breathState) meta.textContent = `${breathState.cycles} / 8 轮`;
}
function tickBreath(){
  if(!breathState || !breathState.running) return;
  breathState.remain--;
  if(breathState.remain <= 0){
    if(breathState.step === 'in'){ breathState.step = 'hold'; breathState.remain = 4; }
    else if(breathState.step === 'hold'){ breathState.step = 'out'; breathState.remain = 6; }
    else {
      breathState.cycles++;
      if(breathState.cycles >= 8){ finishBreath(); return; }
      breathState.step = 'in'; breathState.remain = 4;
    }
    breathSetPhase(breathState.step);
  }
}
function startBreath(){
  stopBreath(true);
  breathState = {running:true, step:'in', remain:4, cycles:0, interval:null};
  breathSetPhase('in');
  const btn = $('#breathBtn'); if(btn) btn.innerHTML = `${ic('pause', 'sm')} 停止呼吸练习`;
  const meta = $('#breathMeta'); if(meta) meta.textContent = '0 / 8 轮';
  breathState.interval = setInterval(tickBreath, 1000);
}
function stopBreath(silent){
  if(breathState && breathState.interval) clearInterval(breathState.interval);
  breathState = null;
  if(silent) return;
  const circle = $('#breathCircle'), txt = $('#breathText'), meta = $('#breathMeta'), btn = $('#breathBtn');
  if(circle) circle.classList.remove('run','hold','out');
  if(txt) txt.innerHTML = '准备好了吗<small>点下面开始 8 轮</small>';
  if(meta) meta.textContent = '0 / 8 轮';
  if(btn) btn.innerHTML = `${ic('play', 'sm')} 开始 2 分钟呼吸`;
}
function finishBreath(){
  stopBreath(true);
  const circle = $('#breathCircle'), txt = $('#breathText'), meta = $('#breathMeta'), btn = $('#breathBtn');
  if(circle) circle.classList.remove('run','hold','out');
  if(txt) txt.innerHTML = '完成了，感觉如何？<small>肩膀有没有松一点</small>';
  if(meta) meta.textContent = '8 / 8 轮 · 已记录';
  if(btn) btn.innerHTML = `${ic('refresh', 'sm')} 再来一轮`;
  toast('2 分钟舒缓呼吸完成，做得很好');
}
function toggleBreath(){
  if(breathState && breathState.running){ stopBreath(false); return; }
  startBreath();
}

/* 今天要不要练 · 自测结果 */
function quizAdvice(){
  const checked = $$('[data-quiz]:checked').map(x => x.dataset.quiz);
  const box = $('#quizResult');
  if(!box) return;
  let html = '';
  if(checked.includes('fever') || checked.includes('pain')){
    html = `<div class="note danger"><b>今天建议休息，必要时就医。</b>发热、胸痛、头晕或关节刺痛不是“练一练就好”的信号；恢复后再从散步/低强度开始。</div>`;
  } else if(checked.includes('sleep') || checked.includes('period')){
    html = `<div class="note gold" style="background:var(--warn-soft);border-color:transparent;color:var(--warn-ink)"><b>今天改成轻活动。</b>散步 15 分钟、舒缓拉伸或猫牛式 5 分钟都可以；想补觉就去睡，休息不是偷懒。</div>`;
  } else if(checked.length === 0){
    html = `<div class="note sage"><b>可以按计划练。</b>${esc(cycleInfo().phaseInfo.trainAdvice)} 先从热身开始，中途不舒服随时停。</div>`;
  } else {
    html = `<div class="note"><b>按状态调整即可。</b>把强度降一档：少做一组、降低重量或换成快走 15 分钟。</div>`;
  }
  box.innerHTML = html;
}