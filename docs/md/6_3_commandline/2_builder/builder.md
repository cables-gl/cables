# Buildable patches

When exporting a cables patch as ["buildable"](../../4_export_embed/dev_embed/export_standalone/export_standalone) you can
use the included build files in `build/` to create "exports" of patches, such as "headless" or "html" locally.
Every such export brings the builder it was made with, so it builds the same way later on.

The `build/` folder contains a set of webpack configs that can be run inside `build/` with:

```
npm install
npx webpack
```

or

```
npm install
npm run build
```

Both of these will create `export/html` inside `build/` with an "html export" using the default options.

If you want to modify the type of build, you can use command line options, similar to [cables-cli](https://github.com/cables-gl/cables-cli),
like this:

```
npm run build:headless
npm run build -- --env minify=false
npx webpack --env type=headless --env minify=false
```

## Building with cables-cli

Using [cables-cli](../0_cli/cli) you can also export and build (e.g. html) patches by running:

```
cables export -p PATCHID -t patch --buildable -d ./patch
cables build -p ./patch --minify false
```

See `cables --help` and `cables build --help` for more options.

## Webpack config

`build/webpack.config.js` calls `cablesBuildConfig` with these options. They are close to the options and defaults
of [cables-cli](https://github.com/cables-gl/cables-cli), here is a list of all keys with their defaults.

Only `entry` and `output.path` are required:

```js
cablesBuildConfig({
  mode: "production", // webpack mode
  entry: "./export", // the export folder, or the .cables file in it
  output: {
    path: "./build", // target folder of the build
  },
  options: {
    type: "html", // "html", "headless" or "patch"

    // see export options of cables-cli
    index: true,
    jsonfilename: undefined,
    combinejs: true,
    flat: false,
    assets: "auto",
    minify: true,
    sourcemaps: false,
    minifyglsl: true,

    // build
    loglevel: "info", // "error", "warn", "info", "verbose" or "debug"
    clean: false, // remove the output folder before building, build/webpack.config.js sets this to true
    install: true, // headless only: run npm install in the output folder when ops have npm dependencies
    cache: false, // true or a folder: webpack file cache for faster repeated builds

    // code lookup
    opsDirs: [], // additional op directories
    coreFile: "build/cables.js",
    coreDir: undefined, // local dir of the cables repository to build core and corelibs from
    libsDir: "build/libs", // folder with the libs ops are using
    corelibsDir: "build/corelibs", // folder with corelibs (<name>.js)
    assetLibraryDir: undefined, // folder of the asset library
    devDir: undefined, // checkout of cables_dev
  },
  // additional webpack plugins per build-step
  // steps are:
  //  all, core, ops, dependencies, assets, files, patchjson, combine, minify, html, headless
  plugins: {
    all: [],
  },
  // webpack config values to override per build step, same steps as above
  overrides: {
    all: {},
  },
});
```

## Prerequisites

- Any current version of node/npm
- For headless builds: a patch that does not use browser features like WebGL or WebGPU
