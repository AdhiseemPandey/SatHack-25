import React, {useState} from 'react';
import { Link2, TextSelect } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight, ArrowUpRight, FileText, Mail, Wallet, Activity, LockKeyhole, Sparkles, GraduationCap, BookOpen } from 'lucide-react';
import { API_BASE_URL } from '../api';

const tools = [
  [Mail,'Email scanner','Spot phishing links, urgent requests and suspicious messages.','/email-scanner','blue'],
  [Wallet,'Transaction scanner','Review Ethereum transfers and token approvals before signing.','/transaction-scanner','purple'],
  [Activity,'Activity scanner','Check a pasted activity log for unusual behavior and privacy risks.','/daily-usage-scanner','mint'],
  [FileText,'File converter','Convert Word, PDF, PowerPoint, Excel and text files without signing in.','/convert','orange'],
  [TextSelect,'Personal data redactor','Mask contact details and addresses in messages before sharing.','/redact','purple'],
  [Link2,'Tracking link cleaner','Remove common tracking parameters from a URL without visiting it.','/clean-link','mint']
];

export default function HomePage({user,demo}) {
  return <main>
    <section className="wrap hero">
      <div className="copy">
        <span className="eyebrow"><Sparkles size={16}/> AI-powered security tools</span>
        <h1>Safer clicks.<br/><em>Smarter tools.</em></h1>
        <p>Check suspicious emails, review crypto transactions and convert documents in one simple workspace.</p>
        <div className="buttons"><Link className="primary" to="/#tools">Explore tools <ArrowRight size={19}/></Link>
          <Link className="outline" to="/convert"><FileText size={19}/>Convert a file</Link></div>
        {!user && <div className="demoLine">{demo}<span>One click · No signup</span></div>}
      </div>
      <img src="/guardian.png" width="500" height="500" alt="Blue glass shield with a check mark, an envelope and a padlock"/>
    </section>
    <section className="catalog" id="tools"><div className="wrap">
      <div className="sectionTitle"><h2>Your toolkit</h2><span><LockKeyhole size={15}/>{user ? 'Scanners unlocked' : 'Sign in for AI scans'}</span></div>
      {user?.demo && <div className="tour"><ShieldCheck size={24}/><div><strong>Recruiter demo · 30-minute session</strong><p>Open a scanner and load an example, or try the sample files in the converter. No wallet or personal data needed.</p></div></div>}
      <div className="cards">{tools.map(([Icon,title,description,path,color])=>
        <Link className={'card '+color} to={path} key={path}>
          <div><i><Icon size={26}/></i>{path.endsWith('-scanner') ? <ArrowUpRight size={21}/> : <small>{path==='/convert'?'FREE':'ON DEVICE'}</small>}</div>
          <h3>{title}</h3><p>{description}</p>
        </Link>)}</div>
    </div></section>
    <section className="wrap steps" id="how"><h2>How it works</h2>
      <div>{[['Choose a tool','Convert three files free per network every 24 hours, or sign in for AI scans.'],['Add your input','Upload a document or paste a redacted sample. Never include passwords or private keys.'],['Review the result','Download your file or check the risk indicators. A low score is not a guarantee.']].map(([title,body],i)=>
      <article key={title}><b>0{i+1}</b><h3>{title}</h3><p>{body}</p></article>)}</div>
    </section>
    <section className="wrap faq"><h2>Common questions</h2>
      <details><summary>Which tools can I use without an account?</summary><p>The <Link to="/redact">redactor</Link> and <Link to="/clean-link">link cleaner</Link> run in your browser with no usage limit. The <Link to="/convert">document converter</Link> allows three successful conversions per network in a rolling 24-hour window.</p></details>
      <details><summary>Where does my data go?</summary><p>The redactor and link cleaner do not upload your input. The converter processes files in server memory. Signed-in scans send your input to the server for analysis. Never submit private keys or passwords.</p></details>
      <details><summary>Can I try the scanners before registering?</summary><p>Choose Recruiter demo to start a temporary 30-minute session. Try the sample messages and transactions. Results are educational risk indicators, not a guarantee of safety.</p></details>
    </section>
  </main>;
}

export function Footer() {
  const [tab,setTab] = useState('About us');
  const panels = {
    'About us': 'Sovereign Identity Guardian is a student project exploring everyday digital safety and practical document tools.',
    'Contact': <a href="https://github.com/AdhiseemPandey/SatHack-25/issues" target="_blank" rel="noreferrer">Contact the project team on GitHub ↗</a>,
    'Testing': <>Try the built-in scanner examples after signing in. <a href={API_BASE_URL+'/project-guide.pdf'}>Download the project Q&A (PDF)</a></>,
    'Privacy': 'The redactor and link cleaner run on your device. Uploads are processed in server memory. A hashed network address counts conversions for 24 hours. Shared Wi-Fi may share an allowance. Scans run on the server.'
  };
  return <footer><div className="wrap">
    <div className="footnav"><Link className="brand" to="/"><ShieldCheck/>Guardian</Link><Link to="/">Home</Link>
      {Object.keys(panels).map(key=><button key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{key}</button>)}</div>
    <div className="details" aria-live="polite">{panels[tab]}</div>
    <div className="strip"><span><GraduationCap size={20}/>{process.env.REACT_APP_SCHOOL_NAME || 'Student project'} · Sovereign Identity Guardian</span>
    <a href={API_BASE_URL+'/project-guide.pdf'}><BookOpen size={17}/>Project guide</a></div>
  </div></footer>;
}
