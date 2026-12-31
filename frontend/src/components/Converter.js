import React, {useEffect,useState} from 'react';
import {UploadCloud,ArrowRight,Download,FileText} from 'lucide-react';
import api, {getApiError} from '../api';

const outputs = {
  pdf:'PDF document (.pdf)',docx:'Word document (.docx)',txt:'Plain text (.txt)',
  pptx:'PowerPoint presentation (.pptx)',xlsx:'Excel workbook (.xlsx)',xls:'Excel 97–2003 (.xls)'
};
const inputs = ['txt','doc','docx','pdf','ppt','pptx','xls','xlsx'];
const extension = file => file?.name.split('.').pop().toLowerCase();

export default function Converter() {
  const [quota,setQuota]=useState(null);
  const [file,setFile]=useState(null);
  const [format,setFormat]=useState('pdf');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [result,setResult]=useState(null);
  function refresh(){api.get('/convert/quota').then(r=>setQuota(r.data)).catch(()=>setQuota(null));}
  useEffect(()=>{refresh();},[]);
  useEffect(()=>{
    if (!quota?.next) return;
    const id=setTimeout(refresh,Math.max(1000,quota.next-Date.now()+200));
    return ()=>clearTimeout(id);
  },[quota]);
  useEffect(()=>()=>{if(result) URL.revokeObjectURL(result.url);},[result]);
  function choose(f){
    setResult(null); setError(''); setFile(null);
    if(!f) return;
    if(!inputs.includes(extension(f))||f.size>5242880||!f.size) return setError('Choose a supported non-empty file up to 5 MB.');
    setFile(f);
    if(extension(f)===format) setFormat(format==='pdf'?'docx':'pdf');
  }
  async function sample(name) {
    try {
      setBusy(true);
      const response=await fetch('/samples/'+name);
      if(!response.ok) throw Error();
      choose(new File([await response.blob()], name));
    }catch{setError('Sample unavailable. Please choose a file.');}
    finally{setBusy(false);}
  }
  async function convert(){
    setBusy(true);setError('');
    const body=new FormData();body.append('file',file);
    try{
      const {data}=await api.post('/convert/'+format+'?preview=1',body);
      const bytes=Uint8Array.from(atob(data.file),ch=>ch.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:data.type}));
      setResult({url,name:file.name.replace(/\.[^.]+$/,'')+'.'+format,words:data.words,preview:data.preview});
    }catch(err){
      setError(getApiError(err,'Unable to convert this document.'));
    }finally{refresh();setBusy(false);}
  }
  return <main className="wash"><section className="panel converter">
    <span className="eyebrow"><FileText size={16}/>Free without signing in</span>
    <h1>Document converter</h1>
    <p>Move text between Word, PDF, PowerPoint, Excel and TXT. Images, formulas and original layouts aren’t preserved. Scanned PDFs need OCR first.</p>
    <label className="drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)choose(e.dataTransfer.files[0]);}}>
      <input type="file" aria-label="Choose file" disabled={busy} accept={inputs.map(key=>'.'+key).join(',')} onChange={e=>{choose(e.target.files[0]);e.target.value='';}}/>
      <UploadCloud size={36}/><strong>{file?.name || 'Choose a file or drop it here'}</strong>
      <span>{file ? Math.ceil(file.size/1024)+' KB' : 'TXT, DOC, DOCX, PDF, PPT, PPTX, XLS, XLSX · 5 MB max'}</span>
    </label>
    <div className="samples">{file ? <><button disabled={busy} onClick={()=>choose(null)}>Remove file</button>
      {['brief.docx','budget.xlsx','pitch.pptx'].includes(file.name) && <a href={'/samples/'+file.name} download>Download sample</a>}</> : <>
      <span>Try a sample</span>{['brief.docx','budget.xlsx','pitch.pptx'].map(name=>
      <button key={name} disabled={busy} onClick={()=>sample(name)}>{name}</button>)}</>}
    </div>
    <label>Convert to<select value={format} disabled={busy} onChange={e=>{setFormat(e.target.value);setResult(null);}}>
      {Object.entries(outputs).map(([key,label])=><option key={key} value={key} disabled={extension(file)===key}>{label}</option>)}
    </select></label>
    {error && <p role="alert">{error}</p>}
    {result ? <a className="primary" href={result.url} download={result.name}><Download size={18}/>Download {format.toUpperCase()}</a> :
      <button className="primary" disabled={busy||!file||quota?.remaining===0} onClick={convert}>{busy?'Converting…':'Convert file'} <ArrowRight size={18}/></button>}
    {result && <section className="preview"><strong>Text preview · {result.words} words</strong><pre>{result.preview}</pre>
      <button onClick={()=>choose(null)}>Convert another file</button></section>}
    <p aria-live="polite">{quota ? quota.remaining+' of 3 free conversions left' : '3 free conversions'} per network in 24 hours.
    {quota?.next && ' Next credit: '+new Date(quota.next).toLocaleString()+'.'}</p>
  </section></main>;
}
