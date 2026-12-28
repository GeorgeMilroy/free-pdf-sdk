// End-to-end tests of the public API on examples/vanilla, in headless Chromium.
//
// The example page exposes `window.fps = { viewer, events }` once FreePdf.init resolves; the
// tests drive the viewer through that handle and check the events it fires.

import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const fixture = (name: string): string => readFileSync(fileURLToPath(new URL(`../tests/fixtures/${name}`, import.meta.url)), "utf8");

type Handle = { error?: { code: string; message: string } };

async function open(page: Page, query = ""): Promise<void> {
  await page.goto(`/${query}`);
  await page.waitForFunction(() => (window as unknown as { fps?: unknown }).fps !== undefined, undefined, { timeout: 120_000 });
  const err = await page.evaluate(() => (window as unknown as { fps: Handle }).fps.error);
  expect(err, "init succeeded").toBeUndefined();
}

/** Calls viewer[method](...args) in the page; returns { ok, value } or { ok: false, code }. */
async function call(page: Page, method: string, ...args: unknown[]): Promise<{ ok: boolean; value?: unknown; code?: string; message?: string }> {
  return page.evaluate(
    async ({ method, args }) => {
      const v = (window as unknown as { fps: { viewer: Record<string, (...a: unknown[]) => Promise<unknown>> } }).fps.viewer;
      try {
        const value = await v[method]!(...args);
        return { ok: true, value: value instanceof Uint8Array ? { bytes: value.byteLength, head: String.fromCharCode(...value.slice(0, 5)) } : value };
      } catch (e) {
        const err = e as { code?: string; message?: string };
        return { ok: false, code: err.code, message: err.message };
      }
    },
    { method, args },
  );
}

async function events(page: Page): Promise<Array<{ name: string; data: unknown }>> {
  return page.evaluate(() => (window as unknown as { fps: { events: Array<{ name: string; data: unknown }> } }).fps.events);
}

/** How many of the viewer's pixels have the find bar's match colour (a light orange over the page). */
async function highlighted(page: Page): Promise<number> {
  const png = (await page.locator("iframe").first().screenshot()).toString("base64");
  return page.evaluate(async (png) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
      if (r > 240 && g > 200 && g - b > 35) count++;
    }
    return count;
  }, png);
}

test("init, load, events and version", async ({ page }) => {
  await open(page);
  const names = (await events(page)).map((e) => e.name);
  expect(names).toContain("ready");
  expect(names).toContain("documentLoaded");
  const loaded = (await events(page)).find((e) => e.name === "documentLoaded")?.data as { pageCount: number; permissions: { canAnnotate: boolean } };
  expect(loaded.pageCount).toBe(3);
  expect(loaded.permissions.canAnnotate).toBe(true);
  expect((await call(page, "getPageCount")).value).toBe(3);
  const version = (await call(page, "version")).value as { sdk: string; pdfcraftRev: string };
  expect(version.sdk).toBe("0.2.10");
  expect(version.pdfcraftRev).toMatch(/^[0-9a-f]{40}$/);
  expect((await call(page, "goToPage", 2)).ok).toBe(true);
  expect((await call(page, "goToPage", 9)).code).toBe("BAD_REQUEST");
  expect((await call(page, "setZoom", 150)).ok).toBe(true);
  expect((await call(page, "setZoom", "fit-width")).ok).toBe(true);
  expect((await call(page, "setZoom", 5)).code).toBe("BAD_REQUEST");
  expect((await call(page, "isDirty")).value).toBe(false);
});

// pdfcraft's interface languages. They are embedded from craft-i18n at build time, so a build
// without the catalogs would quietly be English only: every one must be offered.
const LANGUAGES = [
  "en", "ja", "zh-hans", "zh-hant", "cs", "pt-br", "de", "es", "fr", "ru", "kk", "bg", "te", "hu", "uk", "it", "ar", "ckb",
  "fa", "pl", "sl", "el", "tr", "lt", "id", "vi", "fi", "sq", "th", "ca", "ro", "lo", "hi", "ko", "nb", "bs", "he",
];

