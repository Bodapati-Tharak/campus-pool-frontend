"""
Multi-guest headless Chromium E2E test using 3+ isolated browser contexts against
the live Campus Pool frontend (127.0.0.1:5173) and FastAPI backend (127.0.0.1:8000).
"""
import os
import time
import httpx
from playwright.sync_api import sync_playwright

FRONTEND_URL = os.environ.get("E2E_FRONTEND_URL", "http://127.0.0.1:5173")
BACKEND_URL = os.environ.get("E2E_BACKEND_URL", "http://127.0.0.1:8000")


def _reset_demo():
    reset = httpx.post(f"{BACKEND_URL}/api/v1/admin/reset-demo", timeout=10.0)
    reset.raise_for_status()


def run_multi_guest_e2e():
    _reset_demo()
    time.sleep(0.5)

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/chromium",
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )

        ctx1 = browser.new_context(viewport={"width": 1280, "height": 860})
        ctx2 = browser.new_context(viewport={"width": 1280, "height": 860})
        ctx3 = browser.new_context(viewport={"width": 1280, "height": 860})
        ctx4 = browser.new_context(viewport={"width": 1280, "height": 860})

        p1 = ctx1.new_page()
        p2 = ctx2.new_page()
        p3 = ctx3.new_page()
        p4 = ctx4.new_page()

        page_errors = []
        for idx, page in enumerate((p1, p2, p3, p4), start=1):
            page.on("pageerror", lambda err, i=idx: page_errors.append(f"ctx{i}: {err}"))

        # 1. Three visitors open the app directly without any login or registration
        for page in (p1, p2, p3):
            page.goto(FRONTEND_URL, wait_until="networkidle")
            page.wait_for_selector("text=Live Campus Ordering Activity", timeout=10000)

        # 2. Each browser context automatically receives a unique internal session ID, preserved across refresh
        gid1 = p1.evaluate("localStorage.getItem('campus_pool_session_id')")
        gid2 = p2.evaluate("localStorage.getItem('campus_pool_session_id')")
        gid3 = p3.evaluate("localStorage.getItem('campus_pool_session_id')")
        assert gid1 and gid2 and gid3
        assert len({gid1, gid2, gid3}) == 3, f"Expected 3 unique session IDs, got {gid1}, {gid2}, {gid3}"

        p1.reload(wait_until="networkidle")
        assert p1.evaluate("localStorage.getItem('campus_pool_session_id')") == gid1

        # Verify no login, registration, email, password, or name prompts appear
        assert p1.locator("input[type='password']").count() == 0
        assert p1.locator("input[type='email']").count() == 0
        assert p1.locator("button:has-text('Change Name')").count() == 0
        assert p1.locator("text=Proposed Swiggy Feature • Hackathon Demo Mode").is_visible()

        # 3. Guest 1 creates a new pool
        p1.goto(f"{FRONTEND_URL}/pools/create", wait_until="networkidle")
        pool_title = f"Hackathon Live Pool {int(time.time())}"
        p1.fill('input[placeholder*="Banyan Hostel"]', pool_title)
        p1.click('button:has-text("Create Pool & Start Ordering")')
        p1.wait_for_url("**/pools/*", timeout=10000)
        p1.wait_for_selector("text=Pool Members (1/", timeout=10000)
        pool_url = p1.url
        pool_id = int(pool_url.rstrip("/").split("/")[-1])
        pool_code = p1.locator("span.bg-\\[\\#0B4F2E\\]").first.inner_text().strip()

        # 4 & 5 & 6. Guests 2 & 3 see the new pool on live dashboard and join -> 1 -> 2 -> 3
        p2.wait_for_selector(f"text={pool_code}", timeout=12000)
        p2.locator(f'[data-testid="live-pool-card-{pool_code}"] button:has-text("Join Pool")').click()
        p2.wait_for_url(f"**/pools/{pool_id}", timeout=10000)
        p2.wait_for_selector("text=Pool Members (2/", timeout=10000)

        # Guest 1 sees member count update to 2 WITHOUT manual refresh!
        p1.wait_for_selector("text=Pool Members (2/", timeout=12000)

        p3.wait_for_selector(f"text={pool_code}", timeout=12000)
        p3.locator(f'[data-testid="live-pool-card-{pool_code}"] button:has-text("Join Pool")').click()
        p3.wait_for_url(f"**/pools/{pool_id}", timeout=10000)
        p3.wait_for_selector("text=Pool Members (3/", timeout=10000)

        # Guest 1 & Guest 2 see member count update to 3 WITHOUT manual refresh!
        p1.wait_for_selector("text=Pool Members (3/", timeout=12000)
        p2.wait_for_selector("text=Pool Members (3/", timeout=12000)

        # 7. Each guest has an independent cart and bill
        p1.locator('button:has-text("Add")').nth(0).click()
        p1.wait_for_selector("text=Your Personal Cart", timeout=10000)
        p1.wait_for_selector("text=Proceed to Individual UPI Payment", timeout=10000)

        p2.locator('button:has-text("Add")').nth(1).click()
        p2.wait_for_selector("text=Proceed to Individual UPI Payment", timeout=10000)

        # 8. Guest 2 cannot modify Guest 1's order (API enforces 403)
        p1_order = httpx.get(
            f"{BACKEND_URL}/api/v1/pools/{pool_id}/my-cart",
            headers={"X-Guest-ID": gid1},
            timeout=10.0,
        ).json()
        p1_item_id = p1_order["items"][0]["id"]
        tamper = httpx.patch(
            f"{BACKEND_URL}/api/v1/orders/{p1_order['id']}/items/{p1_item_id}",
            headers={"X-Guest-ID": gid2},
            json={"quantity": 9},
            timeout=10.0,
        )
        assert tamper.status_code == 403, f"Expected 403, got {tamper.status_code}"

        # 9. Guest 3 leaves pool -> count updates from 3 to 2 on Guest 1 & 2 without manual refresh
        p3.click('button:has-text("Leave Pool")')
        p3.wait_for_selector("text=You have left the pool", timeout=10000)
        p1.wait_for_selector("text=Pool Members (2/", timeout=12000)
        p2.wait_for_selector("text=Pool Members (2/", timeout=12000)

        # 10. Closing pool prevents Guest 4 from joining
        p1.click('button:has-text("Close Joining")')
        p1.wait_for_selector("text=Status: locked", timeout=10000)
        p4.goto(f"{FRONTEND_URL}/pools/{pool_id}", wait_until="networkidle")
        p4.wait_for_selector("text=Status: locked", timeout=10000)
        assert p4.locator('button:has-text("Join This Pool")').count() == 0

        join_closed = httpx.post(
            f"{BACKEND_URL}/api/v1/pools/{pool_id}/join",
            headers={"X-Guest-ID": "guest_four_e2e_check"},
            timeout=10.0,
        )
        assert join_closed.status_code == 400

        # 11. Guest 1 pays via simulated UPI, gets unique OTP, and verifies pickup
        p1.click('button:has-text("Proceed to Individual UPI Payment")')
        p1.wait_for_url("**/checkout/*", timeout=10000)
        p1.fill('input[placeholder="aarav.sharma@okaxis"]', "arjun.guest@okaxis")
        p1.locator('button:has-text("Pay ₹")').click()
        p1.wait_for_selector("text=Simulated UPI Payment Successful!", timeout=10000)
        p1.click('button:has-text("View Order Confirmation")')
        p1.wait_for_url("**/order-confirmation/*", timeout=10000)
        p1.click('a:has-text("Verify OTP at Gate")')
        p1.wait_for_url("**/pickup/*", timeout=10000)
        p1.click('button:has-text("Auto-Fill")')
        p1.click('button:has-text("Verify & Collect")')
        p1.wait_for_selector("text=Order Collection Confirmed!", timeout=10000)

        assert len(page_errors) == 0, f"Browser page errors: {page_errors}"
        browser.close()

    _reset_demo()
    print("MULTI-PARTICIPANT CHROMIUM E2E PASSED ALL 11 CHECKS WITH 0 PAGE ERRORS")


if __name__ == "__main__":
    run_multi_guest_e2e()
