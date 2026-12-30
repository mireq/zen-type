// Writes `public/books/restricted.map`, the nginx `map` entries that withhold each catalog book in countries where it may still be under copyright (see INSTALL.md).
// Runs before `npm run build`. The year is fixed at build time, so a book reaches a new country only after the next build and nginx reload.
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtInBooks, restrictedCountries } from '../src/book/books.ts';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputFile = join(projectRoot, 'public', 'books', 'restricted.map');

const year = new Date().getFullYear();
// The key is "$country:$uri"; the regex covers every file of the book (text, cover, remaps). Catalog ids hold only [a-z0-9-].
const lines = builtInBooks.flatMap(book => restrictedCountries(book.freeFrom, year).map(country => `~^${country}:/books/${book.id}\\. 1;`));
writeFileSync(outputFile, lines.length ? `${lines.join('\n')}\n` : '');
console.log(`restricted.map: ${lines.length} entries`);
