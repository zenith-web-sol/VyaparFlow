import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as productService from '../services/product.service.js';

// Demo product pictures: simple illustrated tiles named after each product's SKU
// (src/seed/images/RICE-BAS-25.png ...). They are generated artwork, not photos.
const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), 'images');

// Returns true if the product got a picture. Products with no matching file (such as
// the "Sample item" rows) are skipped. Goes through the normal upload path, so the
// picture is stored exactly like one uploaded by hand (local folder or Cloudinary).
export async function attachDemoImage(owner, productId, sku) {
  let buffer;
  try {
    buffer = await fs.readFile(path.join(folder, `${sku}.png`));
  } catch {
    return false;
  }
  await productService.setProductImage(owner, productId, { buffer });
  return true;
}
