// Bakes the relief textures off the main thread (see bake.js), while the world is being built.
import { bakeLayers } from './bake.js';

self.onmessage = ({ data: size }) => {
  const result = bakeLayers(size);
  self.postMessage(result, [result.A.buffer, result.B.buffer]);
};
