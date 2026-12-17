import { expect, test, type Locator, type Page } from "@playwright/test"

async function holdEnter(page: Page) {
  await page.keyboard.down("Enter")
  await page.keyboard.down("Enter")
  await page.keyboard.up("Enter")
}

async function wrapInForm(control: Locator, field?: string) {
  await control.evaluate((el, name) => {
    const form = document.createElement("form")
    form.innerHTML = '<button type="submit">Save</button>'
    form.addEventListener("submit", event => {
      event.preventDefault()
      form.dataset.saved = name ? String(new FormData(form).get(name)) : "submitted"
    })
    el.before(form)
    form.prepend(el)
  }, field)
  return control.locator("xpath=..")
}

const hasClass = async (
  locator: { evaluate: (fn: (el: Element, cls: string) => boolean, cls: string) => Promise<boolean> },
  className: string,
) => locator.evaluate((el: Element, cls: string) => el.classList.contains(cls), className)

test.describe("interactive previews", () => {
  test("docs and homepage follow the system dark theme without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({
      colorScheme: "dark",
      javaScriptEnabled: false,
    })

    const page = await context.newPage()

    await page.goto("/docs/")
    const docsBackground = await page
      .locator("html")
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--background").trim())
    const docsColorScheme = await page
      .locator("html")
      .evaluate((el) => getComputedStyle(el).colorScheme)

    expect(docsBackground).toBe("oklch(0.145 0 0)")
    expect(docsColorScheme).toBe("dark")

    await page.goto("/")
    const homeBackground = await page
      .locator("html")
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--background").trim())
    const heroBeforeContent = await page
      .locator(".hero-section")
      .evaluate((el) => getComputedStyle(el, "::before").content)

    expect(homeBackground).toBe("oklch(0.145 0 0)")
    expect(heroBeforeContent).toBe("none")

    await context.close()
  })

  test.beforeEach(async ({ page }) => {
    await page.goto("/docs/")
  })

  test("dialog opens and closes", async ({ page }) => {
    const root = page.locator("[data-slot='dialog']").first()
    const trigger = root.locator("[data-dialog-trigger]")
    const content = root.locator("[data-dialog-content]")
    await root.scrollIntoViewIfNeeded()
    expect(await hasClass(content, "hidden")).toBe(true)

    await trigger.click()
    expect(await hasClass(content, "hidden")).toBe(false)

    await page.keyboard.press("Escape")
    expect(await hasClass(content, "hidden")).toBe(true)
  })

  test("command events control dialog and select consistently", async ({ page }) => {
    const dialog = page.locator("[data-slot='dialog']").first()
    const dialogContent = dialog.locator("[data-dialog-content]")
    const select = page.locator("[data-slot='select']").first()
    const selectContent = select.locator("[data-select-content]")

    await dialog.scrollIntoViewIfNeeded()
    await page.evaluate(() => {
      const dispatch = (selector: string, command: string) => {
        const target = document.querySelector(selector)
        target?.dispatchEvent(
          new CustomEvent("cinder-ui:command", {
            bubbles: false,
            detail: { command },
          }),
        )
      }

      dispatch("[data-slot='dialog']", "open")
      dispatch("[data-slot='select']", "open")
    })

    expect(await hasClass(dialogContent, "hidden")).toBe(false)
    expect(await hasClass(selectContent, "hidden")).toBe(false)

    await page.evaluate(() => {
      const dispatch = (selector: string, command: string) => {
        const target = document.querySelector(selector)
        target?.dispatchEvent(
          new CustomEvent("cinder-ui:command", {
            bubbles: false,
            detail: { command },
          }),
        )
      }

      dispatch("[data-slot='dialog']", "close")
      dispatch("[data-slot='select']", "close")
    })

    expect(await hasClass(dialogContent, "hidden")).toBe(true)
    expect(await hasClass(selectContent, "hidden")).toBe(true)
  })

  test("drawer opens and closes via overlay", async ({ page }) => {
    const root = page.locator("[data-slot='drawer']").first()
    const trigger = root.locator("[data-drawer-trigger]")
    const content = root.locator("[data-drawer-content]")

    await root.scrollIntoViewIfNeeded()
    expect(await hasClass(content, "hidden")).toBe(true)

    await trigger.click()
    expect(await hasClass(content, "hidden")).toBe(false)

    await page.keyboard.press("Escape")
    expect(await hasClass(content, "hidden")).toBe(true)
  })

  test("sheet opens and closes via escape", async ({ page }) => {
    const root = page.locator("[data-slot='sheet']").first()
    const trigger = root.locator("[data-sheet-trigger]")
    const content = root.locator("[data-sheet-content]")

    await root.scrollIntoViewIfNeeded()
    expect(await hasClass(content, "hidden")).toBe(true)

    await trigger.click()
    expect(await hasClass(content, "hidden")).toBe(false)

    await page.keyboard.press("Escape")
    expect(await hasClass(content, "hidden")).toBe(true)
  })

  test("popover and dropdown toggle", async ({ page }) => {
    const popover = page.locator("[data-slot='popover']").first()
    const popoverTrigger = popover.locator("[data-popover-trigger]")
    const popoverContent = popover.locator("[data-popover-content]")

    await popover.scrollIntoViewIfNeeded()
    expect(await hasClass(popoverContent, "hidden")).toBe(true)
    await popoverTrigger.click()
    expect(await hasClass(popoverContent, "hidden")).toBe(false)
    await page.keyboard.press("Escape")
    expect(await hasClass(popoverContent, "hidden")).toBe(true)

    const dropdown = page.locator("[data-slot='dropdown-menu']").first()
    const dropdownTrigger = dropdown.locator("[data-dropdown-trigger]")
    const dropdownContent = dropdown.locator("[data-dropdown-content]")

    await dropdown.scrollIntoViewIfNeeded()
    expect(await hasClass(dropdownContent, "hidden")).toBe(true)
    await dropdownTrigger.click()
    expect(await hasClass(dropdownContent, "hidden")).toBe(false)
    await page.keyboard.press("Escape")
    expect(await hasClass(dropdownContent, "hidden")).toBe(true)
  })

  test("interactive hooks remain usable after the docs page re-renders", async ({ page }) => {
    const dialog = page.locator("[data-slot='dialog']").first()
    const select = page.locator("[data-slot='select']").filter({ has: page.locator("[data-slot='select-input'][name='plan']") }).first()
    const autocomplete = page.locator("[data-slot='autocomplete']").first()

    await page.locator(".theme-mode-btn[data-theme-mode='dark']").first().click()

    await dialog.locator("[data-dialog-trigger]").click()
    expect(await hasClass(dialog.locator("[data-dialog-content]"), "hidden")).toBe(false)
    await page.keyboard.press("Escape")
    expect(await hasClass(dialog.locator("[data-dialog-content]"), "hidden")).toBe(true)

    await select.locator("[data-select-trigger]").click()
    expect(await hasClass(select.locator("[data-select-content]"), "hidden")).toBe(false)
    const enterpriseOption = select.locator("[data-select-item][data-value='enterprise']")
    await expect(enterpriseOption).toBeVisible()
    await enterpriseOption.click()
    await expect(select.locator("[data-slot='select-input']")).not.toHaveValue("")

    await autocomplete.locator("[data-autocomplete-input]").fill("Leela")
    await autocomplete.locator("[data-slot='autocomplete-item'][data-value='leela']").click()
    await expect(autocomplete.locator("[data-slot='autocomplete-value']")).toHaveValue("leela")
  })

  test("select typeahead commits a single keystroke and restores trigger focus", async ({ page }) => {
    const select = page.locator("#team-plan")
    const trigger = select.locator("[data-select-trigger]")
    const value = select.locator("[data-slot='select-input']")
    await trigger.focus()
    await page.keyboard.press("f")
    await expect(select.locator("[data-value='free']")).toBeFocused()
    await expect(value).toHaveValue("pro")
    await page.keyboard.press("Enter")
    await expect(value).toHaveValue("free")
    await expect(trigger).toBeFocused()
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
  })

  test("select commits before a second Enter submits the form", async ({ page }) => {
    const select = page.locator("#team-plan")
    const form = await wrapInForm(select, "plan")
    const trigger = select.locator("[data-select-trigger]")
    await trigger.focus()
    await page.keyboard.type("Ent")
    await holdEnter(page)
    await expect(trigger).toBeFocused()
    await expect(select.locator("[data-slot='select-input']")).toHaveValue("enterprise")
    expect(await form.getAttribute("data-saved")).toBeNull()
    await page.keyboard.press("Enter")
    await expect(form).toHaveAttribute("data-saved", "enterprise")
  })

  for (const [kind, selector, query, label] of [
    ["autocomplete", "#team-owner", "Leela", "Turanga Leela"],
    ["combobox", "#plan", "Fr", "Free"],
  ]) {
    test(`${kind} keeps unmatched text open without submitting the form`, async ({ page }) => {
      const control = page.locator(selector)
      const form = await wrapInForm(control, kind === "autocomplete" ? "owner" : undefined)
      const input = control.getByRole("combobox")
      await input.focus()
      await page.keyboard.press("ControlOrMeta+a")
      await page.keyboard.type("zzz")
      await page.keyboard.press("Enter")
      expect(await form.getAttribute("data-saved")).toBeNull()
      await expect(input).toBeFocused()
      await expect(input).toHaveValue("zzz")
      await expect(input).toHaveAttribute("aria-expanded", "true")

      await page.keyboard.press("ControlOrMeta+a")
      await page.keyboard.type(query)
      await holdEnter(page)
      await expect(input).toHaveValue(label)
      await expect(input).toHaveAttribute("aria-expanded", "false")
      expect(await form.getAttribute("data-saved")).toBeNull()
      await page.keyboard.press("Enter")
      await expect(form).toHaveAttribute("data-saved", kind === "autocomplete" ? "leela" : "submitted")
    })
  }

  test("select opens from the keyboard and updates the hidden value", async ({ page }) => {
    const select = page.locator("#team-plan")
    const trigger = select.locator("[data-select-trigger]")
    const content = select.locator("[data-select-content]")
    const hiddenInput = select.locator("[data-slot='select-input']")

    await select.scrollIntoViewIfNeeded()
    expect(await hasClass(content, "hidden")).toBe(true)

    const initialValue = (await hiddenInput.inputValue()) ?? ""

    await trigger.focus()
    await page.keyboard.press("ArrowDown")
    expect(await hasClass(content, "hidden")).toBe(false)
    const highlightedSelectItem = select.locator("[data-select-item][data-highlighted='true']").first()
    await expect(highlightedSelectItem).toBeVisible()
    await expect(trigger).toHaveAttribute("aria-activedescendant", (await highlightedSelectItem.getAttribute("id"))!)

    const itemStates = await select.locator("[data-select-item]").evaluateAll((els) =>
      els.map((el) => ({
        selected: el.getAttribute("data-selected") === "true",
        disabled: el.getAttribute("data-disabled") === "true",
      })),
    )

    const enabledIndexes = itemStates.flatMap((item, index) => (item.disabled ? [] : [index]))
    const selectedIndex = itemStates.findIndex((item) => item.selected)
    const nextEnabledIndex = enabledIndexes.find((index) => index > selectedIndex)

    const targetIndex =
      nextEnabledIndex !== undefined
        ? nextEnabledIndex
        : enabledIndexes.find((index) => index < selectedIndex) ?? enabledIndexes[0]

    await select.locator("[data-select-item]").nth(targetIndex).click()

    await expect(hiddenInput).not.toHaveValue(initialValue)
    expect(await hasClass(content, "hidden")).toBe(true)
  })

  test("select clear button resets the hidden value", async ({ page }) => {
    const select = page.locator("[data-slot='select']").filter({ has: page.locator("[data-slot='select-input'][name='plan']") }).first()
    const hiddenInput = select.locator("[data-slot='select-input']")

    await select.scrollIntoViewIfNeeded()
    await expect(hiddenInput).not.toHaveValue("")

    await page.evaluate(() => {
      const target = document.querySelector("[data-slot='select']:has([data-slot='select-input'][name='plan'])")
      target?.dispatchEvent(
        new CustomEvent("cinder-ui:command", {
          bubbles: false,
          detail: { command: "clear" },
        }),
      )
    })

    await expect(hiddenInput).toHaveValue("")
  })

  test("combobox filters and selects", async ({ page }) => {
    const combo = page.locator("[data-slot='combobox']").first()
    const input = combo.locator("[data-combobox-input]")
    const content = combo.locator("[data-combobox-content]")
    const freeItem = combo.locator("[data-slot='combobox-item'][data-value='Free']")

    await combo.scrollIntoViewIfNeeded()
    await input.click()
    expect(await hasClass(content, "hidden")).toBe(false)

    await input.fill("Fr")
    await expect(freeItem).toHaveAttribute("data-highlighted", "true")
    const itemStates = await combo.locator("[data-slot='combobox-item']").evaluateAll((els) =>
      els.map((el) => ({
        text: (el.textContent || "").trim(),
        hidden: el.classList.contains("hidden"),
      })),
    )

    const free = itemStates.find((item) => item.text === "Free")
    const pro = itemStates.find((item) => item.text === "Pro")

    expect(free?.hidden).toBe(false)
    expect(pro?.hidden).toBe(true)

    await page.keyboard.press("Enter")
    await expect(input).toHaveValue("Free")
    expect(await hasClass(content, "hidden")).toBe(true)
  })

  test("combobox escape and outside click restore the committed value", async ({ page }) => {
    const combo = page.locator("[data-slot='combobox']").first()
    const input = combo.locator("[data-combobox-input]")

    await combo.scrollIntoViewIfNeeded()
    await expect(input).toHaveValue("Pro")

    await input.click()
    await input.fill("Fr")
    await expect(combo.locator("[data-slot='combobox-item'][data-value='Free']")).toHaveAttribute("data-highlighted", "true")

    await page.keyboard.press("Escape")
    await expect(input).toHaveValue("Pro")

    await input.click()
    await input.fill("Fr")
    await page.mouse.click(5, 5)
    await expect(input).toHaveValue("Pro")
  })

  test("autocomplete filters, implicitly highlights, and updates the hidden value", async ({ page }) => {
    const autocomplete = page.locator("#team-owner")
    const input = autocomplete.locator("[data-autocomplete-input]")
    const content = autocomplete.locator("[data-autocomplete-content]")
    const hiddenInput = autocomplete.locator("[data-slot='autocomplete-value']")

    await autocomplete.scrollIntoViewIfNeeded()
    await input.click()
    expect(await hasClass(content, "hidden")).toBe(false)

    await input.fill("Leela")
    const highlightedAutocompleteItem = autocomplete.locator("[data-slot='autocomplete-item'][data-highlighted='true']").first()
    await expect(highlightedAutocompleteItem).toBeVisible()
    await expect(input).toHaveAttribute("aria-activedescendant", (await highlightedAutocompleteItem.getAttribute("id"))!)
    const itemStates = await autocomplete.locator("[data-slot='autocomplete-item']").evaluateAll((els) =>
      els.map((el) => ({
        text: el.getAttribute("data-label") || (el.textContent || "").trim(),
        hidden: el.classList.contains("hidden"),
      })),
    )

    const fry = itemStates.find((item) => item.text.includes("Fry"))
    const leela = itemStates.find((item) => item.text.includes("Leela"))

    expect(fry?.hidden).toBe(true)
    expect(leela?.hidden).toBe(false)

    await page.keyboard.press("Enter")
    await expect(input).toHaveValue("Turanga Leela")
    await expect(hiddenInput).toHaveValue("leela")
  })

  test("autocomplete escape and outside click restore the committed selection", async ({ page }) => {
    const autocomplete = page.locator("#team-owner")
    const input = autocomplete.locator("[data-autocomplete-input]")
    const hiddenInput = autocomplete.locator("[data-slot='autocomplete-value']")

    await autocomplete.scrollIntoViewIfNeeded()
    await expect(input).toHaveValue("Philip J. Fry")
    await expect(hiddenInput).toHaveValue("fry")

    await input.click()
    await input.fill("Leela")
    await page.keyboard.press("Escape")
    await expect(input).toHaveValue("Philip J. Fry")
    await expect(hiddenInput).toHaveValue("fry")

    await input.click()
    await input.fill("Leela")
    await page.mouse.click(5, 5)
    await expect(input).toHaveValue("Philip J. Fry")
    await expect(hiddenInput).toHaveValue("fry")
  })

  test("autocomplete server search keeps all supplied results and selects the first result", async ({ page }) => {
    await page.goto("/docs/forms-autocomplete/")
    const autocomplete = page.locator("#team-owner")
    await autocomplete.evaluate((el) => el.setAttribute("data-filter", "false"))
    const input = autocomplete.locator("[data-autocomplete-input]")
    const hiddenInput = autocomplete.locator("[data-slot='autocomplete-value']")

    await expect(autocomplete).toHaveAttribute("data-filter", "false")
    await input.fill("no label or keyword matches")
    const items = autocomplete.locator("[data-autocomplete-item]")
    await expect(autocomplete.locator("[data-autocomplete-item]:visible")).toHaveCount(await items.count())
    await expect(items.first()).toHaveAttribute("data-value", "fry")
    await expect(autocomplete.locator("[data-slot='autocomplete-empty']")).toBeHidden()
    await input.press("Enter")
    await expect(hiddenInput).toHaveValue("fry")
    await expect(input).toHaveValue("Philip J. Fry")

    await input.fill("another query")
    await input.press("Escape")
    await expect(hiddenInput).toHaveValue("fry")
    await expect(input).toHaveValue("Philip J. Fry")
  })

  for (const mode of ["demo", "static"]) {
    const url = `/docs/forms-autocomplete/${mode === "static" ? "?static=1" : ""}`

    test(`${mode} autocomplete simulates on-demand server search`, async ({ page }) => {
      await page.goto(url)
      await page.clock.install()
      const autocomplete = page.locator("#on-demand-owner-search")
      const input = autocomplete.locator("[data-autocomplete-input]")
      const items = autocomplete.locator("[data-autocomplete-item]:visible")
      const search = autocomplete.getByRole("button", { name: "Search", exact: true })
      const loading = autocomplete.getByRole("status")

      await input.fill("captain")
      // Let a simulated response window pass: typing alone must not search.
      await page.clock.fastForward(1000)
      await expect(items).toHaveCount(24)
      await expect(loading).toBeHidden()

      await input.press("Enter")
      await expect(loading).toBeVisible()
      await expect(search).toBeDisabled()
      await expect(items).toHaveCount(2)
      await expect(items.first()).toHaveAttribute("data-label", "Turanga Leela")
      await expect(items.last()).toHaveAttribute("data-label", "Zapp Brannigan")
      await expect(search).toBeEnabled()

      await input.fill("no-such-person")
      await search.click()
      await expect(loading).toBeVisible()
      await expect(items).toHaveCount(0)
      await expect(autocomplete.locator("[data-slot='autocomplete-empty']")).toBeVisible()

      await input.fill("courier")
      await search.click()
      await expect(items).toHaveCount(1)
      await expect(items).toHaveAttribute("data-label", "Philip J. Fry")
      await input.focus()
      await input.press("ArrowDown")
      await page.keyboard.press("Enter")
      await expect(autocomplete.locator("[data-slot='autocomplete-value']")).toHaveValue("fry")
      await expect(autocomplete).toHaveAttribute("data-state", "closed")
    })

    test(`${mode} autocomplete simulates debounced server search`, async ({ page }) => {
      await page.goto(url)
      await page.clock.install()
      const autocomplete = page.locator("#owner-search")
      const input = autocomplete.locator("[data-autocomplete-input]")
      const items = autocomplete.locator("[data-autocomplete-item]:visible")
      await input.fill("captain")
      await expect(autocomplete.getByRole("status")).toBeVisible()
      await page.clock.fastForward(400)
      await input.fill("physician")
      await page.clock.fastForward(400)
      await expect(autocomplete.getByRole("status")).toBeVisible()
      await expect(items).toHaveCount(0)
      await page.clock.fastForward(400)
      await expect(items).toHaveCount(1)
      await expect(items).toHaveAttribute("data-label", "Dr. John Zoidberg")
      await items.click()
      await expect(autocomplete.locator("[data-slot='autocomplete-value']")).toHaveValue("zoidberg")
      await expect(input).toHaveValue("Dr. John Zoidberg")
    })
  }

  test("popup typing selects a match before Enter submits the form", async ({ page }) => {
    await page.goto("/docs/forms-autocomplete/")
    const popup = page.locator("#country-search")
    const trigger = popup.locator("[data-autocomplete-trigger]")
    const input = popup.locator("[data-autocomplete-input]")
    const form = await wrapInForm(popup, "country")
    const save = form.locator("button[type=submit]")
    await save.evaluate(button => button.setAttribute("disabled", ""))
    await trigger.focus()
    await page.keyboard.type("zzz")
    await page.keyboard.press("Enter")
    await expect(input).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(trigger).toBeFocused()
    await page.keyboard.type("New")
    await expect(input).toBeFocused()
    await expect(input).toHaveValue("New")
    await page.keyboard.press("Enter")
    await expect(trigger).toBeFocused()
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
    await expect(popup.locator("[data-slot='autocomplete-value']")).toHaveValue("nz")
    await page.keyboard.press("Enter")
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
    expect(await form.getAttribute("data-saved")).toBeNull()
    await save.evaluate(button => button.removeAttribute("disabled"))
    await page.keyboard.press("Enter")
    await expect(form).toHaveAttribute("data-saved", "nz")
  })

  test("autocomplete popup trigger reopens the searchable list", async ({ page }) => {
    await page.goto("/docs/forms-autocomplete/")

    const autocomplete = page.locator("#country-search")
    const trigger = autocomplete.locator("[data-autocomplete-trigger]")
    const input = autocomplete.locator("[data-autocomplete-input]")
    const content = autocomplete.locator("[data-autocomplete-content]")

    await autocomplete.scrollIntoViewIfNeeded()
    await expect(content).toBeHidden()
    await expect(trigger).toHaveAttribute("aria-expanded", "false")

    await trigger.click()
    await expect(content).toBeVisible()
    await trigger.click()
    await expect(content).toBeHidden()
    await trigger.click()
    await expect(content).toBeVisible()
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    await expect(input).toBeFocused()

    await input.fill("New")
    await expect(autocomplete.locator("[data-slot='autocomplete-item'][data-value='nz']")).toHaveAttribute(
      "data-highlighted",
      "true",
    )
  })

  test("input group owns the autocomplete popup focus ring", async ({ page, browserName }) => {
    await page.goto("/docs/forms-input_group/")

    const autocomplete = page.locator("#group-country-search")
    const group = autocomplete.locator("xpath=..")
    const trigger = autocomplete.locator("[data-autocomplete-trigger]")

    await group.scrollIntoViewIfNeeded()
    const restingGroupShadow = await group.evaluate((el) => getComputedStyle(el).boxShadow)

    await trigger.focus()
    // macOS WebKit uses Option+Tab to include buttons in keyboard navigation.
    const tab = browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab"
    await page.keyboard.press(tab)
    await page.keyboard.press(`Shift+${tab}`)

    await expect(trigger).toBeFocused()
    expect(await trigger.evaluate((el) => el.matches(":focus-visible"))).toBe(true)

    await expect.poll(() => group.evaluate((el) => getComputedStyle(el).boxShadow)).toContain("3px")

    const focusedGroupShadow = await group.evaluate((el) => getComputedStyle(el).boxShadow)
    const focusedTriggerShadow = await trigger.evaluate((el) => getComputedStyle(el).boxShadow)

    expect(focusedGroupShadow).not.toBe(restingGroupShadow)
    expect(focusedTriggerShadow).not.toMatch(/[1-9]\d*px/)
  })

  test("input group preserves a fixed-width native select beside a filling input", async ({ page }) => {
    await page.goto("/docs/forms-input_group/")

    const example = page.locator('[data-component-example][data-example-title="Select + input"]')
    const group = example.locator('[data-slot="input-group"]')
    const selectWrapper = group.locator('[data-slot="native-select-wrapper"]')
    const select = selectWrapper.locator('[data-slot="native-select"]')
    const input = group.locator('[data-slot="input"]')

    await group.scrollIntoViewIfNeeded()

    const [groupBox, selectWrapperBox, selectBox, inputBox] = await Promise.all([
      group.boundingBox(),
      selectWrapper.boundingBox(),
      select.boundingBox(),
      input.boundingBox(),
    ])

    expect(groupBox).not.toBeNull()
    expect(selectWrapperBox).not.toBeNull()
    expect(selectBox).not.toBeNull()
    expect(inputBox).not.toBeNull()

    expect(selectBox!.width).toBeCloseTo(128, 0)
    expect(Math.abs(selectWrapperBox!.width - selectBox!.width)).toBeLessThanOrEqual(1)
    expect(inputBox!.width).toBeGreaterThan(selectBox!.width)
    expect(Math.abs(selectWrapperBox!.width + inputBox!.width - groupBox!.width)).toBeLessThanOrEqual(2)
  })

  test("tabs switch active panel content", async ({ page }) => {
    await page.goto("/docs/navigation-tabs/")

    const tabs = page
      .locator("[data-slot='tabs']")
      .filter({ hasText: "Overview content" })
      .first()
    const overviewTrigger = tabs.locator("[data-slot='tabs-trigger']").first()
    const usageTrigger = tabs.locator("[data-slot='tabs-trigger']").nth(1)
    const overviewPanel = tabs.locator("[data-slot='tabs-content']").first()
    const usagePanel = tabs.locator("[data-slot='tabs-content']").nth(1)

    await tabs.scrollIntoViewIfNeeded()
    await expect(overviewTrigger).toHaveAttribute("aria-selected", "true")
    await expect(usageTrigger).toHaveAttribute("aria-selected", "false")
    await expect(overviewPanel).toBeVisible()
    await expect(usagePanel).toHaveClass(/hidden/)

    await usageTrigger.click()

    await expect(overviewTrigger).toHaveAttribute("aria-selected", "false")
    await expect(usageTrigger).toHaveAttribute("aria-selected", "true")
    await expect(overviewPanel).toHaveClass(/hidden/)
    await expect(usagePanel).toBeVisible()
  })

  test("carousel previous and next controls update the active slide", async ({ page }) => {
    await page.goto("/docs/advanced-carousel/")

    const carousel = page.locator("[data-slot='carousel']").first()
    const track = carousel.locator("[data-carousel-track]")
    const prev = carousel.locator("[data-carousel-prev]")
    const next = carousel.locator("[data-carousel-next]")
    const items = carousel.locator("[data-slot='carousel-item']")

    await carousel.scrollIntoViewIfNeeded()
    const lastIndex = (await items.count()) - 1
    expect(await track.evaluate((el) => (el as HTMLElement).style.transform)).toBe("translateX(0%)")

    await next.click()
    expect(await track.evaluate((el) => (el as HTMLElement).style.transform)).toBe("translateX(-100%)")

    await prev.click()
    expect(await track.evaluate((el) => (el as HTMLElement).style.transform)).toBe("translateX(0%)")

    await prev.click()
    expect(await track.evaluate((el) => (el as HTMLElement).style.transform)).toBe(`translateX(-${lastIndex * 100}%)`)
  })

  test("disabled listbox items are skipped by keyboard navigation", async ({ page }) => {
    const select = page.locator("[data-slot='select']").filter({ has: page.locator("[data-slot='select-input'][name='plan']") }).first()
    const trigger = select.locator("[data-select-trigger]")

    await select.scrollIntoViewIfNeeded()
    await trigger.focus()
    await page.keyboard.press("ArrowDown")

    const highlighted = select.locator("[data-select-item][data-highlighted='true']").first()
    await expect(highlighted).toBeVisible()
    await expect(highlighted).not.toHaveAttribute("data-disabled", "true")
  })

  test("theme controls apply mode, color, and radius", async ({ page }) => {
    await page.locator(".theme-mode-btn[data-theme-mode='dark']").first().click()
    await expect(page.locator("html")).toHaveClass(/dark/)
    const sidebar = await page
      .locator("html")
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--sidebar").trim())
    expect(sidebar).toBe("oklch(0.145 0 0)")

    await page.locator("#theme-color [data-select-trigger]").click()
    await page.locator("#theme-color [data-select-item][data-value='zinc']").click()
    const primary = await page
      .locator("html")
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--primary").trim())
    expect(primary).toBe("oklch(0.92 0.004 286.32)")

    await page.locator("#theme-radius [data-select-trigger]").click()
    await page.locator("#theme-radius [data-select-item][data-value='vega']").click()
    const radius = await page
      .locator("html")
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--radius").trim())
    expect(radius).toBe("1rem")
  })

  test("stored theme settings restore the visible docs control state", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("cui:theme:mode", "dark")
      localStorage.setItem("cui:theme:color", "zinc")
      localStorage.setItem("cui:theme:radius", "vega")
    })

    await page.goto("/docs/advanced-sidebar_main")

    await expect(page.locator(".theme-mode-btn[data-theme-mode='dark']").first()).toHaveAttribute(
      "data-active",
      "true",
    )
    await expect(page.locator("#theme-color [data-slot='select-value']")).toHaveText("Zinc")
    await expect(page.locator("#theme-radius [data-slot='select-value']")).toHaveText("XL (16px / 1rem)")
    await expect(page.locator("#theme-color [data-slot='select-input']")).toHaveValue("zinc")
    await expect(page.locator("#theme-radius [data-slot='select-input']")).toHaveValue("vega")
  })

  test("homepage and docs share the same theme mode controls", async ({ page }) => {
    await page.goto("/")

    const homeToggle = page.locator(".site-theme-toggle")
    await expect(homeToggle.locator(".theme-mode-btn")).toHaveCount(3)

    await homeToggle.locator(".theme-mode-btn[data-theme-mode='dark']").click()
    await expect(page.locator("html")).toHaveClass(/dark/)

    await page.goto("/docs/")
    await expect(page.locator(".theme-mode-btn[data-theme-mode='dark']").first()).toHaveAttribute(
      "data-active",
      "true",
    )
  })

  test("sidebar collapses and expands from its trigger", async ({ page }) => {
    const sidebar = page.locator("#workspace-shell-sidebar")
    const trigger = sidebar.locator("[data-sidebar-trigger]").first()
    const labels = sidebar.locator("[data-sidebar-label]")

    await sidebar.scrollIntoViewIfNeeded()
    await expect(sidebar).toHaveAttribute("data-state", "expanded")
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    await expect(labels.first()).toBeVisible()

    await trigger.click()
    await expect(sidebar).toHaveAttribute("data-state", "collapsed")
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
    await expect(labels.first()).toBeHidden()

    await page.evaluate(() => {
      const target = document.querySelector("#workspace-shell-sidebar")
      target?.dispatchEvent(
        new CustomEvent("cinder-ui:command", {
          bubbles: false,
          detail: { command: "expand" },
        }),
      )
    })

    await expect(sidebar).toHaveAttribute("data-state", "expanded")
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    await expect(labels.first()).toBeVisible()
  })

  test("custom sidebar trigger is keyboard interactive", async ({ page }) => {
    await page.goto("/docs/advanced-sidebar_trigger")

    const sidebar = page.locator("#sidebar-trigger-custom-example")
    const trigger = sidebar.locator("[data-sidebar-trigger]").first()

    await sidebar.scrollIntoViewIfNeeded()
    await expect(trigger).toHaveAttribute("role", "button")
    await expect(trigger).toHaveAttribute("tabindex", "0")
    await expect(sidebar).toHaveAttribute("data-state", "expanded")

    await trigger.focus()
    await page.keyboard.press("Enter")
    await expect(sidebar).toHaveAttribute("data-state", "collapsed")

    await page.keyboard.press("Space")
    await expect(sidebar).toHaveAttribute("data-state", "expanded")
  })

  test("controlled sidebar waits for server state instead of toggling locally", async ({ page }) => {
    await page.goto("/docs/advanced-sidebar_layout")

    const sidebar = page.locator("#server-controlled-sidebar")
    const trigger = sidebar.locator("[data-sidebar-trigger]").first()

    await sidebar.scrollIntoViewIfNeeded()
    await expect(sidebar).toHaveAttribute("data-sidebar-controlled", "")
    await expect(sidebar).toHaveAttribute("data-state", "collapsed")
    await expect(trigger).toHaveAttribute("aria-expanded", "false")

    await trigger.click()

    await expect(sidebar).toHaveAttribute("data-state", "collapsed")
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
  })

  test("collapsible sidebar items toggle nested children", async ({ page }) => {
    await page.goto("/docs/advanced-sidebar_layout")

    const disclosure = page.locator("#workspace-shell-sidebar [data-slot='sidebar-item-disclosure']").first()
    const trigger = disclosure.locator("summary")
    const child = disclosure.getByText("History", { exact: true })

    await disclosure.scrollIntoViewIfNeeded()
    await expect(disclosure).toHaveAttribute("open", "")
    await expect(child).toBeVisible()

    await trigger.click()
    await expect(disclosure).not.toHaveAttribute("open", "")
    await expect(child).toBeHidden()

    await trigger.click()
    await expect(disclosure).toHaveAttribute("open", "")
    await expect(child).toBeVisible()
  })

  test("sidebar profile menu opens from its footer trigger", async ({ page }) => {
    await page.goto("/docs/")
    await page.getByRole("link", { name: "sidebar_profile_menu", exact: true }).click()

    const menu = page.locator("#sidebar-profile-menu-example")
    const trigger = menu.locator("[data-dropdown-trigger]")
    const content = menu.locator("[data-dropdown-content]")

    await menu.scrollIntoViewIfNeeded()
    expect(await hasClass(content, "hidden")).toBe(true)

    await trigger.click()
    expect(await hasClass(content, "hidden")).toBe(false)
    await expect(content.getByText("Account")).toBeVisible()
    await expect(content.getByText("Billing")).toBeVisible()

    await page.keyboard.press("Escape")
    expect(await hasClass(content, "hidden")).toBe(true)
  })

  test("command palette opens from sidebar trigger", async ({ page }) => {
    await page.goto("/docs/")

    const trigger = page.locator("[data-open-command-palette]").first()
    const shell = page.locator(".docs-k")
    const input = page.locator(".docs-k-input")
    const listItems = page.locator(".docs-k-item")

    // Wait for the command palette JS to initialise (it creates the .docs-k shell)
    await shell.waitFor({ state: "attached" })

    await trigger.scrollIntoViewIfNeeded()
    await expect(trigger).toBeVisible()

    await trigger.click()

    await expect(shell).toBeVisible()
    await expect(shell).not.toHaveClass(/hidden/)
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    await expect(input).toBeFocused()
    await expect(listItems.first()).toBeVisible()

    await page.keyboard.press("Escape")
    await expect(shell).toHaveClass(/hidden/)
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
  })

  test("command palette opens from homepage trigger and keyboard shortcut", async ({ page }) => {
    await page.goto("/")

    const trigger = page.locator("[data-open-command-palette]").first()
    const shell = page.locator(".docs-k")
    const input = page.locator(".docs-k-input")
    const listItems = page.locator(".docs-k-item")

    await shell.waitFor({ state: "attached" })

    await expect(trigger).toBeVisible()
    await trigger.click()

    await expect(shell).toBeVisible()
    await expect(input).toBeFocused()
    await expect(listItems.first()).toContainText("Overview")

    await page.keyboard.press("Escape")
    await expect(shell).toHaveClass(/hidden/)

    await page.keyboard.press("ControlOrMeta+K")
    await expect(shell).toBeVisible()
    await input.fill("Forms.input")
    await expect(listItems.first()).toContainText("Forms.input")
  })

  test("dialog applies inert to background when open", async ({ page }) => {
    const root = page.locator("[data-slot='dialog']").first()
    const trigger = root.locator("[data-dialog-trigger]")
    const content = root.locator("[data-dialog-content]")

    await root.scrollIntoViewIfNeeded()
    await trigger.click()
    await expect(content).toBeVisible()

    const hasInertSiblings = await root.evaluate((el) => {
      let current: Element | null = el
      while (current && current !== document.body) {
        const parent: Element | null = current.parentElement
        if (parent) {
          for (const sibling of Array.from(parent.children)) {
            if (sibling !== current && sibling instanceof HTMLElement && sibling.inert) {
              return true
            }
          }
        }
        current = parent
      }
      return false
    })

    expect(hasInertSiblings).toBe(true)

    await page.keyboard.press("Escape")
    await expect(content).toBeHidden()

    const hasInertAfterClose = await root.evaluate((el) => {
      let current: Element | null = el
      while (current && current !== document.body) {
        const parent: Element | null = current.parentElement
        if (parent) {
          for (const sibling of Array.from(parent.children)) {
            if (sibling !== current && sibling instanceof HTMLElement && sibling.inert) {
              return true
            }
          }
        }
        current = parent
      }
      return false
    })

    expect(hasInertAfterClose).toBe(false)
  })

  test("drawer applies inert to background when open", async ({ page }) => {
    const root = page.locator("[data-slot='drawer']").first()
    const trigger = root.locator("[data-drawer-trigger]")
    const content = root.locator("[data-drawer-content]")

    await root.scrollIntoViewIfNeeded()
    await trigger.click()
    await expect(content).toBeVisible()

    const hasInertSiblings = await root.evaluate((el) => {
      let current: Element | null = el
      while (current && current !== document.body) {
        const parent: Element | null = current.parentElement
        if (parent) {
          for (const sibling of Array.from(parent.children)) {
            if (sibling !== current && sibling instanceof HTMLElement && sibling.inert) {
              return true
            }
          }
        }
        current = parent
      }
      return false
    })

    expect(hasInertSiblings).toBe(true)

    await page.keyboard.press("Escape")
    await expect(content).toBeHidden()

    const hasInertAfterClose = await root.evaluate((el) => {
      let current: Element | null = el
      while (current && current !== document.body) {
        const parent: Element | null = current.parentElement
        if (parent) {
          for (const sibling of Array.from(parent.children)) {
            if (sibling !== current && sibling instanceof HTMLElement && sibling.inert) {
              return true
            }
          }
        }
        current = parent
      }
      return false
    })

    expect(hasInertAfterClose).toBe(false)
  })

  test("pre-existing inert elements stay inert after modal closes", async ({ page }) => {
    const root = page.locator("[data-slot='dialog']").first()
    const trigger = root.locator("[data-dialog-trigger]")

    await root.scrollIntoViewIfNeeded()

    await page.evaluate(() => {
      const footer = document.querySelector("footer")
      if (footer) (footer as HTMLElement).inert = true
    })

    await trigger.click()
    await page.keyboard.press("Escape")

    const footerStillInert = await page.evaluate(() => {
      const footer = document.querySelector("footer")
      return footer ? (footer as HTMLElement).inert : false
    })

    expect(footerStillInert).toBe(true)

    await page.evaluate(() => {
      const footer = document.querySelector("footer")
      if (footer) (footer as HTMLElement).inert = false
    })
  })
})

