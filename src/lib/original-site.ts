// Runtime bridge for the preserved Headawey website. The stored asset is never edited: before the
// page is handed to its iframe, small hooks are inserted so that the admin's content edits apply,
// the student's answers can be restored and read back for saving, and the site's own tools can
// reach Headaway's AI.
import brandLogo from "@/assets/headaway-circle-logo.png.asset.json";
import { TOOL_AI_SCRIPT } from "@/lib/tool-ai-script";
import { JOURNEY_ROAD_HOOK } from "@/lib/journey-site-script";

export type ContentKind = "form" | "mission" | "university" | "school";
export type ContentRow = {
  kind: string;
  item_key: string;
  data: Record<string, unknown>;
  removed: boolean;
};
export type SiteBoot = {
  content: ContentRow[];
  dossier: { form: Record<string, unknown>; parcours: Record<string, unknown> } | null;
  wantBase?: boolean;
  openRoad?: boolean;
  openTool?: string;
};

const CATALOG_MARKER = "const universityPrograms = window.catalog;";
const SCHOOLS_MARKER = "(function schoolsApp(schools){";
const ROAD_MARKER = "const getM=id=>all.find(m=>m.id===id);";
// Where the site opens one of its tools (CV, letter, dossier analysis…) in a nested page.
const TOOL_MARKER = "frame.srcdoc=new TextDecoder().decode(hwBytes(hwPages[k]))";
const TOOL_HOOK = "frame.srcdoc=window.__hwTool(k,new TextDecoder().decode(hwBytes(hwPages[k])))";

const BOOT_SCRIPT = `
(function(){
  var boot=window.__hwBoot,rows=boot.content||[];
  window.__hwApply=function(kind,list){
    var by={},out=[];
    rows.forEach(function(r){if(r.kind===kind)by[r.item_key]=r;});
    list.forEach(function(item,i){var k=String(i),r=by[k];delete by[k];if(r&&r.removed)return;out.push(Object.assign({},item,r?r.data:null,{_k:k}));});
    Object.keys(by).forEach(function(k){var r=by[k];if(!r.removed&&k.indexOf('n-')===0)out.push(Object.assign({},r.data,{_k:k}));});
    return out;
  };
  // The AI lives in the page that hosts the site; a tool gets it only where that page offers it.
  window.__hwAi=function(tool,prompt,onText){return parent.__headawayAi(tool,prompt,onText);};
  window.__hwSaveDocument=function(doc){return parent.__headawaySaveDocument(doc);};
  window.__hwTool=function(k,html){
    if(!boot.toolScript||!parent.__headawayAi||['cv','letter','analyse'].indexOf(k)<0)return html;
    var i=html.lastIndexOf('</bo'+'dy>');
    return i<0?html:html.slice(0,i)+'<scr'+'ipt>'+boot.toolScript+'</scr'+'ipt>'+html.slice(i);
  };
  window.__hwBase={};
  if(boot.wantBase)window.__hwBase.catalog=JSON.stringify(window.catalog);
  window.catalog=window.__hwApply('university',window.catalog);
})();`;

const SCHOOLS_HOOK =
  "if(window.__hwBoot.wantBase)window.__hwBase.schools=JSON.stringify(schools);schools=window.__hwApply('school',schools);";

const ROAD_HOOK = `window.__hwRoad={all:all,get:function(){return{mode:mode,offer:offer,visaType:visaType,course:course,arrive:arrive,ticks:ticks,dates:dates,drafts:drafts,picked:Array.from(picked),files:Object.fromEntries(Object.entries(files).map(function(e){return[e[0],{name:e[1].name,code:e[1].code,valid:!!e[1].valid,pages:e[1].pages||null,ocr:!!e[1].ocr,title:docs[e[0]]?docs[e[0]].title:e[0]}]})),done:visible().filter(ok).length,total:visible().length}},set:function(s){mode=s.mode||'';offer=s.offer||'plus';visaType=s.visaType||'prep';course=s.course||'';arrive=s.arrive||'';ticks=s.ticks||{};dates=s.dates||{};drafts=s.drafts||{};picked=new Set(s.picked||[]);},fileOf:function(id){return files[id]&&files[id].code!=='reading'?files[id].file:null;},restoreFile:function(id,file,meta){files[id]={file:file,name:meta.name||file.name,valid:!!meta.valid,code:meta.code||'match',pages:meta.pages||undefined,ocr:!!meta.ocr};if(file.type==='application/pdf')files[id].url=URL.createObjectURL(file);draw();}};`;

