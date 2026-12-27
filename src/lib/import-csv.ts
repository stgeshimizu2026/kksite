export const eventHeaders='タイトル,公開状態,日にち,開始時間,終了時間,会場,対象,定員,料金,支払方法,申込方式,申込開始日時,申込終了日時,予備枠1,予備枠2,説明'.split(',');
export const planetHeaders='タイトル,日にち,開始時間,終了時間,予約可能数,申込開始日時,申込終了日時,予備枠1,予備枠2,説明'.split(',');
export function parse(text:string, headers:string[]){
 const rows:string[][]=[];let row:string[]=[],cell='',quoted=false,closed=false;
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
 if(c===','||c==='\r'||c==='\n'){row.push(cell);cell='';closed=false;if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;if(row.some(v=>v.trim()))rows.push(row);row=[];}continue;}
 if(closed)throw Error('引用符の後に不正な文字があります。');if(c==='"'){if(cell)throw Error('引用符が不正です。');quoted=true;}else cell+=c;
 }if(quoted)throw Error('引用符が閉じていません。');row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
 if(JSON.stringify(rows.shift()?.map(v=>v.trim()))!==JSON.stringify(headers))throw Error('CSVの列見出し・順序が新テンプレートと一致しません。');if(!rows.length||rows.length>1000)throw Error('登録件数は1～1000件です。');
 return rows.map((r,i)=>{if(r.length!==headers.length)throw Error(`データ${i+1}件目: 列数が不正です。`);return Object.fromEntries(headers.map((h,j)=>[h,r[j].trim()]));});
}
function date(v:string){
 const m=v.match(/^(\d{4})([/-])(\d{1,2})\2(\d{1,2})$/);
 const d=m?`${m[1]}-${m[3].padStart(2,'0')}-${m[4].padStart(2,'0')}`:'';
 if(!m||m[1]==='0000'||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)throw Error('日にちは 2027/1/17 の形式で指定してください。');return d;
}
function time(v:string){const m=v.match(/^(\d{1,2}):([0-5]\d)(?::00)?$/);if(!m||Number(m[1])>23)throw Error('時間は 9:00 の形式で指定してください。');return `${m[1].padStart(2,'0')}:${m[2]}`;}
function iso(v:string){const m=v.match(/^(\d{4}[/-]\d{1,2}[/-]\d{1,2})[T ]+(\d{1,2}:\d{2}(?::00)?)$/);if(!m)throw Error('申込日時は 2027/1/17 9:00 の形式で指定してください。');return new Date(`${date(m[1])}T${time(m[2])}:00+09:00`).toISOString();}
function num(v:string){if(!/^\d+$/.test(v)||Number(v)>2147483647)throw Error('定員・料金は0以上の整数で指定してください。');return Number(v);}
export function convert(text:string,kind:'events'|'planetarium'){
 return parse(text,kind==='events'?eventHeaders:planetHeaders).map((r,i)=>{try{
 const title=r['タイトル'];if(!title)throw Error('タイトルは必須です。');const d=date(r['日にち']),s=time(r['開始時間']),e=time(r['終了時間']);if(s>=e)throw Error('終了時間は開始時間より後にしてください。');
 const start=iso(`${d} ${s}`),end=iso(`${d} ${e}`);const cap=num(r[kind==='events'?'定員':'予約可能数']);const a=r['申込開始日時']?iso(r['申込開始日時']):null,b=r['申込終了日時']?iso(r['申込終了日時']):null;
 if((kind==='events'||cap>0)&&(!a||!b))throw Error('申込開始・終了日時は必須です。');if((a&&!b)||(!a&&b)||(a&&b&&(a>=b||b>start)))throw Error('申込期間は開始＜終了≦開催開始としてください。');
 const spare1=r['予備枠1'],spare2=r['予備枠2'];
 if(kind==='events'){const status=({'下書き':'DRAFT','公開':'PUBLISH'} as Record<string,string>)[r['公開状態']],application_type=({'先着':'first_come','抽選':'lottery'} as Record<string,string>)[r['申込方式']];const price=num(r['料金']);const payment_method=({'現地決済':'onsite','オンライン決済':'online'} as Record<string,string>)[r['支払方法']]||(price===0&&!r['支払方法']?'onsite':'');if(!status||!application_type||!payment_method)throw Error('公開状態・申込方式・支払方法が不正です。');return {title,status,event_date:start,event_end:end,venue:r['会場'],target_text:r['対象'],capacity:cap,price,payment_method,application_required:true,application_type,application_start:a,application_end:b,spare1,spare2,description:r['説明']};}
 return {title,program_date:d,start_time:s,end_time:e,duration_minutes:(Date.parse(end)-Date.parse(start))/60000,capacity:cap,price:0,application_start:a,application_end:b,spare1,spare2,introduction:r['説明']};
 }catch(e){throw Error(`データ${i+1}件目: ${e instanceof Error?e.message:String(e)}`);}});
}
