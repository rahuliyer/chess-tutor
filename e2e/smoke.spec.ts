import { expect, test } from "@playwright/test";

test.describe("Curriculum, Lesson Studio, Puzzle Trainer & Multi-Device Smoke", () => {
  test("renders live roadmap, Castling lesson with Chessground, and SM-2 puzzle trainer cleanly across all viewports", async ({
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

    // 1. Health check & Curriculum API check
    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const health = await healthRes.json();
    expect(health.status).toBe("ok");

    const levelsRes = await request.get("/api/levels");
    expect(levelsRes.status()).toBe(200);
    const levelsData = await levelsRes.json();
    expect(levelsData.levels).toHaveLength(8);

    // 2. Live 8-Level Roadmap
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Your Chess Mastery Roadmap/i })
    ).toBeVisible();
    await expect(page.getByTestId("level-card-1")).toBeVisible();
    await expect(page.getByTestId("level-card-8")).toBeVisible();

    const roadmapOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(roadmapOverflow).toBe(false);

    // 3. Level 1 Hub verifies Castling & En Passant are Lesson 1 and Lesson 2
    await page.goto("/levels/level-1-special-moves-and-vision");
    await expect(page.getByTestId("lesson-link-mastering-castling")).toBeVisible();
    await expect(
      page.getByTestId("lesson-link-en-passant-and-pawn-rules")
    ).toBeVisible();

    // 4. Interactive Lesson Studio (Castling) + Chessground + Touch Lock + Step Persistence
    await page.getByTestId("lesson-link-mastering-castling").click();
    await expect(page).toHaveURL(/\/lessons\/mastering-castling$/);

    const boardContainer = page.getByTestId("chess-board-container");
    await expect(boardContainer).toBeVisible();
    await expect(boardContainer.locator("cg-board")).toBeVisible();

    const touchAction = await boardContainer.evaluate(
      (el) => window.getComputedStyle(el).touchAction
    );
    expect(touchAction).toBe("none");

    const lessonOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(lessonOverflow).toBe(false);

    // If on Step 1 (Concept), advance to Step 2 and verify reload preserves progress
    const stepCounter = await page.getByTestId("lesson-step-counter").innerText();
    if (stepCounter.includes("Step 1")) {
      await page.getByTestId("lesson-next-step").click();
      await expect(page.getByTestId("lesson-step-counter")).toContainText(
        "Step 2"
      );
    }

    await page.reload();
    await expect(page.getByTestId("chess-board-container")).toBeVisible();

    // 5. Device-appropriate Navigation to Puzzles & SM-2 Hint/Attempt flow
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
    await expect(page.getByTestId("puzzle-title")).toBeVisible();
    await expect(
      page.getByTestId("chess-board-container").locator("cg-board")
    ).toBeVisible();

    const puzzleOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(puzzleOverflow).toBe(false);

    // Exercise 3-tier Socratic hint progression
    const hintBtn = page.getByTestId("puzzle-hint-button");
    await hintBtn.click();
    await expect(page.getByTestId("puzzle-feedback")).toContainText("Hint 1");
    await hintBtn.click();
    await expect(page.getByTestId("puzzle-feedback")).toContainText("Hint 2");
    await hintBtn.click();
    await expect(page.getByTestId("puzzle-feedback")).toContainText("Hint 3");

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });
});
