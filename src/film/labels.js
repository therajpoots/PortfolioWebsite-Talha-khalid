// Words in the scene, set in the typeface of the page. They always face the camera and keep their
// size in pixels, so they stay readable however far away they are.

import { CanvasTexture, Sprite, SpriteMaterial, Vector3 } from 'three';

const HEIGHT = 72; // pixels of the texture; the words are drawn at most half as large on the screen
const MARGIN = 14;

/** `align` is the point of the word that sits on its place: 0 its left end, 1 its right end. */
export function label(text, { size = 15, align = 0.5, color = '#f8e9e0', weight = 420 } = {}) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const font = `${weight} ${HEIGHT * 0.6}px 'Mona Sans', sans-serif`;
  context.font = font;
  canvas.width = Math.ceil(context.measureText(text).width) + MARGIN * 2;
  canvas.height = HEIGHT;
  context.font = font;
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.shadowColor = 'rgba(6, 3, 4, 0.9)';
  context.shadowBlur = 10;
  context.fillText(text, MARGIN, HEIGHT / 2);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 4;
  const sprite = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, opacity: 0 }));
  sprite.center.set(align, 0.5);
  sprite.renderOrder = 10;
  sprite.userData = { size, ratio: canvas.width / canvas.height };
  return sprite;
}

const spot = new Vector3();

/** Sets the size of labels for this camera and their opacity, 0 to 1. */
export function showLabels(list, camera, view, opacity) {
  const zoom = (view.narrow ? 0.9 : 1) * view.scale;
  list.forEach((sprite) => {
    sprite.visible = opacity > 0.01;
    if (!sprite.visible) return;
    sprite.material.opacity = opacity;
    const away = -spot.setFromMatrixPosition(sprite.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
    const { size, ratio } = sprite.userData;
    // Height of one CSS pixel at this distance, times the height of the whole texture.
    const height = ((size * zoom) / 0.6) * ((2 * Math.max(away, 0.01)) / (view.height * camera.projectionMatrix.elements[5]));
    sprite.scale.set(height * ratio, height, 1);
  });
}
