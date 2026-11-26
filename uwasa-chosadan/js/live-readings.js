import { addReadings, readingText } from './reading.js'
const hasKanji = /[\p{Script=Han}\u3005\u3006]/u
const ignore = 'ruby,rt,script,style,option,textarea,input,svg,[contenteditable],[data-plain-reading]'
// Handle late feedback, print views and status messages inserted independently of the page renderer.
export function watchReadings() {
  const originalTitles = new WeakMap()
  function titles(root) {
    for (const el of [root, ...root.querySelectorAll('[title]')]) {
      if (!el.hasAttribute('title')) continue
      const orig = originalTitles.get(el) || el.title
      originalTitles.set(el, orig)
      const text = document.body.classList.contains('reading') ? readingText(orig) : orig
      if (el.title !== text) el.title = text
    }
  }
  const observer = new MutationObserver((records) => {
    const roots = new Set()
    for (const mutation of records) {
      if (mutation.type === 'attributes') {
        if (mutation.target === document.body) roots.add(document.body)
        continue
      }
      for (const node of mutation.type === 'characterData' ? [mutation.target] : mutation.addedNodes) {
        const root = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement
        if (!root?.isConnected || root.closest(ignore)) continue
        if (node.nodeType === Node.TEXT_NODE && !hasKanji.test(node.textContent)) continue
        roots.add(root)
      }
    }
    for (const root of roots) {
      let parent = root.parentElement,
        covered = false
      while (parent) {
        if (roots.has(parent)) {
          covered = true
          break
        }
        parent = parent.parentElement
      }
      if (!covered) {
        addReadings(root)
        titles(root)
      }
    }
  })
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class'],
  })
  titles(document.body)
}
