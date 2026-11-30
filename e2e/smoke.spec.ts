import { expect, test } from "@playwright/test";

test.describe("AppShell, Health & Multi-Device Responsive Smoke", () => {
  test("renders cleanly with zero runtime errors and zero horizontal overflow", async ({
    page,
    request,
  }, testInfo) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const serverErrors: string[] = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const health = await healthRes.json();
    expect(health.status).toBe("ok");

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Master Chess, One Level at a Time/i })
    ).toBeVisible();
    await expect(page.getByText(/Lesson 1: Castling/i)).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasHorizontalOverflow).toBe(false);

    const isPortraitTouchLayout =
      testInfo.project.name === "phone-portrait" ||
      testInfo.project.name === "ipad-portrait";

    const mobileNav = page.getByRole("navigation", {
      name: "Mobile Navigation",
    });
    const primaryNav = page.getByRole("navigation", { name: "Primary" });

    if (isPortraitTouchLayout) {
      await expect(mobileNav).toBeVisible();
      await expect(primaryNav).toBeHidden();
      await mobileNav.getByRole("link", { name: "Puzzles" }).click();
    } else {
      await expect(primaryNav).toBeVisible();
      await expect(mobileNav).toBeHidden();
      await primaryNav.getByRole("link", { name: "Puzzles" }).click();
    }

    await expect(page).toHaveURL(/\/puzzles$/);
    await expect(
      page.getByRole("heading", { name: /Spaced-Repetition Puzzles/i })
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });
});
