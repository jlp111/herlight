#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""她轻计划 v1.2 性能与卡顿实测（Playwright + Chromium + CPU 4x 降速）。

运行：python3 tests/perf_test.py
输出：/tmp/perf_v12.json，并打印摘要表。
说明：这是无头 Chromium 在云端 Linux 上的相对基线，不等同于真实低端手机；
      4x CPU 降速用于模拟中低端手机的脚本执行压力，滚动帧率仅作参考。
"""
import json, pathlib, statistics, time, platform, os, gzip
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'index.html').as_uri()
LS_KEY = 'taqing.plan.v1'
TODAY = date.today()
CHROMIUM = '/usr/local/bin/chromium'
ROUTES = ['home', 'cycle', 'diet', 'train', 'care', 'me']
PERSIST = ['home', 'cycle', 'diet', 'train', 'care', 'me', 'diet-log-open', 'weight-all', 'theme-switch',
           'diet-tab-log', 'food-search', 'food-sheet-open', 'privacy-open', 'privacy-reveal', 'save-add-weight']

def median(xs):
    return round(statistics.median(xs), 2) if xs else None

def cpu_info():
    try:
        txt = pathlib.Path('/proc/cpuinfo').read_text(errors='ignore')
        models = [l.split(':', 1)[1].strip() for l in txt.splitlines() if l.startswith('model name')]
        cores = sum(1 for l in txt.splitlines() if l.startswith('processor'))
        return (models[0] if models else 'unknown'), cores
    except Exception:
        return 'unknown', 0

def ds_ago(n):
    return (TODAY - timedelta(days=n)).isoformat()

def build_dataset(base, kind):
    st = json.loads(json.dumps(base))
    st['isSample'] = False
    st['lastBackupAt'] = None
    st['logs'] = {}; st['checkins'] = {}; st['water'] = {}; st['dietLogs'] = {}
    st['care'] = {}; st['trainLogs'] = []; st['weights'] = []; st['customFoods'] = []
    st['profile'].update({'age': 28, 'height': 162, 'weight': 60, 'waist': 75, 'hip': 94, 'neck': 32,
                          'activity': 1.375, 'goal': 'keep', 'prePregWeight': None})
    st['settings'].update({'theme': 'blush', 'mode': 'cycle', 'cycleStage': 'regular', 'pausePredict': False,
                           'irregular': False, 'cycleLength': 28, 'periodLength': 5,
                           'lastPeriod': ds_ago(2), 'lmp': ds_ago(2)})
    if kind == 'normal':
        days = 30; n_weights = 14; n_custom = 5; n_trains = 16
        diet_every = 1.4   # 约 21/30 天有饮食记录
    else:
        days = 365; n_weights = 1000; n_custom = 100; n_trains = 180
        diet_every = 1.0   # 365 天基本全有记录
    # 周期经期日志：每 28 天一次，来 5 天（只在这几天记 flow，避免把所有日子都当经期）
    for start in range(2, days + 1, 28):
        for j in range(5):
            if start + j < days:
                st['logs'][ds_ago(start + j)] = {'flow': 2 if j < 2 else 1}
    # 每日状态 / 饮水 / 养护
    for i in range(days):
        ds = ds_ago(i)
        st['checkins'][ds] = {'energy': 3 if i % 3 else 4, 'mood': ['平静', '开心', '敏感', '疲惫'][i % 4], 'sleep': 7 if i % 4 else 6}
        st['water'][ds] = 1400 + (i % 4) * 150
        st['care'][ds] = {'done': ['sleep', 'move', 'sun'] if i % 2 else ['sleep', 'breath']}
    # 饮食记录：每天 3 餐；normal 留出一些空白日，模拟真实“有时忘记”
    foods = [('燕麦酸奶杯', 260, 14, 7, 35), ('杂粮饭', 230, 6, 1, 48), ('清炒时蔬', 160, 6, 8, 18),
             ('香煎鸡胸', 210, 32, 8, 2), ('番茄鸡蛋面', 420, 18, 12, 58), ('无糖豆浆', 90, 8, 4, 6)]
    for i in range(days):
        if kind == 'normal' and i % 7 in (1, 4):
            continue
        if kind == 'heavy' and i % 29 == 9:
            continue
        ds = ds_ago(i)
        arr = []
        for m, (fname, kcal, pro, fat, carb) in enumerate([foods[i % 6], foods[(i + 1) % 6], foods[(i + 2) % 6]]):
            arr.append({'id': f'd{i}-{m}', 'meal': ['早餐', '午餐', '晚餐'][m], 'name': fname,
                        'grams': 150, 'kcal': kcal, 'pro': pro, 'fat': fat, 'carb': carb})
        st['dietLogs'][ds] = arr
    # 体重/腰围：normal 14 条（隔天）；heavy 最近 1000 天每天一条
    for i in range(n_weights):
        if kind == 'normal':
            ago = i * 2
            w = round(64.2 - i * 0.13 + (0.25 if i % 4 == 0 else 0), 1)
            waist = round(78.5 - i * 0.15, 1)
        else:
            ago = n_weights - 1 - i  # 999..0，最后一条是今天
            w = round(66.0 - (i / n_weights) * 6.0 + (0.35 if i % 11 == 0 else 0), 1)
            waist = round(81.0 - (i / n_weights) * 7.0, 1)
        st['weights'].append({'id': f'w{i}', 'date': ds_ago(ago), 'weight': w, 'waist': waist})
    # 自建食物
    for i in range(n_custom):
        st['customFoods'].append({'id': f'cf{i}', 'name': f'自建食物{i + 1}', 'kcal': 180 + (i % 5) * 30,
                                  'pro': 6 + (i % 4) * 2, 'fat': 3 + (i % 3), 'carb': 20 + (i % 6) * 5})
    # 训练记录
    for i in range(n_trains):
        ago = int(i * (days / max(1, n_trains)))
        st['trainLogs'].append({'id': f'tr{i}', 'date': ds_ago(min(ago, days - 1)), 'type': 'walk',
                                'name': '快走', 'minutes': 25 + (i % 3) * 5})
    return st

def install_timing(pg):
    pg.evaluate("""() => {
      window.__t = {
        async click(sel){
          const el = document.querySelector(sel);
          if(!el) return {err: 'missing ' + sel};
          const t0 = performance.now();
          el.click();
          const sync = performance.now() - t0;
          await new Promise(r => requestAnimationFrame(() => r()));
          return {sync: +sync.toFixed(2), frame: +(performance.now() - t0).toFixed(2)};
        },
        syncInput(sel, val){
          const el = document.querySelector(sel);
          if(!el) return {err: 'missing ' + sel};
          const t0 = performance.now();
          el.value = val;
          el.dispatchEvent(new Event('input', {bubbles: true}));
          return +(performance.now() - t0).toFixed(2);
        },
        storage(){
          const raw = localStorage.getItem('taqing.plan.v1') || '';
          let t0 = performance.now();
          const o = JSON.parse(raw);
          const parse = performance.now() - t0;
          t0 = performance.now();
          const s = JSON.stringify(o);
          const stringify = performance.now() - t0;
          t0 = performance.now();
          localStorage.setItem('taqing.plan.v1', s);
          const setItem = performance.now() - t0;
          return {rawKB: +(raw.length / 1024).toFixed(1), parse: +parse.toFixed(2), stringify: +stringify.toFixed(2), setItem: +setItem.toFixed(2)};
        },
        scroll(durationMs){
          return new Promise(resolve => {
            const deltas = []; let last = performance.now(); const start = last;
            const step = (now) => {
              const dt = now - last; last = now;
              if(dt > 0) deltas.push(dt);
              window.scrollBy(0, 18);
              if(now - start < durationMs) requestAnimationFrame(step);
              else {
                const sorted = deltas.slice().sort((a,b) => a-b);
                const avg = deltas.reduce((a,b) => a+b, 0) / Math.max(1, deltas.length);
                resolve({frames: deltas.length, avg: +avg.toFixed(2), p95: +sorted[Math.floor(sorted.length*0.95)] || 0,
                         max: +Math.max(...deltas).toFixed(2), over25: deltas.filter(x => x > 25).length,
                         over50: deltas.filter(x => x > 50).length});
              }
            };
            requestAnimationFrame(step);
          });
        }
      };
    }""")

def new_context(browser, cpu_rate=1):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    if cpu_rate != 1:
        cdp = ctx.new_cdp_session(pg)
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': cpu_rate})
    return ctx, pg, errs

def cold_load(browser, dataset, cpu_rate, runs=5):
    ctx, pg, errs = new_context(browser, cpu_rate)
    pg.goto(URL); pg.wait_for_timeout(300)
    pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", dataset)
    navs, paints, walls = [], [], []
    for _ in range(runs):
        pg.wait_for_timeout(80)
        t0 = time.perf_counter()
        pg.reload(wait_until='load')
        walls.append(round((time.perf_counter() - t0) * 1000, 2))
        pg.wait_for_function("() => document.readyState === 'complete' && !!document.querySelector('#main .page, #main .hero')")
        nav = pg.evaluate("""() => {
          const n = performance.getEntriesByType('navigation')[0];
          const fcp = performance.getEntriesByType('paint').find(p => p.name === 'first-contentful-paint');
          return {dcl: +(n.domContentLoadedEventEnd - n.startTime).toFixed(2),
                  load: +(n.loadEventEnd - n.startTime).toFixed(2),
                  fcp: fcp ? +fcp.startTime.toFixed(2) : null};
        }""")
        navs.append(nav['load']); paints.append(nav['dci'] if False else nav['dcl'])
    ctx.close()
    return {'wall_ms_median': median(walls), 'load_ms_median': median(navs), 'dcl_ms_median': median(paints),
            'wall_runs': walls, 'errors': errs[:3]}

def measure_scenario(browser, dataset, cpu_rate, label):
    ctx, pg, errs = new_context(browser, cpu_rate)
    pg.goto(URL); pg.wait_for_timeout(300)
    pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", dataset)
    pg.reload(wait_until='load'); pg.wait_for_timeout(500)
    install_timing(pg)
    res = {'cpu_throttle': cpu_rate, 'storage': pg.evaluate("() => window.__t.storage()")}
    # 预热一轮路由，避免首次 JIT/字体缓存偏差
    for r in ROUTES:
        pg.evaluate("(r) => document.querySelector(`[data-goto=\"${r}\"]`)?.click()", r); pg.wait_for_timeout(340)
    pg.evaluate("() => document.querySelector('[data-goto=\"home\"]').click()"); pg.wait_for_timeout(340)

    # 路由切换：3 轮 × 6 路由，记录同步耗时与到下一帧耗时
    route_stats = {r: {'sync': [], 'frame': []} for r in ROUTES}
    for _ in range(3):
        for r in ROUTES:
            t = pg.evaluate("(sel) => window.__t.click(sel)", f'[data-goto="{r}"]')
            if 'err' not in t:
                route_stats[r]['sync'].append(t['sync']); route_stats[r]['frame'].append(t['frame'])
            pg.wait_for_timeout(340)
    res['routes'] = {r: {'sync_median': median(v['sync']), 'frame_median': median(v['frame']),
                         'sync_max': round(max(v['sync']), 2) if v['sync'] else None} for r, v in route_stats.items()}

    # 典型交互
    pg.evaluate("() => document.querySelector('[data-goto=\"diet\"]').click()"); pg.wait_for_timeout(380)
    res['diet_tab_log'] = pg.evaluate("() => window.__t.click('[data-act=\"diet-tab\"][data-v=\"log\"]')"); pg.wait_for_timeout(360)
    res['diet_trend_open'] = pg.evaluate("() => window.__t.click('#dietTrendCard summary')"); pg.wait_for_timeout(220)
    # 饮食记录日期切到昨天（锚点变化）
    y = ds_ago(1)
    res['diet_date_prev'] = pg.evaluate("(sel) => window.__t.click(sel)", f'[data-act="set-diet-date"][data-v="{y}"]'); pg.wait_for_timeout(340)
    pg.evaluate("() => document.querySelector('[data-act=\"diet-tab\"][data-v=\"library\"]').click()"); pg.wait_for_timeout(340)
    res['food_search_sync'] = median([pg.evaluate("() => { const t0 = performance.now(); document.querySelector('#foodSearch').value = '鸡'; document.querySelector('#foodSearch').dispatchEvent(new Event('input', {bubbles:true})); return +(performance.now()-t0).toFixed(2); }") for _ in range(3)])
    pg.evaluate("() => document.querySelector('#foodSearch').value = ''")
    pg.wait_for_timeout(150)
    res['food_sheet_open'] = pg.evaluate("() => window.__t.click('[data-act=\"open-food\"]')"); pg.wait_for_timeout(360)
    res['sheet_close'] = pg.evaluate("() => window.__t.click('#sheetRoot [data-act=\"close-sheet\"]')"); pg.wait_for_timeout(260)

    # 我的页：切到全部体重（重数据 1000 点）+ 腰围 + 主题切换 + 添加体重（触发 save+重绘）
    pg.evaluate("() => document.querySelector('[data-goto=\"me\"]').click()"); pg.wait_for_timeout(380)
    # 确保体重模式
    if pg.locator('[data-act="weight-metric"][data-v="waist"].on').count():
        pg.evaluate("() => document.querySelector('[data-act=\"weight-metric\"][data-v=\"weight\"]').click()"); pg.wait_for_timeout(320)
    res['weight_all'] = pg.evaluate("() => window.__t.click('[data-act=\"weight-range\"][data-v=\"all\"]')"); pg.wait_for_timeout(380)
    res['weight_chart_points'] = pg.evaluate("() => (document.querySelector('.chart-wrap svg .chart-line')?.getAttribute('points') || '').trim().split(/\\s+/).filter(Boolean).length")
    res['weight_waist_all'] = pg.evaluate("() => window.__t.click('[data-act=\"weight-metric\"][data-v=\"waist\"]')"); pg.wait_for_timeout(380)
    pg.evaluate("() => document.querySelector('[data-act=\"weight-metric\"][data-v=\"weight\"]').click()"); pg.wait_for_timeout(320)
    res['theme_switch'] = pg.evaluate("() => window.__t.click('[data-act=\"set-theme\"][data-v=\"lavender\"]')"); pg.wait_for_timeout(360)
    pg.evaluate("() => document.querySelector('[data-act=\"set-theme\"][data-v=\"blush\"]').click()"); pg.wait_for_timeout(320)
    pg.evaluate("() => { const el = document.querySelector('#wWeight'); if(el){ el.value = '59.9'; el.dispatchEvent(new Event('input', {bubbles:true})); } }")
    res['save_add_weight'] = pg.evaluate("() => window.__t.click('[data-act=\"add-weight\"]')"); pg.wait_for_timeout(380)
    # 隐私遮罩（backdrop blur 全屏覆盖）
    res['privacy_open'] = pg.evaluate("() => window.__t.click('[data-act=\"privacy-cover\"]')"); pg.wait_for_timeout(240)
    res['privacy_reveal'] = pg.evaluate("() => window.__t.click('#privacyReveal')"); pg.wait_for_timeout(240)

    # 滚动帧采样：首页与展开趋势后的饮食页各 1.2 秒
    pg.evaluate("() => document.querySelector('[data-goto=\"home\"]').click()"); pg.wait_for_timeout(420)
    pg.evaluate("() => window.scrollTo(0, 0)")
    res['scroll_home'] = pg.evaluate("() => window.__t.scroll(1200)")
    pg.evaluate("() => document.querySelector('[data-goto=\"diet\"]').click()"); pg.wait_for_timeout(380)
    pg.evaluate("() => document.querySelector('[data-act=\"diet-tab\"][data-v=\"log\"]').click()"); pg.wait_for_timeout(340)
    if pg.locator('#dietTrendCard').evaluate("el => !el.open"):
        pg.evaluate("() => document.querySelector('#dietTrendCard summary').click()"); pg.wait_for_timeout(220)
    pg.evaluate("() => window.scrollTo(0, 220)")
    res['scroll_diet_trend'] = pg.evaluate("() => window.__t.scroll(1200)")
    res['errors'] = errs[:3]
    ctx.close()
    print(f'  · {label} 完成')
    return res

def main():
    nums = pathlib.Path('/proc/cpuinfo').read_text(errors='ignore') if pathlib.Path('/proc/cpuinfo').exists() else ''
    cpu_model, cpu_cores = cpu_info()
    html_path = ROOT / 'index.html'
    raw = html_path.read_bytes()
    meta = {
        'generated_at': time.strftime('%Y-%m-%d %H:%M:%S'),
        'platform': platform.platform(),
        'machine': platform.machine(),
        'python': platform.python_version(),
        'cpu_model': cpu_model,
        'cpu_cores': cpu_cores,
        'chromium': None,
        'index_bytes': len(raw),
        'index_gzip_bytes': len(gzip.compress(raw, 9)),
        'index_lines': raw.count(b'\n') + 1,
        'css_audit': {
            'backdrop_filter_rules': raw.decode('utf-8', errors='ignore').count('backdrop-filter'),
            'blur_filter_rules': raw.decode('utf-8', errors='ignore').count('filter:blur'),
            'fixed_bg_attachment': raw.decode('utf-8', errors='ignore').count('background-attachment:fixed'),
            'page_animation': raw.decode('utf-8', errors='ignore').count('animation:pageIn'),
        }
    }
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROMIUM, headless=True)
        meta['chromium'] = browser.version
        # 取默认 state 模板
        ctx, pg, _ = new_context(browser, 1)
        pg.goto(URL); pg.wait_for_timeout(350)
        base = pg.evaluate(f"JSON.parse(localStorage.getItem('{LS_KEY}'))")
        ctx.close()
        normal = build_dataset(base, 'normal')
        heavy = build_dataset(base, 'heavy')
        datasets = {'normal': normal, 'heavy': heavy}
        out = {'meta': meta, 'datasets': {
            'normal': {'days': 30, 'weights': len(normal['weights']), 'dietDays': len(normal['dietLogs']), 'customFoods': len(normal['customFoods']), 'trainLogs': len(normal['trainLogs']), 'json_kb_approx': round(len(json.dumps(normal, ensure_ascii=False).encode('utf-8')) / 1024, 1)},
            'heavy': {'days': 365, 'weights': len(heavy['weights']), 'dietDays': len(heavy['dietLogs']), 'customFoods': len(heavy['customFoods']), 'trainLogs': len(heavy['trainLogs']), 'json_kb_approx': round(len(json.dumps(heavy, ensure_ascii=False).encode('utf-8')) / 1024, 1)},
        }}
        scenarios = [('normal_1x', normal, 1), ('normal_4x', normal, 4), ('heavy_1x', heavy, 1), ('heavy_4x', heavy, 4)]
        out['cold'] = {}
        out['scenarios'] = {}
        for name, ds, rate in scenarios:
            print(f'冷加载 {name} ...')
            out['cold'][name] = cold_load(browser, ds, rate)
        for name, ds, rate in scenarios:
            print(f'实测 {name} ...')
            out['scenarios'][name] = measure_scenario(browser, ds, rate, name)
        browser.close()
    report = pathlib.Path('/tmp/perf_v12.json')
    report.write_text(json.dumps(out, ensure_ascii=False, indent=2))
    print('\n=== 摘要 ===')
    print('文件：%.1f KB（gzip %.1f KB），%d 行；Chromium %s；%d 核 %s' % (meta['index_bytes']/1024, meta['index_gzip_bytes']/1024, meta['index_lines'], meta['chromium'], meta['cpu_cores'], meta['cpu_model']))
    print('冷加载（wall/load/DCL ms）：', {k: (v['wall_ms_median'], v['load_ms_median'], v['dcl_ms_median']) for k, v in out['cold'].items()})
    for name, sc in out['scenarios'].items():
        print(f'[{name}] 存储:', sc['storage'], '点数:', sc['weight_chart_points'])
        print('  路由 sync/frame median:', {r: (v['sync_median'], v['frame_median']) for r, v in sc['routes'].items()})
        print('  交互:', {k: sc[k] for k in ['diet_tab_log', 'diet_trend_open', 'diet_date_prev', 'food_search_sync', 'food_sheet_open', 'weight_all', 'weight_waist_all', 'theme_switch', 'save_add_weight', 'privacy_open', 'privacy_reveal']})
        print('  滚动:', 'home', sc['scroll_home'], '| diet', sc['scroll_diet_trend'])
        print('  errors:', sc['errors'])
    print('结果 JSON：', report)

if __name__ == '__main__':
    main()