test("every interface language is available, with the documented fallback", async ({ page }) => {
  await open(page);
  expect(LANGUAGES).toHaveLength(37);
  for (const code of LANGUAGES) {
    expect((await call(page, "setLocale", code)).value, code).toBe(code);
  }
  expect((await call(page, "setLocale", "zh-Hans")).value, "lower-cased").toBe("zh-hans");
  expect((await call(page, "setLocale", "de-AT")).value, "the primary language").toBe("de");
  expect((await call(page, "setLocale", "xx")).value, "English otherwise").toBe("en");
});

test("save() runs the document's Will Save JavaScript as the viewer's own Save does, only with javascript on", async ({ page }) => {
  await open(page);
  const found = await page.evaluate(async () => {
    const v = (window as unknown as { fps: { viewer: Record<string, (...a: unknown[]) => Promise<unknown>> } }).fps.viewer;
    // A text field and a catalog Will Save action (/AA /WS) that fills it. The value is put
    // together by the script, so it is nowhere in the file until the script has run.
    const script = "this.getField('stamp').value = 'written-by-' + 'will-save';";
    const objs = [
      `<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [4 0 R] /DA (/Helv 0 Tf 0 g) /DR << /Font << /Helv 5 0 R >> >> >> /AA << /WS << /S /JavaScript /JS (${script}) >> >> >>`,
      "<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 200 300] >>",
      "<< /Type /Page /Parent 2 0 R /Annots [4 0 R] >>",
      "<< /Type /Annot /Subtype /Widget /FT /Tx /T (stamp) /V () /Rect [20 250 180 270] /P 3 0 R /F 4 >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ];
    const nl = String.fromCharCode(10);
    let pdf = "%PDF-1.7" + nl;
    const offsets: number[] = [];
    objs.forEach((o, i) => {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj${nl}${o}${nl}endobj${nl}`;
    });
    const xref = pdf.length;
    pdf += `xref${nl}0 ${objs.length + 1}${nl}0000000000 65535 f ${nl}`;
    pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n ${nl}`).join("");
    pdf += `trailer${nl}<< /Size ${objs.length + 1} /Root 1 0 R >>${nl}startxref${nl}${xref}${nl}%%EOF${nl}`;
    const input = new TextEncoder().encode(pdf);
    // Saving appends an update to the file as loaded: look only at what was appended.
    const written = async () => {
      const saved = (await v.save!()) as Uint8Array;
      return new TextDecoder("latin1").decode(saved.subarray(input.length)).includes("(written-by-will-save)");
    };
    await v.load!({ data: input, name: "will-save.pdf" });
    const off = await written();
    await v.setFeatures!({ javascript: true });
    const on = await written();
    return { off, on };
  });
  expect(found).toEqual({ off: false, on: true });
});

test("owner-protected AES-256: locked, unlock, import, export, list, delete, save", async ({ page }) => {
  await open(page, "?doc=protected-aes256-owner.pdf");
  let p = (await call(page, "getPermissions")).value as Record<string, boolean>;
  expect(p).toMatchObject({ canAnnotate: false, isEncrypted: true, canUnlock: true });

  const review = fixture("review.xfdf");
  expect((await call(page, "importXfdf", review)).code).toBe("NOT_PERMITTED");
  expect((await call(page, "unlock", "wrong")).code).toBe("WRONG_PASSWORD");
  p = (await call(page, "unlock", "fps-owner-secret")).value as Record<string, boolean>;
  expect(p).toMatchObject({ canAnnotate: true, isEncrypted: true, canUnlock: false });

  expect((await call(page, "importXfdf", review)).value).toBe(6);
  const list = (await call(page, "getAnnotations")).value as Array<{ id: string; author: string; pageIndex: number; replies: unknown[] }>;
  expect(list).toHaveLength(6);
  expect(list.map((a) => a.author).sort()).toEqual(["Daniel Ochieng", "Daniel Ochieng", "Priya Raman", "Priya Raman", "Priya Raman", "Priya Raman"]);
  expect(list.find((a) => a.id.endsWith("0006"))?.replies).toHaveLength(2);
  expect(list.map((a) => a.pageIndex).sort()).toEqual([0, 0, 0, 1, 1, 2]);

  const xfdf = (await call(page, "exportXfdf")).value as string;
  expect(xfdf).toContain('title="Priya Raman"');
  await expect.poll(async () => (await events(page)).some((e) => e.name === "annotationsChanged")).toBe(true);
  await expect.poll(async () => (await events(page)).some((e) => e.name === "dirtyChanged" && (e.data as { dirty: boolean }).dirty)).toBe(true);
  expect((await call(page, "isDirty")).value).toBe(true);

  const saved = (await call(page, "save")).value as { bytes: number; head: string };
  expect(saved.head).toBe("%PDF-");
  expect((await call(page, "isDirty")).value).toBe(false);

  expect((await call(page, "deleteAllAnnotations")).value).toBe(6);
  expect(((await call(page, "getAnnotations")).value as unknown[]).length).toBe(0);
});

test("XFDF fixtures import with exact counts; replace and empty XFDF", async ({ page }) => {
  await open(page);
  expect((await call(page, "importXfdf", fixture("markup.xfdf"))).value).toBe(4);
  expect((await call(page, "importXfdf", fixture("guest.xfdf"))).value).toBe(2);
  expect(((await call(page, "getAnnotations")).value as unknown[]).length).toBe(6);
  expect((await call(page, "importXfdf", fixture("review.xfdf"), { replace: true })).value).toBe(6);
  expect(((await call(page, "getAnnotations")).value as unknown[]).length).toBe(6);
  expect((await call(page, "importXfdf", fixture("empty.xfdf"))).value).toBe(0);
  expect((await call(page, "importXfdf", "<not xfdf")).code).toBe("XFDF_INVALID");
});

test("view mode is read-only through the API", async ({ page }) => {
  await open(page, "?mode=view");
  expect((await call(page, "importXfdf", fixture("review.xfdf"))).code).toBe("READ_ONLY");
  expect((await call(page, "deleteAllAnnotations")).code).toBe("READ_ONLY");
  expect((await call(page, "setMode", "annotate")).ok).toBe(true);
  expect((await call(page, "importXfdf", fixture("review.xfdf"))).value).toBe(6);
  expect((await call(page, "setMode", "view")).ok).toBe(true);
  expect((await call(page, "deleteAllAnnotations")).code).toBe("READ_ONLY");
  expect(((await call(page, "getAnnotations")).value as unknown[]).length).toBe(6);
});

// Page text is read by background jobs, which the browser build has to run itself: 0.2.9 did not,
// so nothing could be copied or found.
test("the document's text can be copied and found", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "?mode=view");
  const box = await page.locator("iframe").first().boundingBox();
  if (!box) throw new Error("no iframe");
  await page.evaluate(() => navigator.clipboard.writeText("untouched"));
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.8);
  await expect.poll(async () => {
    // The pages are read after they are drawn, so an early copy can come before their text.
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+c");
    return page.evaluate(() => navigator.clipboard.readText());
  }).toMatch(/Page 1\s+Free PDF SDK synthetic fixture[^]*Page 3/);
  // Clears the selection; away from the first click, or the two make a double click.
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.9);
  await page.keyboard.press("Control+f");
  await page.waitForTimeout(500);
  expect(await highlighted(page), "nothing is highlighted before the search").toBeLessThan(50);
  await page.keyboard.type("synthetic", { delay: 30 });
  await page.keyboard.press("Enter");
  await expect.poll(() => highlighted(page), { message: "the match is highlighted" }).toBeGreaterThan(500);
});