// The original page says nothing is stored; with accounts that is no longer true, so these two
// statements are replaced by accurate ones (French, English, Arabic).
const BRIDGE_SCRIPT = `
(function(){
  var boot=window.__hwBoot||{},rows=boot.content||[],road=window.__hwRoad;
  var find=function(kind,key){for(var i=0;i<rows.length;i++)if(rows[i].kind===kind&&rows[i].item_key===key&&!rows[i].removed)return rows[i];};
  if(boot.wantBase){
    window.__hwBase.groups=JSON.stringify(groups);
    window.__hwBase.missions=JSON.stringify(road?road.all.map(function(m){return{id:m.id,title:m.title,time:m.time,desc:m.desc,tasks:m.tasks};}):[]);
  }
  var form=find('form','groups');
  if(form&&Array.isArray(form.data.groups)&&form.data.groups.length===groups.length){
    form.data.groups.forEach(function(g,i){
      if(!g||!Array.isArray(g.fields))return;
      ['title','short','heading','desc','tip'].forEach(function(k){if(typeof g[k]==='string')groups[i][k]=g[k];});
      groups[i].fields=g.fields;
    });
  }
  if(road)road.all.forEach(function(m){
    var r=find('mission',m.id);if(!r)return;
    ['title','time','desc'].forEach(function(k){if(typeof r.data[k]==='string')m[k]=r.data[k];});
    if(Array.isArray(r.data.tasks))m.tasks=r.data.tasks;
  });
  var swap={
    'Prototype · aucun envoi de données':['Vos réponses sont enregistrées dans votre compte','Your answers are saved to your account','إجاباتك محفوظة في حسابك'],
    'Cette démo ne transmet ni ne conserve vos données après fermeture ou rechargement. Utilisez uniquement des données fictives.':['Vos réponses et votre avancement sont enregistrés dans votre compte Headaway et consultables par l’administrateur. Les fichiers PDF ajoutés dans « Mon parcours » y sont aussi conservés.','Your answers and progress are saved to your Headaway account and can be viewed by the administrator. PDF files added in “My roadmap” are stored there too.','إجاباتك وتقدّمك محفوظة في حسابك على Headaway ويمكن للمشرف الاطلاع عليها. ملفات PDF المضافة في «مساري» تُحفظ هناك أيضاً.']
  };
  Object.keys(swap).forEach(function(old){var i=words.indexOf(old);if(i<0)return;words[i]=swap[old][0];translations[swap[old][0]]=[swap[old][1],swap[old][2]];});
  var indexOfKey=function(k){for(var i=0;i<universityPrograms.length;i++)if(universityPrograms[i]._k===k)return i;return -1;};
  var d=boot.dossier;
  if(d){
    if(d.form&&typeof d.form==='object')data=Object.assign({},d.form);
    if(road&&d.parcours&&typeof d.parcours==='object'){
      var p=Object.assign({},d.parcours);
      p.picked=(Array.isArray(p.picked)?p.picked:[]).map(indexOfKey).filter(function(i){return i>=0;});
      road.set(p);
    }
  }
  applyLanguage(language);
  window.__hwBridge={snapshot:function(){
    var p=road?road.get():{};
    p.picked=(p.picked||[]).map(function(i){return universityPrograms[i]&&universityPrograms[i]._k;}).filter(Boolean);
    return JSON.stringify({form:data,sectionsDone:groups.filter(complete).length,sectionsTotal:groups.length,parcours:p});
  }};
  if(boot.openRoad&&window.openRoadmap)window.openRoadmap();
  if(boot.openTool&&['anabin','finder','cv','letter','analyse'].indexOf(boot.openTool)>=0){
    var toolButton=document.createElement('button');toolButton.hidden=true;toolButton.dataset.tool=boot.openTool;document.body.appendChild(toolButton);toolButton.click();toolButton.remove();
  }
})();`;

function insertOnce(html: string, marker: string, build: (marker: string) => string) {
  const first = html.indexOf(marker);
  if (first < 0 || html.indexOf(marker, first + marker.length) >= 0) {
    throw new Error("The original website no longer matches the expected structure.");
  }
  return html.slice(0, first) + build(marker) + html.slice(first + marker.length);
}

