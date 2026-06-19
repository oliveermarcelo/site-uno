// Injeta o componente LeadFormWizard (versão dark) em uma página HTML, logo após o Reveal.
const fs = require("fs");
const path = require("path");

const WIZARD = `
/* ══ LEAD FORM WIZARD - DARK (2 passos) ══ */
const LeadFormWizard = ({title="Agende sua demonstração",icon=null,submitLabel="Agendar Demonstração Gratuita"}) => {
  const [form,setForm] = useState({nome:"",email:"",whatsapp:"",empresa:"",cnpj:"",segmento:"",faturamento:"",mensagem:""});
  const [step,setStep] = useState(1);
  const [status,setStatus] = useState(null);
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
  const inputStyle = {width:"100%",padding:"11px 14px",borderRadius:9,border:"1.5px solid rgba(255,255,255,.1)",fontFamily:F.b,fontSize:14,outline:"none",transition:"border .2s",background:"rgba(255,255,255,.05)",color:C.white,boxSizing:"border-box"};
  const labelStyle = {fontFamily:F.b,fontSize:13,fontWeight:600,color:"rgba(255,255,255,.4)",marginBottom:5,display:"block"};
  const onFocus = e => e.target.style.borderColor = C.orange;
  const onBlur = e => e.target.style.borderColor = "rgba(255,255,255,.1)";
  if(status==="ok") return (
    <>
      <h3 style={{fontFamily:F.h,fontSize:19,fontWeight:800,color:C.white,margin:"0 0 18px"}}>{title}</h3>
      <div style={{textAlign:"center",padding:"24px 0"}}>
        <div style={{width:52,height:52,borderRadius:"50%",background:"rgba(40,200,64,.1)",border:"1px solid rgba(40,200,64,.2)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 14px"}}><Check size={22} color="#28c840"/></div>
        <p style={{fontFamily:F.b,fontSize:15,fontWeight:600,color:C.white,margin:"0 0 6px"}}>Solicitação enviada!</p>
        <p style={{fontFamily:F.b,fontSize:13,color:"rgba(255,255,255,.4)",margin:0}}>Entraremos em contato em breve.</p>
        <button onClick={()=>setStatus(null)} style={{marginTop:16,fontFamily:F.b,fontSize:13,color:C.orange,background:"none",border:"none",cursor:"pointer",textDecoration:"underline"}}>Enviar outro</button>
      </div>
    </>
  );
  return (
    <>
      <h3 style={{fontFamily:F.h,fontSize:19,fontWeight:800,color:C.white,margin:"0 0 18px"}}>{title}</h3>
      <form onSubmit={step===1?goStep2:submit}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:18}}>
          <span style={{fontFamily:F.b,fontSize:11,fontWeight:700,color:C.orange,letterSpacing:1,textTransform:"uppercase"}}>Passo {step} de 2</span>
          <div style={{flex:1,height:3,borderRadius:3,background:"rgba(255,255,255,.08)",overflow:"hidden"}}>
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
              <select value={form.segmento} onChange={set("segmento")} style={{...inputStyle,cursor:"pointer",color:form.segmento?C.white:"rgba(255,255,255,.5)"}}>
                <option value="" style={{background:"#1a1a1a"}}>Selecione o segmento</option>
                <option style={{background:"#1a1a1a"}}>Indústria</option><option style={{background:"#1a1a1a"}}>Distribuição & Revenda</option><option style={{background:"#1a1a1a"}}>Serviços</option>
                <option style={{background:"#1a1a1a"}}>Comércio</option><option style={{background:"#1a1a1a"}}>E-commerce</option><option style={{background:"#1a1a1a"}}>Outros</option>
              </select>
            </div>
            <div style={{marginBottom:12}}>
              <label style={labelStyle}>Faturamento mensal</label>
              <select value={form.faturamento} onChange={set("faturamento")} style={{...inputStyle,cursor:"pointer",color:form.faturamento?C.white:"rgba(255,255,255,.5)"}}>
                <option value="" style={{background:"#1a1a1a"}}>Selecione uma faixa</option>
                <option style={{background:"#1a1a1a"}}>Abaixo de R$ 200.000</option><option style={{background:"#1a1a1a"}}>R$ 200.000 a R$ 500.000</option>
                <option style={{background:"#1a1a1a"}}>R$ 500.000 a R$ 1.000.000</option><option style={{background:"#1a1a1a"}}>Acima de R$ 1.000.000</option>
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
            <button type="button" onClick={()=>setStep(1)} style={{padding:"14px 18px",borderRadius:10,border:"1.5px solid rgba(255,255,255,.12)",background:"transparent",color:"rgba(255,255,255,.7)",fontFamily:F.b,fontSize:14,fontWeight:600,cursor:"pointer",transition:"all .2s"}}
              onMouseEnter={e=>e.currentTarget.style.borderColor="rgba(255,255,255,.3)"} onMouseLeave={e=>e.currentTarget.style.borderColor="rgba(255,255,255,.12)"}>← Voltar</button>
          )}
          <button type="submit" disabled={status==="sending"} style={{flex:1,padding:"14px 0",borderRadius:10,border:"none",background:status==="sending"?"rgba(255,255,255,.1)":C.orange,color:C.white,fontFamily:F.b,fontSize:15,fontWeight:700,cursor:status==="sending"?"not-allowed":"pointer",transition:"all .2s",boxShadow:status==="sending"?"none":"0 4px 16px rgba(255,95,0,.3)",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}
            onMouseEnter={e=>{if(status!=="sending")e.target.style.background=C.orangeHot;}} onMouseLeave={e=>{if(status!=="sending")e.target.style.background=C.orange;}}>
            {status==="sending"?"Enviando...":(step===1?"Continuar →":<>{icon}{submitLabel} →</>)}
          </button>
        </div>
      </form>
    </>
  );
};
`;

const file = process.argv[2];
if (!file) { console.error("usage"); process.exit(1); }
let content = fs.readFileSync(file, "utf8");
if (content.includes("LeadFormWizard =")) {
  console.log(`skip: ${path.basename(file)} já tem LeadFormWizard`);
  process.exit(0);
}
const revealEnd = /const Reveal = [\s\S]*?\n\};\n/;
const m = content.match(revealEnd);
if (!m) { console.error(`falhou em ${path.basename(file)}`); process.exit(1); }
content = content.slice(0, m.index + m[0].length) + WIZARD + content.slice(m.index + m[0].length);
fs.writeFileSync(file, content);
console.log(`✓ dark wizard injetado em ${path.basename(file)}`);
