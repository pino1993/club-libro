import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Il logo ha già il fondo bordeaux: per maskable e Apple si riempie il margine con lo stesso colore.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#7B2D3B' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#7B2D3B' } },
  },
  images: ['public/favicon.svg'],
})
