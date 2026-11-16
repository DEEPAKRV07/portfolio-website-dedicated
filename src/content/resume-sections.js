export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_RESUME_TEXT = 100000;
const HEADINGS = [
  ['education', 'Education', /^(?:education|academic(?: background| qualifications)?|qualifications)$/i],
  ['skills', 'Skills', /^(?:(?:technical|professional|core|key) )?(?:skills|competencies|technical exposure)(?: (?:and|&) (?:tools|technologies|expertise))?$/i],
  ['experience', 'Experience', /^(?:(?:work|professional|relevant|internship) )?(?:experience|employment|work history|internships)$/i],
  ['projects', 'Projects', /^(?:(?:selected|academic|personal|key) )?projects(?: (?:and|&) research)?$/i],
  ['certifications', 'Certifications', /^(?:certifications?|certificates?|licenses?(?: and certifications?)?)$/i],
  ['summary', 'Profile', /^(?:(?:professional|career) )?(?:summary|profile|objective|about me)$/i],
];
export function validateResumeFile(file) {
  const extension = file?.name?.split('.').pop()?.toLowerCase();
  if (!['pdf','docx'].includes(extension)) throw new Error('Choose a PDF or DOCX resume. Other file types are not supported.');
  if (!file.size || file.size > MAX_RESUME_BYTES) throw new Error('Choose a non-empty file smaller than 5 MB.');
  const allowed = extension === 'pdf' ? ['application/pdf'] : ['application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/zip'];
  if (file.type && !allowed.includes(file.type)) throw new Error('The file type does not match its extension. Choose an original PDF or DOCX.');
  return extension;
}

export function extractSections(text) {
  if (typeof text !== 'string' || text.length > MAX_RESUME_TEXT) throw new Error('This document is too large to explore. Use a resume under 20 pages.');
  const lines = text.replace(/\r/g,'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').split('\n').map(s=>s.trim()).filter(Boolean);
  if (lines.join(' ').length < 35) throw new Error('No readable resume text found. Scanned PDFs need OCR first; export a text-based PDF or DOCX.');
  const sections = new Map();
  let current = ['summary', 'Profile'];
  for (const line of lines) {
    const clean = line.replace(/^[•\d.\s-]+/,'').replace(/[:\s]+$/,'');
    const heading = clean.length < 65 && HEADINGS.find(([, , expression]) => expression.test(clean));
    if (heading) { current=heading; continue; }
    if (!sections.has(current[0])) sections.set(current[0], { id:current[0], title:current[1], lines:[] });
    sections.get(current[0]).lines.push(line);
  }
  return [...sections.values()].map(s=>({id:s.id,title:s.title,text:s.lines.join('\n')}));
}
