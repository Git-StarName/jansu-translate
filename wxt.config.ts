import type { Plugin } from "vite"
import ViteYaml from "@modyfi/vite-plugin-yaml"
import { defineConfig } from "wxt"
import { escapeNoncharactersPlugin } from "./scripts/escape-noncharacters"

// entrypoints/content-runtime, the ES module behind every page's content scripts
const CONTENT_RUNTIME_NAME = "content-runtime"

/**
 * Vite reports a failed dynamic import by dispatching `vite:preloadError` on
 * `window`, which a service worker does not have: the real error is replaced by
 * "window is not defined". `window` and `ServiceWorkerGlobalScope` are both
 * EventTargets, so `globalThis` is correct in every context this chunk is
 * shared with.
 */
function preloadHelperGlobalDispatchPlugin(): Plugin {
  return {
    name: "jansu:preload-helper-global-dispatch",
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type !== "chunk" || !item.code.includes("vite:preloadError")) continue
        item.code = item.code.replaceAll("window.dispatchEvent(", "globalThis.dispatchEvent(")
      }
    },
  }
}

// See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: "src",
  imports: false,
  modules: ["@wxt-dev/module-react", "@wxt-dev/i18n/module"],
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    permissions: [
      "storage",
      // The glossary is the only user-authored, non-regenerable data the
      // extension stores locally.
      "unlimitedStorage",
      "tabs",
      "alarms",
      "contextMenus",
      "scripting",
      "webNavigation",
      ...(browser !== "firefox" ? ["offscreen", "sidePanel"] : []),
    ],
    host_permissions: [
      "*://*/*", // Required for scripting.executeScript in any frame
    ],
    web_accessible_resources: [
      {
        resources: ["assets/*.png", "assets/*.svg", "assets/*.webp"],
        matches: ["*://*/*", "file:///*"],
      },
      {
        resources: [`${CONTENT_RUNTIME_NAME}.js`, `${CONTENT_RUNTIME_NAME}/*`],
        matches: ["*://*/*", "file:///*"],
      },
    ],
    // Firefox-specific settings for MV3
    ...(browser === "firefox" && {
      content_security_policy: {
        extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
      },
      browser_specific_settings: {
        gecko: {
          id: "jansu-translate@localhost",
          strict_min_version: "140.0",
          data_collection_permissions: {
            required: ["none"],
          },
        },
      },
    }),
  }),
  zip: {
    includeSources: ["**/*"],
    excludeSources: ["docs/**/*", "assets/**/*", "repos/**/*", "readmes/**/*"],
  },
  hooks: {
    "vite:build:extendConfig": (entrypoints, viteConfig) => {
      const entrypoint = entrypoints.length === 1 ? entrypoints[0] : undefined

      // No module preloading in the build that carries the background. Vite's
      // preload helper reads the DOM (`meta[property=csp-nonce]`,
      // `getElementsByTagName("link")`, `document.head.appendChild`) as soon
      // as an imported chunk has JS dependencies, and the background is an MV3
      // service worker with no DOM. Our own background graph imports its
      // providers statically, but a dependency may still use a dynamic import
      // (e.g. `@ai-sdk/mistral`'s optional `livekit-client` realtime import),
      // so preloading stays off as defence in depth. The extension pages built
      // with the background only lose a prefetch hint. The content runtime is
      // a separate build with a real document and keeps the default.
      if (entrypoints.some((candidate) => candidate.type === "background")) {
        viteConfig.build = { ...viteConfig.build, modulePreload: false }
        viteConfig.plugins = [...(viteConfig.plugins ?? []), preloadHelperGlobalDispatchPlugin()]
      }

      if (entrypoint?.type === "unlisted-script" && entrypoint.name === CONTENT_RUNTIME_NAME) {
        if (viteConfig.build?.lib) viteConfig.build.lib.formats = ["es"]
        const output = viteConfig.build?.rollupOptions?.output
        for (const outputOptions of Array.isArray(output) ? output : output ? [output] : []) {
          outputOptions.chunkFileNames = `${CONTENT_RUNTIME_NAME}/[name]-[hash].js`
          outputOptions.assetFileNames = "assets/[name]-[hash].[ext]"
          if (viteConfig.build?.minify !== false) {
            outputOptions.minify = true
            outputOptions.comments = false
          }
        }
        return
      }
      if (entrypoint?.type !== "content-script") return

      // Chrome loads a content script file only if it holds no Unicode
      // noncharacter, which Temml's lexer has (see escape-noncharacters).
      viteConfig.plugins = [...(viteConfig.plugins ?? []), escapeNoncharactersPlugin()]

      const output = viteConfig.build?.rollupOptions?.output
      if (!output) return

      for (const outputOptions of Array.isArray(output) ? output : [output]) {
        outputOptions.assetFileNames = (assetInfo) =>
          assetInfo.names.some((name) => name.endsWith(".css"))
            ? `content-scripts/${entrypoint.name}.[ext]`
            : "assets/[name]-[hash].[ext]"
      }
    },
  },
  dev: {
    server: {
      port: 3333,
      strictPort: false,
    },
  },
  vite: () => ({
    resolve: {
      dedupe: [
        "@codemirror/state",
        "@codemirror/view",
        "@codemirror/language",
        "@codemirror/lint",
        "@codemirror/autocomplete",
        "@codemirror/search",
        "@codemirror/commands",
        "@lezer/common",
        "@lezer/highlight",
        "@lezer/lr",
      ],
    },
    plugins: [ViteYaml()],
  }),
})
