import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from '../src/features/import-export/csv.ts';
test('CSV enforces row limit at both terminated and final EOF record',()=>{
 for(const suffix of ['', '\n','\r\n']) assert.throws(()=>parseCsv('a,b\n1,2\n3,4'+suffix,{maxRows:1,maxColumns:2}),/row safety limit/);
 assert.equal(parseCsv('a,b\n\n1,2\n',{maxRows:1,maxColumns:2}).rows.length,1);
});
test('CSV checks columns in every nonblank record without breaking quoted fields or short rows',()=>{
 for(const data of ['a,b\n1,2,3','a,b\n1,2,\n','a,b\n1,2,','a,b,c\n1,2']) assert.throws(()=>parseCsv(data,{maxColumns:2}),/column safety limit/);
 assert.deepEqual(parseCsv('\uFEFFa,b\r\n"line1\r\n""line2""",2',{maxRows:1,maxColumns:2}).rows,[{a:'line1\r\n"line2"',b:'2'}]);
 assert.deepEqual(parseCsv('a,b,c\n1',{maxColumns:3}).rows,[{a:'1',b:'',c:''}]);
 assert.throws(()=>parseCsv('a,A\n1,2'),/duplicate column/);
 assert.throws(()=>parseCsv('a,b\n"unclosed'),/unclosed quoted field/);
});

test('CSV validation row numbers identify physical record starting lines',()=>{
 assert.deepEqual(parseCsv('a,b\n\n"line1\nline2",2\n\n3,4').rowNumbers,[3,6]);
 const crlf=parseCsv('\uFEFF\r\na,b\r\n"first\r\n""second""",2\r\n \r\n3,4');
 assert.deepEqual(crlf.rowNumbers,[3,6]);
 assert.equal(crlf.rows[0].a,'first\r\n"second"');
 assert.deepEqual(parseCsv('a,b\r"first\rsecond",2\r3,4').rowNumbers,[2,4]);
});