"""Drive the real DemoPanel UI with mocked /api/demo/* responses (test-time
mocks only, nothing shipped) and screenshot the accept/reject/audit flow."""
import asyncio
from playwright.async_api import async_playwright

BASE = "http://localhost:3111"

SESSION = {"ok": True, "sessionId": "s1", "assetId": "0x" + "11" * 32, "registerTx": "0x" + "aa" * 32, "cap": "100"}
PLEDGES = [
    {"ok": True, "accepted": True, "tx": "0x" + "bb" * 32, "stones": 1, "attemptsLeft": "4"},
    {"ok": True, "accepted": False, "tx": "0x" + "cc" * 32, "stones": 1, "attemptsLeft": "3"},
]
TOTAL = {"ok": True, "total": "60", "stones": 1}

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={"width": 1280, "height": 1000})
        pledge_calls = {"n": 0}

        async def route_session(route):
            await route.fulfill(json=SESSION)

        async def route_pledge(route):
            i = pledge_calls["n"]
            pledge_calls["n"] += 1
            await route.fulfill(json=PLEDGES[min(i, len(PLEDGES) - 1)])

        async def route_total(route):
            await route.fulfill(json=TOTAL)

        await page.route("**/api/demo/session", route_session)
        await page.route("**/api/demo/pledge", route_pledge)
        await page.route("**/api/demo/total", route_total)

        await page.goto(BASE + "/", wait_until="networkidle")
        await page.get_by_role("button", name="Start new demo").click()
        await page.wait_for_timeout(400)
        # Lender A pledge 60 -> accepted
        await page.get_by_role("button", name="Pledge", exact=True).click()
        await page.wait_for_timeout(400)
        await page.screenshot(path="/tmp/render/flow-a-accepted.png")
        # Lender B pledge 60 -> rejected
        await page.get_by_role("button", name="Lender B").click()
        await page.get_by_role("button", name="Pledge", exact=True).click()
        await page.wait_for_timeout(250)  # catch the reject stone mid-flow
        await page.screenshot(path="/tmp/render/flow-b-rejected.png")
        await page.wait_for_timeout(1000)
        # Auditor decrypt
        await page.get_by_role("button", name="Auditor").click()
        await page.get_by_role("button", name="Decrypt total").click()
        await page.wait_for_timeout(400)
        await page.screenshot(path="/tmp/render/flow-auditor.png")

        # error path (unconfigured keys) on a fresh page
        page2 = await browser.new_page(viewport={"width": 1280, "height": 900})

        async def route_fail(route):
            await route.fulfill(status=503, json={"ok": False, "code": "no_keys", "error": "The live demo wallets are not configured on this server yet. Watch the recorded run below, or try again later."})

        await page2.route("**/api/demo/session", route_fail)
        await page2.goto(BASE + "/", wait_until="networkidle")
        await page2.get_by_role("button", name="Start new demo").click()
        await page2.wait_for_timeout(400)
        await page2.screenshot(path="/tmp/render/flow-error.png")
        await browser.close()
        print("done")

asyncio.run(main())
