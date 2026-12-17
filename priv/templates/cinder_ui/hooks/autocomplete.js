import { toggleVisibility, clamp, createItemHighlighter } from "../dom.js"
import { registerCommandListener } from "../commands.js"

// -----------------------------------------------------------------------------
// MARK: Autocomplete
// -----------------------------------------------------------------------------

/**
 * Phoenix LiveView hook for the `autocomplete` component.
 *
 * Combines a text input with a filterable listbox. Typing filters options
 * client-side unless `data-filter="false"`; selecting an option writes to a
 * hidden input for form submission. With `data-search-event`, typing stays
 * local and Enter or the search button pushes a LiveView event with the query.
 *
 * **Data attributes:** `data-autocomplete-input`, `data-autocomplete-content`,
 * `data-autocomplete-item`.
 *
 * **Commands:** `open`, `close`, `toggle`, `focus`, `clear`, `search`.
 *
 * @type {import("phoenix_live_view").ViewHookInterface}
 */
export const CuiAutocomplete = {
  mounted() {
    this.selectedLabel = this.el.dataset.selectedLabel || ""
    this.selectedValue = ""
    this.open = this.el.dataset.state === "open"
    this.skipFocusOpen = false
    this.isPopup = this.el.dataset.variant === "popup"
    this.refreshElements = () => {
      this.input = this.el.querySelector("[data-autocomplete-input]")
      this.trigger = this.el.querySelector("[data-autocomplete-trigger]")
      this.triggerValue = this.el.querySelector("[data-slot='autocomplete-trigger-value']")
      this.content = this.el.querySelector("[data-autocomplete-content]")
      this.valueInput = this.el.querySelector("[data-slot='autocomplete-value']")
      this.items = Array.from(this.el.querySelectorAll("[data-autocomplete-item]"))
      this.groups = Array.from(this.el.querySelectorAll("[data-autocomplete-group]"))
      this.empty = this.el.querySelector("[data-slot='autocomplete-empty']")
      this.loading = this.el.querySelector("[data-slot='autocomplete-loading']")
      this.searchButton = this.el.querySelector("[data-autocomplete-search]")
    }

    this.isManualSearch = () => Boolean(this.el.dataset.searchEvent)

    /** @returns {HTMLElement[]} Visible, enabled option items. */
    this.visibleItems = () =>
      this.items.filter((item) => !item.classList.contains("hidden") && item.dataset.disabled !== "true" && !item.disabled)

    this._hl = createItemHighlighter(() => this.items, () => this.sync())
    this.highlightItem = this._hl.highlight

    /**
     * Highlight the selected or first visible item unless search is on-demand.
     * @param {{ preferSelection?: boolean }} [options]
     * @returns {HTMLElement | null}
     */
    this.highlightVisibleDefault = ({ preferSelection = false } = {}) => {
      const visibleItems = this.visibleItems()
      if (this.isManualSearch() || !visibleItems.length) {
        this.highlightItem(null)
        return null
      }

      const target = preferSelection
        ? visibleItems.find((item) => item.dataset.selected === "true") || visibleItems[0]
        : visibleItems[0]

      this.highlightItem(target)
      return target
    }

    /** Synchronize DOM state (visibility, ARIA attributes) with `this.open`. */
    this.sync = () => {
      this.el.dataset.state = this.open ? "open" : "closed"
      if (this.input) this.input.setAttribute("aria-expanded", this.open ? "true" : "false")
      if (this.trigger) this.trigger.setAttribute("aria-expanded", this.open ? "true" : "false")
      const activeItem = this.items.find((item) => item.dataset.highlighted === "true")
      if (this.input) this.input.setAttribute("aria-activedescendant", this.open && activeItem ? activeItem.id : "")
      toggleVisibility(this.content, this.open)
    }

    /** Keep the default popup trigger display in sync with the committed value. */
    this.syncTriggerValue = () => {
      if (!this.triggerValue || "customTrigger" in this.triggerValue.dataset) return

      const placeholder = this.input?.getAttribute("placeholder") || ""
      const label = this.selectedLabel || placeholder
      this.triggerValue.textContent = label
      this.triggerValue.classList.toggle("text-muted-foreground", !this.selectedLabel)
    }

    /** Show or hide the "no results" empty state based on visible items. */
    this.syncEmpty = () => {
      if (!this.empty) return
      const isLoading = "loading" in this.el.dataset && this.el.dataset.loading !== "false"
      if (isLoading) {
        this.empty.classList.add("hidden")
        return
      }
      const hasVisibleItems = this.items.some((item) => !item.classList.contains("hidden"))
      this.empty.classList.toggle("hidden", hasVisibleItems)
    }

    /** Hide group wrappers whose child items are all filtered out. */
    this.syncGroups = () => {
      this.groups.forEach((group) => {
        const hasVisibleItems = Array.from(group.querySelectorAll("[data-autocomplete-item]")).some(
          (item) => !item.classList.contains("hidden")
        )
        group.classList.toggle("hidden", !hasVisibleItems)
      })
    }

    /**
     * Commit a selection, update hidden and visible inputs, and close.
     * @param {HTMLElement} item
     */
    this.applySelection = (item) => {
      const value = item.dataset.value || ""
      const label = item.dataset.label || item.textContent.trim()

      this.selectedLabel = label
      this.selectedValue = value
      this.el.dataset.selectedLabel = label
      if (this.input) this.input.value = this.isPopup ? "" : label
      if (this.valueInput) this.valueInput.value = value
      this.syncTriggerValue()

      this.items.forEach((entry) => {
        const selected = entry === item
        entry.dataset.selected = selected ? "true" : "false"
        entry.dataset.highlighted = "false"
        entry.setAttribute("aria-selected", selected ? "true" : "false")
        const check = entry.querySelector("[data-slot='select-check']")
        if (check) check.classList.toggle("hidden", !selected)
      })

      this.open = false
      this.sync()
      if (this.valueInput) {
        this.valueInput.dispatchEvent(new Event("input", { bubbles: true }))
        this.valueInput.dispatchEvent(new Event("change", { bubbles: true }))
      }
    }

    /**
     * Filter the option list by the current input value.
     * @param {{ preferSelection?: boolean }} [options]
     */
    this.filterItems = ({ preferSelection = false } = {}) => {
      const query = (this.input?.value || "").toLowerCase()

      this.items.forEach((item) => {
        const label = (item.dataset.label || item.textContent || "").toLowerCase()
        const keywords = (item.dataset.keywords || "").toLowerCase()
        const matches = this.el.dataset.filter === "false" || label.includes(query) || keywords.includes(query)
        item.classList.toggle("hidden", !matches)
      })

      if (!this.isPopup && this.valueInput && (this.input?.value || "") !== this.selectedLabel) {
        this.valueInput.value = ""
      }

      this.syncGroups()
      this.syncEmpty()
      this.highlightVisibleDefault({ preferSelection })
      this.open = true
      this.sync()
    }

    this.search = () => {
      if (this.input?.disabled || ("loading" in this.el.dataset && this.el.dataset.loading !== "false")) return
      this.filterItems()
      const eventName = this.el.dataset.searchEvent
      if (!eventName) return

      const payload = { query: this.input?.value || "" }
      const target = this.input?.getAttribute("phx-target")
      if (target) {
        this.pushEventTo(target, eventName, payload)
      } else {
        this.pushEvent(eventName, payload)
      }
    }

    /** Restore the last committed selection and close the list. */
    this.restoreSelection = () => {
      if (this.input) this.input.value = this.isPopup ? "" : this.selectedLabel
      if (this.valueInput) this.valueInput.value = this.selectedValue
      this.syncTriggerValue()
      this.filterItems({ preferSelection: true })
      this.open = false
      this.sync()
    }

    /**
     * Move focus by `delta` positions within the visible items list.
     * @param {number} delta
     */
    this.move = (delta) => {
      const visibleItems = this.visibleItems()
      if (!visibleItems.length) return

      const currentIndex = visibleItems.findIndex((item) => item === document.activeElement)
      const nextIndex = currentIndex === -1 ? 0 : (currentIndex + delta + visibleItems.length) % visibleItems.length
      this.highlightItem(visibleItems[nextIndex])
      visibleItems[nextIndex].focus()
    }

    /**
     * Focus a specific visible item by index.
     * @param {number} index
     */
    this.focusVisibleItem = (index) => {
      const visibleItems = this.visibleItems()
      if (!visibleItems.length) return

      const nextIndex = clamp(index, 0, visibleItems.length - 1)
      this.highlightItem(visibleItems[nextIndex])
      visibleItems[nextIndex].focus()
    }

    // -- Event handlers -------------------------------------------------------

    this.onFocus = () => {
      if (this.skipFocusOpen) {
        this.skipFocusOpen = false
        return
      }
      this.open = true
      if (this.isPopup && !this.isManualSearch() && this.input) this.input.value = ""
      this.highlightVisibleDefault({ preferSelection: true })
      this.sync()
    }

    this.onInput = (event) => {
      if (this.isManualSearch()) {
        event.stopPropagation()
        if (!this.isPopup && this.valueInput && this.input.value !== this.selectedLabel) this.valueInput.value = ""
        this.highlightItem(null)
        return
      }
      this.filterItems()
    }

    this.onChange = (event) => {
      if (this.isManualSearch()) event.stopPropagation()
    }

    /** @param {KeyboardEvent} event */
    this.onKeyDown = (event) => {
      if (this.isPopup && ["ArrowDown", "ArrowUp", "Home", "End", "Enter", "Escape"].includes(event.key)) {
        event.stopPropagation()
      }
      if (event.key === "ArrowDown") {
        event.preventDefault()
        this.open = true
        this.sync()
        this.move(1)
      }

      if (event.key === "ArrowUp") {
        event.preventDefault()
        this.open = true
        this.sync()
        this.move(-1)
      }

      if (event.key === "Home") {
        event.preventDefault()
        this.open = true
        this.sync()
        this.focusVisibleItem(0)
      }

      if (event.key === "End") {
        event.preventDefault()
        this.open = true
        this.sync()
        this.focusVisibleItem(this.visibleItems().length - 1)
      }

      if (event.key === "Enter") {
        if (event.isComposing) return
        if (this.isManualSearch()) {
          event.preventDefault()
          event.stopPropagation()
          this.search()
          return
        }
        if (!this.open) return
        const visible = this.visibleItems()
        const match = visible.find((item) => item.dataset.highlighted === "true") || visible[0]
        if (this.isPopup || match) event.preventDefault()
        if (!match) return
        this.applySelection(match)
        if (this.isPopup) this.trigger?.focus()
      }

      if (event.key === "Escape") {
        event.preventDefault()
        this.restoreSelection()
        if (this.isPopup) this.trigger?.focus()
      }
    }

    /** @param {KeyboardEvent} event */
    this.onContentKeyDown = (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault()
        this.move(1)
      }

      if (event.key === "ArrowUp") {
        event.preventDefault()
        this.move(-1)
      }

      if (event.key === "Home") {
        event.preventDefault()
        this.focusVisibleItem(0)
      }

      if (event.key === "End") {
        event.preventDefault()
        this.focusVisibleItem(this.visibleItems().length - 1)
      }

      if (event.key === "Enter" || event.key === " ") {
        const item = event.target.closest("[data-autocomplete-item]")
        if (!item) return
        event.preventDefault()
        this.applySelection(item)
        this.skipFocusOpen = true
        if (this.isPopup) {
          this.trigger?.focus()
        } else {
          this.input?.focus()
        }
      }

      if (event.key === "Escape") {
        event.preventDefault()
        this.open = false
        this.sync()
        const focusTarget = this.isPopup ? this.trigger : this.input
        focusTarget?.focus()
      }
    }

    /** @param {KeyboardEvent} event */
    this.onTriggerKeyDown = (event) => {
      if (this.open || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return

      const form = this.trigger.form
      if (event.key === "Enter" && form) {
        event.preventDefault()
        if (event.repeat) return
        // Activate the default submitter so disabled buttons and validation still apply.
        const submitter = Array.from(form.elements).find((control) => control.type === "submit")
        if (submitter) submitter.click()
        else form.requestSubmit()
        return
      }

      const arrow = event.key === "ArrowDown" || event.key === "ArrowUp"
      if (!arrow && (event.key.length !== 1 || event.key === " ")) return

      event.preventDefault()
      this.openPopup()
      if (!arrow) {
        this.input.value = event.key
        this.input.dispatchEvent(new Event("input", { bubbles: true }))
      }
    }

    this.openPopup = () => {
      this.input.value = ""
      this.filterItems({ preferSelection: true })
      this.input.focus()
    }

    this.onTriggerClick = () => {
      if (this.open) {
        this.open = false
        this.sync()
        return
      }

      this.openPopup()
    }

    this.onItemClick = (event) => {
      const item = event.currentTarget
      if (item.dataset.disabled === "true" || item.disabled) return
      this.applySelection(item)
      this.skipFocusOpen = true
      if (this.isPopup) {
        this.trigger?.focus()
      } else {
        this.input?.focus()
      }
    }

    this.onDocumentClick = (event) => {
      if (this.el.contains(event.target)) return
      this.restoreSelection()
    }

    // -- Lifecycle ------------------------------------------------------------

    this.bindEvents = () => {
      this.trigger?.addEventListener("keydown", this.onTriggerKeyDown)
      this.trigger?.addEventListener("click", this.onTriggerClick)
      this.searchButton?.addEventListener("click", this.search)
      this.input?.addEventListener("focus", this.onFocus)
      this.input?.addEventListener("input", this.onInput)
      this.input?.addEventListener("change", this.onChange)
      this.input?.addEventListener("keydown", this.onKeyDown)
      this.content?.addEventListener("keydown", this.onContentKeyDown)
      this.items.forEach((item) => item.addEventListener("click", this.onItemClick))
      this._hl.bind(this.items)
      document.addEventListener("click", this.onDocumentClick)
    }

    this.unbindEvents = () => {
      this.trigger?.removeEventListener("keydown", this.onTriggerKeyDown)
      this.trigger?.removeEventListener("click", this.onTriggerClick)
      this.searchButton?.removeEventListener("click", this.search)
      this.input?.removeEventListener("focus", this.onFocus)
      this.input?.removeEventListener("input", this.onInput)
      this.input?.removeEventListener("change", this.onChange)
      this.input?.removeEventListener("keydown", this.onKeyDown)
      this.content?.removeEventListener("keydown", this.onContentKeyDown)
      this.items.forEach((item) => item.removeEventListener("click", this.onItemClick))
      this._hl.unbind(this.items)
      document.removeEventListener("click", this.onDocumentClick)
    }

    this.refreshElements()
    this.selectedValue = this.valueInput?.value || ""
    this.bindEvents()
    this.removeCommandListener = registerCommandListener(this.el, {
      open: () => {
        this.open = true
        this.sync()
      },
      close: () => {
        this.open = false
        this.sync()
      },
      toggle: () => {
        this.open = !this.open
        this.sync()
      },
      focus: () => this.input?.focus(),
      search: () => this.search(),
      clear: () => {
        if (this.input) this.input.value = ""
        if (this.valueInput) this.valueInput.value = ""
        this.selectedLabel = ""
        this.selectedValue = ""
        this.el.dataset.selectedLabel = ""
        this.syncTriggerValue()
        this.filterItems()
      },
    })
    this.syncGroups()
    this.syncEmpty()
    this.syncTriggerValue()
    this.sync()
  },

  updated() {
    this.unbindEvents()
    this.refreshElements()
    this.isPopup = this.el.dataset.variant === "popup"
    this.selectedLabel = this.el.dataset.selectedLabel ?? this.selectedLabel
    this.selectedValue = this.valueInput?.value ?? this.selectedValue
    this.bindEvents()
    this.syncGroups()
    this.syncEmpty()
    if (this.isManualSearch()) this.highlightItem(null)
    this.syncTriggerValue()
    this.sync()
  },

  destroyed() {
    this.unbindEvents()
    this.removeCommandListener && this.removeCommandListener()
  },
}
