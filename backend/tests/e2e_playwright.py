"""
Real headless Chromium E2E test using Playwright against the live frontend (127.0.0.1:5173)
and live FastAPI backend (127.0.0.1:8000).
"""
import os
import time
import httpx
from playwright.sync_api import sync_playwright

FRONTEND_URL = os.environ.get("E2E_FRONTEND_URL", "http://127.0.0.1:5173")
BACKEND_URL = os.environ.get("E2E_BACKEND_URL", "http://127.0.0.1:8000")


def _reset_demo():
    httpx.post(f"{BACKEND_URL}/api/v1/admin/reset-demo", timeout=10.0).raise_for_status()


def run_e2e():
    _reset_demo()
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/chromium",
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        context = browser.new_context(viewport={"width": 1280, "height": 840})
        page = context.new_page()

        console_errors = []
        page.on("pageerror", lambda err: console_errors.append(str(err)))

        # 1. Dashboard opens directly as default landing page (no login required)
        page.goto(FRONTEND_URL, wait_until="networkidle")
        page.wait_for_selector("text=Live Campus Ordering Activity", timeout=10000)

        # 2. Update optional campus/pickup preferences via /profile (no name input!)
        page.goto(f"{FRONTEND_URL}/profile", wait_until="networkidle")
        page.wait_for_selector("text=Campus & Pickup Preferences", timeout=10000)
        page.wait_for_selector("text=Hackathon Demo Mode (Standalone)", timeout=10000)
        page.click('button:has-text("Save Preferences")')
        page.wait_for_selector("text=Campus & pickup preferences saved!", timeout=10000)

        # 3. Browse universities, restaurants & food menu
        page.goto(f"{FRONTEND_URL}/universities", wait_until="networkidle")
        assert page.locator("text=Shiv Nadar University Chennai").is_visible()
        assert page.locator("text=IIT Madras").is_visible()
        page.goto(f"{FRONTEND_URL}/restaurants", wait_until="networkidle")
        assert page.locator("text=Bowl Station").is_visible()
        page.goto(f"{FRONTEND_URL}/food-menu", wait_until="networkidle")
        assert page.locator("text=Campus Food Menu Explorer").is_visible()

        # 4. Join Pool CP-4012 & verify exact ₹112 / ₹32 savings
        page.goto(f"{FRONTEND_URL}/pools", wait_until="networkidle")
        page.fill('input[placeholder="Invite code (CP-4012)"]', "CP-4012")
        page.click('button:has-text("Lookup")')
        page.wait_for_url("**/pools/*", timeout=10000)

        page.click('button:has-text("Join This Pool")')
        page.wait_for_selector("text=Your Personal Cart", timeout=10000)

        # Add the ₹99 Paneer Tikka Rice Bowl
        add_btn = page.locator('button:has-text("Add")').first
        add_btn.click()
        page.wait_for_selector("text=₹112.00", timeout=10000)
        assert page.locator("text=Save ₹32.00").is_visible()

        # 5. Simulated UPI Checkout
        page.click('button:has-text("Proceed to Individual UPI Payment")')
        page.wait_for_url("**/checkout/*", timeout=10000)
        page.fill('input[placeholder="aarav.sharma@okaxis"]', "pw.student@okaxis")
        page.click('button:has-text("Pay ₹112.00")')
        page.wait_for_selector("text=Simulated UPI Payment Successful!", timeout=10000)

        # 6. Order confirmation -> Verify OTP
        page.click('button:has-text("View Order Confirmation")')
        page.wait_for_url("**/order-confirmation/*", timeout=10000)
        page.wait_for_selector("text=You Saved ₹32.00", timeout=10000)

        page.click('a:has-text("Verify OTP at Gate")')
        page.wait_for_url("**/pickup/*", timeout=10000)
        page.wait_for_selector('button:has-text("Auto-Fill")', timeout=10000)
        page.click('button:has-text("Auto-Fill")')
        page.click('button:has-text("Verify & Collect")')
        page.wait_for_selector("text=Order Collection Confirmed!", timeout=10000)

        # 7. Savings, Orders, AI Assistant, Profile
        page.goto(f"{FRONTEND_URL}/savings", wait_until="networkidle")
        page.wait_for_selector("text=Personal Savings Dashboard", timeout=10000)

        page.goto(f"{FRONTEND_URL}/orders", wait_until="networkidle")
        page.wait_for_selector("text=Collected ✓", timeout=10000)

        page.goto(f"{FRONTEND_URL}/assistant", wait_until="networkidle")
        page.click('button:has-text("Which pool saves me the most?")')
        page.wait_for_selector("text=Local Rule-Based Engine", timeout=10000)

        page.goto(f"{FRONTEND_URL}/profile", wait_until="networkidle")
        page.wait_for_selector("text=Campus & Pickup Preferences", timeout=10000)

        # 8. Operations Simulator console & Reset Demo Data (no login needed)
        page.goto(f"{FRONTEND_URL}/admin", wait_until="networkidle")
        page.wait_for_selector("text=Live Pool & Delivery Simulator Console", timeout=10000)
        page.click('button:has-text("Reset Demo Data")')
        page.wait_for_selector("text=Demonstration data reset cleanly", timeout=10000)

        browser.close()
        assert len(console_errors) == 0, f"Browser console errors: {console_errors}"
        print("PLAYWRIGHT CHROMIUM E2E PASSED ALL 8 USER JOURNEY STAGES WITH 0 CONSOLE ERRORS")


if __name__ == "__main__":
    run_e2e()
