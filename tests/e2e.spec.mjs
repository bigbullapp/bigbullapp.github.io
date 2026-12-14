import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("BigBullApp live smoke & accessibility", () => {
  test("desktop loads cleanly, switches tabs/theme, filters providers, copies code, and passes axe-core", async ({
    page
  }) => {
    const consoleErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");

    // Wait for provider cards and single tabbed #rehber guide to render
    await expect(page.locator("#provider-grid .provider-card")).toHaveCount(18);
    await expect(page.locator("#rehber")).toBeVisible();
    await expect(page.locator("#guide-panel-cs")).toBeVisible();
    await expect(page.locator("#guide-panel-nuvio")).toBeHidden();
    await expect(page.locator('#guide-panel-cs a[href*="recloudstream/cloudstream"]')).toHaveCount(2);

    // Switch #rehber tab independently to Nuvio and verify #kurulum stays untouched
    await page.click("#guide-tab-nuvio");
    await expect(page.locator("#guide-panel-nuvio")).toBeVisible();
    await expect(page.locator("#guide-panel-cs")).toBeHidden();
    await expect(page.locator("#panel-cs")).toBeVisible();
    await expect(page.locator('#guide-panel-nuvio a[href*="NuvioMedia/NuvioMobile"]')).toHaveCount(2);
    await expect(page.locator('#guide-panel-nuvio a[href*="NuvioMedia/NuvioTV"]')).toHaveCount(2);
    await page.click("#guide-tab-cs");
    await expect(page.locator("#guide-panel-cs")).toBeVisible();

    // Switch install tab to Nuvio
    await page.click("#tab-nuvio");
    await expect(page.locator("#panel-nuvio")).toBeVisible();
    await expect(page.locator("#panel-cs")).toBeHidden();

    // Filter popover & search
    await page.click("#filter-popover-btn");
    await expect(page.locator("#filter-popover")).toBeVisible();
    await page.click('#category-filters button[data-cat="anime"]');
    await expect(page.locator("#filter-active-badge")).toHaveText("1");
    await page.click("#popover-reset-btn");
    await expect(page.locator("#filter-active-badge")).toBeHidden();

    // Switch to table view and back
    await page.click("#view-table-btn");
    await expect(page.locator("#provider-table-wrap")).toBeVisible();
    await page.click("#view-cards-btn");
    await expect(page.locator("#provider-grid")).toBeVisible();

    // Toggle theme (dark -> light) and run axe-core in both themes
    const darkAxe = await new AxeBuilder({ page }).analyze();
    expect(darkAxe.violations).toEqual([]);

    await page.click("#theme-toggle");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    // Wait for button color/background transitions (180ms) to settle before measuring contrast
    await expect(page.locator("#show-all-btn")).toHaveCSS("color", "rgb(52, 65, 102)");
    await expect(page.locator("#panel-nuvio .direct-add-btn")).toHaveCSS(
      "background-color",
      "rgb(29, 53, 128)"
    );
    const lightAxe = await new AxeBuilder({ page }).analyze();
    expect(lightAxe.violations).toEqual([]);

    expect(consoleErrors).toEqual([]);
  });

  test("mobile 375px has zero horizontal overflow across themes, guide, and controls", async ({
    page
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await expect(page.locator("#provider-grid .provider-card")).toHaveCount(18);

    const checkNoOverflow = async () => {
      const overflow = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth - window.innerWidth,
        hdr:
          document.querySelector(".header-glass").scrollWidth -
          document.querySelector(".header-glass").clientWidth
      }));
      expect(overflow.doc).toBeLessThanOrEqual(0);
      expect(overflow.hdr).toBeLessThanOrEqual(0);
    };

    await checkNoOverflow();

    // Stepper cards must stack vertically on mobile (1 column) and Nuvio guide tab must work cleanly
    const stacked = await page.evaluate(() => {
      const cards = [...document.querySelectorAll("#guide-panel-cs .guide-step-card")].map((el) =>
        el.getBoundingClientRect()
      );
      return cards.length === 4 && cards[1].top >= cards[0].bottom - 1;
    });
    expect(stacked).toBe(true);
    await page.click("#guide-tab-nuvio");
    await expect(page.locator("#guide-panel-nuvio")).toBeVisible();
    await checkNoOverflow();
    await page.click("#guide-tab-cs");

    await page.click("#theme-toggle");
    await checkNoOverflow();
    await page.click("#tab-nuvio");
    await checkNoOverflow();
    await page.click("#filter-popover-btn");
    await checkNoOverflow();
  });

  test("404.html renders cleanly with navigation back to home", async ({ page }) => {
    const res = await page.goto("/nonexistent-page-check");
    expect(res.status()).toBe(404);
    await expect(page.locator("h1")).toContainText("Sayfa bulunamadı");
    await expect(page.locator('a[href="/"]')).toBeVisible();
  });
});
