# Third-party arm assets and rendering tools

## Expanded fish specimen illustrations

Historical public-domain fish plates are retained in
`assets/images/species-sources/`. Exact source pages, original download URLs,
artist names, credit statements and source license metadata are preserved in
`assets/images/species-sources/sources.json`, also shipped in the micro-app as
`licenses/specimen-sources.json`.

Acknowledgement: University of Washington Freshwater and Marine Image Bank;
NOAA / US Fish Commission historical fish illustrations; the historical authors
named in each source record. The host repository is Wikimedia Commons.

Modifications: background/caption cleanup, resizing, species palette and marking
variants, and mouth/tail coordinate calibration. Related species reuse anatomical
plates as game art. No endorsement by a source institution or artist is implied.

## Continuous left and right arms

This work is based on "FPS AK-74m animations"
(https://sketchfab.com/3d-models/fps-ak-74m-animations-94be8385c402474cacd39bc096c6ca14)
by Cransh (https://sketchfab.com/ccransh), licensed under
CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).

The original author credit is retained in
`assets/models/angler/SOURCE-LICENSE.txt`; the full license is in
`assets/models/angler/CC-BY-4.0.txt`. No endorsement by the author is implied.

Source files were obtained from the public mirror
https://github.com/Ayush-Mohanty/FPS-Arms-3D,
`Models/fps_ak-74m_animations/`.

Modifications: only the continuous left and right arm meshes are exported. Their
finger bones are posed into fishing grips without changing segment lengths,
coordinates are rescaled and reoriented, skinning is reduced to hand, forearm
and upper-arm bones, normals are regenerated, and textures are resized. The
native left and right meshes are retained separately; neither hand is mirrored
from the other. Source weapon geometry and animations are not included in the
runtime bundle.

`tools/bake-angler-arms.cjs` exports the retained glTF source and resized textures
to `js/angler-assets.js`. `js/tackle-rig.js` renders that offline bundle using
Three.js. The appearance is leather gloves and cloth sleeves. The rod and
spinning reel are project geometry.

## Pose references

The grip was studied from the Salt Strong article "Where To Grip A Spinning Rod"
(https://www.saltstrong.com/articles/where-to-grip-fishing-rod/) and the
Dreamstime first-person photo preview by title "Fisherman's hands hold spinning
rod" (image 139455427). These photographs are reference material only; no
photographs or preview images are included in the game.

## Three.js

Runtime and authoring: Three.js 0.160.1. Copyright three.js authors; MIT.
See `assets/vendor/THREE-LICENSE.txt`.
Source: https://github.com/mrdoob/three.js.
