import { expect, type Locator, test } from "@playwright/test";

async function rect(locator: Locator) {
  const r = await locator.boundingBox();
  if (!r) throw Error("Missing " + locator);
  return r;
}

test(
  "property controls share a value column across panels and screen sizes",
  { tag: "@stack" },
  async ({ page }, info) => {
    await page.goto("/");
    const panel = page.locator(".itemProperties");
    const field = (name: string) => panel.getByLabel(name, { exact: true });
    const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
    async function aligned(
      kind: string,
      names: string[],
      leftOnly: string[] = [],
      extra?: Locator,
    ) {
      await expect(panel).toHaveAttribute("data-kind", kind);
      const controls = names.map(field);
      if (extra) controls.push(extra);
      const ref = await rect(controls[0]!);
      const targets = [
        ...controls,
        ...leftOnly.map(field),
        ...(await panel.locator(".fieldHint").all()),
      ];
      for (const target of targets) {
        const box = await rect(target);
        expect(Math.abs(box.x - ref.x), kind + " left edge " + target).toBeLessThan(1);
        if (controls.includes(target)) {
          expect(Math.abs(box.width - ref.width), kind + " width " + target).toBeLessThan(1);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
      }
      expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
    for (const [width, height] of [
      [1024, 768],
      [390, 844],
      [667, 375],
    ] as const) {
      await page.setViewportSize({ width, height });
      await press("Game");
      await aligned("Game", ["Name"], ["Bigger buttons", "Move buttons on the right"]);
      await press("Open level Title screen");
      await aligned("Level", ["Name", "Width", "Height"]);
      const w = await rect(field("Width"));
      expect((await rect(field("Height"))).y).toBeGreaterThanOrEqual(w.y + w.height);
      for (const text of ["Width", "Height"]) {
        expect((await rect(panel.getByText(text, { exact: true }))).height).toBeLessThan(30);
      }
      await press("Inspect Level Button 1 in Title screen");
      await aligned(
        "Instance",
        ["Instance name", "Width", "Height", "X", "Y", "Depth", "Scale", "Rotation"],
        ["Pin to screen", "Visible"],
        panel.getByRole("group", { name: "Flip" }),
      );
      await field("X").evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.screenshot({ path: info.outputPath("position-" + width + ".png") });
      for (const flip of await panel
        .getByRole("group", { name: "Flip" })
        .getByRole("button")
        .all()) {
        const { width, height } = await rect(flip);
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
        await expect(flip).toHaveText("");
      }
      await press("Type: Level Button");
      await aligned("Object type", ["Type name"], ["Instances can have code", "Solid", "Gravity"]);
      await press("Map");
      await press("Rock");
      await aligned("Tile type", ["Name"], [], panel.getByRole("group", { name: "Shape" }));
      await press("Done");
    }
  },
);

test("Little Farm lists every instance and aligns labels regardless of sprite width", async ({
  page,
}, info) => {
  await page.goto("/?starter=farm");
  await page.getByRole("button", { name: "Open level Little Farm" }).click();
  const items = page.locator(".instanceList button");
  await expect(items.first()).toContainText("Player");
  await expect(page.getByRole("button", { name: /Show more/ })).toHaveCount(0);
  expect(await items.count()).toBeGreaterThan(10);
  const offsets = await items.evaluateAll((buttons) =>
    buttons.map(
      (button) =>
        button.querySelector("span")!.getBoundingClientRect().left -
        button.getBoundingClientRect().left,
    ),
  );
  expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThan(1);
  await page.screenshot({ path: info.outputPath("instances.png") });
  const last = items.last();
  const title = await last.locator("span").innerText();
  await last.click();
  await expect(page.locator(".scopeHead strong")).toHaveText(title.split(" · ")[0]!);
});

test("frame navigation scrolls without moving the tools or the end buttons", async ({
  page,
}, info) => {
  await page.goto("/?starter=farm");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Open level Little Farm").click();
  await b("Inspect Hill Farmer 1 in Little Farm").click();
  await b("Edit Type Pixels").click();
  await page.setViewportSize({ width: 390, height: 844 });
  const draw = page.getByLabel("Draw pixels");
  const strip = page.locator(".frameStrip");
  const options = b("Options…");
  for (let i = 0; i < 4; i++) {
    await options.click();
    await b("Duplicate frame").click();
  }
  const canvas = await rect(draw);
  for (const name of ["Draw", "Pick", "Fill", "Erase", "Brush 1"]) {
    const tool = await rect(b(name));
    expect(tool.y + tool.height).toBeLessThanOrEqual(canvas.y);
    await expect(b(name)).toBeInViewport({ ratio: 0.99 });
  }
  expect(await strip.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  for (const el of [b("Play animation"), strip.locator("button").last(), options]) {
    expect((await rect(el)).y).toBeGreaterThanOrEqual(canvas.y + canvas.height);
    await expect(el).toBeInViewport({ ratio: 0.99 });
  }
  await page.screenshot({ path: info.outputPath("narrow-frames.png") });
  await options.click();
  await b("Remove frame").click();
  await expect(strip.locator("button")).toHaveCount(7);
});

test("Bunny links to the shared type with the notice and physics above custom properties", async ({
  page,
}, info) => {
  await page.goto("/");
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await b("Open level Sunny Meadow").click();
  await b("Inspect Bunny 1 in Sunny Meadow").click();
  await page.screenshot({ path: info.outputPath("bunny-instance.png") });
  const link = b("Type: Bunny");
  await expect(link).toHaveCSS("border-top-style", "solid");
  await link.click();
  const panel = page.locator(".itemProperties");
  await expect(panel.locator(".typeNotice")).toHaveText("Changes apply to every Bunny.");
  const sections = [
    panel.locator(".scopeHead"),
    panel.locator(".typeNotice"),
    b("Edit Code"),
    panel.getByLabel("Type name"),
    panel.getByText("Physics", { exact: true }),
    panel.getByText("Type properties", { exact: true }),
    panel.getByText("Code", { exact: true }),
    panel.getByLabel("Instances can have code"),
    panel.locator(".instanceList"),
  ];
  let bottom = 0;
  for (const section of sections) {
    const box = await rect(section);
    expect(box.y).toBeGreaterThanOrEqual(bottom - 1);
    bottom = box.y + box.height;
  }
  await page.screenshot({ path: info.outputPath("bunny-type.png") });
  await b("Inspect Bunny 1 in Sunny Meadow").click();
  const visible = panel.getByLabel("Visible", { exact: true });
  await visible.uncheck();
  await b("Select").click();
  const map = page.locator("[data-stage]");
  const box = await rect(map);
  await map.click({ position: { x: (148 * box.width) / 384, y: (168 * box.height) / 216 } });
  await expect(panel.locator(".scopeHead strong")).toHaveText("Bunny 1");
  await expect(visible).not.toBeChecked();
});

test("instance code and the property panel follow the same selection", async ({ page }) => {
  const b = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await b("Open level Title screen").click();
  await b("Inspect Level Button 1 in Title screen").click();
  await b("Edit Instance Code").click();
  async function matches(name: string) {
    await expect(page.locator(".scopeHead strong")).toHaveText(name);
    await expect(page.locator(".sheetOwner .ownerName strong")).toHaveText(name);
  }
  await matches("Level Button 1");
  const instance = page.getByLabel("Instance name", { exact: true });
  await instance.fill("Next");
  await instance.press("Enter");
  await matches("Next");
  await b("Edit Type Code").click();
  await matches("Level Button");
  await page.locator(".sheetOwner").click();
  await page.locator(".ownerMenu").getByText("Title screen", { exact: true }).click();
  await matches("Title screen");
});
