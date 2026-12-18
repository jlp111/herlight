#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""重新生成 docs/screenshots/ 下用于 README 的界面截图。"""
import pathlib, json, tempfile
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'index.html').as_uri()
OUT = ROOT / 'docs' / 'screenshots'
OUT.mkdir(parents=True, exist_ok=True)

def page_for(browser, w, h, dpr):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, reduced_motion='reduce')
    pg = ctx.new_page()
    pg.goto(URL); pg.wait_for_timeout(500)
    return ctx, pg

def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/local/bin/chromium', args=['--no-sandbox', '--allow-file-access-from-files'])
        # 移动端 390×844 @2x
        shots = [('home', 'mobile-home'), ('cycle', 'mobile-cycle'), ('diet', 'mobile-diet'),
                 ('train', 'mobile-train'), ('care', 'mobile-care'), ('me', 'mobile-me')]
        for route, name in shots:
            ctx, pg = page_for(b, 390, 844, 2)
            pg.goto(URL + '#/' + route); pg.wait_for_timeout(450)
            if route == 'care':
                pg.locator('[data-act="care-toggle"]').first.click(); pg.wait_for_timeout(250)
            pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(150)
            pg.screenshot(path=str(OUT / f'{name}.png'))
            ctx.close()
        # 周期设置弹层
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(450)
        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(380)
        pg.screenshot(path=str(OUT / 'mobile-cycle-settings.png'))
        ctx.close()
        # 正常周期参考卡（周期页向下滚动到该卡片）
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(450)
        pg.evaluate("() => { const el = document.querySelector('#normalCycle'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 74); }")
        pg.wait_for_timeout(350)
        pg.screenshot(path=str(OUT / 'mobile-normal-cycle.png'))
        ctx.close()
        # 计时器关闭后保留进度：未完成训练卡 + 续练弹层
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/train'); pg.wait_for_timeout(350)
        pg.locator('[data-act="start-workout"][data-type="A"]').first.click(); pg.wait_for_timeout(2400)
        pg.locator('.sheet-close').click(); pg.wait_for_timeout(2900)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(200)
        pg.screenshot(path=str(OUT / 'mobile-train-resume.png'))
        pg.clock.install()
        pg.locator('.resume-row [data-act="start-workout"]').first.click(); pg.wait_for_timeout(250)
        pg.clock.run_for(61000); pg.wait_for_timeout(120)
        pg.locator('[data-act="timer-skip"]').click(); pg.wait_for_timeout(120)
        pg.mouse.move(5, 5); pg.clock.run_for(61000); pg.wait_for_timeout(160)
        pg.screenshot(path=str(OUT / 'mobile-timer-resume.png'))
        ctx.close()
        # 经期疲惫关怀：训练页轻声提醒 + 开始训练前的温柔确认
        ctx, pg = page_for(b, 390, 844, 2)
        pg.locator('[data-act="period-start"]').first.click(); pg.wait_for_timeout(2600)
        pg.locator('[data-act="set-energy"][data-v="1"]').click(); pg.wait_for_timeout(180)
        pg.locator('[data-act="set-mood"][data-v="疲惫"]').click(); pg.wait_for_timeout(180)
        pg.goto(URL + '#/train'); pg.wait_for_timeout(500)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(250)
        pg.screenshot(path=str(OUT / 'mobile-period-care.png'))
        pg.locator('[data-act="start-workout"][data-type="A"]').first.click(); pg.wait_for_timeout(450)
        pg.screenshot(path=str(OUT / 'mobile-period-care-sheet.png'))
        ctx.close()
        # 食物库
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(350)
        pg.locator('[data-act="diet-tab"][data-v="library"]').click(); pg.wait_for_timeout(400)
        pg.screenshot(path=str(OUT / 'mobile-food-library.png'))
        ctx.close()
        # 添加食物抽屉
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(350)
        pg.locator('[data-act="diet-tab"][data-v="log"]').click(); pg.wait_for_timeout(300)
        pg.locator('[data-act="open-food"]').first.click(); pg.wait_for_timeout(450)
        pg.screenshot(path=str(OUT / 'mobile-food-sheet.png'))
        ctx.close()
        # 历史日期补记：饮食记录切到昨天并记一笔
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(350)
        pg.locator('[data-act="diet-tab"][data-v="log"]').click(); pg.wait_for_timeout(300)
        yd = (date.today() - timedelta(days=1)).isoformat()
        pg.locator(f'[data-act="set-diet-date"][data-v="{yd}"]').click(); pg.wait_for_timeout(320)
        pg.locator('[data-act="open-food"]').first.click(); pg.wait_for_timeout(350)
        pg.locator('#foodSheetContent [data-meal="午餐"]').click()
        pg.locator('#fsSearch').fill('jxr'); pg.wait_for_timeout(300)
        pg.locator('#foodSheetContent .food-row').first.click(); pg.wait_for_timeout(250)
        pg.locator('#faConfirm').click(); pg.wait_for_timeout(2500)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(200)
        pg.screenshot(path=str(OUT / 'mobile-diet-backfill.png'))
        ctx.close()
        # 训练补记弹层
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/train'); pg.wait_for_timeout(350)
        pg.locator('[data-act="open-train-log"]').first.click(); pg.wait_for_timeout(420)
        pg.screenshot(path=str(OUT / 'mobile-train-backfill.png'))
        ctx.close()
        # 孕期模式
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(350)
        pg.locator('[data-act="set-mode"][data-v="pregnant"]').click(); pg.wait_for_timeout(300)
        lmp = (date.today() - timedelta(days=150)).isoformat()
        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(260)
        pg.locator('#pregLmp').fill(lmp); pg.locator('#pregLmp').dispatch_event('change'); pg.wait_for_timeout(500)
        pg.locator('.sheet-close').click(); pg.wait_for_timeout(300)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(2500)
        pg.screenshot(path=str(OUT / 'mobile-pregnancy.png'))
        ctx.close()
        # 足月 / 超预产期：产后阶段提示入口
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(350)
        pg.locator('[data-act="set-mode"][data-v="pregnant"]').click(); pg.wait_for_timeout(300)
        lmp_full = (date.today() - timedelta(days=290)).isoformat()
        pg.locator('.cycle-set-btn').click(); pg.wait_for_timeout(260)
        pg.locator('#pregLmp').fill(lmp_full); pg.locator('#pregLmp').dispatch_event('change'); pg.wait_for_timeout(500)
        pg.locator('.sheet-close').click(); pg.wait_for_timeout(300)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(2500)
        pg.screenshot(path=str(OUT / 'mobile-pregnancy-bridge-cycle.png'))
        pg.goto(URL + '#/home'); pg.wait_for_timeout(500)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(2500)
        pg.screenshot(path=str(OUT / 'mobile-pregnancy-bridge-home.png'))
        ctx.close()
        # 产后哺乳：首页与周期页的温柔鼓励 hero
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(350)
        pg.locator('[data-act="set-mode"][data-v="postpartum"]').click(); pg.wait_for_timeout(450)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(2500)
        pg.screenshot(path=str(OUT / 'mobile-postpartum-cycle.png'))
        pg.goto(URL + '#/home'); pg.wait_for_timeout(500)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(2500)
        pg.screenshot(path=str(OUT / 'mobile-postpartum.png'))
        ctx.close()
        # v1.1：满 3 个周期的个人中位数预测（3 天窗口）
        ctx, pg = page_for(b, 390, 844, 2)
        base = pg.evaluate("JSON.parse(localStorage.getItem('taqing.plan.v1'))")
        def ago(n): return (date.today() - timedelta(days=n)).isoformat()
        base['isSample'] = False
        base['logs'] = {ago(n): {'flow': 2} for n in (96, 68, 40, 11)}
        base['settings'].update({'mode': 'cycle', 'cycleStage': 'regular', 'pausePredict': False, 'cycleLength': 40, 'periodLength': 5, 'lastPeriod': ago(11)})
        pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", base)
        pg.reload(); pg.wait_for_timeout(400)
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(450)
        pg.evaluate("() => { const el = document.querySelector('#cycleForecast'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 140); }")
        pg.wait_for_timeout(320)
        pg.screenshot(path=str(OUT / 'mobile-cycle-forecast.png'))
        ctx.close()

        # v1.1：导入前校验与摘要预览
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/me'); pg.wait_for_timeout(400)
        st = pg.evaluate("JSON.parse(localStorage.getItem('taqing.plan.v1'))")
        st['isSample'] = False
        st['weights'] = [{'id': 'w1', 'date': ago(1), 'weight': 60.5, 'waist': 75}]
        st['customFoods'] = [{'id': 'cf1', 'name': '家里杂粮饭', 'kcal': 260, 'pro': 8, 'fat': 0, 'carb': 0}]
        pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", st)
        pg.reload(); pg.wait_for_timeout(420)
        with pg.expect_download() as dl:
            pg.locator('[data-act="export"]').first.click()
        bk = pathlib.Path(tempfile.gettempdir()) / 'herlight_preview_backup.json'
        dl.value.save_as(str(bk))
        pg.wait_for_timeout(2800)
        pg.locator('#importFile').set_input_files(str(bk)); pg.wait_for_timeout(520)
        pg.screenshot(path=str(OUT / 'mobile-import-preview.png'))
        ctx.close()

        # v1.1：备份状态提示（超过 14 天未备份的温和提醒）
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/me'); pg.wait_for_timeout(380)
        stb = pg.evaluate("JSON.parse(localStorage.getItem('taqing.plan.v1'))")
        stb['isSample'] = False
        stb['weights'] = [{'id': 'w1', 'date': ago(1), 'weight': 60.5, 'waist': 75}]
        stb['lastBackupAt'] = ago(20) + 'T08:00:00.000Z'
        pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", stb)
        pg.reload(); pg.wait_for_timeout(440)
        pg.evaluate("() => { const el = document.querySelector('#backupStatus'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 260); }")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(OUT / 'mobile-backup-status.png'))
        ctx.close()

        # v1.1：隐私遮罩
        ctx, pg = page_for(b, 390, 844, 2)
        pg.locator('[data-act="privacy-cover"]').click(); pg.wait_for_timeout(300)
        pg.screenshot(path=str(OUT / 'mobile-privacy-shield.png'))
        ctx.close()

        # v1.1：绝经后模式（首页 + 周期页）
        ctx, pg = page_for(b, 390, 844, 2)
        st = pg.evaluate("JSON.parse(localStorage.getItem('taqing.plan.v1'))")
        st['isSample'] = False
        st['settings'].update({'mode': 'cycle', 'cycleStage': 'postmenopause', 'pausePredict': True, 'lastPeriod': ago(10), 'cycleLength': 28, 'periodLength': 5})
        pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", st)
        pg.reload(); pg.wait_for_timeout(460)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(200)
        pg.screenshot(path=str(OUT / 'mobile-postmenopause.png'))
        pg.goto(URL + '#/cycle'); pg.wait_for_timeout(450)
        pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(200)
        pg.screenshot(path=str(OUT / 'mobile-postmenopause-cycle.png'))
        ctx.close()

        # v1.1：常吃与自建食物
        ctx, pg = page_for(b, 390, 844, 2)
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(350)
        st = pg.evaluate("JSON.parse(localStorage.getItem('taqing.plan.v1'))")
        st['isSample'] = False
        st['customFoods'] = [{'id': 'cf1', 'name': '家里杂粮饭', 'kcal': 260, 'pro': 8, 'fat': 0, 'carb': 0}]
        today = date.today().isoformat()
        st['dietLogs'] = {today: [
            {'id': 'd1', 'meal': '早餐', 'name': '家里杂粮饭', 'grams': 0, 'kcal': 260, 'pro': 8, 'fat': 0, 'carb': 0, 't': 1},
            {'id': 'd2', 'meal': '晚餐', 'name': '家里杂粮饭', 'grams': 0, 'kcal': 260, 'pro': 8, 'fat': 0, 'carb': 0, 't': 2}
        ]}
        pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", st)
        pg.reload(); pg.wait_for_timeout(400)
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(350)
        pg.locator('[data-act="diet-tab"][data-v="library"]').click(); pg.wait_for_timeout(360)
        pg.locator('#foodSearch').fill('杂粮'); pg.wait_for_timeout(320)
        pg.evaluate('window.scrollTo(0, 300)'); pg.wait_for_timeout(240)
        pg.screenshot(path=str(OUT / 'mobile-food-custom.png'))
        ctx.close()

        # v1.2：体重趋势（真实日期轴 / 30 天 / 7 天移动平均 / 腰围切换）
        def make_trend_state(pg):
            st = pg.evaluate("JSON.parse(localStorage.getItem('taqing.plan.v1'))")
            st['isSample'] = False
            st['settings'].update({'mode': 'cycle', 'cycleStage': 'regular', 'pausePredict': True, 'cycleLength': 28, 'periodLength': 5, 'lastPeriod': ago(3)})
            st['profile'].update({'goal': 'keep', 'activity': 1.375, 'weight': 62.8, 'waist': 74})
            st['weights'] = [
                {'id': 'w1', 'date': ago(120), 'weight': 66.0, 'waist': 80.0},
                {'id': 'w2', 'date': ago(60), 'weight': 65.5, 'waist': 79.0},
                {'id': 'w3', 'date': ago(40), 'weight': 65.0, 'waist': 78.5},
                {'id': 'w4', 'date': ago(20), 'weight': 64.2, 'waist': 76.0},
                {'id': 'w5', 'date': ago(16), 'weight': 63.9, 'waist': 75.5},
                {'id': 'w6', 'date': ago(10), 'weight': 63.5, 'waist': 75.0},
                {'id': 'w7', 'date': ago(5), 'weight': 63.2, 'waist': 74.5},
                {'id': 'w8', 'date': ago(1), 'weight': 63.0, 'waist': 74.0},
                {'id': 'w9', 'date': ago(0), 'weight': 62.8, 'waist': None},
            ]
            def f(fid, kcal, pro):
                return {'id': fid, 'meal': '早餐', 'name': '测试餐', 'grams': 0, 'kcal': kcal, 'pro': pro, 'fat': 0, 'carb': 0}
            st['dietLogs'] = {
                ago(0): [f('a1', 1500, 50), f('a2', 300, 10)],
                ago(1): [f('b1', 1500, 45), f('b2', 200, 10)],
                ago(3): [f('c1', 1600, 50)],
                ago(5): [f('d1', 1800, 90)],
            }
            return st
        ctx, pg = page_for(b, 390, 844, 2)
        stv12 = make_trend_state(pg)
        pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", stv12)
        pg.reload(); pg.wait_for_timeout(460)
        pg.goto(URL + '#/me'); pg.wait_for_timeout(500)
        pg.evaluate("() => { const el = document.querySelector('.card:has(.chart-wrap)'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 74); }")
        pg.wait_for_timeout(340)
        pg.screenshot(path=str(OUT / 'mobile-weight-trend.png'))
        pg.locator('[data-act="weight-metric"][data-v="waist"]').click(); pg.wait_for_timeout(380)
        pg.locator('[data-act="weight-range"][data-v="all"]').click(); pg.wait_for_timeout(400)
        pg.evaluate("() => { const el = document.querySelector('.card:has(.chart-wrap)'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 74); }")
        pg.wait_for_timeout(320)
        pg.screenshot(path=str(OUT / 'mobile-weight-trend-waist.png'))
        ctx.close()
        # v1.2：近 7 天饮食回顾（折叠卡展开：柱状图 + 目标区间带 + 蛋白概况）
        ctx, pg = page_for(b, 390, 844, 2)
        pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", stv12)
        pg.reload(); pg.wait_for_timeout(460)
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(420)
        pg.locator('[data-act="diet-tab"][data-v="log"]').click(); pg.wait_for_timeout(420)
        pg.locator('#dietTrendCard summary').click(); pg.wait_for_timeout(320)
        pg.evaluate("() => { const el = document.querySelector('#dietTrendCard'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 74); }")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(OUT / 'mobile-diet-trend.png'))
        ctx.close()
        # v1.2：桌面端趋势卡
        ctx, pg = page_for(b, 1280, 900, 1)
        pg.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", stv12)
        pg.reload(); pg.wait_for_timeout(460)
        pg.goto(URL + '#/me'); pg.wait_for_timeout(500)
        pg.evaluate("() => { const el = document.querySelector('.card:has(.chart-wrap)'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 96); }")
        pg.wait_for_timeout(320)
        pg.screenshot(path=str(OUT / 'desktop-weight-trend.png'))
        pg.goto(URL + '#/diet'); pg.wait_for_timeout(420)
        pg.locator('[data-act="diet-tab"][data-v="log"]').click(); pg.wait_for_timeout(420)
        pg.locator('#dietTrendCard summary').click(); pg.wait_for_timeout(320)
        pg.evaluate("() => { const el = document.querySelector('#dietTrendCard'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 96); }")
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(OUT / 'desktop-diet-trend.png'))
        ctx.close()

        # 桌面端 1280×900 @1x
        for route, name in [('home', 'desktop-home'), ('cycle', 'desktop-cycle'), ('diet', 'desktop-diet'), ('me', 'desktop-me')]:
            ctx, pg = page_for(b, 1280, 900, 1)
            pg.goto(URL + '#/' + route); pg.wait_for_timeout(450)
            pg.evaluate('window.scrollTo(0,0)'); pg.wait_for_timeout(150)
            pg.screenshot(path=str(OUT / f'{name}.png'))
            ctx.close()
        # 七阶段「月抱微光」品牌展示图（基于真实顶栏 SVG）
        scenarios = [
            ('menstrual', {'mode':'cycle','cycleStage':'regular','pausePredict':False,'lastPeriod':ago(0),'cycleLength':28,'periodLength':5}),
            ('follicular', {'mode':'cycle','cycleStage':'regular','pausePredict':False,'lastPeriod':ago(8),'cycleLength':28,'periodLength':5}),
            ('ovulation', {'mode':'cycle','cycleStage':'regular','pausePredict':False,'lastPeriod':ago(13),'cycleLength':28,'periodLength':5}),
            ('luteal', {'mode':'cycle','cycleStage':'regular','pausePredict':False,'lastPeriod':ago(19),'cycleLength':28,'periodLength':5}),
            ('pregnant', {'mode':'pregnant','lmp':ago(150),'cycleStage':'regular','pausePredict':False,'cycleLength':28,'periodLength':5}),
            ('postpartum', {'mode':'postpartum','cycleStage':'regular','pausePredict':False,'cycleLength':28,'periodLength':5}),
            ('postmenopause', {'mode':'cycle','cycleStage':'postmenopause','pausePredict':True,'lastPeriod':ago(10),'cycleLength':28,'periodLength':5}),
        ]
        svgs = {}
        for key, changes in scenarios:
            cc, pp = page_for(b, 390, 844, 1)
            stt = pp.evaluate("JSON.parse(localStorage.getItem('taqing.plan.v1'))")
            stt['isSample'] = False
            stt['settings'].update(changes)
            pp.evaluate("(s) => localStorage.setItem('taqing.plan.v1', JSON.stringify(s))", stt)
            pp.reload(); pp.wait_for_timeout(360)
            svgs[key] = pp.evaluate("() => document.querySelector('.brand-glyph').outerHTML")
            cc.close()
        cards = [
            ('menstrual', '经期', '一点微光', '先把光留得很小。', '不催自己，慢慢来。'),
            ('follicular', '卵泡期', '渐渐亮起', '光正一点点回来，', '适合把想做的事往前放。'),
            ('ovulation', '排卵期', '圆满明亮', '光点最圆，也最亮。', '今天可以多一点力量。'),
            ('luteal', '黄体期', '收回一点', '把光收回来一些，', '慢一点，也是在照顾自己。'),
            ('pregnant', '孕期', '光点长大', '光点慢慢变大，', '像身体里正在长大的小生命。'),
            ('postpartum', '产后', '光点成月', '光点长成另一弯小月亮，', '与大月牙相拥，像一幅温柔的太极。'),
            ('postmenopause', '绝经后', '稳稳留光', '光收成一点稳稳的微光。', '不预测、不催促，按自己的节奏生活。'),
        ]
        cards_html = ''.join(
            '<div class="bs-card"><div class="bs-mark">' + svgs[k] + '</div><div class="bs-copy"><div class="bs-title">' + name + '<span class="bs-tag">' + tag + '</span></div><p>' + d1 + '<br>' + d2 + '</p></div></div>'
            for k, name, tag, d1, d2 in cards
        )
        sheet = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>' + """
          *{box-sizing:border-box} html,body{margin:0}
          body{width:1440px;height:520px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif;color:#48313a;background:radial-gradient(900px 500px at 8% -10%,#fbe0e6 0%,transparent 60%),radial-gradient(800px 450px at 100% 6%,#f9ebd8 0%,transparent 55%),linear-gradient(160deg,#fffaf8 0%,#fdf2f1 55%,#fbf0f0 100%);padding:42px 56px 40px;position:relative}
          body::after{content:"";position:absolute;right:-120px;bottom:-160px;width:420px;height:420px;border-radius:50%;background:radial-gradient(circle at 40% 40%,rgba(217,131,155,.16),rgba(249,235,216,.18) 55%,transparent 72%);pointer-events:none}
          .head{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:24px;position:relative;z-index:1}
          .eyebrow{font-size:13px;font-weight:700;letter-spacing:.16em;color:#b24f6c;margin-bottom:9px}
          h1{margin:0;font-family:"Songti SC","Noto Serif CJK SC","Source Han Serif SC",STSong,Georgia,serif;font-size:43px;line-height:1.15;letter-spacing:.02em;font-weight:700}
          h1 em{font-style:normal;color:#b24f6c}
          .sub{text-align:right;font-size:14px;line-height:1.8;color:#886a73;padding-bottom:4px}
          .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;position:relative;z-index:1}
          .bs-card{display:flex;align-items:center;gap:15px;min-height:148px;padding:18px 16px;border-radius:24px;background:rgba(255,253,252,.94);border:1px solid #f1ddd9;box-shadow:0 18px 42px -26px rgba(150,72,92,.34),0 3px 12px -6px rgba(150,72,92,.10)}
          .bs-mark{width:88px;height:88px;border-radius:29px;flex:none;display:grid;place-items:center;color:#b24f6c;background:linear-gradient(145deg,#fbe0e6,#fffdfc);border:1px solid #f1ddd9;--rose:#d66f8d}
          .bs-mark .brand-glyph{width:58px;height:58px}
          .bs-mark .brand-moon,.bs-mark .brand-dot{stroke:none}
          .bs-mark .brand-dot,.bs-mark .brand-moon-small{fill:var(--rose)}
          .bs-copy{min-width:0}
          .bs-title{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-family:"Songti SC","Noto Serif CJK SC","Source Han Serif SC",STSong,Georgia,serif;font-size:24px;font-weight:700;line-height:1.2}
          .bs-tag{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;font-size:11px;font-weight:700;color:#b24f6c;background:#fbe0e6;padding:3px 8px;border-radius:999px;white-space:nowrap}
          .bs-copy p{margin:7px 0 0;font-size:12.5px;line-height:1.68;color:#886a73}
        """ + '</style></head><body><div class="head"><div><div class="eyebrow">她轻计划 HERLIGHT · 顶栏品牌标志</div><h1>月抱微光 · 随周期<em>轻轻变化</em></h1></div><div class="sub">同一弯月牙，一粒自己的光。<br>随身体阶段长大、收回、再化成另一弯小月亮，或稳稳留在自己身上。</div></div><div class="grid">' + cards_html + '</div></body></html>'
        bc = b.new_context(viewport={'width': 1440, 'height': 520}, device_scale_factor=2)
        bp = bc.new_page()
        bp.set_content(sheet); bp.wait_for_timeout(300)
        bp.screenshot(path=str(OUT / 'brand-states.png'))
        bc.close()
        b.close()
    print('screenshots saved to', OUT)

if __name__ == '__main__':
    main()
