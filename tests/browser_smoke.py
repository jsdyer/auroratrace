"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def compare_peaks(page,base):
    for width in (1280,320):
        page.set_viewport_size({"width":width,"height":950})
        page.goto(base+"?night=2024-05-10#peaks")
        page.wait_for_selector("#peak-result:visible")
        assert page.inner_text("#peak-total")=="6 h 10 min apart"
        assert "11 May 08:55 UTC" in page.inner_text(".local-peak.VIC")
        assert "11 May 02:45 UTC" in page.inner_text(".local-peak.STJ")
        assert "St. John’s peaked first" in page.inner_text("#peak-info")
        assert page.locator("#peak-cards svg circle").count()==2
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.fill("#peak-from","2024-05-11T00:00")
        page.fill("#peak-until","2024-05-11T06:00")
        assert page.inner_text("#peak-total")=="1 h 25 min apart"
        assert "Victoria peaked first" in page.inner_text("#peak-info")
        assert "72 of 72 averages" in page.inner_text("#peak-cards")
        url=page.get_attribute("#peak-link","href")
        page.goto(url)
        page.wait_for_selector("#peak-result:visible")
        assert page.inner_text("#peak-total")=="1 h 25 min apart"
        page.locator(".local-peak.VIC button").click()
        assert page.inner_text("#selected")=="11 May 01:20 UTC"
        page.locator("#peak-hour").click()
        assert "12 of 12 averages" in page.inner_text("#peak-cards")
        page.fill("#peak-until","2024-05-10T12:00")
        assert page.is_hidden("#peak-result") and page.is_hidden("#peak-link")
        assert "end after" in page.inner_text("#peak-error")
        page.click("#peak-six")
        assert "72 of 72 averages" in page.inner_text("#peak-cards")
        page.click("#peak-all")
        assert page.inner_text("#peak-total")=="6 h 10 min apart"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.goto(base+"?night=2024-10-10&from=bad#peaks")
        page.wait_for_selector("#peak-result:visible")
        assert page.inner_text("#peak-total")=="11 h 15 min apart"
        assert "invalid window" in page.inner_text("#peak-error")
        page.goto(base+"?night=2024-10-10")
        page.wait_for_selector("#peak-result:visible")
        assert "invalid window" not in page.inner_text("#peak-error")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def check_camera(page, base, screenshots):
    for width in (1280,320):
        page.set_viewport_size({"width":width, "height":910})
        page.goto(base+"camera/")
        page.wait_for_selector("#report:visible")
        assert "Recorded example" in page.text_content("#mode")
        assert page.locator("#tracks .bar").count()==18
        assert "Heavy cloud" in page.inner_text("#summary")
        assert "outside the selected hour" in page.inner_text("#times")
        page.locator("#slots button").last.click()
        assert "05:22 UTC" in page.inner_text("#clock")
        page.locator(".site select").first.select_option("10")
        assert "10°" in page.inner_text("#tips0")
        page.screenshot(path=str(screenshots / f"camera-{width}.png"), full_page=True)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    from datetime import datetime, timezone, timedelta
    captured=datetime.now(timezone.utc)
    old=captured.replace(hour=0,minute=0,second=0,microsecond=0)-timedelta(days=1)
    raw={"Observation Time":old.isoformat(),"Forecast Time":old.isoformat(),"coordinates":[[296,45,96],[237,49,67]]}
    def reply(route, body):
        route.fulfill(json=body,headers={"access-control-allow-origin":"*"})
    page.route("https://services.swpc.noaa.gov/json/*",lambda r:reply(r,raw))
    page.route("https://services.swpc.noaa.gov/products/*",lambda r:reply(r,[{"time_tag":old.strftime("%Y-%m-%dT00:00:00"),"Kp":4}]))
    page.route("https://api.open-meteo.com/**",lambda r:reply(r,{"hourly":{"time":[int(captured.timestamp())],"cloud_cover":[100]}}))
    page.click("#refresh")
    page.wait_for_selector("#report:visible")
    assert "Zero lead time" in page.inner_text("#lead") and "stale" in page.inner_text("#lead")
    assert "100%" in page.inner_text("#values0") and "96" in page.inner_text("#tracks")
    page.locator(".site select").first.select_option("5")
    page.click("#save")
    page.reload()
    page.wait_for_selector("#report:visible")
    page.locator("#list button").first.click()
    assert "Saved forecast" in page.text_content("#mode")
    assert "5°" in page.inner_text("#tips0")
    page.click("#kp")
    page.wait_for_selector("#ground:has-text('Estimated Kp 4')")
    page.locator("#list button").last.click()
    assert page.is_hidden("#saved")
    page.select_option("#left","2")
    assert page.is_hidden("#report")
    page.route("https://services.swpc.noaa.gov/json/*",lambda r:r.abort())
    page.route("https://api.open-meteo.com/**",lambda r:r.abort())
    page.click("#refresh")
    page.wait_for_selector("#report:visible")
    assert "Unknown" in page.inner_text("#values0")
    assert "unavailable" in page.inner_text("#lead")
    assert page.is_disabled("#kp")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000},
                                        timezone_id="America/St_Johns")
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.wait_for_selector("#cursor:enabled")
                assert page.locator("#selected").inner_text() == "11 May 08:55 UTC"
                assert page.locator("#contrast").get_attribute("aria-pressed") == "true"
                assert "1,510 nT" in page.inner_text("#selection-note")
                page.locator("#replay").click()
                page.wait_for_function("document.querySelector('#cursor').valueAsNumber < 100")
                page.wait_for_function("document.querySelector('#cursor').valueAsNumber > 1")
                page.locator("#replay").click()
                assert page.locator("#replay").inner_text() == "Resume"
                page.locator("#replay").click()
                page.locator("#peak").click()
                assert page.locator("#replay").inner_text() == "Replay storm"
                assert page.locator("#selected").inner_text() == "10 May 21:00 UTC"
                assert page.locator("#kp-value").inner_text() == "9"
                assert page.locator("#bars button[aria-pressed=true]").count() == 1
                page.locator("#shock").click()
                assert page.locator("#selected").inner_text() == "10 May 16:35 UTC"
                assert "16:36 UTC" in page.inner_text("#selection-note")
                page.locator("#cursor").press("ArrowRight")
                assert page.locator("#selected").inner_text() == "10 May 16:40 UTC"
                page.locator("#cursor").press("Home")
                assert page.locator("#kp-value").inner_text() == "—"
                page.locator("#bars button").nth(2).click()
                assert page.locator("#selected").inner_text() == "10 May 21:00 UTC"
                assert page.locator("#event-list li").count() == 7
                assert page.locator("#chart path.line").count() == 2
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.locator("#night").select_option("2024-10-10")
                page.wait_for_url("**/?night=2024-10-10")
                page.wait_for_selector("#cursor:enabled")
                assert "Oct" in page.locator("#selected").inner_text()
                assert page.locator("#case-link").get_attribute("href").endswith("?night=2024-10-10")
                assert page.locator("#data-download").get_attribute("href").endswith("october.json")
                assert page.locator("#event-list li").count() == 4
                assert page.locator("#bars button").count() == 8
                assert "magnetopause" in page.locator("#event-list").inner_text()
                page.locator("#contrast").click()
                assert page.locator("#selected").inner_text() == "10 Oct 23:25 UTC"
                assert "One station was above" in page.locator("#selection-note").inner_text()
                shared = page.locator("#reading-link").get_attribute("href")
                assert shared.endswith("?night=2024-10-10&utc=2024-10-10T23%3A25Z#signals")
                page.goto(shared)
                page.wait_for_selector("#cursor:enabled")
                assert page.locator("#selected").inner_text() == "10 Oct 23:25 UTC"
                assert "Victoria 10 Oct 16:25" in page.locator("#local-times").inner_text()
                assert "1,174 nT" in page.locator("#contrast-summary").inner_text()
                page.locator("#shock").click()
                assert page.locator("#selected").inner_text() == "10 Oct 14:45 UTC"
                page.locator("#evening").select_option(label="Victoria · 10 Oct at 21:00")
                assert page.locator("#selected").inner_text() == "11 Oct 04:00 UTC"
                assert "Victoria 10 Oct 21:00" in page.locator("#local-times").inner_text()
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "october-mobile.png"), full_page=True)
                page.reload()
                page.wait_for_selector("#cursor:enabled")
                assert page.locator("#night").input_value() == "2024-10-10"
                page.locator("#night").select_option("2024-05-10")
                page.wait_for_url("**/?night=2024-05-10")
                page.wait_for_selector("#cursor:enabled")
                assert page.locator("#event-list li").count() == 7
                page.set_viewport_size({"width": 320, "height": 800})
                page.locator("#cursor").press("End")
                page.wait_for_selector("#bar-hint")
                bars = page.locator("#bars")
                assert bars.locator("button").first.bounding_box()["width"] >= 44
                bars.locator("button").last.click()
                assert bars.locator("[aria-pressed=true]").count() == 1
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.select_option("#log-date","2024-10-12")
                page.fill("#log-time", "06:00")
                page.click("#lookup")
                assert "Outside this recording" in page.inner_text("#log-status")
                page.select_option("#log-date","2024-10-10")
                page.fill("#log-time", "23:29")
                page.click("#lookup")
                page.wait_for_url("**/?night=2024-10-10&utc=2024-10-10T23%3A25Z#signals")
                page.wait_for_selector("#cursor:enabled")
                assert page.inner_text("#selected") == "10 Oct 23:25 UTC"
                assert page.inner_text("#vic-value") == "+552 nT"
                assert page.inner_text("#stj-value") == "−622 nT"
                assert page.inner_text("#stj-clock") == "10 Oct · 20:55 local"
                page.fill("#log-time","14:46")
                page.click("#lookup")
                assert page.inner_text("#selected") == "10 Oct 14:45 UTC"
                assert "14:46 UTC" in page.inner_text("#selection-note")
                page.locator(".event-jump").last.click()
                assert page.inner_text("#selected") == "10 Oct 17:10 UTC"
                assert page.locator(".bands a").evaluate_all("(els)=>els.map(a=>a.href)") == [
                    "https://coolcode.ca/spectrum-explorer/?mhz="+v+"#lookup" for v in ["7.1","14.2","28.4"]]
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.fill("#log-time", "2400")
                page.click("#lookup")
                assert page.get_attribute("#log-time", "aria-invalid") == "true"
                assert "24-hour UTC" in page.inner_text("#log-status")
                page.fill("#log-time", "2329")
                page.click("#lookup")
                assert page.inner_text("#minutes") == "10 Oct 23:25–23:29 UTC"
                assert page.get_attribute("#log-time", "aria-invalid") is None
                page.click("#hour-view")
                closeup = shared.replace("#signals", "&view=hour#signals")
                assert page.get_attribute("#reading-link", "href") == closeup
                page.goto(closeup)
                page.wait_for_selector("#cursor:enabled")
                assert page.get_attribute("#hour-view", "aria-pressed") == "true"
                assert page.locator("#chart .shock").count() == 0
                assert "22:55" in page.text_content("#chart") and "23:55" in page.text_content("#chart")
                assert page.locator("#chart .VIC").get_attribute("d").count("L") == 12
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.locator("#chart").click(position={"x": 40, "y": 100})
                assert page.inner_text("#selected") == "10 Oct 22:55 UTC"
                assert page.inner_text("#vic-value") == "−110 nT"
                assert page.inner_text("#stj-value") == "−34 nT"
                assert page.inner_text("#kp-value") == "8.67"
                page.click("#log-example")
                assert page.inner_text("#minutes") == "10 Oct 23:25–23:29 UTC"
                page.click("#shock")
                assert "14:46 UTC" in page.text_content("#chart")
                page.locator("#cursor").press("Home")
                assert page.inner_text("#minutes") == "10 Oct 12:00–12:04 UTC"
                assert page.is_disabled("#back")
                page.locator("#cursor").press("End")
                assert page.inner_text("#minutes") == "12 Oct 05:55–05:59 UTC"
                assert page.is_disabled("#next")
                page.click("#replay")
                assert page.get_attribute("#storm-view", "aria-pressed") == "true"
                page.click("#replay")
                page.locator("#night").select_option("2024-05-10")
                page.wait_for_url("**/?night=2024-05-10")
                page.click("#log-example")
                page.wait_for_url(closeup)
                page.wait_for_selector("#cursor:enabled")
                assert page.inner_text("#minutes") == "10 Oct 23:25–23:29 UTC"
                page.click("#storm-view")
                assert page.get_attribute("#reading-link", "href") == shared
                page.goto(shared.replace("25Z", "26Z"))
                page.wait_for_selector("#request-note:visible")
                assert page.inner_text("#selected") == "10 Oct 23:25 UTC"
                page.click("#next")
                assert page.is_hidden("#request-note")
                compare_peaks(page, f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.route("**/october.json", lambda route:route.fulfill(status=503))
                page.reload()
                page.get_by_text("Data unavailable",exact=True).wait_for()
                assert page.locator("#lookup").is_disabled()
                assert page.locator("#replay").is_disabled()
                assert page.locator("#log-example").is_disabled()
                assert page.locator("#hour-view").is_disabled()
                check_camera(page, f"http://127.0.0.1:{server.server_port}/example-tool/", screenshots)
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, matching UTC signals, interval boundaries, event links and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
