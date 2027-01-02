import { useState } from 'react';
import { Building2, Check, ChevronLeft, ChevronRight, FileText, ImagePlus, LayoutDashboard, LogOut, MapPin, ShieldCheck, UploadCloud } from 'lucide-react';
import './owners.css';

const steps = ['Account', 'Property', 'Evidence', 'Photos', 'Review'];
const initial = { accountType:'Individual owner', fullName:'', email:'', phone:'', propertyName:'', propertyType:'Guest house', address:'', city:'', country:'South Africa', description:'', checkIn:'14:00', checkOut:'10:00', authority:'', emergency:'' };

export default function OwnersApp() {
  const [step,setStep] = useState(0);
  const [form,setForm] = useState(initial);
  const [files,setFiles] = useState({ evidence:[], photos:[] });
  const [submitted,setSubmitted] = useState(false);
  const [notice,setNotice] = useState('');
  const update = (key,value) => setForm(old=>({...old,[key]:value}));
  const addFiles = (key,list) => setFiles(old=>({...old,[key]:[...old[key],...Array.from(list).map(f=>f.name)]}));
  const next = () => { setNotice(''); setStep(s=>Math.min(s+1,4)); window.scrollTo({top:0,behavior:'smooth'}); };
  const back = () => { setNotice(''); setStep(s=>Math.max(s-1,0)); window.scrollTo({top:0,behavior:'smooth'}); };
  const finish = () => { setSubmitted(true); setNotice('This is a demonstration submission. No account, property record or documents have been sent to a server.'); };
  const complete = [!!form.fullName && !!form.email,!!form.propertyName && !!form.address && !!form.city,files.evidence.length>0,files.photos.length>0,false];
  const field = (label,key,placeholder,type='text') => <label className="owner-field"><span>{label}</span><input type={type} value={form[key]} onChange={e=>update(key,e.target.value)} placeholder={placeholder}/></label>;

  return <div className="owners-shell">
    <header className="owners-header"><a className="owners-brand" href="https://isleepright.com"><span className="owners-mark"><Building2 size={21}/></span><span>iSleepRight<small>PROPERTY PARTNER PORTAL</small></span></a><div className="owners-header-right"><span><ShieldCheck size={15}/> Secure partner workspace</span><a href="https://isleepright.com">Visit marketplace ↗</a></div></header>
    <main className="owners-main">
      <div className="owners-intro"><div className="owners-kicker">PROPERTY ONBOARDING</div><h1>Bring your property<br/><em>to iSleepRight.</em></h1><p>Tell us about your accommodation. Our team will review the details and supporting evidence before your listing can go live.</p></div>
      <div className="owners-layout">
        <aside className="owners-steps"><div className="steps-title">YOUR APPLICATION</div>{steps.map((name,i)=><div className={'owner-step '+(step===i?'active':'')+(i<step?' done':'')} key={name}><span>{i<step?<Check size={15}/>:i+1}</span><div><strong>{name}</strong><small>{['Your contact details','Where guests will stay','Proof and authorisation','Show guests your property','Check before submission'][i]}</small></div></div>)}<div className="steps-help"><ShieldCheck size={18}/><p><strong>Why do we verify?</strong><br/>Verification helps protect property owners and guests. Your listing cannot accept bookings until required checks are approved.</p></div></aside>
        <section className="owners-form-card">
          <div className="owners-form-top"><div><span>STEP {step+1} OF 5</span><h2>{['Create your partner profile','Tell us about the property','Show that you can list this property','Add property photographs','Review your application'][step]}</h2><p>{['We need a way to contact you about your application.','Start with the basic details. You can add rooms and rates after verification.','Provide evidence of your identity and your authority to offer this accommodation.','Upload images you own or are authorised to use.','Check the information before sending it for review.'][step]}</p></div><span className="owner-step-count">{String(step+1).padStart(2,'0')} / 05</span></div>
          <div className="owner-progress"><span style={{width:((step+1)/5*100)+'%'}}/></div>
          {submitted ? <div className="owner-confirm"><span><Check size={24}/></span><h2>Application preview complete</h2><p>{notice}</p><button className="owner-primary" onClick={()=>{setSubmitted(false);setStep(0)}}>Review again</button></div> : <>
            {step===0 && <div className="owner-fields"><label className="owner-field"><span>ACCOUNT TYPE</span><select value={form.accountType} onChange={e=>update('accountType',e.target.value)}><option>Individual owner</option><option>Registered company</option><option>Property manager</option><option>Hotel or accommodation group</option><option>Authorised agent</option></select></label>{field('FULL LEGAL NAME','fullName','As shown on your identity document')}{field('EMAIL ADDRESS','email','you@example.com','email')}{field('MOBILE NUMBER','phone','+27 ...','tel')}</div>}
            {step===1 && <div className="owner-fields">{field('PROPERTY NAME','propertyName','e.g. The Garden Guesthouse')}<label className="owner-field"><span>PROPERTY TYPE</span><select value={form.propertyType} onChange={e=>update('propertyType',e.target.value)}>{['Guest house','Hotel','Apartment','Lodge','Bed and breakfast','Holiday home','Other'].map(x=><option key={x}>{x}</option>)}</select></label>{field('STREET ADDRESS','address','Street address and number')}{field('CITY / TOWN','city','City or town')}<label className="owner-field"><span>COUNTRY</span><input value={form.country} onChange={e=>update('country',e.target.value)}/></label>{field('PROPERTY CONTACT / EMERGENCY CONTACT','emergency','Name and contact number')}</div>}
            {step===2 && <div className="owner-fields"><label className="owner-field"><span>YOUR AUTHORITY TO LIST</span><select value={form.authority} onChange={e=>update('authority',e.target.value)}><option value="">Choose the evidence you will provide</option><option>Title deed / proof of ownership</option><option>Lease agreement with permission to sublet or host</option><option>Property management agreement</option><option>Owner authorisation letter</option><option>Company or hotel operating documents</option></select></label><div className="owner-upload"><UploadCloud size={25}/><strong>Identity and property authority documents</strong><p>Choose files to attach to this application preview. Accepted formats will be confirmed for the secure upload service.</p><input type="file" multiple onChange={e=>addFiles('evidence',e.target.files)}/>{files.evidence.map((f,i)=><small key={i}>✓ {f}</small>)}</div><p className="owner-privacy"><ShieldCheck size={16}/> Do not upload bank passwords, PINs, card security codes or unrelated personal documents. Secure document storage is not connected in this preview.</p></div>}
            {step===3 && <div className="owner-fields"><div className="owner-upload"><ImagePlus size={25}/><strong>Property photographs</strong><p>Add clear, recent images of the exterior, bedrooms, bathrooms, shared spaces and amenities. Only upload images you own or are authorised to use.</p><input type="file" accept="image/*" multiple onChange={e=>addFiles('photos',e.target.files)}/>{files.photos.map((f,i)=><small key={i}>✓ {f}</small>)}</div><div className="owner-photo-guidance"><strong>Before you upload</strong><ul><li>Show the actual property and rooms offered.</li><li>Avoid guest faces, private documents and access codes.</li><li>Use well-lit, accurate photographs without misleading edits.</li></ul></div></div>}
            {step===4 && <div className="owner-review"><div><span>CONTACT</span><strong>{form.fullName||'Not provided'}</strong><small>{form.email||'No email provided'} · {form.accountType}</small></div><div><span>PROPERTY</span><strong>{form.propertyName||'Not provided'}</strong><small>{[form.address,form.city,form.country].filter(Boolean).join(', ')||'Address not provided'} · {form.propertyType}</small></div><div><span>SUPPORTING FILES</span><strong>{files.evidence.length} evidence file(s), {files.photos.length} photo(s)</strong><small>{form.authority||'Authority evidence not selected'}</small></div><div className="owner-review-note">Submitting this preview does not publish a listing. A real submission flow will securely transfer files, create a tracking reference and place the application in the verification queue.</div></div>}
            {notice && <p className="owner-inline-notice">{notice}</p>}
            <div className="owner-actions">{step>0&&<button className="owner-back" onClick={back}><ChevronLeft size={16}/> Back</button>}<button className="owner-primary" onClick={step===4?finish:next}>{step===4?'Submit application preview':'Continue'} <ChevronRight size={16}/></button></div>
          </>}
        </section>
      </div>
      <p className="owners-footnote">iSleepRight · Blue Eagle Corp Pty Ltd · Property onboarding preview · No live account or document storage</p>
    </main>
  </div>;
}
