import { headers } from "next/headers";
import { preload } from "react-dom";

/**
 * Asks for the picture and the film of the page before anything else is loaded. The dashboard learns which page is
 * open from the address (#moi), which only the browser knows: hence a very small script at the top of the page.
 * The film is kept in window.rafiqiFilms, where the design finds it (film/engine/kit.js, same names as there).
 * On a phone the picture is also painted at once, in the place it will have (.film-first in globals.css).
 */
const script = (page?: string) => `(function(){try{
var w=window,d=document,h=d.documentElement,c=navigator.connection||{},get=function(k){try{return JSON.parse(localStorage.getItem(k)||sessionStorage.getItem(k)||"{}")||{}}catch(e){return {}}};
var flow=get("rafiqi.flow.v1"),who=flow.profile||{},a=location.hash.slice(1).split("/"),p=${page ? JSON.stringify(page) : `a[0]||(flow.started&&who.role==="explorer"?"news":"home")`};
p={emploi:"emplois","bons-plans":"remises",loisirs:"activities",linkedin:"profil-pro","compte-pro":"partenaires","mes-demandes":"marketplace",profile:"moi",espace:"orientation"}[p]||p;
if(!/^[a-z-]{2,20}$/.test(p)||p==="urgence"||p==="safe")return;
var r=innerWidth/innerHeight,old={map:"open",transport:"tram",sante:"care",budget:"desk"}[p],short=/^(argent|manger|communiquer|securite|culture|offres)$/.test(p),plain=short||p==="logement";
var n=old?old+(r<.8?"-t":""):plain?p:"f-"+p+(r>=1.2&&/^(home|etape|journey|ou-aller|guides|services|carte-a-montrer)$/.test(p)?"-w":"");
var own=p==="ask"?"open-t":p==="home"&&who.space&&/^[a-z-]{2,30}$/.test(who.space.film||"")?who.space.film:"";
if(own)n=/-t$/.test(own)?(r<.8?own:own.slice(0,-2)):own+(r>=1.2&&/^f-(home|etape|journey|ou-aller|guides|services)$/.test(own)?"-w":"");
var i=new Image();i.fetchPriority="high";i.src="/film/img/"+n+".webp";
var prefs=get("rafiqi.prefs.v1");
if(!(c.saveData||/2g/.test(c.effectiveType||"")||prefs.reduceMotion||matchMedia("(prefers-reduced-motion: reduce)").matches)){
var k=w.AbortController?new AbortController():0,f={stop:function(){k&&k.abort()}};f.blob=fetch("/film/img/"+n+".mp4?v=2",{priority:"low",signal:k?k.signal:undefined}).then(function(x){if(!x.ok)throw 0;return x.blob()}).then(function(b){f.url=URL.createObjectURL(b);return f.url});f.blob.catch(function(){});(w.rafiqiFilms=w.rafiqiFilms||{})[n]=f}
if(!old&&!short&&p!=="ask"&&r<.75&&!a[1]&&!/[?&]go=/.test(location.search)){h.style.setProperty("--film-first","url(/film/img/"+n+".webp)");h.classList.add("film-first")}
if(get("rafiqi.film.v1").look==="light")h.classList.add("film-light");
}catch(e){}})()`;

export async function FilmFirst({ page }: { page?: string }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  for (const w of [400, 600, 700]) preload(`/film/fonts/plex-latin-${w}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: script(page) }} />;
}
