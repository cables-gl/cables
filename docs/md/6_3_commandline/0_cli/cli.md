# cables-cli

cables-cli is a tool automatically export and update patches without a browser.
It can be used as a command using your shell or programmatically, so you can add it to your scripts or deployment pipeline.

You can use [cables-cli](https://github.com/cables-gl/cables-cli) to export/import your
patches and upload assets using the command line.

To install it, run:

`npm install -g @cables/cables`

Use `cables --help` to get more information or check the [documentation](https://github.com/cables-gl/cables-cli)
in the repository.

## Programmatical use

If you want to run this as part of your pipeline, you might want to call cables-cli from your scripts.
Simply install it as a dependency of your project by running

`npm install --save-dev @cables/cables`

You can then use cables in your scripts in package.json or use it in your own scripts by calling all the commands programmatically [as a module](https://github.com/cables-gl/cables-cli#usage-as-a-module).

## Examples

### Export

Running `cables export` will export the requested patch to the current directory as an "HTML Export".
`cables export --type patch` gives you an export with everything needed to continue working in cables standalone.

Check `cables export --help` for more types and options.

A simple example of an [HTML Export](../../4_export_embed/dev_embed/export_zip/export_zip) of your patch can then be created with:

`cables export -p pQpie9`

### Import

You can import patches that you created in cables standalone (or any "patch export", for that matter) to cables.gl by running `cables import -p patch_export/`
Point -p to any directory containing `.cables` file, e.g. a standalone project, or any ["patch" export](../../4_export_embed/dev_embed/export_standalone/export_standalone).

After a successful import you will be given the URL to the imported patch that you then can publish and share.

### Upload

If you need to update assets in a patch on cables.gl, you can use `cables upload --file image.png -p patchId` to upload one or even multiple files to your patch.

The editor on cables.gl will reload them directly on upload so you can continue patching right away.

## Prerequisites

- Any current version of node/npm
- A patch that does not use browser features like WebGL or WebGPU
