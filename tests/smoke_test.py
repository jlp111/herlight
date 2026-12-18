#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""她轻计划 · 端到端冒烟测试（Playwright + Chromium，file:// 离线加载）。

运行：python3 tests/smoke_test.py
覆盖：路由/响应式、周期与经期记录、孕期/产后模式、饮食记录与食物库、
      训练自测与计时器、养护清单与呼吸、我的档案/图表/主题/导入导出/清空、持久化。
"""
import json, pathlib, sys, tempfile
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'index.html').as_uri()
LS_KEY = 'taqing.plan.v1'
TODAY = date.today().isoformat()
YESTERDAY = (date.today() - timedelta(days=1)).isoformat()
LMP150 = (date.today() - timedelta(days=150)).isoformat()
ROUTES = ['home', 'cycle', 'diet', 'train', 'care', 'me']
CHROMIUM = '/usr/local/bin/chromium'
passed = []

def ok(name, cond, detail=''):
    if not cond:
        raise AssertionError(f'{name} 失败 {detail}')
    passed.append(name)
    print(f'  ✓ {name}')

def new_page(browser, w=390, h=844, dpr=2):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, accept_downloads=True)
    pg = ctx.new_page()
    errs, reqs, dialogs = [], [], []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE: ' + m.text) if m.type == 'error' else None)
    pg.on('request', lambda r: reqs.append(r.url))
    pg.on('dialog', lambda d: (dialogs.append(d.message), d.accept()))
    return ctx, pg, errs, reqs, dialogs

def state(pg):
    return pg.evaluate(f"JSON.parse(localStorage.getItem('{LS_KEY}'))")

def no_overflow(pg):
    r = pg.evaluate("() => ({sw: document.documentElement.scrollWidth, vw: window.innerWidth})")
    return r['sw'] <= r['vw'] + 1

def hero_overlap(pg):
    return pg.evaluate('''() => {
      const hero = document.querySelector('.hero');
      if(!hero) return {hasHero:false, hasOrbit:false, overlaps:['no-hero'], overlapCount:1};
      const orbit = hero.querySelector('.hero-orbit');
      if(!orbit) return {hasHero:true, hasOrbit:false, overlaps:[], overlapCount:0};
      const ring = orbit.querySelector('.orbit-ring');
      const ob = orbit.getBoundingClientRect();
      const rb = ring ? ring.getBoundingClientRect() : ob;
      const overlaps = [];
      const w = document.createTreeWalker(hero.querySelector('.hero-inner'), NodeFilter.SHOW_TEXT);
      let n;
      while(n = w.nextNode()){
        if(!n.textContent.trim() || n.parentElement.closest('.hero-orbit')) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        for(const rc of rg.getClientRects()){
          if(rc.left < ob.right && rc.right > ob.left && rc.top < ob.bottom && rc.bottom > ob.top){
            overlaps.push(n.textContent.trim().slice(0, 20));
            break;
          }
        }
      }
      return {hasHero:true, hasOrbit:true, orbitW:Math.round(ob.width), orbitH:Math.round(ob.height), ringW:Math.round(rb.width), ringH:Math.round(rb.height), overlaps, overlapCount:overlaps.length};
    }''')

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROMIUM, args=['--no-sandbox', '--allow-file-access-from-files'])
        ctx, pg, errs, reqs, dialogs = new_page(browser)
        pg.goto(URL); pg.wait_for_timeout(450)

        print('1. 离线加载与资源')
        ok('仅加载本地 index.html，无外部请求', all(u.startswith('file://') for u in reqs) and len(reqs) <= 2, str(reqs))
        ok('首次打开即写入本地档案', state(pg) is not None)
        ok('无 console / pageerror', not errs, str(errs))
        ok('标题正确', '她轻计划' in pg.title())

        print('2. 六个页面与移动端路由')
        for r in ROUTES:
            pg.goto(URL + '#/' + r); pg.wait_for_timeout(250)
            ok(f'#/{r} 仅一个 h1', pg.locator('h1').count() == 1, str(pg.locator('h1').count()))
            ok(f'#/{r} 390px 无横向溢出', no_overflow(pg))

        print('3. 周期记录与设置')
        pg.goto(URL + '#/home'); pg.wait_for_timeout(340)
        hm_btn = pg.locator('.hero [data-act="open-cycle-settings"]')
        ok('首页周期预测旁有「调周期」快捷入口', hm_btn.count() == 1 and '调周期' in hm_btn.inner_text())
        hm_btn.click(); pg.wait_for_timeout(250)
        ok('首页入口可直接打开周期设置弹层', pg.locator('#sheetTitle').inner_text() == '周期设置')
        pg.locator('#sheetRoot .sheet-close').click(); pg.wait_for_timeout(200)

        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(360)
        ok('示例档案在周期页有引导提示', pg.locator('.cycle-guide').is_visible() and '示例周期' in pg.locator('.cycle-guide').inner_text())
        ok('周期页顶部有「周期设置」按钮', pg.locator('.cycle-set-btn').is_visible() and '周期设置' in pg.locator('.cycle-set-btn').inner_text())
        ok('月历默认显示', pg.locator('.cal-month').inner_text().startswith('2026年12月'))
        pg.locator('[data-act="cal-prev"]').click(); pg.wait_for_timeout(200)
        ok('可翻到上个月', pg.locator('.cal-month').inner_text().startswith('2026年11月'))
        pg.locator('[data-act="cal-today"]').click(); pg.wait_for_timeout(200)
        ok('可回到本月', pg.locator('.cal-month').inner_text().startswith('2026年12月'))
        cal_ok = pg.evaluate("() => { const b=document.querySelector('.cal-cell.today'); const d=b.querySelector('.d').getBoundingClientRect(); const r=b.getBoundingClientRect(); return Math.abs((d.left+d.width/2)-(r.left+r.width/2)) <= 1 && Math.abs((d.top+d.height/2)-(r.top+r.height/2)) <= 1; }")
        ok('月历日期在单元格内水平垂直居中', cal_ok)
        pg.locator('.card.tint [data-act="open-day"]').click(); pg.wait_for_timeout(300)
        pg.locator('#painChips button[data-v="2"]').click()
        pg.locator('#symChips button[data-v="痛经"]').click()
        pg.locator('#moodChips button[data-v="敏感"]').click()
        pg.locator('#daySleep').fill('6.5'); pg.locator('#dayNote').fill('第一天有点累，热敷后好些')
        pg.locator('#daySave').click(); pg.wait_for_timeout(400)
        st = state(pg); log = st['logs'].get(TODAY, {})
        ok('经期日记录保存完整', log.get('pain') == 2 and log.get('sleep') == 6.5 and '痛经' in log.get('symptoms', []), str(log))
        ok('最近记录展示新日志', pg.locator('.list-item').count() >= 1)

        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(260)
        ok('周期设置弹层带出当前设置', pg.locator('#sheetTitle').inner_text() == '周期设置' and pg.locator('#cySheetLen').input_value() == '28' and pg.locator('#cySheetPeriod').input_value() == '5')
        pg.locator('.step-btn[data-target="cySheetLen"][data-step="1"]').click()
        ok('周期长度步进器可加减', pg.locator('#cySheetLen').input_value() == '29')
        pg.locator('.step-btn[data-target="cySheetLen"][data-step="-1"]').click()
        pg.locator('#cySheetLen').fill('30'); pg.locator('#cySheetSave').click(); pg.wait_for_timeout(360)
        ok('弹层保存周期长度并自动重算', state(pg)['settings']['cycleLength'] == 30 and pg.locator('#sheetRoot .sheet').count() == 0)
        ok('保存周期设置后示例引导消失', pg.locator('.cycle-guide').count() == 0 and state(pg)['isSample'] is False)

        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(220)
        pg.locator('#cySheetLen').fill('28'); pg.locator('#cySheetSave').click(); pg.wait_for_timeout(320)
        cy_txt = pg.locator('#normalCycle').inner_text()
        ok('周期页展示「正常周期」参考内容', all(x in cy_txt for x in ['正常周期长什么样', '24–38', '2–8', '5–80', '≤9', '正常周期地图']), cy_txt[:160])
        ok('正常周期卡对照当前设定（28 天 / 5 天）', '在 24–38 天常见范围' in cy_txt and '在 2–8 天常见范围' in cy_txt and pg.locator('#normalCycle .norm-me-head .badge').inner_text() == '在常见范围')
        ok('正常周期卡含四阶段示意条与说明', pg.locator('#normalCycle .norm-bar i').count() == 4 and '排卵发生在下次月经前约 14 天' in cy_txt and '什么时候建议看妇科' in cy_txt)

        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(220)
        pg.locator('#cySheetLen').fill('40'); pg.locator('#cySheetSave').click(); pg.wait_for_timeout(340)
        c40 = pg.locator('#normalCycle').inner_text()
        ok('周期设定超出常见范围时给出温和提示', '长于 38 天，先记录并留意' in c40 and pg.locator('#normalCycle .norm-me-head .badge').inner_text() == '有一项偏离常见范围', c40[:140])

        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(220)
        pg.locator('#cySheetLen').fill('28')
        pg.locator('#cySheetIrregular').evaluate("el => el.checked = true")
        pg.locator('#cySheetSave').click(); pg.wait_for_timeout(340)
        cir = pg.locator('#normalCycle').inner_text()
        ok('勾选「周期不太规律」时卡片同步提示', '已标记“不太规律”' in cir and '建议去妇科评估' in cir)

        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(220)
        pg.locator('#cySheetIrregular').evaluate("el => el.checked = false")
        pg.locator('#cySheetSave').click(); pg.wait_for_timeout(320)
        ok('取消「不太规律」后恢复正常周期状态', pg.locator('#normalCycle .norm-me-head .badge').inner_text() == '在常见范围' and state(pg)['settings']['irregular'] is False)

        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(220)
        pg.locator('#cySheetToday').click()
        ok('弹层「今天」可一键填入今天', pg.locator('#cySheetLast').input_value() == TODAY)
        pg.locator('#sheetRoot .sheet-foot [data-act="close-sheet"]').click(); pg.wait_for_timeout(220)
        ok('点「取消」关闭弹层不写入', state(pg)['settings']['lastPeriod'] != TODAY and pg.locator('#sheetRoot .sheet').count() == 0)

        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(220)
        pg.locator('#cySheetRef').click(); pg.wait_for_timeout(350)
        ok('弹层内「看正常周期参考」跳到参考卡并高亮', pg.locator('#sheetRoot .sheet').count() == 0 and pg.locator('#normalCycle').evaluate("el => el.classList.contains('flash')"))

        pg.locator('[data-act="period-start"]').first.click(); pg.wait_for_timeout(350)
        ok('「来姨妈了」更新经期开始日', state(pg)['settings']['lastPeriod'] == TODAY and state(pg)['logs'][TODAY].get('flow') == 2)
        pg.goto(URL + '#/home'); pg.wait_for_timeout(380)
        oc1 = pg.locator('.orbit-center').inner_text().replace('\n', ' ')
        ok('首页圆弧中心中文标签同步为「周期第 1 天」', 'Day 1' in oc1 and '周期第 1 天' in oc1 and '周期第几天' not in oc1, oc1)
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(300)
        c3d, p3d, e3d, _, _ = new_page(browser, 390, 844, 1)
        p3d.goto(URL); p3d.wait_for_timeout(420)
        p3d.evaluate("""() => { const k='taqing.plan.v1'; const s=JSON.parse(localStorage.getItem(k)); const d=new Date(); d.setDate(d.getDate()-2); const iso=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); s.settings.lastPeriod=iso; s.isSample=false; localStorage.setItem(k, JSON.stringify(s)); }""")
        p3d.reload(); p3d.wait_for_timeout(480)
        oc3 = p3d.locator('.orbit-center').inner_text().replace('\n', ' ')
        ok('周期第 3 天时圆弧中心同步为「周期第 3 天」', 'Day 3' in oc3 and '周期第 3 天' in oc3 and '周期第几天' not in oc3 and not e3d, oc3 + str(e3d))
        ok('周期第 3 天圆弧中文标签不溢出且不遮挡 hero 文案', no_overflow(p3d) and p3d.evaluate("() => { const o=document.querySelector('.orbit-center'); const ob=o.getBoundingClientRect(), pb=o.parentElement.getBoundingClientRect(); const sp=o.querySelector('span'); const sr=sp.getBoundingClientRect(); return sr.left >= pb.left - 1 && sr.right <= pb.right + 1 && o.scrollWidth <= o.clientWidth + 1; }") and hero_overlap(p3d)['overlapCount'] == 0)
        c3d.close()

        print('3b. 周期页模式切换栏位置稳定')
        for w, h in [(320, 720), (360, 780), (390, 844), (768, 1024), (1280, 900)]:
            c3, p3, e3, _, _ = new_page(browser, w, h, 1)
            p3.goto(URL + '#/cycle'); p3.wait_for_timeout(500)
            p3.locator('.cycle-set-btn').click(); p3.wait_for_timeout(280)
            ok(f'{w}px 周期设置弹层无横向溢出且保存按钮可见', no_overflow(p3) and p3.locator('#cySheetSave').is_visible())
            p3.locator('#sheetRoot .sheet-close').click(); p3.wait_for_timeout(220)
            boxes = []
            for mode in ['cycle', 'pregnant', 'postpartum']:
                p3.locator(f'[data-act="set-mode"][data-v="{mode}"]').click(); p3.wait_for_timeout(450)
                r = p3.evaluate("""() => { const r = document.querySelector('.cycle-head .mode-seg').getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }""")
                boxes.append(r)
                if w == 390:
                    ok(f'模式切换后 {mode} 标签 aria-selected 正确', p3.locator(f'[data-act="set-mode"][data-v="{mode}"]').get_attribute('aria-selected') == 'true')
            ok(f'{w}px 三种模式切换栏位置与尺寸一致', len(set(tuple(x) for x in boxes)) == 1, str(boxes))
            p3.evaluate('window.scrollTo(0, 600)'); p3.wait_for_timeout(120)
            p3.evaluate("document.querySelector('[data-act=\"set-mode\"][data-v=\"cycle\"]').click()"); p3.wait_for_timeout(450)
            ok(f'{w}px 切换模式后回到页面顶部', p3.evaluate('window.scrollY') == 0, str(p3.evaluate('window.scrollY')))
            ok(f'{w}px 模式切换过程无横向溢出与报错', no_overflow(p3) and not e3, str(e3))
            c3.close()

        print('4. 孕期模式与安全口径')
        pg.locator('[data-act="set-mode"][data-v="pregnant"]').click(); pg.wait_for_timeout(350)
        ok('孕期页仅一个 h1', pg.locator('h1').count() == 1)
        ok('孕期页顶部有同位置的「孕周设置」按钮', pg.locator('.cycle-set-btn').is_visible() and '孕周设置' in pg.locator('.cycle-set-btn').inner_text() and pg.locator('#pregSettings').count() == 0)
        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(260)
        ok('孕周设置从右上角按钮打开弹层', pg.locator('#sheetTitle').inner_text() == '孕周设置' and pg.locator('#pregLmp').is_visible())
        pg.locator('#pregLmp').fill(LMP150); pg.locator('#pregLmp').dispatch_event('change'); pg.wait_for_timeout(350)
        pg.locator('.sheet-close').click(); pg.wait_for_timeout(300)
        ok('末次月经换算孕周（150 天 → 21 周 3 天）', '21 周 3 天' in pg.locator('.hero-title').inner_text())
        ok('孕中期标识', '孕中期' in pg.locator('.hero-kicker').inner_text())
        ok('孕期页无横向溢出', no_overflow(pg))
        pg.goto(URL + '#/home'); pg.wait_for_timeout(420)
        ok('未足月孕期首页保留小声的产后入口，不弹大提示', pg.locator('.hero-birth-link').count() == 1 and pg.locator('.birth-bridge').count() == 0)
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(350)
        stats_txt = pg.locator('.stats').first.inner_text().replace('\n', ' ')
        ok('孕期不设减脂缺口且 +300kcal', '2076' in stats_txt and '+300 kcal' in stats_txt, stats_txt)
        pg.goto(URL + '#/train'); pg.wait_for_timeout(300)
        ok('孕期训练页显示安全提示', '孕期安全活动' in pg.locator('main').inner_text())
        ok('孕期训练页有轻声安抚句', '孕期不用每天达标' in pg.locator('.gentle-note').inner_text() and '只走 10 分钟' in pg.locator('.gentle-note').inner_text())
        ok('孕期训练页无横向溢出', no_overflow(pg))
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(300)
        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(260)
        ok('未足月周期页孕周设置内有产后入口、无足月提示条', pg.locator('.preg-birth-line').count() == 1 and pg.locator('.birth-bridge').count() == 0)
        pg.locator('.sheet-close').click(); pg.wait_for_timeout(220)
        pg.locator('[data-act="set-mode"][data-v="postpartum"]').click(); pg.wait_for_timeout(350)
        pp = pg.locator('main').inner_text()
        ok('产后首屏文案不重复', pp.count('哺乳期不盲目节食') == 1, str(pp.count('哺乳期不盲目节食')))
        ok('产后页仅一个 h1', pg.locator('h1').count() == 1)
        ok('产后周期页 hero 有温柔鼓励文案', '不用急着恢复原样' in pp and '不是“为母则刚”' in pp and '你做得很好' in pp)
        pg.goto(URL + '#/home'); pg.wait_for_timeout(420)
        pp_home = pg.locator('.hero').inner_text()
        ok('产后首页 hero 有鼓励与安抚文案', '你辛苦了' in pp_home and '慢慢来就好' in pp_home and '你已经做得很好了' in pp_home and '不急着减脂' in pp_home, pp_home[:160])
        ok('产后首页 hero 鼓励条样式与内容可见', pg.locator('.hero-warm').is_visible() and '闭上眼歇了二十分钟' in pg.locator('.hero-warm').inner_text())
        pg.goto(URL + '#/train'); pg.wait_for_timeout(320)
        ok('产后训练页先安抚再给活动建议', '先顾好自己' in pg.locator('.gentle-note').inner_text() and '只走 5 分钟' in pg.locator('.gentle-note').inner_text() and no_overflow(pg))
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(250)
        pg.locator('[data-act="set-mode"][data-v="cycle"]').click(); pg.wait_for_timeout(300)

        c4, p4, e4, _, _ = new_page(browser, 390, 844, 1)
        p4.goto(URL + '#/cycle'); p4.wait_for_timeout(350)
        p4.locator('[data-act="set-mode"][data-v="pregnant"]').click(); p4.wait_for_timeout(300)
        lmp290 = (date.today() - timedelta(days=290)).isoformat()
        p4.locator('.cycle-set-btn').click(); p4.wait_for_timeout(240)
        p4.locator('#pregLmp').fill(lmp290); p4.locator('#pregLmp').dispatch_event('change'); p4.wait_for_timeout(400)
        p4_sheet_no_birth = p4.locator('.preg-birth-line:visible').count() == 0
        p4.locator('.sheet-close').click(); p4.wait_for_timeout(260)
        cy_over = p4.locator('.hero-desc').inner_text()
        ok('超过预产期时周期页给温柔提示而非「距离预产期 0 天」', '多等了 10 天' in cy_over and '你已经很辛苦了' in cy_over and '距离预产期 0 天' not in cy_over, cy_over)
        ok('足月/超预产期周期页出现「宝宝已经出生了吗」提示入口', p4.locator('.birth-bridge').count() == 1 and '进入产后' in p4.locator('.birth-bridge').inner_text() and p4_sheet_no_birth)
        p4.goto(URL + '#/home'); p4.wait_for_timeout(420)
        hm_over = p4.locator('.hero-desc').inner_text()
        ok('超过预产期时首页给温柔提示而非「还有 0 天」', '多等了 10 天' in hm_over and '你已经很辛苦了' in hm_over and '还有 0 天' not in hm_over and no_overflow(p4) and not e4, hm_over)
        ok('足月/超预产期首页出现产后阶段提示卡', p4.locator('.birth-bridge').count() == 1 and '宝宝已经出生了吗' in p4.locator('.birth-bridge').inner_text() and p4.locator('.hero-birth-link').count() == 0)
        p4.locator('.birth-bridge').click(); p4.wait_for_timeout(550)
        st4 = state(p4)
        ok('点击提示卡直接切换到产后哺乳并进入周期页恢复指南', st4['settings']['mode'] == 'postpartum' and '#/cycle' in p4.url and '不用急着恢复原样' in p4.locator('.hero-title').inner_text() and p4.locator('h1').count() == 1, p4.url)
        c4.close()

        print('5. 饮食方案、食物库、记录')
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(350)
        ok('饮食 5 个标签全部可见', pg.locator('.diet-tabs .chip').count() == 5 and all(pg.locator('.diet-tabs .chip').nth(i).is_visible() for i in range(5)))
        meal0 = pg.locator('.meal-card h4').nth(1).inner_text()
        pg.locator('[data-act="swap-plan"]').click(); pg.wait_for_timeout(350)
        meal1 = pg.locator('.meal-card h4').nth(1).inner_text()
        ok('「换一组午晚餐」生效', state(pg)['dietPrefs']['swap'] == 1 and meal0 == meal1)
        pg.locator('[data-act="diet-tab"][data-v="log"]').click(); pg.wait_for_timeout(250)
        pg.locator('[data-act="open-food"]').first.click(); pg.wait_for_timeout(350)
        pg.locator('#foodSheetContent [data-meal="午餐"]').click()
        pg.locator('#fsSearch').fill('jxr'); pg.wait_for_timeout(300)
        ok('添加食物弹层支持首字母搜索（jxr → 鸡胸肉）', pg.locator('#foodSheetContent .food-row').count() == 1 and '鸡胸肉' in pg.locator('#foodSheetContent .food-row').inner_text())
        pg.locator('#fsSearch').fill('鸡胸'); pg.wait_for_timeout(300)
        ok('食物搜索命中 1 项', pg.locator('#foodSheetContent .food-row').count() == 1)
        pg.locator('#foodSheetContent .food-row').first.click(); pg.wait_for_timeout(250)
        ok('份量弹层默认按份量换算', pg.locator('#faGram').input_value() == '100')
        pg.locator('#faGram').fill('150'); pg.wait_for_timeout(150)
        ok('份量实时换算热量 248 kcal', '248 kcal' in pg.locator('#faPreview').inner_text())
        pg.locator('#faConfirm').click(); pg.wait_for_timeout(450)
        item = state(pg)['dietLogs'][TODAY][0]
        ok('饮食记录写入正确', item['name'] == '鸡胸肉(熟)' and item['grams'] == 150 and item['meal'] == '午餐' and item['kcal'] == 248, str(item))
        # 自定义食物
        pg.locator('[data-act="open-food"]').first.click(); pg.wait_for_timeout(300)
        pg.locator('#fsCustom').click(); pg.wait_for_timeout(200)
        pg.locator('#cfName').fill('自制番茄牛腩'); pg.locator('#cfKcal').fill('320'); pg.locator('#cfPro').fill('28')
        pg.locator('#cfAdd').click(); pg.wait_for_timeout(400)
        names = [x['name'] for x in state(pg)['dietLogs'][TODAY]]
        ok('自定义食物可记入', '自制番茄牛腩' in names)
        # 删除今天两项
        for _ in range(3):
            if pg.locator('[data-act="del-diet"]').count() == 0: break
            pg.locator('[data-act="del-diet"]').first.click(); pg.wait_for_timeout(180)
        ok('饮食记录可删除清空', not state(pg)['dietLogs'].get(TODAY))
        # 复制昨日
        st = state(pg); st['dietLogs'][YESTERDAY] = [{'id': 'y1', 'meal': '早餐', 'name': '无糖酸奶', 'grams': 150, 'kcal': 90, 'pro': 5, 'fat': 5, 'carb': 7}]
        pg.evaluate(f"(s) => localStorage.setItem('{LS_KEY}', JSON.stringify(s))", st)
        pg.reload(); pg.goto(URL + '#/diet'); pg.wait_for_timeout(350)
        pg.locator('[data-act="diet-tab"][data-v="log"]').click(); pg.wait_for_timeout(250)
        pg.locator('[data-act="copy-yesterday"]').click(); pg.wait_for_timeout(450)
        ok('复制昨日饮食', len(state(pg)['dietLogs'].get(TODAY, [])) == 1 and state(pg)['dietLogs'][TODAY][0]['name'] == '无糖酸奶')
        # 食物库筛选
        pg.locator('[data-act="diet-tab"][data-v="library"]').click(); pg.wait_for_timeout(300)
        pg.locator('[data-act="food-tag"][data-v="补铁"]').click(); pg.wait_for_timeout(280)
        ok('食物库首次打开渲染 92 种并可按「补铁」筛到 9 种', '共 9 种' in pg.locator('#foodCount').inner_text() and pg.locator('#foodList .food-row').count() == 9, pg.locator('#foodCount').inner_text() + ' / rows=' + str(pg.locator('#foodList .food-row').count()))
        pg.locator('[data-act="food-tag"][data-v="全部"]').click(); pg.wait_for_timeout(250)
        pg.locator('#foodSearch').fill('菠菜'); pg.wait_for_timeout(250)
        ok('食物库搜索菠菜', pg.locator('#foodList .food-row').count() == 1 and '菠菜' in pg.locator('#foodList .food-row').inner_text())
        pg.locator('#foodSearch').fill('jxr'); pg.wait_for_timeout(250)
        ok('食物库首字母搜索 jxr 命中鸡胸肉', pg.locator('#foodList .food-row').count() == 1 and '鸡胸肉' in pg.locator('#foodList .food-row').first.inner_text())
        pg.locator('#foodSearch').fill('BC'); pg.wait_for_timeout(250)
        ok('食物库首字母搜索不区分大小写（BC → 菠菜）', pg.locator('#foodList .food-row').count() == 1 and '菠菜' in pg.locator('#foodList .food-row').first.inner_text())
        pg.locator('#foodSearch').fill('wtsn'); pg.wait_for_timeout(250)
        ok('食物库首字母搜索 wtsn 命中无糖酸奶', pg.locator('#foodList .food-row').count() == 1 and '无糖酸奶' in pg.locator('#foodList .food-row').first.inner_text())
        pg.locator('#foodSearch').fill('jixiong'); pg.wait_for_timeout(250)
        ok('食物库支持拼音全拼搜索（jixiong → 鸡胸肉）', pg.locator('#foodList .food-row').count() == 1 and '鸡胸肉' in pg.locator('#foodList .food-row').first.inner_text())
        pg.locator('#foodSearch').fill('sn'); pg.wait_for_timeout(250)
        sn_txt = pg.locator('#foodList').inner_text()
        ok('首字母支持词中缩写并按匹配度排序（sn → 瘦牛肉在前、无糖酸奶也命中）', '瘦牛肉' in sn_txt and '无糖酸奶' in sn_txt and sn_txt.index('瘦牛肉') < sn_txt.index('无糖酸奶'), sn_txt[:160])
        pg.locator('#foodSearch').fill('zzzz'); pg.wait_for_timeout(250)
        ok('无匹配时给出空状态提示', pg.locator('#foodList .empty').count() == 1 and '没有找到匹配的食物' in pg.locator('#foodList').inner_text())
        pg.locator('#foodSearch').fill(''); pg.wait_for_timeout(250)
        ok('清空搜索后恢复全部 92 种内置食物 + 1 种自建食物（93 行）', pg.locator('#foodList .food-row').count() == 93 and '自制番茄牛腩' in pg.locator('#foodList').inner_text(), str(pg.locator('#foodList .food-row').count()))
        pg.locator('[data-act="diet-tab"][data-v="takeout"]').click(); pg.wait_for_timeout(250)
        ok('外食应酬内容加载', pg.locator('.dish-card').count() >= 4)
        pg.locator('[data-act="diet-tab"][data-v="nutrition"]').click(); pg.wait_for_timeout(250)
        ok('营养重点内容加载', pg.locator('.care-block').count() >= 6)

        print('6. 塑形、计时器与养护')
        pg.goto(URL + '#/train'); pg.wait_for_timeout(350)
        pg.locator('.check-item').filter(has_text='睡不足').click(); pg.wait_for_timeout(100)
        pg.locator('[data-act="quiz-check"]').click(); pg.wait_for_timeout(150)
        ok('训练自测（睡不足）给轻活动建议', '轻活动' in pg.locator('#quizResult').inner_text())
        pg.locator('.check-item').filter(has_text='发热').click(); pg.wait_for_timeout(80)
        pg.locator('[data-act="quiz-check"]').click(); pg.wait_for_timeout(150)
        ok('训练自测（发热）建议休息', '休息' in pg.locator('#quizResult').inner_text())
        pg.locator('.check-item').filter(has_text='睡不足').click(); pg.locator('.check-item').filter(has_text='发热').click()
        pg.locator('[data-act="start-workout"][data-type="C"]').first.click(); pg.wait_for_timeout(400)
        ok('15 分钟加班版计时器打开', pg.locator('.sheet-title').inner_text() == '15 分钟加班版')
        t0 = pg.locator('#timerTime').inner_text(); pg.wait_for_timeout(1250); t1 = pg.locator('#timerTime').inner_text()
        ok('计时器 1 秒倒数', t0 != t1, f'{t0}->{t1}')
        pg.locator('[data-act="timer-toggle"]').click(); pg.wait_for_timeout(150)
        ok('暂停后按钮变「继续」', pg.locator('#timerPauseBtn').inner_text().strip() == '继续')
        t2 = pg.locator('#timerTime').inner_text(); pg.wait_for_timeout(1250); t3 = pg.locator('#timerTime').inner_text()
        ok('暂停期间时间不走', t2 == t3, f'{t2}=={t3}')
        pg.locator('[data-act="timer-skip"]').click(); pg.wait_for_timeout(140)
        ok('跳过的动作显示跳过标识', 'skipped' in (pg.locator('#timerStepList li').nth(0).get_attribute('class') or ''))
        ok('之前的动作可点击重做', pg.locator('[data-act="timer-jump"]').count() == 1)
        pg.locator('[data-act="timer-jump"]').first.click(); pg.wait_for_timeout(140)
        ok('点击动作回到该步重新计时', pg.locator('#timerStepList li').nth(0).get_attribute('class') == 'cur' and '第 1 /' in pg.locator('#timerStepMeta').inner_text() and pg.locator('[data-act="timer-jump"]').count() == 0)
        n = pg.locator('#timerStepList li').count()
        ok('15 分钟版步骤数合理 (>10)', n > 10, str(n))
        for _ in range(n):
            pg.locator('[data-act="timer-skip"]').click(); pg.wait_for_timeout(30)
        pg.wait_for_timeout(450)
        logs_t = state(pg)['trainLogs']
        ok('完成课程自动写训练记录', len(logs_t) == 1 and logs_t[0]['type'] == 'C' and logs_t[0]['minutes'] == 15, str(logs_t))
        ok('完成后弹层关闭', pg.locator('#sheetRoot').inner_html() == '')
        pg.locator('[data-act="ex-cat"][data-v="核心"]').click(); pg.wait_for_timeout(220)
        ok('动作库分类筛选', pg.locator('#exList .ex-card').count() == 2)
        pg.locator('[data-act="ex-cat"][data-v="全部"]').click(); pg.wait_for_timeout(200)
        ok('动作库共 12 个动作', pg.locator('#exList .ex-card').count() == 12)
        ok('页面所有图标均有内容（动作库 book 图标非空白）', pg.evaluate("Array.from(document.querySelectorAll('svg.ico')).every(s => s.children.length > 0)"))
        pg.goto(URL + '#/care'); pg.wait_for_timeout(350)
        pg.locator('[data-act="care-toggle"]').first.click(); pg.wait_for_timeout(220)
        ok('养护清单可勾选', state(pg)['care'][TODAY]['done'] == ['sleep'] and '1 / 5' in pg.locator('[data-care-count]').inner_text())
        ok('已完成养护项不再划线', pg.evaluate("getComputedStyle(document.querySelector('.check-item.on .t')).textDecorationLine") == 'none')
        b0 = pg.locator('#careTabBody').inner_text()[:14]
        pg.locator('[data-act="care-tab"][data-v="sleep"]').click(); pg.wait_for_timeout(220)
        ok('调理方案切换', b0 != pg.locator('#careTabBody').inner_text()[:14])
        pg.locator('[data-act="breath-toggle"]').click(); pg.wait_for_timeout(300)
        ok('呼吸练习启动', '停止呼吸练习' in pg.locator('#breathBtn').inner_text() and 'run' in pg.locator('#breathCircle').get_attribute('class'))
        pg.wait_for_timeout(900)
        pg.locator('[data-act="breath-toggle"]').click(); pg.wait_for_timeout(200)
        ok('呼吸练习可停止', '开始 2 分钟呼吸' in pg.locator('#breathBtn').inner_text())

        print('6b. 计时器关闭保留进度、续练、放弃确认与提前结束记录')
        pg.goto(URL + '#/train'); pg.wait_for_timeout(300)
        pg.locator('[data-act="start-workout"][data-type="A"]').first.click(); pg.wait_for_timeout(2200)
        ok('计时器显示可见进度环与暂停按钮', pg.evaluate("getComputedStyle(document.querySelector('#timerRing')).getPropertyValue('--p').trim()") != '' and '暂停' in pg.locator('#timerPauseBtn').inner_text())
        pg.locator('.sheet-close').click(); pg.wait_for_timeout(450)
        ok('点击关闭按钮只关闭弹层', pg.locator('#sheetRoot').inner_html() == '')
        ok('关闭提示已暂停并保留进度', '已暂停并保留进度' in pg.locator('.toast').inner_text())
        tl = pg.evaluate("JSON.parse(localStorage.getItem('taqing.timer.v1') || '{}')")
        ok('关闭后进度写入本机（非重置）', 'A' in tl and tl['A']['elapsed'] >= 1 and tl['A']['remain'] < 60, str(tl))
        ok('塑形页出现未完成训练卡与继续按钮', pg.locator('.resume-row').count() == 1 and '力量 A' in pg.locator('.resume-card').inner_text() and pg.locator('.resume-row [data-act="start-workout"]').count() == 1)
        ok('课程卡片按钮变为继续并显示剩余时间', '继续 · ' in pg.locator('.workout-card button[data-type="A"]').inner_text())
        saved_remain = tl['A']['remain']
        pg.locator('.resume-row [data-act="start-workout"][data-type="A"]').click(); pg.wait_for_timeout(350)
        def _sec(t):
            m, s = t.split(':'); return int(m) * 60 + int(s)
        t_resume = pg.locator('#timerTime').inner_text()
        ok('重新进入从剩余时间继续而非从头开始', saved_remain - 2 <= _sec(t_resume) <= saved_remain, f'{t_resume} vs {saved_remain}')
        ok('继续时显示「已接着上次进度继续」', pg.locator('.resume-hint').count() == 1 and '已接着上次进度继续' in pg.locator('.resume-hint').inner_text())
        ok('续练后自动运行（按钮为暂停）', '暂停' in pg.locator('#timerPauseBtn').inner_text())
        pg.wait_for_timeout(1250)
        t_after = pg.locator('#timerTime').inner_text()
        ok('续练后计时正常递减', _sec(t_after) < _sec(t_resume), f'{t_resume}->{t_after}')
        pg.locator('.sheet-close').click(); pg.wait_for_timeout(350)
        pg.reload(); pg.wait_for_timeout(500)
        pg.goto(URL + '#/train'); pg.wait_for_timeout(350)
        ok('刷新页面后仍显示未完成训练', pg.locator('.resume-row').count() == 1 and '力量 A' in pg.locator('.resume-row').inner_text())
        pg.locator('.resume-row [data-act="discard-timer"]').first.click(); pg.wait_for_timeout(300)
        ok('点击放弃先弹二次确认', pg.locator('.sheet-title').inner_text() == '放弃这次训练进度？')
        pg.locator('.sheet-foot [data-act="close-sheet"]').click(); pg.wait_for_timeout(250)
        ok('取消放弃后进度仍在', 'A' in pg.evaluate("JSON.parse(localStorage.getItem('taqing.timer.v1') || '{}')") and pg.locator('.resume-row').count() == 1)
        pg.locator('.resume-row [data-act="discard-timer"]').first.click(); pg.wait_for_timeout(250)
        pg.locator('[data-act="discard-timer-yes"]').click(); pg.wait_for_timeout(350)
        ok('确认放弃后清除本机进度与卡片', 'A' not in pg.evaluate("JSON.parse(localStorage.getItem('taqing.timer.v1') || '{}')") and pg.locator('.resume-row').count() == 0)

        pg.evaluate("""() => {
            localStorage.setItem('taqing.timer.v1', JSON.stringify({A: {idx: 0, remain: 20, elapsed: 65, total: 1295, savedAt: Date.now()}}));
        }""")
        pg.reload(); pg.wait_for_timeout(450)
        pg.goto(URL + '#/train'); pg.wait_for_timeout(350)
        ok('未完成卡片显示已练时长与剩余时间', '已练 1 分 5 秒' in pg.locator('.resume-row').inner_text())
        before_logs = len(state(pg)['trainLogs'])
        pg.locator('.resume-row [data-act="start-workout"][data-type="A"]').click(); pg.wait_for_timeout(350)
        pg.locator('[data-act="timer-end"]').click(); pg.wait_for_timeout(450)
        st_logs = state(pg)['trainLogs']
        ok('提前结束按已练时长写入记录并清除未完成状态', len(st_logs) == before_logs + 1 and st_logs[-1]['type'] == 'A' and st_logs[-1]['minutes'] == 1 and 'A' not in pg.evaluate("JSON.parse(localStorage.getItem('taqing.timer.v1') || '{}')"), str(st_logs[-1]))
        ok('提前结束后弹层关闭且未完成卡片消失', pg.locator('#sheetRoot').inner_html() == '' and pg.locator('.resume-row').count() == 0)

        print('6c. 经期疲惫关怀、舒缓课与不打扰')
        c6, p6, e6, _, _ = new_page(browser, 390, 844, 2)
        p6.goto(URL); p6.wait_for_timeout(450)
        p6.locator('[data-act="period-start"]').first.click(); p6.wait_for_timeout(350)
        p6.locator('[data-act="set-energy"][data-v="1"]').click(); p6.wait_for_timeout(220)
        ok('低精力打卡后打卡区出现轻声安慰', p6.locator('#checkinWarm').is_visible() and '电量不高' in p6.locator('#checkinWarm').inner_text())
        p6.locator('[data-act="set-mood"][data-v="疲惫"]').click(); p6.wait_for_timeout(220)
        ok('选择「疲惫」时安慰转为劝休息的语气', '辛苦了' in p6.locator('#checkinWarm').inner_text() and '别再给自己加任务' in p6.locator('#checkinWarm').inner_text())
        p6.goto(URL + '#/train'); p6.wait_for_timeout(420)
        ok('经期训练页显示下班疲惫提醒与 10 分钟舒缓入口', p6.locator('.gentle-note').is_visible() and '下班后已经很累' in p6.locator('.gentle-note').inner_text() and p6.locator('[data-act="start-workout"][data-type="S"]').count() >= 1 and no_overflow(p6) and not e6, str(e6))
        p6.locator('[data-act="start-workout"][data-type="A"]').first.click(); p6.wait_for_timeout(380)
        gc = p6.locator('.gentle-card').inner_text()
        ok('经期疲惫时点力量训练先给温柔确认，不直接开练', p6.locator('.sheet-title').inner_text() == '今天先不急着练' and '精力只有 1 分' in gc and '心情是「疲惫」' in gc and '经期不用靠运动证明自己' in gc and p6.locator('[data-act="gentle-ease"]').is_visible() and p6.locator('[data-act="gentle-rest"]').is_visible() and p6.locator('[data-act="gentle-continue"]').is_visible(), gc)
        ok('关怀弹层 390px 无横向溢出', no_overflow(p6) and p6.evaluate("() => { const s=document.querySelector('.sheet'); return s.scrollWidth <= s.clientWidth + 1; }"))
        p6.locator('[data-act="gentle-continue"]').click(); p6.wait_for_timeout(380)
        ok('选「还是按原计划开始」直接进入原训练计时', p6.locator('.sheet-title').inner_text() == '力量 A · 下肢 + 核心' and p6.locator('#timerTime').count() == 1)
        p6.locator('.sheet-close').click(); p6.wait_for_timeout(320)
        p6.locator('[data-act="start-workout"][data-type="B"]').first.click(); p6.wait_for_timeout(380)
        ok('同一天不会反复弹关怀提示，直接进入原训练', p6.locator('.sheet-title').inner_text() == '力量 B · 上肢 + 核心' and p6.locator('.gentle-card').count() == 0)
        p6.locator('.sheet-close').click(); p6.wait_for_timeout(300)
        p6.reload(); p6.wait_for_timeout(480); p6.goto(URL + '#/train'); p6.wait_for_timeout(360)
        p6.locator('[data-act="start-workout"][data-type="D"]').first.click(); p6.wait_for_timeout(380)
        ok('刷新后同一天也不会重复弹关怀，直接进入训练', p6.locator('.sheet-title').inner_text() != '今天先不急着练' and p6.locator('.gentle-card').count() == 0)
        p6.locator('.sheet-close').click(); p6.wait_for_timeout(250)
        c6.close()

        c6c, p6c, e6c, _, _ = new_page(browser, 390, 844, 2)
        p6c.goto(URL); p6c.wait_for_timeout(450)
        p6c.locator('[data-act="period-start"]').first.click(); p6c.wait_for_timeout(300)
        p6c.locator('[data-act="set-energy"][data-v="1"]').click(); p6c.wait_for_timeout(180)
        p6c.goto(URL + '#/train'); p6c.wait_for_timeout(400)
        p6c.locator('[data-act="start-workout"][data-type="D"]').first.click(); p6c.wait_for_timeout(360)
        ok('经期疲惫时点有氧也先给温柔确认', p6c.locator('.sheet-title').inner_text() == '今天先不急着练')
        p6c.locator('[data-act="gentle-ease"]').click(); p6c.wait_for_timeout(420)
        ok('选「换成 10 分钟舒缓」打开经期舒缓课', p6c.locator('.sheet-title').inner_text() == '经期舒缓 · 10 分钟' and p6c.locator('#timerStepList li').count() == 7)
        for _ in range(p6c.locator('#timerStepList li').count()):
            p6c.locator('[data-act="timer-skip"]').click(); p6c.wait_for_timeout(30)
        p6c.wait_for_timeout(480)
        logs6 = state(p6c)['trainLogs']
        ok('舒缓课完成记为 10 分钟并给温暖反馈', any(x['type'] == 'S' and x['minutes'] == 10 for x in logs6) and '照顾自己，也算数' in p6c.locator('.toast').inner_text(), str(logs6))
        c6c.close()

        c6b, p6b, e6b, _, _ = new_page(browser, 320, 720, 2)
        p6b.goto(URL); p6b.wait_for_timeout(450)
        p6b.locator('[data-act="period-start"]').first.click(); p6b.wait_for_timeout(350)
        p6b.locator('[data-act="set-energy"][data-v="2"]').click(); p6b.wait_for_timeout(200)
        p6b.goto(URL + '#/train'); p6b.wait_for_timeout(400)
        p6b.locator('[data-act="start-workout"][data-type="A"]').first.click(); p6b.wait_for_timeout(380)
        fit6 = p6b.evaluate("() => { const out=[]; document.querySelectorAll('.sheet, .gentle-card, .gentle-foot .btn').forEach(el=>{ const r=el.getBoundingClientRect(); out.push(r.left >= -1 && r.right <= innerWidth + 1); }); return out.length >= 4 && out.every(Boolean); }")
        ok('320px 关怀弹层按钮与文案都在屏内且不溢出', fit6 and no_overflow(p6b) and '精力只有 2 分' in p6b.locator('.gentle-card').inner_text() and not e6b, str(e6b))
        before6 = len(state(p6b)['trainLogs'])
        p6b.locator('[data-act="gentle-rest"]').click(); p6b.wait_for_timeout(360)
        ok('选「今天先休息」关闭弹层、不记训练并给安慰提示', p6b.locator('#sheetRoot').inner_html() == '' and len(state(p6b)['trainLogs']) == before6 and '先把自己接住' in p6b.locator('.toast').inner_text())
        c6b.close()

        print('7. 我的：指标、趋势图、主题、导入导出、清空')
        pg.goto(URL + '#/me'); pg.wait_for_timeout(400)
        bmi0 = pg.locator('#calcResults .stat .v').first.inner_text()
        pg.locator('#pWeight').fill('60'); pg.wait_for_timeout(250)
        bmi1 = pg.locator('#calcResults .stat .v').first.inner_text()
        ok('体重修改实时重算 BMI', bmi0 != bmi1 and state(pg)['profile']['weight'] == 60 and state(pg)['isSample'] is False, f'{bmi0}->{bmi1}')
        pg.locator('#pAct').select_option('1.55'); pg.wait_for_timeout(250)
        ok('活动量修改即时保存', state(pg)['profile']['activity'] == 1.55 and '2033' in pg.locator('#calcResults').inner_text())
        n0 = pg.locator('#bfMethodNote').inner_text()
        pg.locator('#pWaist').fill(''); pg.wait_for_timeout(220)
        ok('清空腰围自动切换体脂算法说明', state(pg)['profile']['waist'] == 0 and '身高体重推算' in pg.locator('#bfMethodNote').inner_text() and n0 != pg.locator('#bfMethodNote').inner_text())
        pg.locator('#pWaist').fill('74'); pg.wait_for_timeout(200)
        pg.locator('#wDate').fill((date.today() - timedelta(days=7)).isoformat()); pg.locator('#wWeight').fill('60.5'); pg.locator('#wWaist').fill('75')
        pg.locator('[data-act="add-weight"]').click(); pg.wait_for_timeout(300)
        pg.locator('#wDate').fill(TODAY); pg.locator('#wWeight').fill('59.8'); pg.locator('#wWaist').fill('74')
        pg.locator('[data-act="add-weight"]').click(); pg.wait_for_timeout(350)
        ok('体重腰围记录两条并绘出 SVG 图', len(state(pg)['weights']) == 2 and pg.locator('.chart-wrap svg').count() == 1)
        pg.locator('[data-act="set-theme"][data-v="lavender"]').click(); pg.wait_for_timeout(300)
        ok('主题切换并保存', pg.evaluate('document.documentElement.dataset.theme') == 'lavender' and state(pg)['settings']['theme'] == 'lavender')
        with pg.expect_download() as dl:
            pg.locator('[data-act="export"]').first.click()
        path = pathlib.Path(tempfile.gettempdir()) / 'taqing_export_test.json'
        dl.value.save_as(str(path))
        dump = json.loads(path.read_text(encoding='utf-8'))
        ok('导出 JSON 含档案与记录（最新体重同步到档案）', dump['profile']['weight'] == 59.8 and len(dump['weights']) == 2 and dump['settings']['theme'] == 'lavender', str(dump['profile']['weight']))
        # 导入：先校验并预览，确认前不改动现有数据
        dump['profile']['weight'] = 55; dump['profile']['goal'] = 'keep'
        pg.locator('#importFile').set_input_files(files=[{'name': 'backup.json', 'mimeType': 'application/json', 'buffer': json.dumps(dump).encode('utf-8')}])
        pg.wait_for_timeout(500)
        ok('导入前先展示校验与摘要预览，确认前不改原数据', pg.locator('#sheetTitle').inner_text() == '导入备份预览' and pg.locator('#importSummary .stat').count() == 8 and state(pg)['profile']['weight'] == 59.8)
        pg.locator('#importConfirm').click(); pg.wait_for_timeout(500)
        st = state(pg)
        ok('确认导入后恢复备份档案', st['profile']['weight'] == 55 and st['profile']['goal'] == 'keep' and len(st['weights']) == 2)
        pg.reload(); pg.wait_for_timeout(450)
        ok('刷新后本地持久化保留', state(pg)['profile']['weight'] == 55 and pg.evaluate('document.documentElement.dataset.theme') == 'lavender')
        pg.goto(URL + '#/me'); pg.wait_for_timeout(300)
        pg.locator('[data-act="confirm-clear"]').click(); pg.wait_for_timeout(300)
        pg.locator('[data-act="do-clear"]').click(); pg.wait_for_timeout(450)
        st = state(pg)
        ok('清空后恢复示例档案并写入存储', st['profile']['weight'] == 58 and st['isSample'] is True and st['weights'] == [])

        print('7b. 历史日期补记（饮食/饮水/状态/养护/训练/体重）')
        BACK = (date.today() - timedelta(days=3)).isoformat()

        # 饮食与饮水：选择昨天补记
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(350)
        pg.locator('[data-act="diet-tab"][data-v="log"]').click(); pg.wait_for_timeout(300)
        ok('饮食记录显示日期条且默认今天', pg.locator('#dietDateInput').input_value() == TODAY)
        pg.locator('#dietDateInput').fill(YESTERDAY); pg.locator('#dietDateInput').dispatch_event('change'); pg.wait_for_timeout(380)
        ok('饮食日期可切换到昨天并显示补记标记', pg.locator('#dietDateInput').input_value() == YESTERDAY and '补记' in pg.locator('main').inner_text() and '昨天' in pg.locator('.date-quick .chip.on').inner_text())
        pg.locator('[data-act="open-food"]').first.click(); pg.wait_for_timeout(350)
        ok('补记食物弹层提示日期', '正在补记' in pg.locator('#sheetRoot').inner_text())
        pg.locator('#foodSheetContent [data-meal="午餐"]').click()
        pg.locator('#fsSearch').fill('jxr'); pg.wait_for_timeout(300)
        pg.locator('#foodSheetContent .food-row').first.click(); pg.wait_for_timeout(250)
        pg.locator('#faConfirm').click(); pg.wait_for_timeout(480)
        st = state(pg)
        ok('食物写入所选历史日期而不是今天', len(st['dietLogs'].get(YESTERDAY, [])) == 1 and not st['dietLogs'].get(TODAY) and st['dietLogs'][YESTERDAY][0]['meal'] == '午餐', str(st['dietLogs']))
        ok('添加后仍停留在所选历史日期', pg.locator('#dietDateInput').input_value() == YESTERDAY and '鸡胸肉' in pg.locator('main').inner_text())
        pg.locator(f'[data-act="water-add"][data-date="{YESTERDAY}"][data-ml="250"]').click(); pg.wait_for_timeout(300)
        st = state(pg)
        ok('饮水可补记到所选历史日期', st['water'].get(YESTERDAY) == 250 and not st['water'].get(TODAY), str(st['water']))
        pg.locator('#dietDateInput').fill(BACK); pg.locator('#dietDateInput').dispatch_event('change'); pg.wait_for_timeout(380)
        pg.locator('[data-act="open-food"]').first.click(); pg.wait_for_timeout(300)
        pg.locator('#fsCustom').click(); pg.wait_for_timeout(200)
        pg.locator('#cfName').fill('补记燕麦酸奶'); pg.locator('#cfKcal').fill('240'); pg.locator('#cfPro').fill('14')
        pg.locator('#cfAdd').click(); pg.wait_for_timeout(450)
        DAY2 = (date.today() - timedelta(days=2)).isoformat()
        pg.locator('#dietDateInput').fill(DAY2); pg.locator('#dietDateInput').dispatch_event('change'); pg.wait_for_timeout(380)
        ok('切到更早日期时按钮变为复制前一天', '复制前一天' in pg.locator('main').inner_text())
        pg.locator('[data-act="copy-yesterday"]').click(); pg.wait_for_timeout(420)
        st = state(pg)
        ok('复制前一天会记入所选历史日期而不是今天', len(st['dietLogs'].get(DAY2, [])) == 1 and st['dietLogs'][DAY2][0]['name'] == '补记燕麦酸奶' and not st['dietLogs'].get(TODAY), str(st['dietLogs']))
        pg.locator(f'[data-act="set-diet-date"][data-v="{YESTERDAY}"]').click(); pg.wait_for_timeout(300)
        pg.locator(f'[data-act="del-diet"][data-date="{YESTERDAY}"]').first.click(); pg.wait_for_timeout(350)
        st = state(pg)
        ok('历史日期的饮食记录可删除', not st['dietLogs'].get(YESTERDAY) and '鸡胸肉' not in pg.locator('main').inner_text())

        # 养护清单：选择三天前补记
        pg.goto(URL + '#/care'); pg.wait_for_timeout(350)
        ok('养护清单默认今天', pg.locator('#careDateInput').input_value() == TODAY)
        pg.locator('#careDateInput').fill(BACK); pg.locator('#careDateInput').dispatch_event('change'); pg.wait_for_timeout(380)
        ok('养护清单可切到历史日期', pg.locator('#careDateInput').input_value() == BACK and '补记' in pg.locator('main').inner_text())
        pg.locator('[data-act="care-toggle"]').first.click(); pg.wait_for_timeout(250)
        st = state(pg)
        ok('养护打卡写入历史日期且不影响今天', st['care'].get(BACK, {}).get('done') == ['sleep'] and not st['care'].get(TODAY, {}).get('done'), str(st['care']))
        pg.locator(f'[data-act="set-care-date"][data-v="{TODAY}"]').click(); pg.wait_for_timeout(300)
        ok('切回今天显示独立清单', pg.locator('#careDateInput').input_value() == TODAY and '0 / 5' in pg.locator('[data-care-count]').inner_text())

        # 训练：补记、修改、自定义与删除
        pg.goto(URL + '#/train'); pg.wait_for_timeout(350)
        pg.locator('[data-act="open-train-log"]').first.click(); pg.wait_for_timeout(300)
        ok('训练补记弹层打开', pg.locator('.sheet-title').inner_text() == '补记一次训练')
        pg.locator('#tlDate').fill(BACK)
        pg.locator('[data-tl-type="walk"]').click(); pg.wait_for_timeout(100)
        ok('选择运动类型带出参考时长', pg.locator('#tlMin').input_value() == '30')
        pg.locator('#tlMin').fill('35'); pg.locator('#tlSave').click(); pg.wait_for_timeout(450)
        logs = state(pg)['trainLogs']
        ok('训练补记写入历史日期', len(logs) == 1 and logs[0]['date'] == BACK and logs[0]['type'] == 'walk' and logs[0]['minutes'] == 35 and logs[0]['name'] == '散步', str(logs))
        ok('最近练过显示历史训练', '散步' in pg.locator('main').inner_text() and '35 分钟' in pg.locator('main').inner_text())
        pg.locator('[data-act="edit-train-log"]').first.click(); pg.wait_for_timeout(300)
        ok('修改训练弹层回填原数据', pg.locator('.sheet-title').inner_text() == '修改训练记录' and pg.locator('#tlDate').input_value() == BACK and pg.locator('#tlMin').input_value() == '35')
        pg.locator('#tlMin').fill('40'); pg.locator('#tlSave').click(); pg.wait_for_timeout(400)
        logs = state(pg)['trainLogs']
        ok('历史训练可修改且不新增重复记录', len(logs) == 1 and logs[0]['minutes'] == 40, str(logs))
        pg.locator('[data-act="open-train-log"]').first.click(); pg.wait_for_timeout(280)
        pg.locator('#tlDate').fill(BACK); pg.locator('[data-tl-type="custom"]').click(); pg.wait_for_timeout(120)
        ok('自定义运动展开名称输入', pg.locator('#tlNameField').is_visible())
        pg.locator('#tlName').fill('普拉提'); pg.locator('#tlMin').fill('25'); pg.locator('#tlSave').click(); pg.wait_for_timeout(420)
        logs = state(pg)['trainLogs']
        ok('可补记自定义名称的运动', len(logs) == 2 and any(x['type'] == 'custom' and x['name'] == '普拉提' and x['minutes'] == 25 for x in logs), str(logs))
        pg.locator('.list-item:has-text("普拉提") [data-act="del-train-log"]').click(); pg.wait_for_timeout(350)
        logs = state(pg)['trainLogs']
        ok('历史训练记录可删除', len(logs) == 1 and logs[0]['name'] == '散步', str(logs))

        # 首页每日状态：补记三天前的精力、心情、睡眠与饮水
        pg.goto(URL + '#/home'); pg.wait_for_timeout(380)
        ok('首页状态默认今天', pg.locator('#checkinDateInput').input_value() == TODAY)
        pg.locator('#checkinDateInput').fill(BACK); pg.locator('#checkinDateInput').dispatch_event('change'); pg.wait_for_timeout(380)
        ok('首页状态可切换到历史日期', pg.locator('#checkinDateInput').input_value() == BACK and '正在补记' in pg.locator('#checkinCard').inner_text())
        pg.locator('[data-act="set-energy"][data-v="4"]').click(); pg.wait_for_timeout(180)
        pg.locator('[data-act="set-mood"][data-v="平静"]').click(); pg.wait_for_timeout(180)
        pg.locator('#ciSleep').fill('6.5'); pg.locator('#ciSleep').dispatch_event('change'); pg.wait_for_timeout(260)
        pg.locator('#checkinCard [data-act="water-add"][data-ml="250"]').click(); pg.wait_for_timeout(280)
        st = state(pg)
        ck_back = st['checkins'].get(BACK, {})
        ok('首页状态与饮水补记到历史日期', ck_back.get('energy') == 4 and ck_back.get('mood') == '平静' and ck_back.get('sleep') == 6.5 and st['water'].get(BACK) == 250, str(ck_back) + ' ' + str(st['water']))
        ok('补记历史状态不影响今天的打卡', not st['checkins'].get(TODAY, {}).get('energy') and not st['water'].get(TODAY), str(st['checkins']))
        pg.goto(URL + '#/care'); pg.wait_for_timeout(250); pg.goto(URL + '#/home'); pg.wait_for_timeout(350)
        ok('重新进入首页恢复默认今天', pg.locator('#checkinDateInput').input_value() == TODAY and pg.locator('[data-act="set-energy"][data-v="4"].on').count() == 0)

        # 体重：补记更早日期不覆盖最新档案，历史记录可回填修改
        pg.goto(URL + '#/me'); pg.wait_for_timeout(380)
        pg.locator('#wDate').fill(BACK); pg.locator('#wWeight').fill('61.2'); pg.locator('#wWaist').fill('76')
        pg.locator('[data-act="add-weight"]').click(); pg.wait_for_timeout(320)
        pg.locator('#wDate').fill(YESTERDAY); pg.locator('#wWeight').fill('60.5'); pg.locator('#wWaist').fill('75')
        pg.locator('[data-act="add-weight"]').click(); pg.wait_for_timeout(320)
        pg.locator('#wDate').fill(BACK); pg.locator('#wWeight').fill('61.8'); pg.locator('#wWaist').fill('76.5')
        pg.locator('[data-act="add-weight"]').click(); pg.wait_for_timeout(350)
        st = state(pg)
        ok('补记更早体重不会覆盖最新档案值', len(st['weights']) == 2 and st['profile']['weight'] == 60.5 and st['profile']['waist'] == 75, str(st['profile']))
        pg.locator('[data-act="edit-weight"]').first.click(); pg.wait_for_timeout(280)
        ok('点击修改回填历史体重记录', pg.locator('#wDate').input_value() == YESTERDAY and pg.locator('#wWeight').input_value() == '60.5' and '更新这一天' in pg.locator('[data-act="add-weight"]').inner_text())
        pg.locator('#wWeight').fill('60.2'); pg.locator('[data-act="add-weight"]').click(); pg.wait_for_timeout(350)
        st = state(pg)
        ok('历史体重修改后覆盖原日期并同步档案', len(st['weights']) == 2 and st['profile']['weight'] == 60.2, str(st['weights']))

        print('7c. 品牌标志「月抱微光」')
        mark_info = pg.evaluate('''() => {
          const mark = document.querySelector('.brand-mark');
          const svg = mark && mark.querySelector('.brand-glyph');
          if(!mark || !svg) return {ok:false};
          const mb = mark.getBoundingClientRect(), sb = svg.getBoundingClientRect();
          return {ok:true, ico:mark.querySelectorAll('.ico').length, paths:svg.querySelectorAll('path').length,
            moon:!!svg.querySelector('.brand-moon'), inner:!!svg.querySelector('.brand-dot,.brand-moon-small'),
            viewBox:svg.getAttribute('viewBox'), markW:Math.round(mb.width), glyphW:Math.round(sb.width),
            inset:Math.min(sb.left-mb.left, sb.top-mb.top, mb.right-sb.right, mb.bottom-sb.bottom)};
        }''')
        ok('顶栏品牌标为专属「月抱微光」图形，不占用通用 flower 图标', mark_info.get('ok') and mark_info['ico'] == 0 and mark_info['paths'] == 1 and mark_info['moon'] and mark_info['inner'] and mark_info['viewBox'] == '0 0 32 32', str(mark_info))
        ok('移动端「月抱微光」完整落在印章内并留边距', mark_info['markW'] == 38 and mark_info['glyphW'] == 26 and mark_info['inset'] >= 5, str(mark_info))
        theme_info = pg.evaluate('''() => {
          const root = document.documentElement, mark = document.querySelector('.brand-mark'), svg = mark.querySelector('.brand-glyph');
          const moon = svg.querySelector('.brand-moon:not(.brand-moon-small)'), inner = svg.querySelector('.brand-dot,.brand-moon-small');
          const keep = root.dataset.theme, out = {};
          const probe = document.createElement('i'); probe.style.color = 'var(--rose)'; mark.appendChild(probe);
          for(const t of ['blush','cream','lavender','dusk']){
            root.dataset.theme = t;
            out[t] = {color:getComputedStyle(mark).color, moon:getComputedStyle(moon).fill, inner:getComputedStyle(inner).fill, rose:getComputedStyle(probe).color};
          }
          probe.remove(); root.dataset.theme = keep;
          return out;
        }''')
        ok('四主题下月牙随强调色、微光随主题玫瑰色', all(v['moon'] == v['color'] and v['inner'] == v['rose'] and v['inner'] != v['moon'] for v in theme_info.values()) and len({v['moon'] for v in theme_info.values()}) == 4 and len({v['inner'] for v in theme_info.values()}) == 4, str(theme_info))
        pg.set_viewport_size({'width': 1280, 'height': 900}); pg.wait_for_timeout(220)
        big_mark = pg.evaluate('''() => {
          const mark = document.querySelector('.brand-mark'), svg = mark.querySelector('.brand-glyph');
          const mb = mark.getBoundingClientRect(), sb = svg.getBoundingClientRect();
          return {markW:Math.round(mb.width), glyphW:Math.round(sb.width), inset:Math.min(sb.left-mb.left, sb.top-mb.top, mb.right-sb.right, mb.bottom-sb.bottom)};
        }''')
        ok('桌面端「月抱微光」随印章放大到 29px 仍居中', big_mark['markW'] == 42 and big_mark['glyphW'] == 29 and big_mark['inset'] >= 5, str(big_mark))
        pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(200)

        print('7d. 品牌标志随周期阶段变化')
        def brand_snapshot(p):
            return p.evaluate('''() => {
              const mark = document.querySelector('.brand-mark'), svg = mark && mark.querySelector('.brand-glyph');
              if(!svg) return {ok:false};
              const moon = svg.querySelector('.brand-moon:not(.brand-moon-small)');
              const dot = svg.querySelector('.brand-dot'), sm = svg.querySelector('.brand-moon-small'), inner = dot || sm;
              const probe = document.createElement('i'); probe.style.color = 'var(--rose)'; mark.appendChild(probe);
              const rose = getComputedStyle(probe).color; probe.remove();
              return {ok:true, state:svg.getAttribute('data-state'), title:(svg.querySelector('title') || {}).textContent || '',
                r:dot ? +dot.getAttribute('r') : null, smallMoon:!!sm, innerTag:inner ? inner.tagName.toLowerCase() : '',
                moonCount:svg.querySelectorAll('.brand-moon').length, transform:sm ? sm.getAttribute('transform') : '',
                moonFill:getComputedStyle(moon).fill, innerFill:inner ? getComputedStyle(inner).fill : '', rose, color:getComputedStyle(mark).color};
            }''')
        base_state = state(pg)
        def ds_ago(n): return (date.today() - timedelta(days=n)).isoformat()
        scenarios = [
            ('menstrual', {'mode':'cycle', 'lastPeriod':ds_ago(0), 'cycleLength':28, 'periodLength':5}),
            ('follicular', {'mode':'cycle', 'lastPeriod':ds_ago(8), 'cycleLength':28, 'periodLength':5}),
            ('ovulation', {'mode':'cycle', 'lastPeriod':ds_ago(13), 'cycleLength':28, 'periodLength':5}),
            ('luteal', {'mode':'cycle', 'lastPeriod':ds_ago(19), 'cycleLength':28, 'periodLength':5}),
            ('pregnant', {'mode':'pregnant', 'lmp':ds_ago(150), 'cycleLength':28, 'periodLength':5}),
            ('postpartum', {'mode':'postpartum', 'cycleLength':28, 'periodLength':5}),
            ('postmenopause', {'mode':'cycle', 'cycleStage':'postmenopause', 'pausePredict':True, 'cycleLength':28, 'periodLength':5}),
        ]
        snaps = {}
        for key, changes in scenarios:
            changed = json.loads(json.dumps(base_state))
            changed['settings'].update(changes)
            pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", changed)
            pg.reload(); pg.wait_for_timeout(340)
            snaps[key] = brand_snapshot(pg)
        ok('经期/卵泡期/排卵期/黄体期/孕期/产后/绝经后对应七种标志状态', all(snaps[k].get('ok') and snaps[k]['state'] == k for k in snaps) and len({snaps[k]['title'] for k in snaps}) == 7, str({k:(v.get('state'), v.get('title')) for k,v in snaps.items()}))
        cr = [snaps[k]['r'] for k in ('menstrual','follicular','ovulation','luteal')]
        ok('经期一点微光、卵泡期渐亮、排卵期最圆、黄体期收回一些', cr == [1.35, 1.65, 2.15, 1.85] and not snaps['menstrual']['smallMoon'] and not snaps['ovulation']['smallMoon'], str(cr))
        ok('绝经后收为一点稳稳的微光（不显示经期/生育暗示）', snaps['postmenopause']['r'] == 1.5 and not snaps['postmenopause']['smallMoon'] and snaps['postmenopause']['innerTag'] == 'circle', str(snaps['postmenopause']))
        ok('孕期光点明显长大且保持为圆形光点', snaps['pregnant']['r'] == 2.8 and snaps['pregnant']['r'] > max(cr) and snaps['pregnant']['innerTag'] == 'circle' and not snaps['pregnant']['smallMoon'], str(snaps['pregnant']))
        ok('产后光点化作第二弯小月亮，与大月牙相拥成太极式', snaps['postpartum']['smallMoon'] and snaps['postpartum']['r'] is None and snaps['postpartum']['innerTag'] == 'path' and snaps['postpartum']['moonCount'] == 2 and 'rotate(180)' in snaps['postpartum']['transform'] and 'scale(.5)' in snaps['postpartum']['transform'], str(snaps['postpartum']))
        ok('七种状态下均保持月牙随强调色、内层微光随玫瑰色', all(v['moonFill'] == v['color'] and v['innerFill'] == v['rose'] and v['innerFill'] != v['moonFill'] for v in snaps.values()), str({k:(v['moonFill'], v['innerFill']) for k,v in snaps.items()}))
        pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", base_state)
        pg.reload(); pg.wait_for_timeout(320)
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(300)
        pg.locator('[data-act="set-mode"][data-v="pregnant"]').click(); pg.wait_for_timeout(320)
        live = brand_snapshot(pg)
        ok('在周期页切换为孕期后，顶栏标志即时变为大光点', live.get('state') == 'pregnant' and live['r'] == 2.8, str(live))

        print('8. 多宽度与妊娠/产后响应式')
        for w, h in [(320, 640), (360, 780), (390, 844), (768, 1024), (1280, 900), (1440, 900)]:
            c2, p2, e2, _, _ = new_page(browser, w, h, 1)
            p2.goto(URL); p2.wait_for_timeout(350)
            hl = hero_overlap(p2)
            ok(f'{w}px 首页 hero 文字不与右侧圆弧重叠', hl.get('hasOrbit') and hl['overlapCount'] == 0 and hl['ringW'] == hl['orbitW'] and hl['ringH'] == hl['orbitH'], str(hl))
            for r in ROUTES:
                p2.goto(URL + '#/' + r); p2.wait_for_timeout(220)
                ok(f'{w}px #/{r} 无横向溢出', no_overflow(p2))
            if w >= 880:
                ok(f'{w}px 显示桌面导航、隐藏底部导航', p2.locator('#desktopTabs').is_visible() and not p2.locator('#bottomNav').is_visible())
            else:
                ok(f'{w}px 显示底部导航、隐藏桌面导航', p2.locator('#bottomNav').is_visible() and not p2.locator('#desktopTabs').is_visible())
            ok(f'{w}px 控制台无错误', not e2, str(e2))
            if w in (320, 390):
                p2.goto(URL + '#/cycle'); p2.wait_for_timeout(250)
                p2.locator('[data-act="set-mode"][data-v="pregnant"]').click(); p2.wait_for_timeout(280)
                p2.locator('.cycle-set-btn').click(); p2.wait_for_timeout(220)
                p2.locator('#pregLmp').fill(LMP150); p2.locator('#pregLmp').dispatch_event('change'); p2.wait_for_timeout(300)
                p2.locator('.sheet-close').click(); p2.wait_for_timeout(220)
                for r in ['cycle', 'diet', 'train', 'home']:
                    p2.goto(URL + '#/' + r); p2.wait_for_timeout(220)
                    ok(f'{w}px 孕期 #/{r} 无横向溢出', no_overflow(p2))
                hp = hero_overlap(p2)
                ok(f'{w}px 孕期首页 hero 文字不与右侧圆弧重叠', hp.get('hasOrbit') and hp['overlapCount'] == 0 and hp['ringW'] == hp['orbitW'] and hp['ringH'] == hp['orbitH'], str(hp))
                p2.goto(URL + '#/cycle'); p2.wait_for_timeout(250)
                hc = hero_overlap(p2)
                ok(f'{w}px 周期页孕期 hero 文字不与右侧圆弧重叠', hc.get('hasOrbit') and hc['overlapCount'] == 0 and hc['ringW'] == hc['orbitW'] and hc['ringH'] == hc['orbitH'], str(hc))
                p2.goto(URL + '#/cycle'); p2.wait_for_timeout(220)
                p2.locator('[data-act="set-mode"][data-v="postpartum"]').click(); p2.wait_for_timeout(280)
                for r in ['cycle', 'diet', 'train']:
                    p2.goto(URL + '#/' + r); p2.wait_for_timeout(220)
                    ok(f'{w}px 产后 #/{r} 无横向溢出', no_overflow(p2))
                ok(f'{w}px 孕期/产后无控制台错误', not e2, str(e2))
            c2.close()

        print('9. v1.1：诚实周期预测、隐私遮罩、备份预览与常吃/自建食物')
        c9, p9, e9, _, _ = new_page(browser, 390, 844, 1)
        p9.goto(URL); p9.wait_for_timeout(420)
        base9 = state(p9)
        def ds_ago(n): return (date.today() - timedelta(days=n)).isoformat()
        def seed9(mut):
            st9 = json.loads(json.dumps(base9))
            st9['isSample'] = False
            st9['logs'] = {}
            st9['settings'].update({'mode':'cycle', 'cycleStage':'regular', 'pausePredict':False, 'irregular':False, 'cycleLength':28, 'periodLength':5})
            mut(st9)
            p9.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", st9)
            p9.reload(); p9.wait_for_timeout(440)

        # 9a 周期预测：满 3 个完整周期 → 个人中位数 / 3 天窗口
        def seed_formal(st9):
            starts = [96, 68, 40, 11]
            st9['logs'] = {ds_ago(n): {'flow': 2} for n in starts}
            st9['settings']['lastPeriod'] = ds_ago(11)
            st9['settings']['cycleLength'] = 40
        seed9(seed_formal)
        p9.goto(URL + '#/cycle'); p9.wait_for_timeout(460)
        fc = p9.locator('#cycleForecast')
        ok('满 3 个完整周期后切换为「个人中位数」预测', fc.get_attribute('data-pred-state') == 'formal' and fc.get_attribute('data-pred-formal') == '1' and fc.get_attribute('data-complete-cycles') == '3' and '个人中位数' in fc.inner_text(), fc.inner_text()[:160])
        ok('规律周期给出 3 天窗口，并说明中位数/标准差/不是承诺', fc.get_attribute('data-window-days') == '3' and '3 天窗口' in fc.inner_text() and '中位数' in fc.inner_text() and '标准差' in fc.inner_text() and '不是承诺日期' in fc.inner_text() and '约 16–18 天后' in fc.inner_text(), fc.inner_text()[:220])
        ok('预测不采纳手填的 40 天，而用真实记录的中位数约 28 天', '周期约 28 天' in fc.inner_text() and '40' not in fc.inner_text(), fc.inner_text()[:200])
        nc = p9.locator('#normalCycle').inner_text()
        ok('正常周期卡动态展示周期波动与来源', '周期波动' in nc and '按近 3 个完整周期的中位数估算' in nc and '中位数为 28 天' in nc and '在 24–38 天常见范围' in nc, nc[:320])
        win = fc.get_attribute('data-window').split('|')
        ok('3 天窗口起止日期与上次经期 + 28 天一致', win == [ds_ago(-16), ds_ago(-18)], str(win))

        # 排除 <15 / >90 天异常周期；预测日已过则滚到下一周期
        def seed_skip(st9):
            starts = [130, 120, 92, 64, 36]   # 10 天间隔不算完整周期，后面 3 个 28 天
            st9['logs'] = {ds_ago(n): {'flow': 2} for n in starts}
            st9['settings']['lastPeriod'] = ds_ago(36)
        seed9(seed_skip)
        p9.goto(URL + '#/cycle'); p9.wait_for_timeout(440)
        fc = p9.locator('#cycleForecast')
        ok('排除 10 天异常间隔，不计入完整周期', fc.get_attribute('data-complete-cycles') == '3' and '近 3 个完整周期' in fc.inner_text(), fc.inner_text()[:180])
        ok('预测日已过时自动滚到下一周期（约 19–21 天后）', '约 19–21 天后' in fc.inner_text() and fc.get_attribute('data-window-days') == '3', fc.inner_text()[:180])
        win = fc.get_attribute('data-window').split('|')
        ok('滚动后的窗口落在未来且为 3 天', win == [ds_ago(-19), ds_ago(-21)], str(win))

        # 不足 3 个周期 → 初步估算 + 5 天窗口
        def seed_prelim(st9):
            starts = [40, 12]
            st9['logs'] = {ds_ago(n): {'flow': 2} for n in starts}
            st9['settings']['lastPeriod'] = ds_ago(12)
            st9['settings']['cycleLength'] = 35
        seed9(seed_prelim)
        p9.goto(URL + '#/cycle'); p9.wait_for_timeout(440)
        fc = p9.locator('#cycleForecast')
        ok('不足 3 个周期时明确标为「初步估算」并说明依据手填天数', fc.get_attribute('data-pred-state') == 'preliminary' and '初步估算' in fc.inner_text() and '不到 3 个' in fc.inner_text() and '35 天做初步估算' in fc.inner_text(), fc.inner_text()[:200])
        ok('初步估算使用更宽的 5 天窗口并提示记满后改用个人中位数', fc.get_attribute('data-window-days') == '5' and '5 天窗口' in fc.inner_text() and '记满 3 个周期' in fc.inner_text(), fc.inner_text()[:200])
        p9.goto(URL + '#/home'); p9.wait_for_timeout(360)
        hb = p9.locator('.pred-badge').first.inner_text()
        ok('首页徽标同步为初步估算与日期区间', '初步估算' in hb and '–' in hb and p9.locator('.pred-badge').first.get_attribute('data-pred-state') == 'preliminary', hb)

        # 暂停预测
        seed9(seed_formal); p9.goto(URL + '#/cycle'); p9.wait_for_timeout(360)
        p9.locator('.cycle-set-btn').click(); p9.wait_for_timeout(260)
        p9.locator('#cySheetPause').evaluate("el => { el.checked = true; }")
        p9.locator('#cySheetSave').click(); p9.wait_for_timeout(400)
        fc = p9.locator('#cycleForecast')
        ok('暂停预测被保存并隐藏经期/易孕窗口', state(p9)['settings']['pausePredict'] is True and fc.get_attribute('data-pred-state') == 'paused' and '已暂停' in fc.inner_text() and '不估算下次经期，也不显示易孕窗口' in fc.inner_text(), fc.inner_text()[:160])
        ok('暂停后月历不再标出预测经期与易孕窗口', p9.locator('.cal-cell.pred').count() == 0 and p9.locator('.cal-cell.fertile').count() == 0)
        p9.goto(URL + '#/home'); p9.wait_for_timeout(340)
        ok('首页徽标提示「经期预测已暂停 · 只记录，不催促」', '经期预测已暂停' in p9.locator('.pred-badge').first.inner_text() and '不催促' in p9.locator('.pred-badge').first.inner_text())
        p9.goto(URL + '#/cycle'); p9.wait_for_timeout(340)
        p9.locator('.cycle-set-btn').click(); p9.wait_for_timeout(240)
        p9.locator('#cySheetPause').evaluate("el => { el.checked = false; }")
        p9.locator('#cySheetSave').click(); p9.wait_for_timeout(360)

        # 围绝经期
        p9.locator('.cycle-set-btn').click(); p9.wait_for_timeout(240)
        ok('周期设置提供规律/围绝经期/已绝经三阶段', p9.locator('.cy-stage-chip').count() == 3 and '围绝经期' in p9.locator('#cyStageChips').inner_text() and '已绝经' in p9.locator('#cyStageChips').inner_text())
        p9.locator('.cy-stage-chip[data-v="perimenopause"]').click(); p9.wait_for_timeout(120)
        p9.locator('#cySheetSave').click(); p9.wait_for_timeout(380)
        fc = p9.locator('#cycleForecast')
        ok('围绝经期保留预测但明确标注波动较大、仅作参考', state(p9)['settings']['cycleStage'] == 'perimenopause' and '围绝经期周期波动较大' in fc.inner_text() and p9.locator('#normalCycle .norm-me-head .badge').inner_text() == '围绝经期 · 波动较大', fc.inner_text()[:200])
        ok('围绝经期首页徽标带「仅供参考」', (lambda t: '仅供参考' in t)(p9.evaluate("() => { location.hash='#/home'; return ''; }") or (p9.wait_for_timeout(320) or p9.locator('.pred-badge').first.inner_text())))

        # 已绝经
        p9.goto(URL + '#/cycle'); p9.wait_for_timeout(320)
        p9.locator('.cycle-set-btn').click(); p9.wait_for_timeout(240)
        p9.locator('.cy-stage-chip[data-v="postmenopause"]').click(); p9.wait_for_timeout(140)
        ok('选择已绝经后自动勾选并锁定暂停预测', p9.locator('#cySheetPause').is_checked() and p9.locator('#cySheetPause').is_disabled())
        p9.locator('#cySheetSave').click(); p9.wait_for_timeout(400)
        stp = state(p9)
        mainp = p9.locator('main').inner_text()
        ok('已绝经保存为停止预测的独立阶段', stp['settings']['cycleStage'] == 'postmenopause' and stp['settings']['pausePredict'] is True and '绝经后模式' in mainp and '不预测经期' in mainp and p9.locator('#cycleForecast').count() == 0, mainp[:160])
        ok('绝经后周期页无报错无溢出', no_overflow(p9) and not e9, str(e9))
        p9.goto(URL + '#/home'); p9.wait_for_timeout(380)
        hm = p9.locator('main').inner_text()
        ok('绝经后首页换为不催促的照护首页，不显示经期预测与圆弧', '今天也好好照顾自己' in hm and p9.locator('.hero-orbit').count() == 0 and p9.locator('.pred-badge').count() == 0 and p9.locator('.brand-glyph').get_attribute('data-state') == 'postmenopause', hm[:140])
        p9.goto(URL + '#/cycle'); p9.wait_for_timeout(340)
        p9.locator('.cycle-set-btn').click(); p9.wait_for_timeout(240)
        p9.locator('.cy-stage-chip[data-v="regular"]').click(); p9.wait_for_timeout(160)
        ok('切回规律周期会自动取消暂停预测', p9.locator('#cySheetPause').is_checked() is False and p9.locator('#cySheetPause').is_disabled() is False)
        p9.locator('#cySheetSave').click(); p9.wait_for_timeout(360)
        ok('切回规律后恢复经期预测卡片', state(p9)['settings']['cycleStage'] == 'regular' and state(p9)['settings']['pausePredict'] is False and p9.locator('#cycleForecast').count() == 1)

        # 9b 隐私遮罩
        p9.goto(URL + '#/home'); p9.wait_for_timeout(360)
        ok('顶栏有「遮住屏幕」快捷按钮', p9.locator('[data-act="privacy-cover"]').count() == 1 and p9.locator('#privacyShield').is_visible() is False)
        ok('未开启遮罩时顶栏显示睁眼线条图标', p9.locator('[data-act="privacy-cover"] svg circle').count() == 1 and 'r="3.1"' in p9.locator('[data-act="privacy-cover"] svg').inner_html())
        p9.locator('[data-act="privacy-cover"]').click(); p9.wait_for_timeout(240)
        sh = p9.locator('#privacyShield')
        ok('一键遮住会覆盖全屏并显示温和提示', sh.is_visible() and '已替你遮住内容' in sh.inner_text() and '点一下继续' in sh.inner_text() and sh.evaluate("el => el.getBoundingClientRect().width === window.innerWidth && getComputedStyle(el).position === 'fixed'"), sh.inner_text())
        ok('开启遮罩时显示双手捂住眼睛的线条图标', 'rotate(38)' in sh.locator('.privacy-shield-ic svg').inner_html() and sh.locator('.privacy-shield-ic svg path').count() >= 4)
        ok('遮罩显示期间页面内容不可见（遮罩盖在最上层）', p9.evaluate("() => { const el=document.querySelector('#privacyShield'); const r=el.getBoundingClientRect(); const top=document.elementFromPoint(innerWidth/2, innerHeight/2); return top === el || el.contains(top); }"))
        p9.locator('#privacyReveal').click(); p9.wait_for_timeout(220)
        ok('点「点一下继续」后遮罩关闭回到原页面', sh.is_visible() is False and p9.evaluate("document.documentElement.classList.contains('privacy-covered')") is False)
        ok('关闭遮罩后顶栏恢复睁眼图标', p9.locator('[data-act="privacy-cover"] svg circle').count() == 1)
        p9.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'}); document.dispatchEvent(new Event('visibilitychange'));")
        p9.wait_for_timeout(200)
        ok('切到后台（visibilitychange=hidden）自动遮住内容', sh.is_visible() is True)
        p9.evaluate("window.dispatchEvent(new Event('pagehide'))"); p9.wait_for_timeout(150)
        ok('离开页面（pagehide）也触发遮罩', sh.is_visible() is True)
        p9.locator('#privacyReveal').click(); p9.wait_for_timeout(180)
        ok('揭开后仍可正常操作页面', sh.is_visible() is False and p9.locator('.hero-title').count() == 1)

        # 9c 备份：导出一致性 / 预览取消 / 损坏与未来版本拒绝 / 旧版兼容 / 过期提醒
        def seed_backup(st9):
            st9['profile']['weight'] = 63
            st9['weights'] = [{'id':'w1', 'date':ds_ago(1), 'weight':63, 'waist':74}]
            st9['customFoods'] = [{'id':'cf1', 'name':'家里杂粮饭', 'kcal':260, 'pro':8, 'fat':0, 'carb':0}]
            st9['lastBackupAt'] = None
        seed9(seed_backup)
        p9.goto(URL + '#/me'); p9.wait_for_timeout(440)
        bs = p9.locator('#backupStatus')
        ok('从未备份且已有真实数据时显示温和提醒', '还没有导出过备份' in bs.inner_text() and '导出一次 JSON' in bs.inner_text() and bs.get_attribute('data-last-backup') == '')
        with p9.expect_download() as dl9:
            p9.locator('[data-act="export"]').first.click()
        exp9 = pathlib.Path(tempfile.gettempdir()) / 'taqing_export_v11.json'
        dl9.value.save_as(str(exp9))
        dump9 = json.loads(exp9.read_text(encoding='utf-8'))
        ok('导出文件带 app / schemaVersion / appVersion / exportedAt / summary', dump9.get('app') == '她轻计划' and dump9.get('schemaVersion') == 1 and dump9.get('appVersion') == 'v1.2.0' and isinstance(dump9.get('exportedAt'), str) and isinstance(dump9.get('summary'), dict), str({k: dump9.get(k) for k in ('app','schemaVersion','appVersion')}))
        ok('导出摘要计数与当前数据一致', dump9['summary'].get('weights') == 1 and dump9['summary'].get('customFoods') == 1 and dump9['summary'].get('cycleDays') == 0, str(dump9['summary']))
        ok('导出即记录上次备份时间并更新页面状态', state(p9)['lastBackupAt'] == dump9['exportedAt'] and '上次备份：今天' in p9.locator('#backupStatus').inner_text() and '换设备或清理浏览器前' in p9.locator('#backupStatus').inner_text())
        ok('导出文件名含日期', dl9.value.suggested_filename.startswith('她轻计划-备份-'), dl9.value.suggested_filename)

        # 取消预览不改数据
        cancel_dump = json.loads(json.dumps(dump9)); cancel_dump['profile']['weight'] = 52
        p9.locator('#importFile').set_input_files(files=[{'name':'backup.json','mimeType':'application/json','buffer':json.dumps(cancel_dump).encode('utf-8')}])
        p9.wait_for_timeout(480)
        ok('导入预览展示来源版本、导出时间与 8 项摘要', p9.locator('#sheetTitle').inner_text() == '导入备份预览' and p9.locator('#importSummary .stat').count() == 8 and 'v1.2.0' in p9.locator('#sheetRoot').inner_text() and '格式 v1' in p9.locator('#sheetRoot').inner_text() and '完整替换' in p9.locator('#sheetRoot').inner_text())
        p9.locator('#sheetRoot .sheet-foot [data-act="close-sheet"]').click(); p9.wait_for_timeout(260)
        ok('预览点取消不会改动现有档案', state(p9)['profile']['weight'] == 63 and p9.locator('#sheetRoot .sheet').count() == 0)

        # 损坏 JSON
        p9.locator('#importFile').set_input_files(files=[{'name':'bad.json','mimeType':'application/json','buffer':b'{not json'}])
        p9.wait_for_timeout(420)
        ok('损坏 JSON 被拒绝并提示，原数据不变', '不是有效的 JSON' in p9.locator('#toast').inner_text() and p9.locator('#sheetRoot .sheet').count() == 0 and state(p9)['profile']['weight'] == 63, p9.locator('#toast').inner_text())
        # 未来 schemaVersion
        fut = json.loads(json.dumps(dump9)); fut['schemaVersion'] = 99
        p9.locator('#importFile').set_input_files(files=[{'name':'future.json','mimeType':'application/json','buffer':json.dumps(fut).encode('utf-8')}])
        p9.wait_for_timeout(420)
        ok('未来版本 schemaVersion 被拒绝，原数据不变', '更新版本' in p9.locator('#toast').inner_text() and state(p9)['profile']['weight'] == 63, p9.locator('#toast').inner_text())
        # 其他应用
        other = json.loads(json.dumps(dump9)); other['app'] = '别的应用'
        p9.locator('#importFile').set_input_files(files=[{'name':'other.json','mimeType':'application/json','buffer':json.dumps(other).encode('utf-8')}])
        p9.wait_for_timeout(420)
        ok('其他应用的 JSON 被拒绝', '不是「她轻计划」' in p9.locator('#toast').inner_text() and state(p9)['profile']['weight'] == 63, p9.locator('#toast').inner_text())
        # 损坏体重记录
        broken = json.loads(json.dumps(dump9)); broken['weights'] = [{'date':'not-a-date','weight':'abc'}]
        p9.locator('#importFile').set_input_files(files=[{'name':'broken.json','mimeType':'application/json','buffer':json.dumps(broken).encode('utf-8')}])
        p9.wait_for_timeout(420)
        ok('记录结构损坏的备份被拒绝并指出原因', '体重记录格式损坏' in p9.locator('#toast').inner_text() and state(p9)['profile']['weight'] == 63, p9.locator('#toast').inner_text())
        # 旧版无 schemaVersion 兼容
        legacy = json.loads(json.dumps(dump9))
        for k in ('app','schemaVersion','appVersion','exportedAt','summary','lastBackupAt','customFoods'): legacy.pop(k, None)
        legacy['settings'].pop('cycleStage', None); legacy['settings'].pop('pausePredict', None)
        legacy['profile']['weight'] = 51
        p9.locator('#importFile').set_input_files(files=[{'name':'legacy.json','mimeType':'application/json','buffer':json.dumps(legacy).encode('utf-8')}])
        p9.wait_for_timeout(480)
        prev = p9.locator('#sheetRoot').inner_text()
        ok('旧版无 schemaVersion 备份可预览并标明「旧版备份」', '旧版备份' in prev and '导出时间' in prev and p9.locator('#importSummary .stat').count() == 8, prev[:200])
        p9.locator('#importConfirm').click(); p9.wait_for_timeout(500)
        ok('确认导入旧版后恢复数据并补齐新字段', state(p9)['profile']['weight'] == 51 and state(p9)['settings'].get('cycleStage') == 'regular' and isinstance(state(p9)['customFoods'], list) and '导入成功' in p9.locator('#toast').inner_text(), str(state(p9)['settings'])[:120])

        # 超过 14 天的备份提醒
        st_old = state(p9); st_old['lastBackupAt'] = (date.today() - timedelta(days=20)).isoformat() + 'T00:00:00'
        p9.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", st_old)
        p9.reload(); p9.wait_for_timeout(440)
        bs = p9.locator('#backupStatus')
        ok('超过 14 天未备份时显示黄色温和提醒', bs.evaluate("el => el.classList.contains('warn')") and '上次备份：20 天前' in bs.inner_text() and '20 天没有新备份' in bs.inner_text(), bs.inner_text())

        # 9d 常吃与自建食物
        seed9(lambda st9: None)
        p9.goto(URL + '#/diet'); p9.wait_for_timeout(360)
        p9.locator('[data-act="diet-tab"][data-v="library"]').click(); p9.wait_for_timeout(300)
        ok('无饮食记录时不显示「常吃」空块', p9.locator('#freqFoods').count() == 0)
        p9.locator('[data-act="open-food"][data-custom="1"]').first.click(); p9.wait_for_timeout(320)
        ok('自定义食物弹层默认勾选「保存到我的食物」', p9.locator('#cfSave').is_checked())
        p9.locator('#cfName').fill('家里杂粮饭'); p9.locator('#cfKcal').fill('260'); p9.locator('#cfPro').fill('8')
        p9.locator('#cfAdd').click(); p9.wait_for_timeout(480)
        cf = state(p9)['customFoods']
        dl = state(p9)['dietLogs'].get(TODAY, [])
        ok('自定义食物可保存到「我的食物」并同时记入饮食', len(cf) == 1 and cf[0]['name'] == '家里杂粮饭' and cf[0]['kcal'] == 260 and cf[0]['pro'] == 8 and len(dl) == 1 and dl[0]['kcal'] == 260 and dl[0]['grams'] == 0, str(cf))
        p9.locator('[data-act="diet-tab"][data-v="library"]').click(); p9.wait_for_timeout(320)
        fl = p9.locator('#foodList').inner_text()
        ok('自建食物出现在食物库并带「自建 / 每份」标识', '家里杂粮饭' in fl and '自建' in fl and '每份约 260 kcal' in fl and '含自建 1' in p9.locator('main').inner_text(), fl[:160])
        fr = p9.locator('#freqFoods').inner_text()
        ok('食物库顶部「常吃」按记录次数显示刚吃过的食物', '常吃' in fr and '家里杂粮饭' in fr and '×1' in fr, fr)
        p9.locator('#freqFoods .freq-chip').first.click(); p9.wait_for_timeout(320)
        ok('点「常吃」直接进入份量弹层（自建按份计）', '填写份数' in p9.locator('#sheetTitle').inner_text() and p9.locator('#faGram').input_value() == '1' and '1 份' in p9.locator('#faPreview').inner_text() and '260' in p9.locator('#faPreview').inner_text(), p9.locator('#faPreview').inner_text())
        p9.locator('[data-f="2"]').click(); p9.wait_for_timeout(120)
        ok('自建食物选 2 份时热量按份数翻倍', '2 份' in p9.locator('#faPreview').inner_text() and '520' in p9.locator('#faPreview').inner_text(), p9.locator('#faPreview').inner_text())
        p9.locator('#faConfirm').click(); p9.wait_for_timeout(420)
        dl = state(p9)['dietLogs'].get(TODAY, [])
        ok('常吃复记成功且不重复新增自建食物', len(dl) == 2 and dl[-1]['name'] == '家里杂粮饭' and dl[-1]['kcal'] == 520 and dl[-1]['grams'] == 0 and len(state(p9)['customFoods']) == 1, str(dl[-1]))
        p9.locator('[data-act="diet-tab"][data-v="library"]').click(); p9.wait_for_timeout(300)
        ok('再记一次后「常吃」次数更新为 ×2', '×2' in p9.locator('#freqFoods').inner_text(), p9.locator('#freqFoods').inner_text())
        p9.locator('#foodSearch').fill('杂粮'); p9.wait_for_timeout(320)
        ok('食物库搜索可找到自建食物', '家里杂粮饭' in p9.locator('#foodList').inner_text())
        p9.locator('[data-act="open-food"][data-custom="1"]').first.click(); p9.wait_for_timeout(300)
        p9.locator('#cfName').fill('水果店拿铁'); p9.locator('#cfKcal').fill('180'); p9.locator('#cfPro').fill('4')
        p9.locator('#cfSave').evaluate("el => { el.checked = false; el.dispatchEvent(new Event('change', {bubbles:true})); }")
        p9.locator('#cfAdd').click(); p9.wait_for_timeout(420)
        ok('取消「保存到我的食物」时只记这一笔、不污染食物库', len(state(p9)['customFoods']) == 1 and state(p9)['dietLogs'].get(TODAY, [])[-1]['name'] == '水果店拿铁' and state(p9)['dietLogs'].get(TODAY, [])[-1]['kcal'] == 180)

        # 9e 缺数据不等于没做的文案 & 训练示例角标
        def seed_empty(st9):
            st9['logs'] = {}; st9['checkins'] = {}; st9['water'] = {}; st9['dietLogs'] = {}; st9['care'] = {}; st9['trainLogs'] = []; st9['weights'] = []; st9['customFoods'] = []
        seed9(seed_empty)
        p9.goto(URL + '#/diet'); p9.wait_for_timeout(360)
        p9.locator('[data-act="diet-tab"][data-v="log"]').click(); p9.wait_for_timeout(320)
        dt = p9.locator('main').inner_text()
        ok('饮食页空状态不责怪：明确写「没有记录不代表没吃或没做好」', '暂无饮食记录' in dt and '没有记录不代表没吃或没做好' in dt, dt[:200])
        st9 = state(p9); st9['dietLogs'][TODAY] = [{'id':'d1','meal':'早餐','name':'无糖酸奶','grams':150,'kcal':90,'pro':5,'fat':5,'carb':7}]
        p9.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", st9)
        p9.reload(); p9.wait_for_timeout(420)
        if not p9.locator('[data-act="diet-tab"][data-v="log"].on').count(): p9.locator('[data-act="diet-tab"][data-v="log"]').click()
        p9.wait_for_timeout(340)
        dt = p9.locator('main').inner_text()
        ok('单餐空状态用「暂无记录，不代表没吃」替代「还没记录」', '这一餐暂无记录，不代表没吃' in dt and '还没记录' not in dt, dt[-500:])
        p9.goto(URL + '#/train'); p9.wait_for_timeout(340)
        tt = p9.locator('main').inner_text()
        ok('训练页空状态写「不代表没动过」并标注示例安排非训练处方', '不代表没动过' in tt and '示例安排 · 非训练处方' in tt and '还没有训练记录' not in tt, tt[:180])
        p9.goto(URL + '#/me'); p9.wait_for_timeout(360)
        mt = p9.locator('main').inner_text()
        ok('体重空状态写「不称也没关系」而非催记录', '不称也没关系' in mt and '还没有体重记录' not in mt, mt[:180])

        ok('v1.1 新增流程无 console / pageerror', not e9, str(e9))
        c9.close()

        print('10. v1.2：体重真实时间轴趋势、近 7 天饮食回顾与性能相关断言')
        c10, p10, e10, _, _ = new_page(browser, 390, 844, 1)
        p10.goto(URL); p10.wait_for_timeout(420)
        base10 = state(p10)
        def d10(n): return (date.today() - timedelta(days=n)).isoformat()
        def seed10(mut):
            st10 = json.loads(json.dumps(base10))
            st10['isSample'] = False
            st10['logs'] = {}; st10['checkins'] = {}; st10['water'] = {}; st10['dietLogs'] = {}; st10['care'] = {}; st10['trainLogs'] = []; st10['weights'] = []; st10['customFoods'] = []
            st10['settings'].update({'mode':'cycle', 'cycleStage':'regular', 'pausePredict':True, 'irregular':False, 'cycleLength':28, 'periodLength':5})
            st10['profile'].update({'goal':'keep', 'activity':1.375, 'weight':58, 'height':162, 'age':28})
            mut(st10)
            p10.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", st10)
            p10.reload(); p10.wait_for_timeout(460)

        # 10a 体重趋势：真实日期轴 / 范围切换 / 腰围切换 / 4 周温和总结
        def seed_weights(st10):
            st10['weights'] = [
                {'id':'w1','date':d10(120),'weight':66.0,'waist':80.0},
                {'id':'w2','date':d10(60),'weight':65.5,'waist':79.0},
                {'id':'w3','date':d10(40),'weight':65.0,'waist':78.5},
                {'id':'w4','date':d10(20),'weight':64.2,'waist':76.0},
                {'id':'w5','date':d10(16),'weight':63.9,'waist':75.5},
                {'id':'w6','date':d10(10),'weight':63.5,'waist':75.0},
                {'id':'w7','date':d10(5),'weight':63.2,'waist':74.5},
                {'id':'w8','date':d10(1),'weight':63.0,'waist':74.0},
                {'id':'w9','date':d10(0),'weight':62.8,'waist':None},
            ]
        seed10(seed_weights)
        p10.goto(URL + '#/me'); p10.wait_for_timeout(460)
        line = p10.locator('.chart-wrap svg .chart-line')
        ok('体重趋势图默认近 30 天且能画出折线', p10.locator('.chart-wrap svg').count() == 1 and line.count() == 1 and '近 30 天共 6 条记录' in p10.locator('.chart-wrap svg').get_attribute('aria-label'), p10.locator('.chart-wrap svg').get_attribute('aria-label') if p10.locator('.chart-wrap svg').count() else 'no svg')
        pts = [tuple(map(float, q.split(','))) for q in line.get_attribute('points').split()]
        ok('体重折线点数等于近 30 天有效记录数（6 条）', len(pts) == 6, str(pts))
        gap_first = pts[1][0] - pts[0][0]
        gap_last = pts[-1][0] - pts[-2][0]
        ok('横轴按真实日期分布而非等距（首段 4 天间隔约为末段 1 天的 4 倍）', gap_first > 0 and gap_last > 0 and abs(gap_first / gap_last - 4.0) < 0.35, f'{gap_first:.1f}/{gap_last:.1f}')
        ok('体重图带 7 天时间窗平均折线且标注单日波动说明', p10.locator('.chart-wrap svg .chart-avg').count() == 1 and '7 天时间窗平均' in p10.locator('.chart-legend').inner_text() and '单日波动 1–3 kg 正常' in p10.locator('.chart-legend').inner_text())
        sum_txt = p10.locator('#weightTrendSummary').inner_text()
        ok('近 4 周趋势只陈述事实并提示波动来源', '近 4 周平均下降约' in sum_txt and '不是承诺速度' in sum_txt, sum_txt)
        # 切到近 90 天：排除 120 天前那条 → 8 条
        p10.locator('[data-act="weight-range"][data-v="90"]').click(); p10.wait_for_timeout(320)
        pts90 = [tuple(map(float, q.split(','))) for q in p10.locator('.chart-wrap svg .chart-line').get_attribute('points').split()]
        ok('切「近 90 天」后排除 120 天前记录（8 条）且选中态保持', len(pts90) == 8 and p10.locator('[data-act="weight-range"][data-v="90"]').evaluate("el => el.classList.contains('on')") and p10.locator('[data-act="weight-range"][data-v="90"]').get_attribute('aria-pressed') == 'true', str(len(pts90)))
        # 切「全部」：9 条
        p10.locator('[data-act="weight-range"][data-v="all"]').click(); p10.wait_for_timeout(320)
        alabel = p10.locator('.chart-wrap svg').get_attribute('aria-label')
        pts_all = [tuple(map(float, q.split(','))) for q in p10.locator('.chart-wrap svg .chart-line').get_attribute('points').split()]
        ok('切「全部」显示全部 9 条并更新说明', len(pts_all) == 9 and '全部记录共 9 条记录' in alabel, alabel)
        # 切腰围：9 条里 1 条无腰围 → 8 条
        p10.locator('[data-act="weight-metric"][data-v="waist"]').click(); p10.wait_for_timeout(340)
        wlabel = p10.locator('.chart-wrap svg').get_attribute('aria-label')
        pts_w = [tuple(map(float, q.split(','))) for q in p10.locator('.chart-wrap svg .chart-line').get_attribute('points').split()]
        legend_w = p10.locator('.chart-legend').inner_text()
        wtxt = p10.locator('#weightTrendSummary').inner_text()
        ok('腰围模式只统计有腰围的 8 条并提示缺失不补 0', len(pts_w) == 8 and '腰围趋势图' in wlabel and '只统计有腰围记录的天' in legend_w and '缺记录不补 0' in legend_w, f'{len(pts_w)} / {wlabel}')
        ok('腰围模式 4 周总结用 cm 并解释测量波动', 'cm' in wtxt and ('平均下降约' in wtxt or '平均上升约' in wtxt) and '测量时间' in wtxt, wtxt)
        # 刷新后保持选择（ui 持久化吗？若不持久化则为默认；只断言返回体重模式时图正常）
        p10.locator('[data-act="weight-metric"][data-v="weight"]').click(); p10.wait_for_timeout(300)
        ok('切回体重模式恢复 9 条', len([tuple(map(float, q.split(','))) for q in p10.locator('.chart-wrap svg .chart-line').get_attribute('points').split()]) == 9 and p10.locator('#weightTrendSummary').inner_text().endswith('不是承诺速度。'))

        # 记录很少时：近 4 周总结不下结论
        def seed_few(st10):
            st10['weights'] = [
                {'id':'w1','date':d10(120),'weight':66.0,'waist':80.0},
                {'id':'w2','date':d10(1),'weight':63.0,'waist':74.0},
            ]
        seed10(seed_few)
        p10.goto(URL + '#/me'); p10.wait_for_timeout(440)
        few_txt = p10.locator('#weightTrendSummary').inner_text()
        ok('近 4 周记录不足时总结明确「记录还少，先不下结论」', '记录还少，先不下结论' in few_txt and '看 2–4 周整体趋势更有意义' in few_txt, few_txt)
        ok('近 30 天只有 1 条时提示切范围而不画假曲线', '近 30 天只记录了 1 次：63 kg' in p10.locator('main').inner_text() and p10.locator('.chart-wrap svg').count() == 0)
        p10.locator('[data-act="weight-range"][data-v="all"]').click(); p10.wait_for_timeout(300)
        ok('切「全部」后 2 条记录可画 2 点折线', len([tuple(map(float, q.split(','))) for q in p10.locator('.chart-wrap svg .chart-line').get_attribute('points').split()]) == 2)
        # 单条记录 / 无记录温和空态
        def seed_one(st10):
            st10['weights'] = [{'id':'w1','date':d10(2),'weight':63.0,'waist':None}]
        seed10(seed_one)
        p10.goto(URL + '#/me'); p10.wait_for_timeout(440)
        one_txt = p10.locator('.chart-wrap').locator('xpath=..').inner_text() if p10.locator('.chart-wrap').count() else p10.locator('main').inner_text()
        ok('只有 1 条体重记录时给温和空态而不画假曲线', '只记录了 1 次：63 kg' in p10.locator('main').inner_text() and p10.locator('.chart-wrap svg').count() == 0 and '再记几次就能看到趋势曲线' in p10.locator('main').inner_text(), one_txt[:160])
        p10.locator('[data-act="weight-metric"][data-v="waist"]').click(); p10.wait_for_timeout(300)
        ok('无腰围记录时腰围模式给不催促空态', '暂无腰围记录（不称也没关系）' in p10.locator('main').inner_text() and '不必天天量' in p10.locator('main').inner_text())

        # 10b 饮食近 7 天回顾
        def mk_food(fid, kcal, pro):
            return {'id':fid,'meal':'早餐','name':'测试餐','grams':0,'kcal':kcal,'pro':pro,'fat':0,'carb':0}
        def seed_diet(st10):
            st10['dietLogs'] = {
                d10(0): [mk_food('a1', 1500, 50), mk_food('a2', 300, 10)],
                d10(1): [mk_food('b1', 1500, 45), mk_food('b2', 200, 10)],
                d10(3): [mk_food('c1', 1600, 50)],
                d10(5): [mk_food('d1', 1800, 80)],
            }
        seed10(seed_diet)
        p10.goto(URL + '#/diet'); p10.wait_for_timeout(380)
        p10.locator('[data-act="diet-tab"][data-v="log"]').click(); p10.wait_for_timeout(360)
        card = p10.locator('#dietTrendCard')
        ok('饮食记录页出现折叠的「近 7 天饮食回顾」默认收起', card.count() == 1 and card.evaluate("el => el.tagName === 'DETAILS' && !el.open") and '近 7 天饮食回顾' in card.locator('summary').inner_text() and '已记 4 天' in card.locator('summary').inner_text() and '日均 1725 kcal' in card.locator('summary').inner_text() and '截至今天' in card.locator('summary').inner_text(), card.locator('summary').inner_text() if card.count() else 'no card')
        card.locator('summary').click(); p10.wait_for_timeout(220)
        ok('点击 summary 展开近 7 天回顾', card.evaluate("el => el.open") and card.locator('.trend-body').is_visible())
        ok('柱状图只画有记录的 4 天，缺记录 3 天留空不画 0 柱', card.locator('.trend-bar').count() == 4 and card.locator('.trend-missing-dot').count() == 3 and card.locator('.trend-xlabel').count() == 7 and card.locator('.trend-xlabel.is-missing').count() == 3, f"bars={card.locator('.trend-bar').count()} missing={card.locator('.trend-missing-dot').count()} labels={card.locator('.trend-xlabel').count()}")
        ok('图例和目标区间带写明缺记录不按 0 计', card.locator('.trend-band').count() == 1 and card.locator('.trend-target-line').count() == 1 and '不按 0 计' in card.locator('.chart-legend').inner_text() and '目标 ±10%' in card.locator('.chart-legend').inner_text(), card.locator('.chart-legend').inner_text())
        stats_txt = card.locator('#dietTrendStats').inner_text()
        ok('统计只按有记录日均：4/7 天、1725 kcal、蛋白 61.3 g', '4 / 7 天' in stats_txt and '1725 kcal' in stats_txt and '61.3 g' in stats_txt and '缺记录不按 0 计' in stats_txt, stats_txt.replace('\n', ' | '))
        sum_d = card.locator('#dietTrendSummary').inner_text()
        ok('有记录日均在目标附近时用中性词陈述，不用超标/达标审判', '近 7 天有记录的日均约 1725 kcal' in sum_d and '目标附近' in sum_d and '超标' not in sum_d and '失败' not in sum_d, sum_d)
        prot_txt = card.locator('#dietTrendProtein').inner_text()
        ok('蛋白概况按「≥目标 90% 的天数」统计并配 7 个点', '1 / 4 天' in prot_txt and card.locator('.pd').count() == 7 and card.locator('.pd.hit').count() == 1 and card.locator('.pd.miss').count() == 3 and card.locator('.pd.none').count() == 3, prot_txt.replace('\n', ' | '))
        note_txt = card.locator('.trend-note').inner_text()
        ok('趋势说明写明只统计有记录日、缺记录不代表没吃、仅生活参考', '只统计有记录的日期' in note_txt and '缺记录不代表没吃' in note_txt and '不是医疗建议' in note_txt and '不按 0 kcal' in note_txt, note_txt)
        # 切到昨天补记：以昨天为期末，今天不纳入
        p10.locator('[data-act="set-diet-date"][data-v="' + d10(1) + '"]').click(); p10.wait_for_timeout(360)
        card_y = p10.locator('#dietTrendCard')
        ok('切到昨天补记时回顾锚点跟随记录日期（排除今天）', '已记 3 天' in card_y.locator('summary').inner_text() and '截至' in card_y.locator('summary').inner_text() and '截至今天' not in card_y.locator('summary').inner_text() and '日均 1700 kcal' in card_y.locator('summary').inner_text(), card_y.locator('summary').inner_text())
        if not card_y.evaluate("el => el.open"):
            card_y.locator('summary').click(); p10.wait_for_timeout(200)
        ok('补记日期下只画该窗口内的 3 天并注明以该日期为期末', card_y.locator('.trend-bar').count() == 3 and card_y.locator('.trend-missing-dot').count() == 4 and '为期末往前 7 天' in card_y.locator('.trend-note').inner_text(), f"bars={card_y.locator('.trend-bar').count()} / {card_y.locator('.trend-note').inner_text()[:40]}")
        ok('v1.2 饮食回顾展开后无横向溢出', no_overflow(p10))

        # 10c 高/低与缺记录状态文案
        def seed_high(st10):
            st10['dietLogs'] = {d10(n): [mk_food('h'+str(n), 3600, 60)] for n in (0, 1, 3)}
        seed10(seed_high)
        p10.goto(URL + '#/diet'); p10.wait_for_timeout(360)
        if not p10.locator('[data-act="diet-tab"][data-v="log"].on').count(): p10.locator('[data-act="diet-tab"][data-v="log"]').click()
        p10.wait_for_timeout(320)
        p10.locator('#dietTrendCard summary').click(); p10.wait_for_timeout(200)
        ht = p10.locator('#dietTrendSummary').inner_text()
        ok('日均高于目标区间时写「略高于」不写超标，并安慰不用责怪', '略高于目标区间' in ht and '不用责怪自己' in ht and '超标' not in ht, ht)
        def seed_low(st10):
            st10['dietLogs'] = {d10(n): [mk_food('l'+str(n), 500, 10)] for n in (0, 1, 3)}
        seed10(seed_low)
        p10.goto(URL + '#/diet'); p10.wait_for_timeout(360)
        if not p10.locator('[data-act="diet-tab"][data-v="log"].on').count(): p10.locator('[data-act="diet-tab"][data-v="log"]').click()
        p10.wait_for_timeout(320)
        p10.locator('#dietTrendCard summary').click(); p10.wait_for_timeout(200)
        lt = p10.locator('#dietTrendSummary').inner_text()
        ok('日均低于目标区间时写「略低于」并提醒别吃太少', '略低于目标区间' in lt and '如果只是漏记不用担心' in lt and '补足能量' in lt, lt)
        def seed_no_diet(st10):
            st10['dietLogs'] = {}
        seed10(seed_no_diet)
        p10.goto(URL + '#/diet'); p10.wait_for_timeout(360)
        p10.locator('[data-act="diet-tab"][data-v="log"]').click(); p10.wait_for_timeout(320)
        card_e = p10.locator('#dietTrendCard')
        ok('无饮食记录时折叠卡写「不催，想起再补」且不画空柱状图', '暂无记录 · 不催，想起再补' in card_e.locator('summary').inner_text() and '截至今天' in card_e.locator('summary').inner_text())
        card_e.locator('summary').click(); p10.wait_for_timeout(180)
        ok('展开后温柔空态、无图表且不出现 0 kcal 统计', '近 7 天暂无饮食记录' in card_e.inner_text() and '没有记录不代表没吃' in card_e.inner_text() and card_e.locator('.trend-body svg').count() == 0 and card_e.locator('#dietTrendStats').count() == 0 and '0 kcal' not in card_e.inner_text(), card_e.locator('.trend-body').inner_text().replace('\n', ' | '))
        ok('v1.2 饮食/体重流程无 console / pageerror', not e10, str(e10))
        c10.close()

        ok('全流程无 console / pageerror', not errs, str(errs))
        browser.close()
    print(f'\n全部通过：{len(passed)} 项检查')

if __name__ == '__main__':
    main()
