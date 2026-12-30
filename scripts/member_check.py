"""Someone who has Pro is never sold Pro and never gets an error for asking; notices close, and go by themselves when they only inform.

    py scripts/member_check.py [--shots DIR]      exit 1 on a finding

Every server answer is made up here (scripts/press_check.py); nothing leaves this computer. 1440x900 and 390x844.
"""
import argparse
import functools
import http.server
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

from press_check import CORS, ROOT, SIGNED, Quiet

ROW = lambda plan, end=False: [{"plan": plan, "status": "active", "current_period_start": "2026-12-15T00:00:00Z", "current_period_end": "2027-01-14T18:00:00Z", "cancel_at_period_end": end}]
WHO = {"monthly": ROW("pro_monthly"), "yearly": ROW("pro_yearly"), "ending": ROW("pro_monthly", True), "none": [],
       "over": [{**ROW("pro_monthly")[0], "current_period_start": "2026-08-16T00:00:00Z", "current_period_end": "2026-09-16T00:00:00Z"}]}  # status "active", paid period long over
HAS = json.dumps({"error": "You already have Pro. Manage it from your account.", "has_pro": True})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots")
    a = ap.parse_args()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base, bad, n = f"http://127.0.0.1:{srv.server_port}/", [], 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, h in ((1440, 900), (390, 844)):
            def page(who, path, signed=True, late=False, used=3):
                c = b.new_context(viewport={"width": w, "height": h})
                if signed:
                    c.add_init_script(f"localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token',{json.dumps(SIGNED)})")
                g = c.new_page()
                g.who, g.sent, g.errs = {"v": who}, [], []

                def handle(r):
                    u, q = r.request.url, r.request
                    if u.startswith(base) or "npm/@supabase" in u:
                        return r.continue_()
                    if q.method == "OPTIONS":
                        return r.fulfill(status=204, headers=CORS)
                    js = lambda o, s=200: r.fulfill(status=s, headers={**CORS, "access-control-expose-headers": "content-range", "content-range": f"0-0/{used}"}, content_type="application/json", body=o if isinstance(o, str) else json.dumps(o))
                    if "/rest/v1/subscriptions" in u:
                        rows = WHO[g.who["v"]]
                        return js(rows[0] if rows and "pgrst.object" in (q.headers.get("accept") or "") else rows)
                    if "/auth/v1/token" in u:
                        return js(SIGNED)
                    if "/auth/v1/user" in u:
                        return js(json.loads(SIGNED)["user"])
                    if "webhook/health" in u:
                        return js({"ok": True})
                    if "webhook/resume-tailor" in u:
                        body = q.post_data_json or {}
                        if body.get("mode") == "create_subscription":
                            g.sent.append(body)
                            g.who["v"] = late or g.who["v"]
                            return js(HAS)
                        return js({})
                    if "/rest/v1/" in u:
                        return js([])
                    return r.abort()
                g.route("**/*", handle)
                g.on("pageerror", lambda e: g.errs.append(str(e)[:120]))
                g.set_default_timeout(8000)
                g.goto(base + path, wait_until="load", timeout=30000)
                g.wait_for_timeout(1200)
                return g

            def check(name, g, ok, why=""):
                nonlocal n
                n += 1
                if a.shots:
                    g.screenshot(path=str(Path(a.shots) / f"{w}-{name.replace(' ', '_').replace(',', '')}.png"))
                if not ok or g.errs:
                    bad.append(f"{w} {name}: {why} {g.errs or ''}")

            line = lambda g: [x for x in g.locator(".need:visible").all_inner_texts()]
            for path, card in (("index.html", ".plan--pro"), ("pricing.html", ".pcard--pro"), ("pro.html", ".pcard--pro")):
                for who, words in (("monthly", "You have Pro, monthly."), ("yearly", "You have Pro, yearly.")):
                    g = page(who, path)
                    g.locator(card).scroll_into_view_if_needed()
                    g.wait_for_timeout(900)
                    t = g.locator(card).inner_text()
                    links = g.locator("[data-member=plan]")
                    ok = words in t and links.count() and links.first.get_attribute("href") == "/account.html#plan" and links.first.inner_text().strip() == "See your plan" and not g.locator("main :text('Go Pro'):visible").count()
                    check(f"{path} {who} member", g, ok, t[:120])
                    other = g.locator(card + " .pricing-toggle__btn:not(.pricing-toggle__btn--active)") if g.locator(card + " .pricing-toggle").count() else g.locator("[data-member=other]")
                    other.first.click()
                    g.wait_for_timeout(500)
                    said = line(g)
                    check(f"{path} {who} asks for the other plan", g, len(said) == 1 and "online yet" in said[0] and "Try again" not in said[0] and not g.sent, str(said))
                    g.wait_for_timeout(600)
                    g.locator(".need__x").first.click()
                    g.wait_for_timeout(150)
                    check(f"{path} {who} closed", g, not line(g), "the line stays after Close")
                    g.locator("[data-member=plan]").first.click()
                    g.wait_for_timeout(1800)
                    check(f"{path} {who} opens the plan", g, g.url.endswith("/account.html#plan") and not g.sent, g.url + " " + str(line(g)))
                    g.context.close()
                g = page("none", path, signed=False)
                check(f"{path} signed out", g, not g.locator("[data-member]").count() and g.locator(":text('Go Pro'):visible").count(), "a visitor sees a member's page")
                g.context.close()
                g = page("none", path, late="monthly")   # the page did not know: the server says so after the press
                g.locator("#goProBtn, main .pcard [data-buy=pro].btn").first.click()
                g.wait_for_timeout(1500)
                said = line(g)
                check(f"{path} learned from the server", g, len(said) == 1 and "You have Pro, monthly. Nothing was charged." in said[0] and "Try again" not in said[0] and g.locator("[data-member=plan]").count() > 0, str(said))
                g.locator(".need").first.hover()
                g.wait_for_timeout(7000)
                check(f"{path} stays while pointed at", g, len(line(g)) == 1, "gone while pointed at")
                g.mouse.move(2, 2)
                g.evaluate("document.activeElement.blur()")
                g.wait_for_timeout(6600)
                check(f"{path} goes by itself", g, not line(g), str(line(g)))
                g.context.close()
            # active row, period over: Pro can be bought everywhere, and the press reaches the server
            for path, press in (("index.html", "#goProBtn"), ("pricing.html", "#goProBtn"), ("pro.html", "main .pcard [data-buy=pro].btn"), ("tailor/", None), ("account.html#plan", None)):
                g = page("over", path)
                if path == "tailor/":
                    g.locator("label:has(input[value=pro])").click()
                    g.locator("[data-main-action]").click()
                elif path.startswith("account"):
                    g.wait_for_timeout(2500)
                    keeps = g.locator("#planCta").inner_text()
                    g.locator("#planAgain").click()
                    g.locator("#planContinue").click()
                else:
                    keeps = ""
                    g.locator(press).first.click()
                g.wait_for_timeout(3500)
                t = g.locator("body").inner_text()
                check(f"{path.split('#')[0]} period over", g, len(g.sent) == 1 and "You have Pro" in t and "Nothing was charged." in t and (not path.startswith("account") or keeps == "Manage subscription" and not g.locator("#planAgain").count()), f"{len(g.sent)} asked, {line(g)}")
                g.context.close()
            g = page("none", "pro.html", late="monthly")   # the first button of the page has no id
            g.locator(".phead [data-buy=pro]").nth(1).click()
            g.wait_for_timeout(1500)
            at = g.evaluate("(()=>{const n=document.querySelector('.need');if(!n)return null;const r=n.getBoundingClientRect();return r.top>60&&r.bottom<innerHeight})()")
            check("pro.html server answer at the pressed button", g, at is True and "Nothing was charged." in " ".join(line(g)), f"{at} {line(g)}")
            g.context.close()
            g = page("ending", "pricing.html")
            g.locator(".pricing-toggle__btn:not(.pricing-toggle__btn--active)").first.click()
            g.wait_for_timeout(400)
            check("pricing ending plan", g, "ends Jan 14" in " ".join(line(g)), str(line(g)))
            g.who["v"] = "none"
            g.reload(wait_until="load")
            g.wait_for_timeout(1200)
            check("pricing Pro has ended", g, not g.locator("[data-member=plan]").count() and g.locator("#goProBtn").inner_text().strip().startswith("Go Pro") and "You have Pro" not in g.locator(".pcard--pro").inner_text(), g.locator(".pcard--pro").inner_text()[:90])
            g.context.close()
            g = page("monthly", "tailor/")
            t = g.locator("form[data-go], form").first.inner_text()
            check("tailor monthly member", g, "You have Pro, monthly." in t and "Pro, 50 a month" not in t, t[:200])
            g.context.close()
            g = page("monthly", "account.html?intent=pro_yearly")   # an old "Go Pro" link, or a second tab
            g.wait_for_timeout(2500)
            t = g.locator("body").inner_text()
            check("dashboard, member follows a Go Pro link", g, g.url.endswith("#plan") and "This is your plan." in t and "$15/month" in t and not g.sent and "intent" not in g.url, g.url + " " + t[:120])
            g.context.close()
            g = page("monthly", "tailor/", used=50)   # this month's 50 are used: singles and the pack are sold, Pro is not
            t = g.locator("form").first.inner_text()
            check("tailor member, 50 used", g, t.count("You have Pro") == 1 and "50 are used" in t and "New ones start" in t and "See your plan" in t and "10 resumes" in t and not g.locator("label:has(input[value=pro]):visible").count(), t[:260])
            g.context.close()
            g = page("over", "tailor/")
            check("tailor, period over, the order waits like a Pro run", g, g.evaluate("window.planUnknown()") is True, "planUnknown is false")
            g.context.close()
            g = page("none", "tailor/", late="monthly")
            g.locator("label:has(input[value=pro])").click()
            g.locator("[data-main-action]").click()
            g.wait_for_timeout(3500)
            t = g.locator("body").inner_text()
            check("tailor learned from the server", g, "You have Pro, monthly." in t and "Nothing was charged." in t and "Try again" not in " ".join(line(g)), str(line(g)))
            g.context.close()
        b.close()
    print("\n".join("FAIL " + x for x in bad))
    print(f"member_check: {n} looks, {len(bad)} wrong")
    raise SystemExit(bool(bad))


main()
