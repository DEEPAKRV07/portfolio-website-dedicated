import { element as el } from "./dom.js";
import { extractSections, validateResumeFile } from "../content/resume-sections.js";
import { parseResume } from "../content/resumeParser.js";

export function resumeReview(host, session) {
  let pending, active = true;
  const status = el("p", { role:"status" });
  const input = el("input", { type:"file", accept:".pdf,.docx", "aria-label":"Choose a resume to review" });
  const cancel = el("button", { type:"button", hidden:true }, "Cancel reading");
  const result = el("div", { class:"resume-review-result" });
  const draw = () => {
    result.replaceChildren();
    if (!session.sections?.length) return;
    const picker = el("select", { "aria-label":"Extracted resume section" }, ...session.sections.map((s,i) => el("option", { value:i, selected:i===session.selected },s.title)));
    const text = el("textarea", { rows:8, "aria-label":"Correct extracted text", maxlength:100000 });
    text.value = session.sections[session.selected].text;
    const save = el("button", { type:"button" }, "Apply correction");
    save.addEventListener("click", () => {
      session.sections[session.selected].text = text.value;
      status.textContent = "Correction applied for this visit.";
    });
    picker.addEventListener("change", () => {
      session.sections[session.selected].text = text.value;
      session.selected = Number(picker.value); draw();
    });
    const clear = el("button", { type:"button" }, "Clear document");
    clear.addEventListener("click", () => {
      session.sections = []; session.name = ""; result.replaceChildren();
      input.value = ""; status.textContent = "Document cleared."; input.focus();
    });
    result.append(el("h3",{},session.name),el("label",{},"Section",picker),
      el("label",{},"Extracted text",text),save,clear);
  };
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    const job = new AbortController(); pending?.abort(); pending = job;
    input.disabled = true; cancel.hidden = false;
    try {
      validateResumeFile(file);
      const raw = await parseResume(file, { signal:job.signal, onProgress:msg => { if(active && !job.signal.aborted) status.textContent=msg; } });
      if (!active || job.signal.aborted) return;
      session.sections = extractSections(raw); session.selected=0; session.name=file.name;
      status.textContent = "Review the extracted sections below."; draw();
    } catch(error) {
      if(active) status.textContent = job.signal.aborted ? "Reading cancelled." : error.message;
    } finally {
      if(active && pending===job) { input.disabled=false; input.value=""; cancel.hidden=true; }
    }
  });
  cancel.addEventListener("click", () => pending?.abort());
  host.append(el("p",{},"Read a PDF or DOCX of up to 5 MB on this device. You can correct the extracted text for this visit."),input,cancel,status,result);
  draw();
  return () => { active = false; pending?.abort(); };
}
