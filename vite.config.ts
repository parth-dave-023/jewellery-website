import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'

// The components are written against React's API but run on Preact (preact/compat):
// the preset points every `react` / `react-dom` import at Preact, so the same code
// ships in a fraction of the script, which matters most on slow phones and networks.
export default defineConfig({
  plugins: [preact()],
  server: { port: 3004 },
})