test.describe("select highlight and keyboard behavior", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/docs/")
  })

  test("only one item is highlighted at a time via keyboard", async ({ page }) => {
    const select = page.locator("#team-plan")
    const trigger = select.locator("[data-select-trigger]")
    const items = select.locator("[data-select-item]")

    await select.scrollIntoViewIfNeeded()
    await trigger.focus()
    await page.keyboard.press("ArrowDown")

    // Press down a couple of times
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("ArrowDown")

    await expect(select.locator("[data-select-item][data-highlighted='true']")).toHaveCount(1)
  })

  test("selected item shows check icon but no background highlight", async ({ page }) => {
    const select = page.locator("#team-plan")
    const trigger = select.locator("[data-select-trigger]")

    await select.scrollIntoViewIfNeeded()
    await trigger.click()

    // "pro" is the pre-selected value
    const selectedItem = select.locator("[data-select-item][data-value='pro']")
    const checkIcon = selectedItem.locator("[data-slot='select-check']")

    // Check icon should be visible for the selected item
    await expect(checkIcon).toBeVisible()

    // Selected item should NOT have highlighted=true (no background)
    await expect(selectedItem).not.toHaveAttribute("data-highlighted", "true")
  })

  test("non-selected items have check icon hidden", async ({ page }) => {
    const select = page.locator("#team-plan")
    const trigger = select.locator("[data-select-trigger]")

    await select.scrollIntoViewIfNeeded()
    await trigger.click()

    const freeItem = select.locator("[data-select-item][data-value='free']")
    const checkIcon = freeItem.locator("[data-slot='select-check']")

    await expect(checkIcon).toBeHidden()
  })

  test("keyboard navigation moves highlight between items", async ({ page }) => {
    const select = page.locator("#team-plan")
    const trigger = select.locator("[data-select-trigger]")

    await select.scrollIntoViewIfNeeded()
    await trigger.focus()
    await page.keyboard.press("ArrowDown")

    // Get initial highlighted item
    const firstHighlighted = await select
      .locator("[data-select-item][data-highlighted='true']")
      .first()
      .getAttribute("data-value")

    // Move down
    await page.keyboard.press("ArrowDown")

    const secondHighlighted = await select
      .locator("[data-select-item][data-highlighted='true']")
      .first()
      .getAttribute("data-value")

    // Highlighted item should have changed
    expect(firstHighlighted).not.toBe(secondHighlighted)
  })

  test("selecting an item updates check icon position", async ({ page }) => {
    const select = page.locator("#team-plan")
    const trigger = select.locator("[data-select-trigger]")

    await select.scrollIntoViewIfNeeded()
    await trigger.click()

    // Initially "pro" has the visible check
    await expect(select.locator("[data-select-item][data-value='pro'] [data-slot='select-check']")).toBeVisible()
    await expect(select.locator("[data-select-item][data-value='free'] [data-slot='select-check']")).toBeHidden()

    // Select "free"
    await select.locator("[data-select-item][data-value='free']").click()

    // Re-open to verify
    await trigger.click()

    await expect(select.locator("[data-select-item][data-value='free'] [data-slot='select-check']")).toBeVisible()
    await expect(select.locator("[data-select-item][data-value='pro'] [data-slot='select-check']")).toBeHidden()
  })

  test("Enter key selects the highlighted item and closes", async ({ page }) => {
    const select = page.locator("#team-plan")
    const trigger = select.locator("[data-select-trigger]")
    const content = select.locator("[data-select-content]")
    const hiddenInput = select.locator("[data-slot='select-input']")

    await select.scrollIntoViewIfNeeded()
    await trigger.focus()
    await page.keyboard.press("ArrowDown")

    // Navigate to "free" (first enabled item)
    const highlighted = select.locator("[data-select-item][data-highlighted='true']").first()
    const highlightedValue = await highlighted.getAttribute("data-value")

    await page.keyboard.press("Enter")

    // Should close and update value
    await expect(content).toHaveClass(/hidden/)
    await expect(hiddenInput).toHaveValue(highlightedValue!)
  })

  test("Escape closes without changing selection", async ({ page }) => {
    const select = page.locator("#team-plan")
    const trigger = select.locator("[data-select-trigger]")
    const content = select.locator("[data-select-content]")
    const hiddenInput = select.locator("[data-slot='select-input']")

    await select.scrollIntoViewIfNeeded()
    const initialValue = await hiddenInput.inputValue()

    await trigger.focus()
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Escape")

    await expect(content).toHaveClass(/hidden/)
    await expect(hiddenInput).toHaveValue(initialValue)
  })
})

