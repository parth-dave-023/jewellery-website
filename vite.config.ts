import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import type { Plugin } from 'postcss'

/** Hover looks only where there is a mouse: on a touch screen they would stay on after a tap. */
const hoverNeedsMouse: Plugin = {
  postcssPlugin: 'hover-needs-mouse',
  Once(root, { AtRule }) {
    root.walkRules(/:hover/, (rule) => {
      const { parent } = rule
      if (parent?.type === 'atrule' && 'params' in parent && String(parent.params).includes('hover: hover')) return
      const media = new AtRule({ name: 'media', params: '(hover: hover)' })
      rule.after(media)
      media.append(rule.clone({ selectors: rule.selectors.filter((s) => s.includes(':hover')) }))
      const others = rule.selectors.filter((s) => !s.includes(':hover'))
      if (others.length) rule.selectors = others
      else rule.remove()
    })
  },
}

// The components are written against React's API but run on Preact (preact/compat):
// the preset points every `react` / `react-dom` import at Preact, so the same code
// ships in a fraction of the script, which matters most on slow phones and networks.
export default defineConfig({
  plugins: [preact()],
  css: { postcss: { plugins: [hoverNeedsMouse] } },
  server: { port: 3004 },
})