export function prepareOriginalSite(html: string, boot: SiteBoot): string {
  // Rebrand only the runtime copy; preserve internal identifiers and the original asset.
  // No lookbehind here: older iPhones cannot read one and would not open the form at all.
  html = html.replace(/(^|[^\w-])(headawey)(?![\w-])/gi, (_match, before: string, name: string) =>
    before + (name === name.toUpperCase() ? "HEADAWAY" : name === name.toLowerCase() ? "headaway" : "Headaway"),
  );
  html = html.replace(/<img\b[^>]*>/gi, (tag) => {
    if (!/\bclass=["'][^"']*\bbrandmark\b[^"']*["']/i.test(tag)) return tag;
    return tag.replace(/\bsrc=["'][^"']*["']/i, `src="${brandLogo.url}"`);
  });
  html = html.replace("</head>", '<style>.brand .brandmark{background:transparent;border-radius:10px;padding:0;object-fit:contain;}</style></head>');
  const json = JSON.stringify({ ...boot, toolScript: TOOL_AI_SCRIPT }).replace(/</g, "\\u003c");
  const catalogAt = html.indexOf(CATALOG_MARKER);
  const scriptAt = html.lastIndexOf("<script", catalogAt);
  const bodyEnd = html.lastIndexOf("</body>");
  if (catalogAt < 0 || scriptAt < 0 || bodyEnd < 0) {
    throw new Error("The original website no longer matches the expected structure.");
  }
  let out =
    html.slice(0, scriptAt) +
    `<script>window.__hwBoot=${json};${BOOT_SCRIPT}</script>` +
    html.slice(scriptAt, bodyEnd) +
    `<script>${BRIDGE_SCRIPT}</script>` +
    html.slice(bodyEnd);
  out = insertOnce(out, SCHOOLS_MARKER, (marker) => marker + SCHOOLS_HOOK);
  out = insertOnce(out, ROAD_MARKER, (marker) => marker + ROAD_HOOK + JOURNEY_ROAD_HOOK);
  out = insertOnce(out, TOOL_MARKER, () => TOOL_HOOK);
  return out;
}

export type FormField = [string, string, string, number, (string | string[])?, string?];
export type FormGroup = {
  title: string;
  short: string;
  icon: string;
  heading: string;
  desc: string;
  tip: string;
  fields: FormField[];
};
export type Mission = { id: string; title: string; time: string; desc: string; tasks: string[] };
export type CatalogRecord = Record<string, string | number | boolean | null | undefined>;
export type SiteBase = {
  catalog: CatalogRecord[];
  schools: CatalogRecord[];
  groups: FormGroup[];
  missions: Mission[];
};

export type FileMeta = { name?: string; code?: string; valid?: boolean; pages?: number | null; ocr?: boolean; title?: string };
type BridgeWindow = Window & {
  __hwBase?: Partial<Record<keyof SiteBase, string>>;
  __hwBridge?: { snapshot: () => string };
  __hwRoad?: {
    fileOf: (id: string) => File | null;
    restoreFile: (id: string, file: File, meta: FileMeta) => void;
  };
};

export function roadFiles(frame: HTMLIFrameElement | null) {
  return (frame?.contentWindow as BridgeWindow | null)?.__hwRoad ?? null;
}

export function readSiteBase(frame: HTMLIFrameElement): SiteBase | null {
  const base = (frame.contentWindow as BridgeWindow | null)?.__hwBase;
  if (!base?.catalog || !base.schools || !base.groups || !base.missions) return null;
  return {
    catalog: JSON.parse(base.catalog) as CatalogRecord[],
    schools: JSON.parse(base.schools) as CatalogRecord[],
    groups: JSON.parse(base.groups) as FormGroup[],
    missions: JSON.parse(base.missions) as Mission[],
  };
}

export function readSnapshot(frame: HTMLIFrameElement | null): string | null {
  try {
    return (frame?.contentWindow as BridgeWindow | null)?.__hwBridge?.snapshot() ?? null;
  } catch {
    return null;
  }
}

export type MergedItem<T> = {
  key: string;
  item: T;
  state: "original" | "edited" | "added" | "removed";
};

// Same rule the website applies: originals are keyed by their position, admin additions by "n-…".
export function mergeItems<T extends object>(
  base: T[],
  rows: ContentRow[],
  kind: ContentKind,
): MergedItem<T>[] {
  const byKey = new Map(rows.filter((row) => row.kind === kind).map((row) => [row.item_key, row]));
  const merged: MergedItem<T>[] = base.map((item, index) => {
    const key = String(index);
    const row = byKey.get(key);
    byKey.delete(key);
    if (!row) return { key, item, state: "original" };
    if (row.removed) return { key, item, state: "removed" };
    return { key, item: { ...item, ...(row.data as Partial<T>) }, state: "edited" };
  });
  for (const [key, row] of byKey) {
    if (!row.removed && key.startsWith("n-")) merged.push({ key, item: row.data as T, state: "added" });
  }
  return merged;
}

export function currentGroups(base: FormGroup[], rows: ContentRow[]): FormGroup[] {
  const row = rows.find((r) => r.kind === "form" && r.item_key === "groups" && !r.removed);
  const saved = row?.data["groups"];
  if (!Array.isArray(saved) || saved.length !== base.length) return base;
  return base.map((group, index) => {
    const edit = saved[index] as Partial<FormGroup> | undefined;
    return edit && Array.isArray(edit.fields) ? { ...group, ...edit, icon: group.icon } : group;
  });
}

export function currentMissions(base: Mission[], rows: ContentRow[]): Mission[] {
  return base.map((mission) => {
    const row = rows.find((r) => r.kind === "mission" && r.item_key === mission.id && !r.removed);
    return row ? { ...mission, ...(row.data as Partial<Mission>), id: mission.id } : mission;
  });
}
