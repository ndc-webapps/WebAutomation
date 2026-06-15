/**
 * Self-contained inspector injected into the page with Playwright's
 * addInitScript. It must not reference any module-scope value because the
 * function body is serialized and executed inside the browser. It attaches:
 *   window.__apInspect(el)  -> rich element descriptor
 *   window.__apScanAll()    -> array of descriptors for useful elements
 */
export function installInspector(): void {
  const w = window as unknown as Record<string, unknown>;
  if (w.__apInstalled) {
    return;
  }
  w.__apInstalled = true;

  const trim = (value: string | null | undefined, max = 160) =>
    (value || "").replace(/\s+/g, " ").trim().slice(0, max);

  const escapeCss = (value: string) =>
    "CSS" in window && typeof CSS.escape === "function"
      ? CSS.escape(value)
      : value.replace(/["\\#.:,[\]>+~*'=]/g, "\\$&");

  const quoteXpath = (value: string) => {
    if (!value.includes("'")) {
      return `'${value}'`;
    }
    if (!value.includes('"')) {
      return `"${value}"`;
    }
    return `concat('${value.replace(/'/g, `', "'", '`)}')`;
  };

  const escJs = (value: string) => value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

  const looksAuto = (value: string) =>
    /[0-9]{4,}/.test(value) ||
    /^[a-z]+[-_][0-9a-f]{6,}$/i.test(value) ||
    /\b(ember|react|vue|ng|mui|css|jsx)[-_]?\d{2,}/i.test(value);

  const cssPath = (element: Element) => {
    if (element.id && !looksAuto(element.id)) {
      return `#${escapeCss(element.id)}`;
    }
    const parts: string[] = [];
    let current: Element | null = element;
    while (current && current.nodeType === 1 && parts.length < 6) {
      let part = current.tagName.toLowerCase();
      const testId = current.getAttribute("data-testid") || current.getAttribute("data-test");
      if (testId) {
        parts.unshift(`${part}[data-testid="${testId.replace(/"/g, '\\"')}"]`);
        break;
      }
      if (current.id && !looksAuto(current.id)) {
        parts.unshift(`#${escapeCss(current.id)}`);
        break;
      }
      if (current.classList.length) {
        const classes = Array.from(current.classList)
          .filter((cls) => !looksAuto(cls))
          .slice(0, 2)
          .map(escapeCss);
        if (classes.length) {
          part += `.${classes.join(".")}`;
        }
      }
      const parent: Element | null = current.parentElement;
      if (parent) {
        const sameTag = Array.from(parent.children).filter((child) => child.tagName === current!.tagName);
        if (sameTag.length > 1) {
          part += `:nth-of-type(${sameTag.indexOf(current) + 1})`;
        }
      }
      parts.unshift(part);
      current = parent;
    }
    return parts.join(" > ");
  };

  const fullXpath = (element: Element) => {
    const segments: string[] = [];
    let current: Element | null = element;
    while (current && current.nodeType === 1) {
      const tag = current.tagName.toLowerCase();
      const parent: Element | null = current.parentElement;
      if (!parent) {
        segments.unshift(tag);
        break;
      }
      const sameTag = Array.from(parent.children).filter((child) => child.tagName === current!.tagName);
      segments.unshift(`${tag}[${sameTag.indexOf(current) + 1}]`);
      current = parent;
    }
    return `/${segments.join("/")}`;
  };

  const relXpath = (element: Element, tag: string, text: string) => {
    const id = element.getAttribute("id");
    if (id && !looksAuto(id)) {
      return `//*[@id=${quoteXpath(id)}]`;
    }
    const testId = element.getAttribute("data-testid") || element.getAttribute("data-test");
    if (testId) {
      return `//${tag}[@data-testid=${quoteXpath(testId)}]`;
    }
    const name = element.getAttribute("name");
    if (name) {
      return `//${tag}[@name=${quoteXpath(name)}]`;
    }
    const aria = element.getAttribute("aria-label");
    if (aria) {
      return `//${tag}[@aria-label=${quoteXpath(aria)}]`;
    }
    if (text && text.length < 40) {
      return `//${tag}[normalize-space()=${quoteXpath(text)}]`;
    }
    const full = fullXpath(element).split("/").filter(Boolean);
    return `//${full.slice(-3).join("/")}`;
  };

  const roleFor = (element: Element, tag: string, inputType: string) => {
    const explicit = element.getAttribute("role");
    if (explicit) {
      return explicit;
    }
    if (tag === "button") return "button";
    if (tag === "a" && element.getAttribute("href")) return "link";
    if (tag === "select") return "combobox";
    if (tag === "textarea") return "textbox";
    if (tag === "img") return "img";
    if (tag === "input") {
      if (["submit", "button", "reset"].includes(inputType)) return "button";
      if (inputType === "checkbox") return "checkbox";
      if (inputType === "radio") return "radio";
      return "textbox";
    }
    return "";
  };

  const categoryFor = (element: Element, tag: string, inputType: string, role: string) => {
    const cls = (element.getAttribute("class") || "").toLowerCase();
    const id = (element.getAttribute("id") || "").toLowerCase();
    const alt = (element.getAttribute("alt") || "").toLowerCase();
    if (tag === "select" || role === "combobox") return "dropdown";
    if (inputType === "checkbox") return "checkbox";
    if (inputType === "radio") return "radio";
    if (tag === "button" || role === "button" || ["submit", "button", "reset"].includes(inputType)) return "button";
    if (tag === "input" || tag === "textarea") return "textbox";
    if (tag === "a") return "link";
    if (tag === "img" || role === "img") {
      if (/logo/.test(cls + id + alt)) return "logo";
      return "image";
    }
    if (tag === "table" || role === "table" || role === "grid") return "table";
    if (tag === "form") return "form";
    if (tag === "nav" || role === "menu" || role === "menubar" || role === "navigation") return "menu";
    if (role === "dialog" || role === "alertdialog" || /modal|dialog/.test(cls + id)) return "modal";
    if (["h1", "h2", "h3", "h4", "h5", "h6", "label", "p", "span", "strong", "summary"].includes(tag)) return "text";
    return "other";
  };

  const accessibleName = (element: Element) => {
    const id = element.getAttribute("id");
    const label = id ? document.querySelector(`label[for="${escapeCss(id)}"]`) : null;
    return trim(
      element.getAttribute("aria-label") ||
        label?.textContent ||
        element.getAttribute("placeholder") ||
        element.getAttribute("alt") ||
        element.textContent ||
        (element as HTMLInputElement).value,
      120,
    );
  };

  type Candidate = {
    type: "css" | "xpath" | "text" | "role";
    strategy: string;
    value: string;
    playwright: string;
    confidence: number;
  };

  const buildCandidates = (element: Element, tag: string, cssSelector: string, name: string) => {
    const candidates: Candidate[] = [];
    const testId = element.getAttribute("data-testid") || element.getAttribute("data-test");
    const id = element.getAttribute("id") || "";
    const elName = element.getAttribute("name") || "";
    const aria = element.getAttribute("aria-label") || "";
    const placeholder = element.getAttribute("placeholder") || "";
    const role = roleFor(element, tag, (element as HTMLInputElement).type || "");
    const text = trim(element.textContent, 80);
    const rel = relXpath(element, tag, text);
    const full = fullXpath(element);

    if (testId) {
      candidates.push({
        type: "css",
        strategy: "data-testid",
        value: `[data-testid="${testId}"]`,
        playwright: `page.getByTestId('${escJs(testId)}')`,
        confidence: 98,
      });
    }
    if (id) {
      candidates.push({
        type: "css",
        strategy: "id",
        value: `#${escapeCss(id)}`,
        playwright: `page.locator('#${escJs(escapeCss(id))}')`,
        confidence: looksAuto(id) ? 64 : 92,
      });
    }
    if (elName) {
      candidates.push({
        type: "css",
        strategy: "name",
        value: `${tag}[name="${elName}"]`,
        playwright: `page.locator('${escJs(`${tag}[name="${elName}"]`)}')`,
        confidence: 86,
      });
    }
    if (aria) {
      candidates.push({
        type: "css",
        strategy: "aria-label",
        value: `[aria-label="${aria}"]`,
        playwright: `page.getByLabel('${escJs(aria)}')`,
        confidence: 84,
      });
    }
    if (placeholder) {
      candidates.push({
        type: "css",
        strategy: "placeholder",
        value: `[placeholder="${placeholder}"]`,
        playwright: `page.getByPlaceholder('${escJs(placeholder)}')`,
        confidence: 80,
      });
    }
    if (role && name) {
      candidates.push({
        type: "role",
        strategy: "role",
        value: name,
        playwright: `page.getByRole('${escJs(role)}', { name: '${escJs(name)}' })`,
        confidence: 78,
      });
    }
    if (text && text.length > 0 && text.length < 60) {
      candidates.push({
        type: "text",
        strategy: "text",
        value: text,
        playwright: `page.getByText('${escJs(text)}')`,
        confidence: 60,
      });
    }
    if (cssSelector) {
      candidates.push({
        type: "css",
        strategy: "css",
        value: cssSelector,
        playwright: `page.locator('${escJs(cssSelector)}')`,
        confidence: 48,
      });
    }
    candidates.push({
      type: "xpath",
      strategy: "relative-xpath",
      value: rel,
      playwright: `page.locator('xpath=${escJs(rel)}')`,
      confidence: 36,
    });
    candidates.push({
      type: "xpath",
      strategy: "xpath",
      value: full,
      playwright: `page.locator('xpath=${escJs(full)}')`,
      confidence: 18,
    });

    candidates.sort((a, b) => b.confidence - a.confidence);
    return candidates;
  };

  const inspect = (element: Element) => {
    const tag = element.tagName.toLowerCase();
    const inputType = (element as HTMLInputElement).type || "";
    const role = roleFor(element, tag, inputType);
    const name = accessibleName(element);
    const cssSelector = cssPath(element);
    const candidates = buildCandidates(element, tag, cssSelector, name);
    const best = candidates[0];
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const visible = rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
    const dataAttributes: Record<string, string> = {};
    for (const attr of Array.from(element.attributes)) {
      if (attr.name.startsWith("data-")) {
        dataAttributes[attr.name] = attr.value;
      }
    }
    const confidence = best.confidence >= 80 ? "high" : best.confidence >= 50 ? "medium" : "low";

    return {
      tagName: tag,
      category: categoryFor(element, tag, inputType, role),
      id: trim(element.getAttribute("id")) || undefined,
      name: trim(element.getAttribute("name")) || undefined,
      className: trim(element.getAttribute("class")) || undefined,
      text: trim(element.textContent || (element as HTMLInputElement).value, 120) || undefined,
      ariaLabel: trim(element.getAttribute("aria-label")) || undefined,
      placeholder: trim(element.getAttribute("placeholder")) || undefined,
      role: role || undefined,
      type: inputType || undefined,
      title: trim(element.getAttribute("title")) || undefined,
      href: element.getAttribute("href") || undefined,
      src: element.getAttribute("src") || undefined,
      dataAttributes: Object.keys(dataAttributes).length ? dataAttributes : undefined,
      cssSelector,
      xpath: fullXpath(element),
      relativeXpath: relXpath(element, tag, trim(element.textContent, 80)),
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      visible,
      enabled: !(element as HTMLInputElement).disabled,
      recommendedLocator: best.playwright,
      locatorType: best.type,
      selector: best.value,
      confidence,
      confidenceScore: best.confidence,
      bestStrategy: best.strategy,
      candidates,
    };
  };

  const SCAN_SELECTOR = [
    "button",
    "a[href]",
    "input",
    "textarea",
    "select",
    "[role]",
    "[aria-label]",
    "[placeholder]",
    "[data-testid]",
    "[data-test]",
    "img",
    "table",
    "form",
    "nav",
    "summary",
    "label",
    "h1",
    "h2",
    "h3",
  ].join(",");

  w.__apInspect = (element: Element) => inspect(element);
  w.__apScanAll = () => {
    const out: ReturnType<typeof inspect>[] = [];
    const nodes = document.querySelectorAll(SCAN_SELECTOR);
    for (const element of Array.from(nodes)) {
      if (out.length >= 120) {
        break;
      }
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const visible = rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
      if (!visible) {
        continue;
      }
      out.push(inspect(element));
    }
    return out;
  };
}
