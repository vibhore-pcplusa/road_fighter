import { H, W } from '../core/constants.js';

export function spawnTree(state) {
  const side = Math.random() < 0.5 ? 'left' : 'right';

  let tree = state.treePool && state.treePool.length ? state.treePool.pop() : null;
  // Trees are 75x105. Shifted inward by 25% of their width from the screen edge; left/right mirror each other.
  const inset = -19 + Math.random() * 10;
  const xPos = side === 'left' ? inset : W - 75 - inset;
  
  if (tree) {
    tree.x = xPos;
    tree.y = -110;
    tree.width = 75;
    tree.height = 105;
    tree.sprite = `t${Math.floor(Math.random() * 6) + 1}`;
  } else {
    tree = {
      x: xPos,
      y: -110,
      width: 75,
      height: 105,
      sprite: `t${Math.floor(Math.random() * 6) + 1}`
    };
  }
  
  state.trees.push(tree);
}

export function updateTrees(state) {
  for (let i = state.trees.length - 1; i >= 0; i--) {
    state.trees[i].y += state.speed;

    if (state.trees[i].y > H + 100) {
      const removed = state.trees.splice(i, 1)[0];
      if (!state.treePool) state.treePool = [];
      state.treePool.push(removed);
    }
  }
}
