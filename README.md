# Screenshot Studio

Screenshot Studio turns a plain screenshot into a finished image: place it on a background, frame it, mark it up and export it at the size each site expects. Designs are saved per person, so you can come back and change them.

Inspired by https://shotlab.pro

Built with [oss.new](https://oss.new) for [EveryApp](https://github.com/every-app/every-app).

## Features

- Upload, drop or paste a screenshot, then set its size, corner roundness, shadow and position.
- Put it on a colour, gradient, built-in picture, your own image or nothing, with filters and a window or browser frame.
- Draw and erase by hand, and add text, emojis and stickers you can move, restyle, resize, hide and remove.
- Fit the canvas to the screenshot or to a preset size, then download PNG, JPG or WEBP at full size or copy it.
- Undo and redo every edit, or reset the styling while keeping the screenshot.
- Save, open, rename and delete your own designs; nobody else sees them.

Left out: accounts and sign-in, which your Gateway handles; plans, billing and watermarks; capturing the screen from the editor; 3D tilt and animated backgrounds; installable and offline use.

## Setup

The app needs no secrets or settings. It uses a D1 database for designs and an R2 bucket (`files`) for their images; R2 must be enabled once on the Cloudflare account.

```sh
pnpm install
pnpm dev          # run locally behind a local Gateway
pnpm test         # unit tests
pnpm run deploy   # deploy to your Gateway
```

Or install a release with `pnpm everyapp install <repository url>`. The checks in `checks/` run against a packaged release with the oss.new runtime.

## Limitations

- Copying an image needs a browser that allows image clipboard writes on a secure (https) page; Export always works.
- Canvas filters (blur, brightness and the rest) need a browser with canvas filter support; others show the background unfiltered.
- Text uses the fonts installed on the viewer's device, so the same font choice can look slightly different between computers.
- Images are limited to 25 MB each.
