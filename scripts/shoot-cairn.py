"""Cairn web smoke + screenshots at 390px and 1280px (owner spec)."""
import asyncio
from playwright.async_api import async_playwright

BASE = "http://localhost:3111"
PAGES = ["/", "/lender", "/attester", "/auditor"]

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        errors = []
        for width, height, tag in [(390, 844, "390"), (1280, 900, "1280")]:
            page = await browser.new_page(viewport={"width": width, "height": height})
            page.on("console", lambda m: errors.append(f"console[{tag}]: {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"pageerror[{tag}]: {e}"))
            for path in PAGES:
                await page.goto(BASE + path, wait_until="networkidle")
                overflow = await page.evaluate(
                    "document.documentElement.scrollWidth - document.documentElement.clientWidth"
                )
                name = path.strip("/").replace("/", "-") or "home"
                out = f"/tmp/render/{name}-{tag}.png"
                await page.screenshot(path=out, full_page=False)
                print(f"{path} @{tag}px overflow={overflow}px -> {out}")
            await page.close()
        await browser.close()
        print("CONSOLE/PAGE ERRORS:", len(errors))
        for e in errors[:10]:
            print(" ", e)

asyncio.run(main())
