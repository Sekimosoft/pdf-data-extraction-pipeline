"use client";

import { useEffect, useState } from "react";
import { extractPdf } from "@/lib/api";
import { checks, columns, convert, Invoice, keys, labels, ledger, lineLabels, serialize, status } from "@/lib/ledger";

export function Workspace(){
  const [rows,setRows]=useState<Invoice[]>([]);
  const [draft,setDraft]=useState<Invoice|null>(null);
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("");
  const [busy,setBusy]=useState("Opening local storage…");
  const [notes,setNotes]=useState<string[]>([]);
  const [available,setAvailable]=useState(false);
  useEffect(()=>{
    ledger().then(data=>{setRows(data);setAvailable(true)})
      .catch(()=>setNotes(["IndexedDB unavailable. Allow browser storage to continue."]))
      .finally(()=>setBusy(""));
  },[]);
  async function ingest(files:File[]|string[]){
    const messages:string[]=[];
    setNotes([]);setQuery("");setFilter("");
    for(const [i,entry] of files.entries()){
      const name=typeof entry==="string"?entry:entry.name;
      setBusy("Extracting "+(i+1)+" of "+files.length+" · "+name);
      try{
        const file=typeof entry==="string"?new File([await (await fetch("/"+entry)).blob()],entry,{type:"application/pdf"}):entry;
        if(!/\.pdf$/i.test(name)||file.size>5242880||!file.size) throw Error("Choose a non-empty PDF up to 5 MB.");
        const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer()))).join("-");
        if((await ledger()).some(r=>r.fingerprint===fingerprint)){
          messages.push(name+" · Already imported");continue;
        }
        const result=await extractPdf(file,"en");
        if(!result.data) throw Error(result.textPreview?"Text preview · "+result.textPreview.textPreview:result.validationIssues[0]?.message||"Unsupported PDF");
        const record=convert(name,result.data);
        record.fingerprint=fingerprint;
        setRows(await ledger(record));
        messages.push(name+" · "+status(record));
      }catch(err){messages.push(name+" · "+(err instanceof Error?err.message:"Import failed"))}
      finally{setNotes([...messages])}
    }
    setBusy("");
  }
  const shown=rows.filter(r=>(!filter||filter===status(r))&&
    [r.file,...keys.map(k=>r[k]),...r.items.map(x=>x.description)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  async function change(value:Invoice|string){
    setBusy("Saving…");
    try{setRows(await ledger(value));setDraft(null);setNotes([typeof value==="string"?"Invoice deleted.":"Changes saved on this browser."])}
    catch{setNotes(["Storage error. Changes were not saved."])}
    finally{setBusy("")}
  }
  function download(format:"csv"|"json"){
    const blob=new Blob([serialize(shown,format)],{type:format==="csv"?"text/csv;charset=utf-8":"application/json"});
    const link=document.createElement("a");
    link.href=URL.createObjectURL(blob);link.download="invoices."+format;link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  const issues=draft?checks(draft):[];
  return <section className="ledger">
    <div className="importBox">
      <small>INVOICE WORKSPACE   /   V2</small>
      <h2>From PDFs to checked records</h2>
      <p>1. Import files · 2. Review the figures · 3. Export your selection</p>
      <div className="tools">
        <label className="pick">Import PDFs<input aria-label="Import PDFs" disabled={!available||!!busy||!!draft} type="file" multiple accept=".pdf" onChange={e=>{
          const files=Array.from(e.target.files||[]);e.target.value="";void ingest(files)
        }}/></label>
        <button disabled={!available||!!busy||!!draft} onClick={()=>ingest(["Cedar.pdf","Harbor.pdf"])}>Try 2 sample PDFs</button>
        <a href="/Cedar.pdf" download>Balanced PDF ↓</a><a href="/Harbor.pdf" download>Mismatch PDF ↓</a>
      </div>
      <p>Fictional data only. Text PDFs go to the extraction API one at a time (5 MB, 10 pages each). No OCR. Records and source excerpts stay in IndexedDB in this browser profile only. No shared database.</p>
      <details><summary>Supported invoice layout</summary><p>Use labeled fields as in the samples. Each row needs description, quantity, unit price and amount on one line. Use a single tax rate on the subtotal and up to two decimal places. Unsupported documents may return a text preview. Check all values against the PDF.</p></details>
    </div>
    <div role="status">{busy||notes.map((n,i)=><div key={i}>{n}</div>)}</div>
    {draft?<div className="sheet">
      <small>REVIEW   /   {draft.file}</small>
      <h2>{draft.invoiceNumber||"Missing invoice number"}</h2>
      <details><summary>View original extracted text</summary><pre>{draft.source||"No excerpt available"}</pre></details>
      <div className="fields">{keys.map(k=><label key={k}>{labels[k]}
        <input value={draft[k]} onChange={e=>setDraft({...draft,[k]:k==="currency"?e.target.value.toUpperCase():e.target.value})}/>
      </label>)}</div>
      <h3>Line items</h3>
      {draft.items.map((row,i)=><div key={i} className="line">
        {columns.map(k=><label key={k}>{lineLabels[k]}<input value={row[k]} onChange={e=>setDraft({...draft,items:draft.items.map((x,j)=>j===i?{...x,[k]:e.target.value}:x)})}/></label>)}
        <button aria-label={"Remove line "+(i+1)} onClick={()=>setDraft({...draft,items:draft.items.filter((_,j)=>i!==j)})}>Remove</button>
      </div>)}
      <button onClick={()=>setDraft({...draft,items:[...draft.items,{description:"",quantity:"1",unitPrice:"",amount:""}]})}>+ Add line</button>
      <div className={issues.length?"alert":"ok"} role="status">{issues.length?issues.map(s=><div key={s}>{s}</div>):"Balanced · Lines, subtotal, tax and total agree."}</div>
      <div className="tools">
        <button className="primary" disabled={!!busy||!!issues.length} onClick={()=>change({...draft,reviewed:true,updated:new Date().toISOString()})}>Mark reviewed</button>
        <button disabled={!!busy} onClick={()=>change({...draft,reviewed:false,updated:new Date().toISOString()})}>Save changes</button>
        <button disabled={!!busy} onClick={()=>setDraft(null)}>Cancel</button>
        <button disabled={!!busy} onClick={()=>confirm("Delete this local invoice?")&&change(draft.id)}>Delete</button>
      </div>
    </div>:<>
      <div className="counts">{["","Needs review","Balanced","Reviewed"].map(s=><button key={s} aria-pressed={s===filter} onClick={()=>setFilter(s)}>
        {s||"All invoices"}<strong>{rows.filter(r=>!s||status(r)===s).length}</strong></button>)}</div>
      <div className="tools">
        <input type="search" aria-label="Search invoices" placeholder="Search vendor, invoice or item" value={query} onChange={e=>setQuery(e.target.value)}/>
        <button disabled={!shown.length||!!busy} onClick={()=>download("csv")}>Export CSV</button>
        <button disabled={!shown.length||!!busy} onClick={()=>download("json")}>Export JSON</button>
      </div>
      <p>{shown.length} of {rows.length} invoices · Exports use visible rows. CSV repeats invoice fields per line.</p>
      {!shown.length&&<div className="empty">{rows.length?"No matching invoices.":"Try the samples and correct Harbor’s total from 335 to 330."}</div>}
      {shown.map(r=><button key={r.id} className="record" disabled={!!busy} onClick={()=>{setNotes([]);setDraft(r)}}>
        <span><b>{r.invoiceNumber||r.file}</b><br/>{r.vendorName||"Unknown vendor"}</span>
        <span>{r.issueDate}<br/>{r.items.length} lines</span>
        <b>{r.currency} {r.total||"—"}</b><span className={checks(r).length?"warn":"good"}>{status(r)}</span><b>Review →</b>
      </button>)}
    </>}
  </section>
}
