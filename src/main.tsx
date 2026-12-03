import { StrictMode } from 'react'
import { render } from 'preact'
import App from './App'
import './styles/global.css'

// On Shopify the theme already writes the top of the page (offer banner, header and,
// on the home page, the hero photo) into the HTML, so it shows before this script has
// arrived (snippets/mj-shell.liquid on the `shopify` branch). Preact's own render()
// takes those elements over as they are: the photo isn't fetched or drawn again and
// the hero text doesn't replay its entrance. (React-style createRoot() would empty
// the page first.)
const root = document.getElementById('root')!
render(
  <StrictMode>
    <App />
  </StrictMode>,
  root,
)

// Taking an element over clears its data-mj-shell mark. Anything still marked wasn't
// part of the app's first screen, so it goes rather than being left behind.
root.querySelectorAll(':scope > [data-mj-shell]').forEach((el) => el.remove())
