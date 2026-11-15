# Brand assets and fonts

All interface text, headings and controls use Google Sans, served locally at variable weights 400–600 with `font-synthesis: none`. Mathematical notation retains the locally bundled KaTeX fonts.

Google Sans was obtained through the official [Google Fonts CSS API](https://fonts.googleapis.com/css2?family=Google+Sans:wght@400..600&display=swap); the project and license source is [googlefonts/googlesans](https://github.com/googlefonts/googlesans). Four WOFF2 subsets cover latin, latin-ext, cyrillic and cyrillic-ext. Files and `GoogleSans-OFL.txt` live in `src/shared/branding/fonts`; the corresponding `@font-face` rules live in `src/app/styles/fonts.css`. Vite emits the bundled OFL notices to `dist/assets/font-licenses.txt`. No external font request is needed at runtime.

The sole brand mark is the supplied Miki icon in `src/shared/branding/logos/miki-sky-blue.svg`. Brand and mascot exports resolve to that SVG; headers, login and favicon use it without a mental wordmark. SVGs and fonts are bundled locally. The web app manifest uses 192px and 512px PNGs rendered from the same SVG.
