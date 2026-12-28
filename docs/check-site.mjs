// Checks the built website: node docs/check-site.mjs <built folder>
// Prints one line per fault and exits with 1 when there is one.
// shortcut: reads the HTML with regular expressions, which needs attribute values in double
// quotes, as Jekyll and the layouts write them; use a parser if a page ever holds foreign HTML.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SITE = "https://divelens.querton.com";
const PREFIX = { en: "/", fr: "/fr/", de: "/de/" };

const root = process.argv[2];
const files = root && existsSync(root) ? readdirSync(root, { recursive: true }).map((f) => f.replaceAll("\\", "/")) : [];
const faults = new Set();

// Address of a page -> its tags, ids and texts.
const pages = new Map();
for (const file of files.filter((f) => f.endsWith(".html"))) {
  const html = readFileSync(join(root, file), "utf8").replace(/<!--[\s\S]*?-->/g, "");
  const markup = html.replace(/(<(script|style)\b[^>]*>)[\s\S]*?<\/\2>/g, "$1");
  const tags = [...markup.matchAll(/<([a-z][a-z0-9]*)((?:\s+[^\s=>"]+(?:="[^"]*")?)*)\s*\/?>/g)].map(([, element, rest]) => ({
    element,
    ...Object.fromEntries([...rest.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].map(([, key, value = ""]) => [key, value.replaceAll("&amp;", "&")])),
  }));
  pages.set("/" + file.replace(/index\.html$/, ""), { html, markup, tags, ids: new Set(tags.map((t) => t.id).filter(Boolean)) });
}
if (pages.size === 0) faults.add("no page in the built folder");

/** Says why an address found on `from` leads nowhere on the site, or nothing. */
function broken(address, from) {
  if (!address) return "empty address";
  const url = new URL(address, SITE + from);
  if (url.origin !== SITE) return;
  const path = decodeURIComponent(url.pathname);
  if (!pages.has(path) && !files.includes(path.slice(1))) return `missing ${path}`;
  const id = decodeURIComponent(url.hash.slice(1));
  if (id && !pages.get(path)?.ids.has(id)) return `missing passage ${path}#${id}`;
}
const external = (address, from) => new URL(address, SITE + from).origin !== SITE;

for (const [address, { html, markup, tags }] of pages) {
  const fault = (text) => faults.add(`${address}: ${text}`);
  const links = (rel) => tags.filter((t) => t.element === "link" && t.rel?.split(" ").includes(rel));

  const lang = address.match(/^\/(fr|de)\//)?.[1] ?? "en";
  const ref = address.slice(PREFIX[lang].length);

  // Head
  const titles = [...markup.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1].trim());
  if (titles.length !== 1 || !titles[0]) fault(`${titles.length} title(s), or an empty one`);
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1].trim();
  if (!description) fault("no description");
  if (!`${titles[0]} ${description}`.includes("Lightroom Classic")) fault("neither title nor description names Lightroom Classic");
  if (links("canonical").length !== 1 || links("canonical")[0].href !== SITE + address) fault("canonical is not the page's own address");
  for (const [other, prefix] of Object.entries(PREFIX)) {
    if (!pages.has(prefix + ref)) fault(`no page in "${other}"`);
    if (!links("alternate").some((l) => l.hreflang === other && l.href === SITE + prefix + ref)) fault(`no hreflang "${other}" to ${prefix + ref}`);
  }

  // Links, images, and nothing loaded from elsewhere
  for (const tag of tags) {
    for (const key of ["href", "src"]) {
      if (!(key in tag)) continue;
      const why = broken(tag[key], address);
      if (why) fault(`${why} (${tag.element})`);
      else if (tag.element !== "a" && external(tag[key], address)) fault(`${tag.element} from another host: ${tag[key]}`);
    }
    if (tag.element === "img" && !("alt" in tag)) fault(`image without alt: ${tag.src}`);
  }
  const image = html.match(/<meta property="og:image" content="([^"]*)"/)?.[1];
  if (image !== undefined && broken(image, address)) fault(`${broken(image, address)} (og:image)`);

  // A text missing from a data file leaves its element empty.
  for (const [, name] of markup.matchAll(/<(h[1-6]|p|a|li|dt|dd|summary|figcaption|button)\b[^>]*>\s*<\/\1>/g)) fault(`empty <${name}>`);

  if (ref === "guide/") {
    // A placeholder such as <number>, not escaped in the guide, disappears from the page.
    for (const [, name] of markup.split("<article>")[1].split("</article>")[0].matchAll(/<([^\s/>]+)/g)) {
      if (!/^(h[1-6]|p|a|ul|ol|li|em|strong|code|pre|blockquote|hr|br|div|table|thead|tbody|tr|th|td|details|summary|img|section|input)$/.test(name)) fault(`text lost: <${name}>`);
    }
    const chapters = tags.filter((t) => t.element === "h2").map((t) => `#${t.id}`).join();
    for (const [, name, contents] of markup.matchAll(/<(nav|details) class="contents[^>]*>([\s\S]*?)<\/\1>/g)) {
      const listed = [...contents.matchAll(/href="([^"]*)"/g)].map((m) => m[1]).join();
      if (!chapters || listed !== chapters) fault(`the table of contents (${name}) does not list the chapters`);
    }
  }

  if (ref === "") {
    try {
      const app = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      if (app["@type"] !== "SoftwareApplication") fault("structured data is not a SoftwareApplication");
      for (const key of ["name", "description", "operatingSystem", "offers", "downloadUrl", "softwareVersion"]) {
        if (!app[key] || [app[key]].flat().includes(null)) fault(`structured data without ${key}`);
      }
    } catch {
      fault("no valid structured data");
    }
  }
}

for (const file of files.filter((f) => f.endsWith(".css"))) {
  for (const [, address] of readFileSync(join(root, file), "utf8").matchAll(/(?:url\(["']?|@import\s+["'])([^"')]+)/g)) {
    const why = broken(address, `/${file}`) ?? (external(address, `/${file}`) && `from another host: ${address}`);
    if (why) faults.add(`/${file}: ${why}`);
  }
}

for (const fault of faults) console.error(fault);
if (faults.size) process.exit(1);
console.log(`${pages.size} pages, no fault`);
