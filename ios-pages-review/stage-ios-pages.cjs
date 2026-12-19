'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Deliberately explicit: do not copy the checkout, any shared native runtime, or GitHub workflows.
const files = [
  "explapp-base.v1.css",
  "explapp-ui.v1.mjs",
  "gold-calculator.js",
  "gold-ios.v1.css",
  "gold-ios.v1.mjs",
  "icon-192.png",
  "icon-512.png",
  "index.html",
  "manifest.webmanifest",
  "market-freshness.js",
  "sw.js"
];
const repository = fs.realpathSync(path.resolve(__dirname, '..'));
const source = path.join(repository, 'ios-web');
const isWithin = (parent, child) => child === parent || child.startsWith(parent + path.sep);

function stage(target) {
  if (!target) throw new Error('Usage: node ios-pages-review/stage-ios-pages.cjs <new-output-directory>');
  const requested = path.resolve(target);
  const destination = path.join(fs.realpathSync(path.dirname(requested)), path.basename(requested));
  if (isWithin(repository, destination)) throw new Error('Output must be outside the checkout.');

  // Check all inputs before creating the output. A symlinked source is never copied.
  const inputs = files.map(local => {
    const input = path.join(source, local);
    if (fs.realpathSync(input) !== input || !fs.lstatSync(input).isFile()) {
      throw new Error('Expected a regular checkout asset: ' + local);
    }
    return [local, input];
  });
  fs.mkdirSync(destination);
  try {
    for (const [local, input] of inputs) {
      const output = path.join(destination, local);
      fs.mkdirSync(path.dirname(output), { recursive: true });
      fs.copyFileSync(input, output, fs.constants.COPYFILE_EXCL);
    }
    fs.writeFileSync(path.join(destination, '.nojekyll'), '', { flag: 'wx' });
  } catch (error) {
    fs.rmSync(destination, { recursive: true, force: true });
    throw error;
  }
  return destination;
}

try { process.stdout.write(stage(process.argv[2]) + '\n'); }
catch (error) { process.stderr.write(error.message + '\n'); process.exitCode = 1; }
