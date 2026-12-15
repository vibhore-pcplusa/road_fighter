const trees = {};
const images = {};
const controlImgs = {};

const spriteFiles = {
  mycar: "mycar.png",
  red: "red_car.png",
  blue: "blue_car.png",
  green: "green_car.png",
  gadda: "gadda.png"
};

// Only needed in the shop / when a driver is selected: loaded after the game is ready
// so they don't delay the first screen.
const deferredSpriteFiles = {
  driver_alex: "drivers/Alex.png",
  driver_gaurav: "drivers/Gaurav.png",
  driver_helina: "drivers/Helina.png",
  driver_jasmine: "drivers/Jasmine.png",
  driver_mathew: "drivers/Mathew.png",
  driver_nina: "drivers/Nina.png",
  driver_paul: "drivers/Paul.png",
  driver_rahul: "drivers/Rahul.png",
  driver_vibhore: "drivers/Vibhore.png"
};

export function loadTreeImages() {
  for (let i = 1; i <= 6; i++) {
    trees[`t${i}`] = new Image();
    trees[`t${i}`].src = `./assets/trees/t${i}.png`;
  }
  return trees;
}

export function loadSprites() {
  for (const key in spriteFiles) {
    images[key] = new Image();
    images[key].src = "./assets/" + spriteFiles[key];
  }
  attachRetryToMycar();
  return images;
}

export function loadDeferredSprites() {
  for (const key in deferredSpriteFiles) {
    if (images[key]) continue;
    images[key] = new Image();
    images[key].src = "./assets/" + deferredSpriteFiles[key];
  }
}

export function loadControlImages() {
  ['up', 'down', 'left', 'right'].forEach(k => {
    controlImgs[k] = new Image();
    controlImgs[k].src = `./assets/${k}.jpg`;
  });
  return controlImgs;
}

function attachRetryToMycar() {
  if (images.mycar) {
    images.mycar._retryCount = 0;
    (function attachRetry(img) {
      function handleError() {
        if (img._retryCount < 2) {
          img._retryCount++;
          const base = img.src.split('?')[0];
          img.src = base + '?r=' + Date.now();
        } else {
          img.removeEventListener('error', handleError);
        }
      }
      function handleLoad() {
        img.removeEventListener('load', handleLoad);
        img.removeEventListener('error', handleError);
      }
      img.addEventListener('error', handleError);
      img.addEventListener('load', handleLoad);
    })(images.mycar);
  }
}

export function getTrees() {
  return trees;
}

export function getImages() {
  return images;
}

export function getControlImages() {
  return controlImgs;
}

export function getAllAssets() {
  const imgs = [];
  for (let i = 1; i <= 6; i++) imgs.push(trees[`t${i}`]);
  for (const k in images) imgs.push(images[k]);
  for (const k in controlImgs) imgs.push(controlImgs[k]);
  return imgs;
}