test("view mode: shortcuts and clicks in the viewer change nothing", async ({ page }) => {
  await open(page);
  expect((await call(page, "importXfdf", fixture("review.xfdf"))).value).toBe(6);
  await call(page, "save"); // clean
  expect((await call(page, "setMode", "view")).ok).toBe(true);
  const frame = page.locator("iframe").first();
  const box = await frame.boundingBox();
  if (!box) throw new Error("no iframe");
  // Select a comment, then try to delete it, undo the import, and save.
  await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.45);
  for (const key of ["Delete", "Backspace", "Control+z", "Control+s", "Control+p", "n"]) await page.keyboard.press(key);
  await page.waitForTimeout(500);
  expect(((await call(page, "getAnnotations")).value as unknown[]).length).toBe(6);
  expect((await call(page, "isDirty")).value).toBe(false);
  expect((await events(page)).some((e) => e.name === "saveRequested")).toBe(false);
});

test("init with the owner password unlocks; a wrong one opens restricted and fires error", async ({ page }) => {
  await open(page, "?doc=protected-aes256-owner.pdf&password=fps-owner-secret");
  const loaded = (await events(page)).find((e) => e.name === "documentLoaded")?.data as { permissions: { canAnnotate: boolean } };
  expect(loaded.permissions.canAnnotate).toBe(true);
  expect(((await call(page, "getPermissions")).value as { canAnnotate: boolean }).canAnnotate).toBe(true);

  await open(page, "?doc=protected-aes256-owner.pdf&password=not-it");
  const err = (await events(page)).find((e) => e.name === "error")?.data as { code: string };
  expect(err.code).toBe("WRONG_PASSWORD");
  expect(((await call(page, "getPermissions")).value as { canAnnotate: boolean }).canAnnotate).toBe(false);
});

