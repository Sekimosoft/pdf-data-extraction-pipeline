import type { ExtractedDocument } from "./api";

export const labels = {
  invoiceNumber:"Invoice number", vendorName:"Vendor", customerName:"Customer",
  issueDate:"Issue date", dueDate:"Due date", currency:"Currency",
  subtotal:"Subtotal", taxRate:"Tax rate (%)", tax:"Tax", total:"Total",
};
export const lineLabels = {description:"Description", quantity:"Qty", unitPrice:"Unit price", amount:"Amount"};
export type Key = keyof typeof labels;
export type Line = Record<keyof typeof lineLabels,string>;
export type Invoice = Record<Key,string> & {
  id:string; fingerprint?:string; file:string; source:string; items:Line[]; reviewed:boolean; updated:string;
};
export const keys = Object.keys(labels) as Key[];
export const columns = Object.keys(lineLabels) as (keyof Line)[];

export function convert(file:string,d:ExtractedDocument):Invoice {
  const fields = Object.fromEntries(keys.map(k=>[k,String(d[k]??"")])) as Record<Key,string>;
  return {...fields, id:crypto.randomUUID(), file, source:d.sourceText||"", reviewed:false,
    updated:new Date().toISOString(), items:(d.items||[]).map(row=>({
      description:row.description,quantity:String(row.quantity),unitPrice:String(row.unitPrice),amount:String(row.amount)
    }))};
}

// Positive decimal quantities and money in hundredths. Reject unsupported precision.
function units(s:string){
  if(!/^\d{1,10}(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s)*100);
}
function product(a:number,b:number,divisor:number){
  return Number.isSafeInteger(a*b) ? Math.round(a*b/divisor) : NaN;
}
export function checks(r:Invoice){
  const issues:string[]=[];
  if(!r.invoiceNumber.trim()||!r.vendorName.trim()||!r.customerName.trim()) issues.push("Complete the invoice number, vendor and customer.");
  if(!/^[A-Z]{3}$/.test(r.currency)) issues.push("Enter a three-letter currency code.");
  const date=(s:string)=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
  if(!date(r.issueDate)||!date(r.dueDate)||r.issueDate>r.dueDate) issues.push("Check issue and due dates (YYYY-MM-DD).");
  if(!r.items.length) issues.push("No line items found. Add them to reconcile this invoice.");
  let sum=0;
  r.items.forEach((row,i)=>{
    const q=units(row.quantity),price=units(row.unitPrice),amount=units(row.amount);
    if(!row.description.trim()||!q||product(q,price,100)!==amount) issues.push("Line "+(i+1)+": check description and quantity × unit price.");
    sum+=amount;
  });
  const sub=units(r.subtotal),tax=units(r.tax),total=units(r.total);
  if(sum!==sub) issues.push("Line amounts must equal the subtotal.");
  if(!r.taxRate) issues.push("Tax rate missing. Enter 0 only if tax-free.");
  else if(product(sub,units(r.taxRate),10000)!==tax) issues.push("Tax does not match subtotal × rate.");
  if(sub+tax!==total) issues.push("Subtotal plus tax must equal total.");
  return issues;
}
export function status(r:Invoice){return checks(r).length?"Needs review":r.reviewed?"Reviewed":"Balanced"}
function csvCell(s:string){
  const safe=/^\s*[=+@-]/.test(s)?"'"+s:s;
  return '"'+safe.replace(/"/g,'""')+'"';
}
export function serialize(rows:Invoice[],format:"csv"|"json"){
  if(format==="json") return JSON.stringify(rows.map(r=>({...r,status:status(r),issues:checks(r)})),null,2);
  return [["id","file","status",...keys,...columns,"issues"],...rows.flatMap(r=>
    (r.items.length?r.items:[null]).map(item=>[r.id,r.file,status(r),...keys.map(k=>r[k]),
      ...columns.map(k=>item?.[k]??""),checks(r).join(" | ")]))]
    .map(row=>row.map(csvCell).join(",")).join("\r\n");
}

export function ledger(change?:Invoice|string):Promise<Invoice[]>{
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open("sekimosoft-invoices",1);
    open.onupgradeneeded=()=>open.result.createObjectStore("invoices",{keyPath:"id"});
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result;
      const tx=db.transaction("invoices",change?"readwrite":"readonly");
      const store=tx.objectStore("invoices");
      if(typeof change==="string") store.delete(change);
      else if(change) store.put(change);
      const all=store.getAll();
      tx.oncomplete=()=>{db.close();resolve(all.result.sort((a,b)=>b.updated.localeCompare(a.updated)))};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
