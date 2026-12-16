"""Playwright smoke check for the Cairn web app (WalletConnect integration).

Verifies:
  1. header shows both connect buttons (WalletConnect + Browser wallet)
  2. clicking WalletConnect without a project ID surfaces the setup banner (no crash)
  3. zero horizontal overflow on all routes at desktop + mobile widths
  4. zero console errors / page errors
  5. home page shows the NEW demo wallet addresses
"""
import asyncio
import json
from playwright.async_api import async_playwright

BASE = "http://localhost:3111"
ROUTES = ["/", "/attester", "/lender", "/auditor"]
NEW_WALLETS = [
    "0x604d2539B9Bf5bb2Bf0A87D601587C5f28Db42Cb",  # deployer/attester
    "0x4C82A46c4e00271Ef7Be8D3A6b704B5FafD2C5e4",  # auditor
    "0x051696e5815A15a26a50FfF781f6E6f738c6E283",  # lenderA
    "0x961BB96698f3a2C8f4Fb52ebeBfAfAaA6eec2A4F",  # lenderB
]


async def main() -> None:
    results: dict = {"console_errors": [], "page_errors": [], "overflow": {}, "checks": {}}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        for label, width in (("desktop-1440", 1440), ("mobile-390", 390)):
            page = await browser.new_page(viewport={"width": width, "height": 900})
            page.on("console", lambda m: results["console_errors"].append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: results["page_errors"].append(str(e)))
            for route in ROUTES:
                await page.goto(BASE + route, wait_until="networkidle")
                overflow = await page.evaluate(
                    "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
                )
                results["overflow"][f"{label}:{route}"] = overflow
            await page.close()

        page = await browser.new_page(viewport={"width": 1440, "height": 900})
        page.on("console", lambda m: results["console_errors"].append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: results["page_errors"].append(str(e)))
        await page.goto(BASE + "/", wait_until="networkidle")
        body = await page.inner_text("body")

        results["checks"]["wc_button_visible"] = "WalletConnect" in body
        results["checks"]["browser_wallet_button"] = "Browser wallet" in body
        results["checks"]["new_wallet_addresses_listed"] = all(w.lower() in body.lower() for w in NEW_WALLETS)
        results["checks"]["old_wallet_gone"] = "0xE307A3A6580Fb81C1476db8ED878B3C31AbBaE9B".lower() not in body.lower()

        # click WC without project id -> expect friendly banner, not a crash
        await page.get_by_role("button", name="WalletConnect").first.click()
        await page.wait_for_timeout(600)
        body_after = await page.inner_text("body")
        results["checks"]["wc_project_id_banner"] = "project ID" in body_after

        await page.screenshot(path="/tmp/wc-home.png", full_page=False)
        await browser.close()

    print(json.dumps(results, indent=2))


asyncio.run(main())
