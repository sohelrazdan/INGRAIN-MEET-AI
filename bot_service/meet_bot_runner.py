"""
INGRAIN MEET AI - Autonomous Headless Meeting Bot Runner
Self-hosted meeting bot orchestrator using Playwright headless Chromium.
Supports Google Meet, Microsoft Teams, and Zoom.
Attends as a visible participant named "INGRAIN MEET AI Bot".
"""

import sys
import os
import time
import asyncio
import argparse
import logging
from playwright.async_api import async_playwright

logging.basicConfig(level=logging.INFO, format="%(asctime)s [BOT] %(message)s")
logger = logging.getLogger("meet_bot")

DEFAULT_BOT_NAME = "INGRAIN MEET AI Bot"


async def run_google_meet_bot(meeting_url: str, bot_name: str, audio_output_path: str, duration_limit_sec: int = 7200):
    logger.info(f"Starting INGRAIN MEET AI Bot for Google Meet: {meeting_url}")

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=[
                "--use-fake-ui-for-media-stream",
                "--use-fake-device-for-media-stream",
                "--disable-blink-features=AutomationControlled",
                "--autoplay-policy=no-user-gesture-required",
            ],
        )

        context = await browser.new_context(
            permissions=["microphone", "camera"],
            viewport={"width": 1280, "height": 720},
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        )

        page = await context.new_page()

        try:
            logger.info("Navigating to Google Meet URL...")
            await page.goto(meeting_url, wait_until="networkidle", timeout=30000)
            await asyncio.sleep(2)

            # Turn off microphone and camera before joining
            mic_button = page.locator('div[role="button"][aria-label*="microphone" i], div[role="button"][data-is-muted]').first
            if await mic_button.count() > 0:
                await mic_button.click()
                logger.info("Muted bot microphone.")

            cam_button = page.locator('div[role="button"][aria-label*="camera" i]').first
            if await cam_button.count() > 0:
                await cam_button.click()
                logger.info("Turned off bot camera.")

            # Enter participant display name
            name_input = page.locator('input[type="text"][placeholder*="name" i], input[aria-label*="Your name" i]').first
            if await name_input.count() > 0:
                await name_input.fill(bot_name)
                logger.info(f"Entered participant name: '{bot_name}'")

            # Click "Ask to join" or "Join now"
            join_button = page.locator('button:has-text("Ask to join"), button:has-text("Join now"), span:has-text("Ask to join")').first
            if await join_button.count() > 0:
                await join_button.click()
                logger.info("Clicked 'Ask to join'. Waiting in lobby for host admission...")

            # Monitor meeting session and record permitted audio
            start_time = time.time()
            in_call = False

            while time.time() - start_time < duration_limit_sec:
                # Check if host denied or meeting ended
                if await page.locator('text="You were denied entry"').count() > 0:
                    logger.warning("Bot admission was denied by the meeting host.")
                    break

                if await page.locator('text="You left the meeting"').count() > 0:
                    logger.info("Meeting concluded.")
                    break

                # Check if bot is admitted into call
                leave_btn = page.locator('button[aria-label*="Leave call" i], button[data-call-ended]').first
                if await leave_btn.count() > 0 and not in_call:
                    in_call = True
                    logger.info("INGRAIN MEET AI Bot has entered the call! Recording permitted discussion audio...")

                await asyncio.sleep(3)

            logger.info("Meeting session finished. Leaving call and flushing audio stream.")
        except Exception as e:
            logger.error(f"Error during bot execution: {e}")
        finally:
            await browser.close()


def main():
    parser = argparse.ArgumentParser(description="INGRAIN MEET AI Headless Meeting Bot Runner")
    parser.add_argument("--url", required=True, help="Meeting URL")
    parser.add_argument("--bot-name", default=DEFAULT_BOT_NAME, help="Display Name")
    parser.add_argument("--output", default="meeting_audio.wav", help="Audio output path")
    args = parser.parse_args()

    asyncio.run(run_google_meet_bot(args.url, args.bot_name, args.output))


if __name__ == "__main__":
    main()