test("the viewer's own Save fires saveRequested with the PDF", async ({ page }) => {
  await open(page);
  expect((await call(page, "importXfdf", fixture("guest.xfdf"))).value).toBe(2);
  await expect.poll(async () => (await call(page, "isDirty")).value).toBe(true);
  const box = await page.locator("iframe").first().boundingBox();
  if (!box) throw new Error("no iframe");
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.85);
  await page.keyboard.press("Control+s");
  await expect.poll(async () => (await events(page)).find((e) => e.name === "saveRequested")?.data as { data?: number } | undefined).toBeTruthy();
  const saved = (await events(page)).find((e) => e.name === "saveRequested")?.data as { name: string; data: number };
  expect(saved.name).toBe("plain-3p.pdf");
  expect(saved.data).toBeGreaterThan(1000);
  await expect.poll(async () => (await call(page, "isDirty")).value).toBe(false);
});

test("a document that can't be fetched fires documentError", async ({ page }) => {
  await open(page, "?doc=none");
  const code = await page.evaluate(async () => {
    const v = (window as unknown as { fps: { viewer: { load: (d: unknown) => Promise<unknown> } } }).fps.viewer;
    try {
      await v.load({ url: "/fixtures/missing.pdf" });
      return "opened";
    } catch (e) {
      return (e as { code: string }).code;
    }
  });
  expect(code).toBe("FETCH_FAILED");
  const ev = (await events(page)).find((e) => e.name === "documentError")?.data as { code: string };
  expect(ev.code).toBe("FETCH_FAILED");
});

test("bad requests are typed errors", async ({ page }) => {
  await open(page);
  expect((await call(page, "setTheme", "blue")).code).toBe("BAD_REQUEST");
  expect((await call(page, "setMode", "draw")).code).toBe("BAD_REQUEST");
  expect((await call(page, "setAuthor", "   ")).code).toBe("BAD_REQUEST");
  expect((await call(page, "setDisabledElements", ["nope"])).code).toBe("BAD_REQUEST");
  expect((await call(page, "setDisabledElements", ["print", "tool:stamp"])).ok).toBe(true);
  expect((await call(page, "unlock", "x")).ok).toBe(true); // nothing to unlock: the permissions
  const raw = await page.evaluate(async () => {
    // A request with another protocol version, straight through postMessage.
    const v = (window as unknown as { fps: { viewer: { iframe: HTMLIFrameElement } } }).fps.viewer;
    const ch = new URL(v.iframe.src).hash.slice("#ch=".length);
    return new Promise((resolve) => {
      const onMessage = (e: MessageEvent): void => {
        if (e.data?.kind === "res" && e.data.id === 4242) {
          window.removeEventListener("message", onMessage);
          resolve(e.data.error?.code);
        }
      };
      window.addEventListener("message", onMessage);
      v.iframe.contentWindow?.postMessage({ fps: 99, ch, kind: "req", id: 4242, method: "version", params: {} }, location.origin);
    });
  });
  expect(raw).toBe("UNSUPPORTED_PROTOCOL");
});

