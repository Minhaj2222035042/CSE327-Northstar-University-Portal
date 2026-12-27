import { readFileSync, readdirSync } from "node:fs";
import { join, dirname, relative, resolve } from "node:path";

const graph = new Map();
function scan(dir){
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    const file=join(dir,entry.name);
    if(entry.isDirectory()){
      if(!["node_modules","tests","storage","coverage"].includes(entry.name)) scan(file);
    } else if(/\.(?:m?js|jsx|cjs)$/.test(file)) graph.set(resolve(file),readFileSync(file,"utf8"));
  }
}
for(const dir of ["frontend/src","backend","mobile/src","shared"]) scan(dir);
const short=file=>relative(".",file).replaceAll("\\","/");
const visiting=new Set(), visited=new Set(), incoming=new Set();
function visit(file){
  if(visiting.has(file)) return console.log("Cycle", [...visiting,file].map(short));
  if(visited.has(file)) return;
  visiting.add(file);
  for(const [,spec] of graph.get(file).matchAll(/(?:from\s*|require\(\s*|import\s*\(?\s*)["'](\.[^"']+)["']/g)){
    const target=resolve(dirname(file),spec);
    const dep=["",".js",".jsx",".mjs","/index.js"].map(ext=>resolve(target+ext)).find(f=>graph.has(f));
    if(dep){incoming.add(dep);visit(dep);}
  }
  visiting.delete(file);
  visited.add(file);
}
for(const file of graph.keys()) visit(file);
console.log("Modules",graph.size,"No internal import (includes entries and scripts)",[...graph.keys()].filter(f=>!incoming.has(f)).map(short));
console.table([...graph].map(([file,s])=>({file:short(file),lines:s.trimEnd().split("\n").length})).sort((a,b)=>b.lines-a.lines).slice(0,10));
