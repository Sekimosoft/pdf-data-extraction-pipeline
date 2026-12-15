import {it,expect} from "vitest";
import {checks,serialize,status,Invoice} from "./ledger";

const invoice:Invoice={id:"test", file:"test.pdf",source:"",updated:"",reviewed:false,
 invoiceNumber:"009",vendorName:"=TEST",customerName:"Buyer",currency:"USD",
 issueDate:"2026-12-01",dueDate:"2026-12-31",subtotal:"0.30",taxRate:"10",tax:"0.03",total:"0.33",
 items:[{description:"Line",quantity:"3",unitPrice:"0.10",amount:"0.30"}]};
it("checks cents, rate, line items and total after edits",()=>{
 expect(status(invoice)).toBe("Balanced");
 for(const change of [{items:[]},{total:"0.35"},{taxRate:""},{taxRate:"12"},{subtotal:""},{dueDate:"2026-02-30"}])
  expect(checks({...invoice,...change}).length).toBeGreaterThan(0);
 expect(status({...invoice,reviewed:true})).toBe("Reviewed");
});
it("escapes CSV formulas and retains JSON items",()=>{
 expect(serialize([invoice],"csv")).toContain("'=TEST");
 expect(JSON.parse(serialize([invoice],"json"))[0].items).toEqual(invoice.items);
});
