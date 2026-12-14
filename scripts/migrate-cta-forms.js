// Migra o formulário CTA "Agende sua demonstração" das páginas tema (cores claras)
// para a versão wizard com 2 passos (contato + empresa).
// NÃO toca em index.html nem no whatsapp-widget.js.
const fs = require("fs");
const path = require("path");
const glob = require("glob");

const NEW_FORM = String.raw`<div style={{background:C.white,borderRadius:18,padding:"32px 28px",border:` + "`1px solid ${C.gray100}`" + String.raw`,boxShadow:"0 16px 60px rgba(0,0,0,.04)"}}>
          {(() => {
            const [form,setForm] = React.useState({nome:"",email:"",whatsapp:"",empresa:"",cnpj:"",segmento:"",faturamento:"",mensagem:""});
            const [step,setStep] = React.useState(1);
            const [status,setStatus] = React.useState(null);
            const set = k => e => setForm(p => ({...p,[k]:e.target.value}));
            const goStep2 = e => { e.preventDefault(); if(!form.nome||!form.email)return; setStep(2); };
            const PAGE_ID = (typeof document!=="undefined"&&document.title)||"Form";
            const submit = async e => {
              e.preventDefault();
              setStatus("sending");
              if(window.unoTrack)window.unoTrack("form_submit_attempt",{form_id:PAGE_ID});
              try {
                const r = await fetch("/api/leads",{method:"POST",headers:{"Content-Type":"application/json"},
                  body:JSON.stringify({name:form.nome,email:form.email,phone:form.whatsapp,company:form.empresa,cnpj:form.cnpj,segment:form.segmento,faturamento:form.faturamento,message:form.mensagem,page:PAGE_ID})});
                if(!r.ok)throw new Error();
                setStatus("ok");
                setForm({nome:"",email:"",whatsapp:"",empresa:"",cnpj:"",segmento:"",faturamento:"",mensagem:""});
                setStep(1);
                if(window.unoTrack)window.unoTrack("generate_lead",{form_id:PAGE_ID,value:1,currency:"BRL"});
              } catch { setStatus("err"); }
            };
            const inputStyle = {width:"100%",padding:"11px 14px",borderRadius:9,border:` + "`1.5px solid ${C.gray200}`" + String.raw`,fontFamily:F.b,fontSize:14,outline:"none",transition:"border .2s",background:C.white,color:C.black,boxSizing:"border-box"};
            const labelStyle = {fontFamily:F.b,fontSize:13,fontWeight:600,color:C.gray600,marginBottom:5,display:"block"};
            const onFocus = e => e.target.style.borderColor = C.orange;
            const onBlur = e => e.target.style.borderColor = C.gray200;
            return (
              <>
                <h3 style={{fontFamily:F.h,fontSize:19,fontWeight:800,color:C.black,margin:"0 0 18px"}}>Agende sua demonstração</h3>
                {status==="ok" ? (
                  <div style={{textAlign:"center",padding:"24px 0"}}>
                    <div style={{width:52,height:52,borderRadius:"50%",background:"rgba(40,200,64,.08)",border:"1px solid rgba(40,200,64,.2)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 14px"}}><Check size={22} color="#28c840"/></div>
                    <p style={{fontFamily:F.b,fontSize:15,fontWeight:600,color:C.black,margin:"0 0 6px"}}>Solicitação enviada!</p>
                    <p style={{fontFamily:F.b,fontSize:13,color:C.gray500,margin:0}}>Entraremos em contato em breve.</p>
                    <button onClick={()=>setStatus(null)} style={{marginTop:16,fontFamily:F.b,fontSize:13,color:C.orange,background:"none",border:"none",cursor:"pointer",textDecoration:"underline"}}>Enviar outro</button>
                  </div>
                ) : (
                  <form onSubmit={step===1?goStep2:submit}>
                    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:18}}>
                      <span style={{fontFamily:F.b,fontSize:11,fontWeight:700,color:C.orange,letterSpacing:1,textTransform:"uppercase"}}>Passo {step} de 2</span>
                      <div style={{flex:1,height:3,borderRadius:3,background:C.gray100,overflow:"hidden"}}>
                        <div style={{width:step===1?"50%":"100%",height:"100%",background:C.orange,transition:"width .25s"}}/>
                      </div>
                    </div>
                    {step===1 ? (
                      <>
                        <div style={{marginBottom:12}}>
                          <label style={labelStyle}>Nome completo *</label>
                          <input type="text" placeholder="Seu nome" value={form.nome} onChange={set("nome")} required style={inputStyle} onFocus={onFocus} onBlur={onBlur}/>
                        </div>
                        <div style={{marginBottom:12}}>
                          <label style={labelStyle}>E-mail corporativo *</label>
                          <input type="email" placeholder="email@empresa.com.br" value={form.email} onChange={set("email")} required style={inputStyle} onFocus={onFocus} onBlur={onBlur}/>
                        </div>
                        <div style={{marginBottom:18}}>
                          <label style={labelStyle}>Telefone / WhatsApp</label>
                          <input type="tel" placeholder="(00) 00000-0000" value={form.whatsapp} onChange={set("whatsapp")} style={inputStyle} onFocus={onFocus} onBlur={onBlur}/>
                        </div>
                      </>
                    ) : (
                      <>
                        <div style={{marginBottom:12}}>
                          <label style={labelStyle}>Nome da empresa</label>
                          <input type="text" placeholder="Razão social ou nome fantasia" value={form.empresa} onChange={set("empresa")} style={inputStyle} onFocus={onFocus} onBlur={onBlur}/>
                        </div>
                        <div style={{marginBottom:12}}>
                          <label style={labelStyle}>CNPJ</label>
                          <input type="text" placeholder="00.000.000/0000-00" value={form.cnpj} onChange={set("cnpj")} style={inputStyle} onFocus={onFocus} onBlur={onBlur}/>
                        </div>
                        <div style={{marginBottom:12}}>
                          <label style={labelStyle}>Segmento</label>
                          <select value={form.segmento} onChange={set("segmento")} style={{...inputStyle,cursor:"pointer",color:form.segmento?C.black:C.gray500}}>
                            <option value="">Selecione o segmento</option>
                            <option>Indústria</option><option>Distribuição & Revenda</option><option>Serviços</option>
                            <option>Comércio</option><option>E-commerce</option><option>Outros</option>
                          </select>
                        </div>
                        <div style={{marginBottom:12}}>
                          <label style={labelStyle}>Faturamento mensal</label>
                          <select value={form.faturamento} onChange={set("faturamento")} style={{...inputStyle,cursor:"pointer",color:form.faturamento?C.black:C.gray500}}>
                            <option value="">Selecione uma faixa</option>
                            <option>Abaixo de R$ 200.000</option><option>R$ 200.000 a R$ 500.000</option>
                            <option>R$ 500.000 a R$ 1.000.000</option><option>Acima de R$ 1.000.000</option>
                          </select>
                        </div>
                        <div style={{marginBottom:18}}>
                          <label style={labelStyle}>Mensagem (opcional)</label>
                          <textarea placeholder="Conte um pouco sobre seu cenário (opcional)" value={form.mensagem} onChange={set("mensagem")} rows={3} style={{...inputStyle,resize:"vertical",minHeight:70,fontFamily:F.b}} onFocus={onFocus} onBlur={onBlur}/>
                        </div>
                      </>
                    )}
                    {status==="err" && <p style={{fontFamily:F.b,fontSize:13,color:"#e53e3e",marginBottom:12}}>Erro ao enviar. Tente novamente.</p>}
                    <div style={{display:"flex",gap:10}}>
                      {step===2 && (
                        <button type="button" onClick={()=>setStep(1)} style={{padding:"14px 18px",borderRadius:10,border:` + "`1.5px solid ${C.gray200}`" + String.raw`,background:C.white,color:C.gray600,fontFamily:F.b,fontSize:14,fontWeight:600,cursor:"pointer",transition:"all .2s"}}
                          onMouseEnter={e=>e.currentTarget.style.borderColor=C.gray400} onMouseLeave={e=>e.currentTarget.style.borderColor=C.gray200}>← Voltar</button>
                      )}
                      <button type="submit" disabled={status==="sending"} style={{flex:1,padding:"14px 0",borderRadius:10,border:"none",background:status==="sending"?C.gray200:C.orange,color:C.white,fontFamily:F.b,fontSize:15,fontWeight:700,cursor:status==="sending"?"not-allowed":"pointer",transition:"all .2s",boxShadow:status==="sending"?"none":"0 4px 16px rgba(255,95,0,.25)"}}
                        onMouseEnter={e=>{if(status!=="sending")e.target.style.background=C.orangeHot;}} onMouseLeave={e=>{if(status!=="sending")e.target.style.background=C.orange;}}>
                        {status==="sending"?"Enviando...":(step===1?"Continuar →":"Agendar Demonstração Gratuita →")}
                      </button>
                    </div>
                  </form>
                )}
              </>
            );
          })()}
        </div>`;

// match: do <div style={{background:C.white,borderRadius:18, ... boxShadow:"0 16px 60px rgba(0,0,0,.04)"}}>
// até o </div> que fecha logo após "Agendar Demonstração Gratuita</button>"
const OLD_FORM_RE = /<div style=\{\{background:C\.white,borderRadius:18,padding:"32px 28px",border:`1px solid \$\{C\.gray100\}`,boxShadow:"0 16px 60px rgba\(0,0,0,\.04\)"\}\}>[\s\S]*?Agendar Demonstração Gratuita\s*<\/button>\s*<\/div>/;

const files = glob.sync("public/*.html").filter(f => {
  const base = path.basename(f);
  return base !== "index.html";
});

let migrated = 0;
let skipped = 0;
for (const f of files) {
  const content = fs.readFileSync(f, "utf8");
  if (!OLD_FORM_RE.test(content)) { skipped++; continue; }
  const updated = content.replace(OLD_FORM_RE, NEW_FORM);
  fs.writeFileSync(f, updated);
  migrated++;
  console.log("  ✓ migrated " + path.basename(f));
}
console.log("\n" + migrated + " migrated, " + skipped + " skipped");
