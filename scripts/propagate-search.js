// Propaga a correcao do SearchModal (busca ampliada com integracoes e plugins)
// para todas as paginas que ainda tem o padrao antigo.
const fs = require("fs");
const glob = require("glob");
const path = require("path");

// Padroes do SearchModal antigo em sites.html-style paginas.

// Antes: state, effect e filtros so com posts + paginas
const OLD_STATE = `const SearchModal = ({aberto,onClose}) => {
  const [q,setQ] = useState("");
  const [posts,setPosts] = useState([]);
  const inputRef = useRef(null);
  useEffect(()=>{ if(aberto&&inputRef.current) setTimeout(()=>inputRef.current.focus(),50); if(!aberto) setQ(""); },[aberto]);
  useEffect(()=>{
    if(!aberto) return;
    if(posts.length===0){ fetch("/api/blog").then(r=>r.json()).then(d=>setPosts(Array.isArray(d)?d:[])).catch(()=>{}); }
    const fn=(e)=>{ if(e.key==="Escape") onClose(); };
    document.addEventListener("keydown",fn);
    document.body.style.overflow="hidden";
    return ()=>{ document.removeEventListener("keydown",fn); document.body.style.overflow=""; };
  },[aberto]);
  if(!aberto) return null;
  const termo = q.trim().toLowerCase();
  const norm = (s)=>(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
  const resPaginas = termo ? SITE_PAGES.filter(p=>norm(p.t+" "+p.d).includes(norm(termo))).slice(0,8) : [];
  const resPosts = termo ? posts.filter(p=>norm(p.title+" "+(p.excerpt||"")).includes(norm(termo))).slice(0,8) : [];
  const temResultado = resPaginas.length>0||resPosts.length>0;`;

const NEW_STATE = `const SearchModal = ({aberto,onClose}) => {
  const [q,setQ] = useState("");
  const [posts,setPosts] = useState([]);
  const [integracoes,setIntegracoes] = useState([]);
  const [plugins,setPlugins] = useState([]);
  const inputRef = useRef(null);
  useEffect(()=>{ if(aberto&&inputRef.current) setTimeout(()=>inputRef.current.focus(),50); if(!aberto) setQ(""); },[aberto]);
  useEffect(()=>{
    if(!aberto) return;
    if(posts.length===0) fetch("/api/blog").then(r=>r.json()).then(d=>setPosts(Array.isArray(d)?d:[])).catch(()=>{});
    if(integracoes.length===0) fetch("/api/integrations").then(r=>r.json()).then(d=>setIntegracoes(Array.isArray(d)?d:[])).catch(()=>{});
    if(plugins.length===0) fetch("/api/plugins").then(r=>r.json()).then(d=>setPlugins(Array.isArray(d)?d:[])).catch(()=>{});
    const fn=(e)=>{ if(e.key==="Escape") onClose(); };
    document.addEventListener("keydown",fn);
    document.body.style.overflow="hidden";
    return ()=>{ document.removeEventListener("keydown",fn); document.body.style.overflow=""; };
  },[aberto]);
  if(!aberto) return null;
  const termo = q.trim().toLowerCase();
  const norm = (s)=>(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
  const resPaginas = termo ? SITE_PAGES.filter(p=>norm(p.t+" "+p.d).includes(norm(termo))).slice(0,6) : [];
  const resIntegracoes = termo ? integracoes.filter(i=>norm((i.name||"")+" "+(i.description||"")+" "+(i.category||"")).includes(norm(termo))).slice(0,6) : [];
  const resPlugins = termo ? plugins.filter(p=>norm((p.name||"")+" "+(p.description||"")+" "+(p.category||"")).includes(norm(termo))).slice(0,6) : [];
  const resPosts = termo ? posts.filter(p=>norm((p.title||"")+" "+(p.excerpt||"")).includes(norm(termo))).slice(0,6) : [];
  const temResultado = resPaginas.length>0||resIntegracoes.length>0||resPlugins.length>0||resPosts.length>0;`;

// Antes: placeholder do input
const OLD_PLACEHOLDER = `placeholder="Buscar páginas e artigos…"`;
const NEW_PLACEHOLDER = `placeholder="Buscar páginas, integrações, plugins e artigos…"`;

// Antes: bloco de resultados so com paginas + blog
const OLD_RESULTS = `              {resPaginas.map((p,i)=>(
                <a key={"pg"+i} href={p.u} style={{display:"block",padding:"11px 14px",borderRadius:10,textDecoration:"none",transition:"background .15s"}}
                  onMouseEnter={e=>e.currentTarget.style.background="rgba(255,95,0,.1)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <div style={{fontFamily:F.b,fontSize:14,fontWeight:600,color:"#fff"}}>{p.t}</div>
                  <div style={{fontFamily:F.b,fontSize:12,color:"rgba(255,255,255,.5)",marginTop:2}}>{p.d}</div>
                </a>
              ))}
              {resPosts.length>0&&<div style={{fontFamily:F.b,fontSize:10.5,fontWeight:700,color:"rgba(255,255,255,.4)",textTransform:"uppercase",letterSpacing:1.5,padding:"12px 12px 6px"}}>Blog</div>}
              {resPosts.map((p,i)=>(
                <a key={"bp"+i} href={"/blog/"+p.slug} style={{display:"block",padding:"11px 14px",borderRadius:10,textDecoration:"none",transition:"background .15s"}}
                  onMouseEnter={e=>e.currentTarget.style.background="rgba(255,95,0,.1)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <div style={{fontFamily:F.b,fontSize:14,fontWeight:600,color:"#fff",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{p.title}</div>
                </a>
              ))}`;