test("documents that fail to open", async ({ page }) => {
  await open(page, "?doc=none");
  const bad = await page.evaluate(async () => {
    const v = (window as unknown as { fps: { viewer: { load: (d: unknown) => Promise<unknown> } } }).fps.viewer;
    try {
      await v.load({ data: new TextEncoder().encode("not a pdf at all"), name: "x.pdf" });
      return "opened";
    } catch (e) {
      return (e as { code: string }).code;
    }
  });
  expect(bad).toBe("LOAD_FAILED");
  expect((await events(page)).some((e) => e.name === "documentError")).toBe(true);
  expect((await call(page, "getPageCount")).code).toBe("NO_DOCUMENT");
});

test("two viewers on one page are isolated; destroy rejects pending calls", async ({ page }) => {
  await open(page);
  const result = await page.evaluate(async () => {
    const { FreePdf } = (window as unknown as { fps: { FreePdf: { init: (el: HTMLElement, o: unknown) => Promise<Record<string, (...a: unknown[]) => Promise<unknown>>> } } }).fps;
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;right:0;bottom:0;width:400px;height:300px";
    document.body.appendChild(host);
    const second = await FreePdf.init(host, { baseUrl: "/sdk/", mode: "annotate", document: { url: "/fixtures/plain-3p.pdf" } });
    const first = (window as unknown as { fps: { viewer: Record<string, (...a: unknown[]) => Promise<unknown>> } }).fps.viewer;
    const xfdf = await (await fetch("/fixtures/guest.xfdf")).text();
    await second.importXfdf!(xfdf);
    const counts = [((await first.getAnnotations!()) as unknown[]).length, ((await second.getAnnotations!()) as unknown[]).length];
    const pending = second.getAnnotations!();
    await second.destroy!();
    let code = "";
    try {
      await pending;
    } catch (e) {
      code = (e as { code: string }).code;
    }
    let after = "";
    try {
      await second.version!();
    } catch (e) {
      after = (e as { code: string }).code;
    }
    return { counts, code, after, frames: document.querySelectorAll("iframe").length };
  });
  expect(result.counts).toEqual([0, 2]);
  expect(result.code).toBe("DESTROYED");
  expect(result.after).toBe("DESTROYED");
  expect(result.frames).toBe(1);
});

test("init rejects a cross-origin baseUrl", async ({ page }) => {
  await open(page, "?doc=none");
  const code = await page.evaluate(async () => {
    const { FreePdf } = (window as unknown as { fps: { FreePdf: { init: (el: HTMLElement, o: unknown) => Promise<unknown> } } }).fps;
    try {
      await FreePdf.init(document.body, { baseUrl: "https://example.com/sdk/" });
      return "ok";
    } catch (e) {
      return (e as { code: string }).code;
    }
  });
  expect(code).toBe("BAD_REQUEST");
});

test("an export that asks where to save downloads its file", async ({ page }) => {
  await open(page, "?mode=organize");
  const box = await page.locator("iframe").first().boundingBox();
  if (!box) throw new Error("no iframe");
  // Export to Word from the command palette. The browser shows no save picker, so the viewer
  // hands the file over as a download under its suggested name, not to saveRequested.
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.waitForTimeout(500);
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(800);
  await page.keyboard.type("Export to Word", { delay: 40 });
  await page.waitForTimeout(800);
  const download = page.waitForEvent("download", { timeout: 60_000 });
  await page.keyboard.press("Enter");
  const file = await download;
  expect(file.suggestedFilename()).toBe("plain-3p.docx");
  const bytes = readFileSync(await file.path());
  expect(bytes.subarray(0, 2).toString("latin1"), "a Word file is a zip archive").toBe("PK");
  expect((await events(page)).some((e) => e.name === "saveRequested")).toBe(false);
});

/** A one-page PDF whose whole page is a link to `url`. */
function linkPdf(url: string): number[] {
  const content = "BT /F1 24 Tf 72 700 Td (The whole page is a link) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Annots [5 0 R] /Resources << /Font << /F1 6 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    `<< /Type /Annot /Subtype /Link /Rect [0 0 612 792] /Border [0 0 0] /A << /S /URI /URI (${url}) >> >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Array.from(Buffer.from(pdf, "latin1"));
}

