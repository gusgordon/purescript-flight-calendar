import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

execFileSync("esbuild", ["demo/app.mjs", "--bundle", "--target=es2022", "--minify", "--outfile=docs/flight.js"], { stdio: "inherit" });

const notices = [readFileSync("LICENSE", "utf8")];
for (const name of readdirSync(".spago/p").sort()) {
  const folder = ".spago/p/" + name;
  for (const file of readdirSync(folder).sort().filter(f => f.startsWith("LICENSE"))) {
    notices.push(name + "\n\n" + readFileSync(folder + "/" + file, "utf8"));
  }
}
writeFileSync("docs/licenses.txt", notices.map(text => text.trim().replace(/[ \t]+$/gm, "")).join("\n\n---\n\n") + "\n");
