# 3D anatomy assets

## What is used today

The Anatomy page draws an original, simplified figure. It is not a downloaded asset: every shape is described as data in `apps/web/src/lib/anatomy-model.ts` and built in the browser by `apps/web/src/components/anatomy/anatomy-canvas.tsx`. It belongs to the project, so no third-party model licence applies.

It is drawn with [three.js](https://threejs.org) (MIT licence, free), installed as an ordinary npm package.

The figure is approximate. Muscle shapes and positions are simplified and deep muscles are not drawn. The page says so.

## Replacing it with a real model

1. Find a model whose licence allows this use (public domain, CC0, CC BY with credit, or one made for the project). Do not buy one without the owner's approval.
2. Put the file (GLB recommended) in `apps/web/public/anatomy/` and record its source, author and licence in this folder.
3. Name each muscle mesh in the file after the muscle's slug in the library (for example `biceps-brachii`).
4. In `anatomy-canvas.tsx`, load the file with three.js's `GLTFLoader` instead of building the shapes, and register each named mesh the same way the built-in shapes are registered. Selection, highlighting, the list and the information panel work from the slug and need no change.

Every asset added must have its licence recorded in this folder.