const NEW_RESULTS = `              {resPaginas.map((p,i)=>(
                <a key={"pg"+i} href={p.u} style={{display:"block",padding:"11px 14px",borderRadius:10,textDecoration:"none",transition:"background .15s"}}
                  onMouseEnter={e=>e.currentTarget.style.background="rgba(255,95,0,.1)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <div style={{fontFamily:F.b,fontSize:14,fontWeight:600,color:"#fff"}}>{p.t}</div>
                  <div style={{fontFamily:F.b,fontSize:12,color:"rgba(255,255,255,.5)",marginTop:2}}>{p.d}</div>
                </a>
              ))}
              {resIntegracoes.length>0&&<div style={{fontFamily:F.b,fontSize:10.5,fontWeight:700,color:"rgba(255,255,255,.4)",textTransform:"uppercase",letterSpacing:1.5,padding:"12px 12px 6px"}}>Integrações</div>}
              {resIntegracoes.map((it,i)=>(
                <a key={"in"+i} href={"/integracoes/"+(it.slug||"")} style={{display:"block",padding:"11px 14px",borderRadius:10,textDecoration:"none",transition:"background .15s"}}
                  onMouseEnter={e=>e.currentTarget.style.background="rgba(255,95,0,.1)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <div style={{fontFamily:F.b,fontSize:14,fontWeight:600,color:"#fff"}}>{it.name}</div>
                  {it.category&&<div style={{fontFamily:F.b,fontSize:12,color:"rgba(255,255,255,.5)",marginTop:2}}>{it.category}</div>}
                </a>
              ))}
              {resPlugins.length>0&&<div style={{fontFamily:F.b,fontSize:10.5,fontWeight:700,color:"rgba(255,255,255,.4)",textTransform:"uppercase",letterSpacing:1.5,padding:"12px 12px 6px"}}>Plugins</div>}
              {resPlugins.map((pl,i)=>(
                <a key={"pl"+i} href={"/plugins/"+(pl.slug||"")} style={{display:"block",padding:"11px 14px",borderRadius:10,textDecoration:"none",transition:"background .15s"}}
                  onMouseEnter={e=>e.currentTarget.style.background="rgba(255,95,0,.1)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <div style={{fontFamily:F.b,fontSize:14,fontWeight:600,color:"#fff"}}>{pl.name}</div>
                  {pl.category&&<div style={{fontFamily:F.b,fontSize:12,color:"rgba(255,255,255,.5)",marginTop:2}}>{pl.category}</div>}
                </a>
              ))}
              {resPosts.length>0&&<div style={{fontFamily:F.b,fontSize:10.5,fontWeight:700,color:"rgba(255,255,255,.4)",textTransform:"uppercase",letterSpacing:1.5,padding:"12px 12px 6px"}}>Blog</div>}
              {resPosts.map((p,i)=>(
                <a key={"bp"+i} href={"/blog/"+p.slug} style={{display:"block",padding:"11px 14px",borderRadius:10,textDecoration:"none",transition:"background .15s"}}
                  onMouseEnter={e=>e.currentTarget.style.background="rgba(255,95,0,.1)"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <div style={{fontFamily:F.b,fontSize:14,fontWeight:600,color:"#fff",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{p.title}</div>
                </a>
              ))}`;

const files = glob.sync("public/*.html").filter(f => {
  const base = path.basename(f);
  return base !== "index.html" && base !== "sites.html"; // ja atualizados
});

let full = 0, partial = 0, skipped = 0;
for (const f of files) {
  let c = fs.readFileSync(f, "utf8");
  const base = path.basename(f);
  if (c.includes("/api/integrations") && c.includes("setIntegracoes")) { skipped++; continue; }
  let changed = false;
  if (c.includes(OLD_STATE)) { c = c.replace(OLD_STATE, NEW_STATE); changed = true; }
  if (c.includes(OLD_PLACEHOLDER)) { c = c.replace(OLD_PLACEHOLDER, NEW_PLACEHOLDER); changed = true; }
  if (c.includes(OLD_RESULTS)) { c = c.replace(OLD_RESULTS, NEW_RESULTS); changed = true; }
  if (!changed) { skipped++; continue; }
  const nowHasAll = c.includes("setIntegracoes") && c.includes("setPlugins") && c.includes("resIntegracoes.map") && c.includes("resPlugins.map");
  fs.writeFileSync(f, c);
  if (nowHasAll) { full++; console.log(`  ✓ ${base}`); }
  else { partial++; console.log(`  ~ ${base} (parcial)`); }
}
console.log(`\n${full} completas, ${partial} parciais, ${skipped} puladas`);