test.describe("static docs interactivity", () => {
  test("static docs mount every used Cinder UI hook", async ({ page }) => {
    await page.goto("/docs/?static=1")

    const missingHooks = await page.evaluate(
      () => (window as Window & { CinderUIStaticMissingHooks?: string[] }).CinderUIStaticMissingHooks || [],
    )
    expect(missingHooks).toEqual([])
  })

  test("static docs sidebar collapses and expands from its trigger", async ({ page }) => {
    await page.goto("/docs/advanced-sidebar_layout?static=1")

    const sidebar = page.locator("#workspace-shell-sidebar")
    const trigger = sidebar.locator("[data-sidebar-trigger]").first()
    const labels = sidebar.locator("[data-sidebar-label]")

    await sidebar.scrollIntoViewIfNeeded()
    await expect(sidebar).toHaveAttribute("data-state", "expanded")
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    await expect(labels.first()).toBeVisible()

    await trigger.click()
    await expect(sidebar).toHaveAttribute("data-state", "collapsed")
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
    await expect(labels.first()).toBeHidden()

    await trigger.click()
    await expect(sidebar).toHaveAttribute("data-state", "expanded")
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    await expect(labels.first()).toBeVisible()
  })

  test("static docs sidebar profile menu opens from its footer trigger", async ({ page }) => {
    await page.goto("/docs/advanced-sidebar_profile_menu?static=1")

    const menu = page.locator("#sidebar-profile-menu-example")
    const trigger = menu.locator("[data-dropdown-trigger]")
    const content = menu.locator("[data-dropdown-content]")

    await menu.scrollIntoViewIfNeeded()
    expect(await hasClass(content, "hidden")).toBe(true)

    await trigger.click()
    expect(await hasClass(content, "hidden")).toBe(false)
    await expect(content.getByText("Account")).toBeVisible()
    await expect(content.getByText("Billing")).toBeVisible()

    await page.keyboard.press("Escape")
    expect(await hasClass(content, "hidden")).toBe(true)
  })

  test("static docs select dropdown opens and updates value", async ({ page }) => {
    await page.goto("/docs/?static=1")

    const select = page.locator("#theme-color")
    const trigger = select.locator("[data-select-trigger]")
    const hiddenInput = select.locator("[data-slot='select-input']")
    const content = select.locator("[data-select-content]")

    await trigger.scrollIntoViewIfNeeded()
    await trigger.click()
    expect(await hasClass(content, "hidden")).toBe(false)

    await select.locator("[data-select-item][data-value='zinc']").click()
    await expect(hiddenInput).toHaveValue("zinc")
    expect(await hasClass(content, "hidden")).toBe(true)
  })

  test("static docs autocomplete popup opens from its trigger", async ({ page }) => {
    await page.goto("/docs/forms-autocomplete?static=1")

    const autocomplete = page.locator("#country-search")
    const trigger = autocomplete.locator("[data-autocomplete-trigger]")
    const input = autocomplete.locator("[data-autocomplete-input]")
    const content = autocomplete.locator("[data-autocomplete-content]")

    await autocomplete.scrollIntoViewIfNeeded()
    await expect(content).toBeHidden()
    await expect(trigger).toHaveAttribute("aria-expanded", "false")

    await trigger.click()
    await expect(content).toBeVisible()
    await trigger.click()
    await expect(content).toBeHidden()
    await trigger.click()
    await expect(content).toBeVisible()
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    await expect(input).toBeFocused()

    await input.fill("New")
    await expect(autocomplete.locator("[data-slot='autocomplete-item'][data-value='nz']")).toHaveAttribute(
      "data-highlighted",
      "true",
    )
  })

  test("static docs resizable handles respond to keyboard resizing", async ({ page }) => {
    await page.goto("/docs/layout-resizable?static=1")

    const root = page.locator("#resizable-1")
    const firstPanel = root.locator("[data-slot='resizable-panel']").first()
    const handle = root.locator("[data-slot='resizable-handle']").first()

    await root.scrollIntoViewIfNeeded()
    const initialSize = Number.parseFloat((await firstPanel.getAttribute("data-size")) || "0")

    await handle.focus()
    await page.keyboard.press("ArrowRight")

    const nextSize = Number.parseFloat((await firstPanel.getAttribute("data-size")) || "0")
    expect(nextSize).toBeGreaterThan(initialSize)
  })
})

test.describe("page integrity", () => {
  test("home/docs/component have no console errors or failed requests", async ({ page }) => {
    const consoleErrors: string[] = []
    const failedRequests: string[] = []

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text())
      }
    })

    page.on("requestfailed", (request) => {
      failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText || ""}`)
    })

    await page.goto("/")
    await page.goto("/docs/")

    const firstEntryHref = await page.locator("[data-component-card] a").first().getAttribute("href")
    expect(firstEntryHref).toBeTruthy()
    await page.goto(firstEntryHref ?? "/docs/")

    expect(consoleErrors).toEqual([])
    expect(failedRequests).toEqual([])
  })
})
