import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCsv} from '../src/features/import-export/csv.ts';
test('malformed quoting is not silently accepted',()=>{for(const text of ['a,b\n"foo"bar,1','a,b\nfo"o,1','a,b\n"foo" "bar",1','a,b\n"foo"bar','a,b\n"unclosed'])assert.throws(()=>parseCsv(text),/quot/i,text);});
test('escaped quotes, multiline, CRLF and physical row positions are retained',()=>{const t=parseCsv('a,b\r\n\r\n"foo""bar",1\r\n"a\r\nb",2\r\nend,3');assert.deepEqual(t.rows,[{a:'foo"bar',b:'1'},{a:'a\r\nb',b:'2'},{a:'end',b:'3'}]);assert.deepEqual(t.rowNumbers,[3,4,6]);});

test('empty quoted fields and malformed post-quote data are handled correctly',()=>{assert.deepEqual(parseCsv('a,b\n"",1\n2,""').rows,[{a:'',b:'1'},{a:'2',b:''}]);for(const s of ['a,b\n""bar,1','a,b\n"foo" ,1','a,b\n "foo",1','a,b\n"a\nb"x,1'])assert.throws(()=>parseCsv(s),/quot/i);assert.throws(()=>parseCsv('a,b\n"a\nb"x,1'),/line 3/);});
