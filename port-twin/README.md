# React + TypeScript + Vite

## API schema and generated client

The frontend API models and React Query hooks are generated from
`src/api/schema/schema.yml` with Orval.

To refresh the schema from the local backend repository:

```powershell
Copy-Item ..\..\msa-port-twin-be\docs\api\schema.yml src\api\schema\schema.yml
npx orval
npm run build
```

To refresh it from the public backend repository instead:

```powershell
Invoke-WebRequest `
  -Uri "https://raw.githubusercontent.com/feralsyntax/msa-port-twin-be/main/docs/api/schema.yml" `
  -OutFile src\api\schema\schema.yml
npx orval
npm run build
```

## Interactive harbour map

The map uses Leaflet with the OpenStreetMap standard raster tile service:
`https://tile.openstreetmap.org/{z}/{x}/{y}.png`. The map displays the required
© OpenStreetMap contributors attribution. This tile service is used for
low-volume interactive viewing only; it has no availability SLA and must not be
used for bulk downloads or offline tile caching. Deployments must allow requests
to `tile.openstreetmap.org` and preserve the browser `Referer` header.

To switch to another tile provider, configure both `VITE_MAP_TILE_URL` and
`VITE_MAP_TILE_ATTRIBUTION` with that provider's approved URL and attribution.

Vessel positions shown on the map are replayed or synthetic, not live telemetry.
Positions older than 30 minutes are marked stale by default. Configure
`VITE_VESSEL_POSITION_STALE_AFTER_MINUTES` to change that threshold to a
positive number of minutes.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.
You can also try [the experimental native React Compiler support in plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md#rust-react-compiler) by using `compiler: true` in the plugin options instead of using the Babel plugin.

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
]);
```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x';
import reactDom from 'eslint-plugin-react-dom';

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
]);
```
