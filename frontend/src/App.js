import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck, LogOut, Menu, X } from 'lucide-react';
import HomePage, { Footer } from './components/HomePage';
import Converter from './components/Converter';
import PrivacyTool from './components/PrivacyTool';
import { updateHead } from './metadata';
import api, { getApiError } from './api';
import '@fontsource-variable/manrope';
import './site.css';

const EmailScanner = React.lazy(() => import('./components/EmailScanner'));
const DailyUsageScanner = React.lazy(() => import('./components/DailyUsageScanner'));
const TransactionScanner = React.lazy(() => import('./components/TransactionScanner'));
const Web3Integration = React.lazy(() => import('./components/Web3Integration'));

export function Brand() {
  return <Link to="/" className="brand"><ShieldCheck size={34} strokeWidth={2.4}/>Guardian</Link>;
}

function Account({register, signedIn, demo}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError('');
    try {
      const {data} = await api.post(register ? '/auth/register' : '/auth/login',body);
      signedIn(data.user);
      navigate(location.state?.from || '/#tools',{replace:true});
    } catch (err) { setError(getApiError(err)); }
    finally { setBusy(false); }
  }
  return <main className="wash"><form className="panel account" onSubmit={submit}>
    <ShieldCheck size={44} color="#315efb"/>
    <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
    <p>{register ? 'Get access to all three security scanners.' : 'Sign in to use the security scanners.'}</p>
    {register && <label>Name<input name="username" required maxLength={60} autoComplete="name"/></label>}
    <label>Email address<input name="email" type="email" required autoComplete="email"/></label>
    <label>Password<input type="password" name="password" required minLength={8} placeholder="At least 8 characters" autoComplete={register ? 'new-password' : 'current-password'}/></label>
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={18}/></button>
    {demo}
    <p>{register ? 'Already registered? ' : 'New to Guardian? '}<Link state={location.state} to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
  </form></main>;
}

function Scanner({path}) {
  const [wallet,setWallet] = useState(false);
  const props = {backendStatus:'connected'};
  return <main className="wash"><section className="tool">
    <Link className="back" to="/#tools"><ArrowLeft size={16}/>All tools</Link>
    <div className="panel scanner"><React.Suspense fallback={<p role="status">Loading scanner…</p>}>
      {path === '/email-scanner' ? <EmailScanner {...props}/> : path === '/daily-usage-scanner' ?
        <DailyUsageScanner {...props}/> : <>
          <Web3Integration onWeb3Enabled={setWallet} {...props} autoConnect/>
          <TransactionScanner web3Enabled={wallet} {...props}/>
        </>}
    </React.Suspense></div>
  </section></main>;
}

export function Site() {
  const [user,setUser] = useState(undefined);
  const [open,setOpen] = useState(false);
  const [error,setError] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    let current = true;
    api.get('/auth/session').then(({data}) => { if (current) setUser(previous=>previous===undefined ? data.user : previous); })
      .catch(() => { if (current) setUser(previous=>previous===undefined ? null : previous); });
    const expire = () => setUser(null);
    window.addEventListener('session-expired',expire);
    return () => { current=false; window.removeEventListener('session-expired',expire); };
  },[]);
  useEffect(() => {
    setOpen(false);
    updateHead(location.pathname);
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0,0);
  },[location]);
  const [starting,setStarting] = useState(false);
  async function startDemo(){
    setStarting(true); setError('');
    try {
      const {data} = await api.post('/auth/recruiter');
      setUser(data.user);
      navigate(location.state?.from || '/#tools');
    } catch (err) { setError(getApiError(err)); }
    finally { setStarting(false); }
  }
  const demo = <button type="button" className="demo" disabled={starting || user===undefined} onClick={startDemo}>
    {starting ? 'Starting demo…' : 'Recruiter demo'} <ArrowRight size={16}/>
  </button>;
  async function logout() {
    try { await api.post('/auth/logout'); }
    catch (err) { if (err.response?.status !== 401) return setError('Sign out failed. Please try again.'); }
    setError(''); setUser(null); navigate('/');
  }
  return <>
    <header className="top"><div className="wrap bar">
      <Brand/>
      <nav className={open ? 'expanded' : ''}>
        <Link to="/">Home</Link><Link to="/#tools">All tools</Link><Link to="/convert">Converter</Link><Link to="/#how">How it works</Link>
      </nav>
      <div className="actions">{user ? <><span className="name">{user.username}</span><button className="outline" onClick={logout}>Sign out <LogOut size={16}/></button></> :
        <><Link className="signin" to="/login" state={location.state}>Sign in</Link><Link className="primary" to="/register" state={location.state}>Get started <ArrowRight size={16}/></Link></>}
        <button className="menu" aria-label="Toggle navigation" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
      </div>
    </div></header>
    {error && <p role="alert">{error}</p>}
    <Routes>
      <Route path="/" element={<HomePage user={user} demo={demo}/>}/>
      <Route path="/convert" element={<Converter/>}/>
      <Route path="/redact" element={<PrivacyTool key="redact"/>}/>
      <Route path="/clean-link" element={<PrivacyTool key="link" link/>}/>
      {['/register','/login'].map(path=><Route key={path} path={path} element={user ? <Navigate to="/#tools" replace/> : <Account key={path} register={path==='/register'} signedIn={setUser} demo={demo}/>}/>)}
      {['/email-scanner','/transaction-scanner','/daily-usage-scanner'].map(path=><Route key={path} path={path} element={user === undefined ? <main className="wash">Checking session…</main> : user ? <Scanner key={path} path={path}/> : <Navigate replace to="/login" state={{from:path}}/>}/>)}
      <Route path="*" element={<main className="wash"><section className="panel account">
        <h1>Page not found</h1><p>We couldn’t find that page.</p><Link className="outline" to="/">Back home</Link>
      </section></main>}/>
    </Routes>
    <Footer/>
  </>;
}
export default function App(){return <BrowserRouter><Site/></BrowserRouter>;}
