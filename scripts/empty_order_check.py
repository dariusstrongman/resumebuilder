"""empty_order_check.py (12-29): Tailor pressed with something missing says so on the box it is about, both boxes at once, never over another control.
Also: the grader names the reason when a text is not a resume.   py scripts/empty_order_check.py   exit 1 on a problem (nothing is sent anywhere)"""
import sys
from playwright.sync_api import sync_playwright
import refresh_frames as F

BAD = []
def test(name, got, want):
    print("ok  " if got == want else "FAIL", name, "" if got == want else f"got {got} want {want}"); got == want or BAD.append(name)

NEED = """()=>{const n=document.querySelector('.need');if(!n)return null;const r=n.getBoundingClientRect();return [n.innerText.trim(),r.top>=0&&r.bottom<=innerHeight,[...document.querySelectorAll('.is-missing')].map(e=>e.id||e.className.split(' ')[0])]}"""
SEEN = """()=>[...document.querySelectorAll('.fail')].filter(e=>e.getClientRects().length).map(e=>[(e.closest('.workspace-pane')||{className:'other'}).className.split(' ').pop(),e.querySelector('.fail__title').innerText])"""
BOTH = [["resume-pane", "Add your resume first."], ["go__jobf", "Add the job posting."]]


def main():
    base = F.serve()
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w in (1440, 390):
            c = b.new_context(viewport={"width": w, "height": 900}); c.route("**/webhook/**", lambda r: r.fulfill(json={"not_resume": "recipe"})); g = c.new_page()
            g.goto(base + "/tailor/"); g.wait_for_timeout(900); pay = lambda: (g.locator("[data-main-action]:visible").first.click(), g.wait_for_timeout(500))
            pay(); g.wait_for_timeout(800); test(f"{w} nothing filled in: one line at the button names all of it", g.evaluate(NEED), ["Add your resume, the job posting and your email to continue", True, ["go-cv-box", "posting-stage", "userEmail"]])
            box = g.locator("#go-cv-box").bounding_box(); test(f"{w}   the first one is on the screen", box["y"] < 700 and box["y"] + box["height"] > 80, True)
            g.locator("[data-cv-swap]").click(); g.fill("#go-cv", open("tests/papers/one-page.txt", encoding="utf-8").read()); g.locator("[data-save-text]").click(); g.wait_for_timeout(300)
            pay(); g.wait_for_timeout(800); test(f"{w} no posting: only what is missing", g.evaluate(NEED), ["Add the job posting and your email to continue", True, ["posting-stage", "userEmail"]]); g.fill("#go-job", "x " * 60); g.fill("#userEmail", "pat@example.com"); test(f"{w}   gone when they type", g.evaluate(NEED), None)
            g.goto(base + "/resume-grader.html"); g.wait_for_timeout(900); g.click("#graderInput [data-tab=paste]"); g.fill("#graderResumeText", "Mix two cups of flour with sugar and eggs then bake it for forty minutes. " * 5); g.click("#graderBtn"); g.wait_for_timeout(1500)
            test(f"{w} grader, a recipe", g.locator("#graderError .fail__title").inner_text(), "That doesn’t look like a resume."); c.close()
        b.close()
    print("BAD", len(BAD)); return 1 if BAD else 0


if __name__ == "__main__": sys.exit(main())