test("a document's web link opens in a new tab that gets no handle on the viewer or the host page", async ({ page, context }) => {
  // Every frame's window.open calls, kept on the host page.
  await page.addInitScript(() => {
    const original = window.open.bind(window);
    window.open = (...args: Parameters<typeof window.open>) => {
      const top = window.top as (Window & { fpsOpens?: string[][] }) | null;
      if (top) (top.fpsOpens ??= []).push(args.map((a) => String(a)));
      return original(...args);
    };
  });
  const linked = "<!doctype html><title>Linked page</title>";
  await context.route("https://link-target.test/**", (route) => route.fulfill({ contentType: "text/html", body: linked }));
  await open(page, "?mode=view&doc=none");
  const pages = await page.evaluate(async (bytes) => {
    const v = (window as unknown as { fps: { viewer: { load: (d: unknown) => Promise<{ pageCount: number }> } } }).fps.viewer;
    return (await v.load({ data: new Uint8Array(bytes), name: "link.pdf" })).pageCount;
  }, linkPdf("https://link-target.test/page"));
  expect(pages).toBe(1);
  const box = await page.locator("iframe").first().boundingBox();
  if (!box) throw new Error("no iframe");
  const opens = (): Promise<string[][]> => page.evaluate(() => (window as unknown as { fpsOpens?: string[][] }).fpsOpens ?? []);
  // A click on the page asks "Open this web page?", and O, the letter of its Open link button, answers it. Until the
  // page is laid out the click finds no link, so the pair is tried again. The click lands beside the centred question.
  await expect
    .poll(async () => {
      if ((await opens()).length === 0) {
        await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.25);
        await page.waitForTimeout(1000);
        await page.keyboard.press("o");
        await page.waitForTimeout(1000);
      }
      return (await opens()).length;
    })
    .toBeGreaterThan(0);
  for (const [url, target, features] of await opens()) {
    expect(url).toBe("https://link-target.test/page");
    expect(target).toBe("_blank");
    expect(features?.split(",").sort()).toEqual(["noopener", "noreferrer"]);
  }
  // The opened page has no window.opener: no handle on the viewer's frame, nor through it on the host page.
  await expect.poll(() => context.pages().length).toBeGreaterThan(1);
  for (const tab of context.pages().filter((p) => p !== page)) {
    await tab.waitForLoadState("domcontentloaded");
    expect(await tab.evaluate(() => window.opener === null)).toBe(true);
  }
});

test("unsaved changes don't make the browser ask before the host page is left", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.type());
    void dialog.dismiss();
  });
  await open(page);
  // Restoring stored comments leaves unsaved changes, which the host decides about (isDirty, dirtyChanged).
  expect((await call(page, "importXfdf", fixture("review.xfdf"))).value).toBe(6);
  await expect.poll(async () => (await call(page, "isDirty")).value).toBe(true);
  // A click in the viewer gives its frame the user activation the browser's question needs.
  const box = await page.locator("iframe").first().boundingBox();
  if (!box) throw new Error("no iframe");
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.9);
  await page.waitForTimeout(1000);
  expect((await call(page, "isDirty")).value).toBe(true);
  // The browser asks when a beforeunload listener cancels the event: none does, in any frame.
  for (const frame of page.frames()) {
    const cancels = await frame.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(cancels, frame.url()).toBe(false);
  }
  // Leaving goes through, and nothing asked.
  await page.goto("about:blank");
  expect(dialogs).toEqual([]);
});

test("load() over a document with unsaved changes fires dirtyChanged before it resolves", async ({ page }) => {
  await open(page);
  expect((await call(page, "importXfdf", fixture("review.xfdf"))).value).toBe(6);
  await expect.poll(async () => (await events(page)).some((e) => e.name === "dirtyChanged" && (e.data as { dirty: boolean }).dirty)).toBe(true);
  const told = await page.evaluate(async () => {
    const fps = (window as unknown as { fps: { viewer: { load: (d: unknown) => Promise<unknown> }; events: Array<{ name: string; data: unknown }> } }).fps;
    await fps.viewer.load({ url: "/fixtures/plain-3p.pdf" });
    return fps.events.filter((e) => e.name === "dirtyChanged").map((e) => (e.data as { dirty: boolean }).dirty);
  });
  expect(told.at(-1), "the last dirtyChanged before load() resolved").toBe(false);
  expect((await call(page, "isDirty")).value).toBe(false);
});
