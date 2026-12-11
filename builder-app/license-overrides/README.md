These published dependencies omit a top-level license file from their npm tarball:

- `boolbase` 1.0.0, ISC: full text obtained from https://raw.githubusercontent.com/fb55/boolbase/master/LICENSE
- `@formepdf/core`, `@formepdf/react`, `@formepdf/shared` 0.34.1, MIT: the same package repository's text is shipped by core in `pkg-web/LICENSE` and is copied for each package.

`src/vendor/pdf/forme/style-types.ts` contains type definitions that upstream had vendored from `@react-pdf/stylesheet` 6.3.2 (MIT, Copyright Diego Muracciole). Its full MIT license is preserved in `react-pdf-stylesheet.txt`, obtained from https://raw.githubusercontent.com/diegomura/react-pdf/master/LICENSE.

`scripts/site.mjs` includes these texts and metadata in the built credits page, without a network request during a build.
