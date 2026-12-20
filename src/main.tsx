import { createRoot } from 'react-dom/client'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/barlow-condensed/800-italic.css'
import '@fontsource-variable/dm-sans'
import '@fontsource/ibm-plex-mono/500.css'
import './style.css'
import { Game } from './ui/Game'

createRoot(document.getElementById('root')!).render(<Game />)
