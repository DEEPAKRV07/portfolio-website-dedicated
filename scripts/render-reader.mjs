import fs from 'node:fs';

const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function link(url,base) {
  if(typeof url !== 'string')return null;
  if (/^(https?:|mailto:|tel:)/i.test(url)) return escape(url);
  if(url === 'my_resume.pdf' || url.startsWith('evidence/'))return escape(base+url);
  return null;
}
export function renderReader(base='/portfolio-website-dedicated/') {
  const data=JSON.parse(fs.readFileSync(new URL('../src/content/portfolio.json',import.meta.url),'utf8'));
  const sections=[['About',['about']],['Experience',['experience']],['Projects',['project']],['Skills',['skill']],['Education',['education']],['Contact',['contact']]];
  const profile=data.records.find(r=>r.id==='profile');
  const records=data.records.filter(r=>r.status==='published'&&r.type!=='section'&&r.id!=='profile');
  function record(r) {
    const links=(r.links??[]).map(l=>{const href=link(l.url,base);return href?`<a href="${href}">${escape(l.label || l.title || 'Project link')}</a>`:'';}).join(' ');
    const media=(r.media??[]).filter(m=>m.visible!==false).map(m=>{
      const href=link(m.url,base);if(!href)return '';
      const item=m.type==='video' ? `<video controls preload="none" playsinline ${m.poster?`poster="${link(m.poster,base)}"`:''} src="${href}" aria-label="${escape(m.title)}"></video>`:
        m.type==='image'?`<img loading="lazy" src="${href}" alt="${escape(m.alt || m.title)}">`:'';
      return `<figure>${item}<figcaption>${escape(m.caption)}</figcaption></figure>`;
    }).join('');
    const detail=(r.sections??[]).map(s=>`<section><h4>${escape(s.heading || s.title)}</h4>${s.content?`<p>${escape(s.content)}</p>`:''}${s.bullets?.length?`<ul>${s.bullets.map(b=>`<li>${escape(b)}</li>`).join('')}</ul>`:''}</section>`).join('');
    return `<article id="${escape(r.id)}"><h3>${escape(r.title)}</h3><p class="subtitle">${escape(r.subtitle)}</p><p>${escape(r.summary)}</p>${detail}<p>${escape((r.tags??[]).join(' · '))}</p><div class="links">${links}</div>${media}</article>`;
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Deepak R V — Portfolio</title><meta name="description" content="Deepak R V — AI/ML Engineer and Software Developer. Experience, projects, skills, education and contact."><style>
  *{box-sizing:border-box}html{scroll-behavior:auto}body{margin:0;background:#122532;color:#e5eeea;font:17px/1.7 system-ui,sans-serif}header,main,footer{max-width:900px;margin:auto;padding:28px 24px}h1{font-size:clamp(32px,6vw,60px);line-height:1.1}h2{font-size:28px;border-bottom:1px solid #577079;padding:24px 0 12px}h3{font-size:23px}h4{font-size:17px}a{color:#a3ebd1;overflow-wrap:anywhere}nav,.links{display:flex;flex-wrap:wrap;gap:12px 22px}a:focus-visible,video:focus-visible{outline:3px solid #d9ce96;outline-offset:5px}article{margin:32px 0 52px}p,li{overflow-wrap:anywhere}.subtitle{color:#aec9cb}figure{margin:24px 0}img,video{display:block;max-width:100%;max-height:540px;height:auto}figcaption{font-size:14px;color:#b5c7c8;margin-top:8px}header>a{display:inline-block;margin-bottom:24px}footer{border-top:1px solid #577079}
  </style></head><body><header><a href="${base}">Enter the 3D portfolio</a><p>RVD / AI &amp; ML ENGINEERING</p><h1>${escape(data.profile.name)}</h1><p>${escape(data.profile.title)}</p><p>${escape(data.profile.summary)}</p><nav aria-label="Portfolio sections">${sections.map(([title])=>`<a href="#section-${title.toLowerCase()}">${title}</a>`).join('')}<a href="${base}my_resume.pdf">Resume PDF</a></nav></header><main>${sections.map(([title,types])=>`<section id="section-${title.toLowerCase()}"><h2>${title}</h2>${title==='About'?record(profile):records.filter(r=>types.includes(r.type)).map(record).join('')}</section>`).join('')}</main><footer><p>Deepak R V · ${escape(data.profile.location)} · <a href="${escape(data.profile.emailUrl)}">Email</a></p></footer></body></html>`;
}
