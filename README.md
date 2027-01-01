# Pith

Three fruits made of dust. Hold one and it turns solid. Pull it and it opens.

- `/` orange: peels open onto glass segments
- `/pomegranate`: tears, and 300 glass seeds come loose
- `/walnut`: holds, then snaps in two

Where things are:

- `src/lib/menu.ts` each fruit's words, lines and colours (start here to change text or colour)
- `src/lib/fruit.ts` the shapes, and where the dust sits
- `src/lib/fruits.ts` the materials, and how each fruit opens
- `src/lib/shaders.ts` the dust, the colour flood and the giant word
- `src/lib/scene.ts` light, camera, holding, pulling, and moving between fruits
- `src/components/pith.tsx` the page around it. It sits in the layout so the picture never restarts between pages

`npm run dev` opens http://localhost:3460
