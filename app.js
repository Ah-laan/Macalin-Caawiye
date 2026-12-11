/* Macalin Caawiye - browser-side retrieval augmented generation prototype.
   Uploaded documents remain in memory. The API key is never persisted. */
pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const $ = (id) => document.getElementById(id);
let documents = [];
let apiKey = "";
let activeTool = "annual";
let lastSources = [];
let chatHistory = [];

function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function splitChunks(text, size=1100, overlap=160){
  const clean=text.replace(/\s+/g," ").trim(); const out=[];
  for(let i=0;i<clean.length;i+=size-overlap){const part=clean.slice(i,i+size).trim();if(part.length>80)out.push(part);}
  return out;
}
function guessSubject(name){
  const n=name.toLowerCase();
  for(const s of ["english","geography","history","chemistry","economics","citizenship","information technology","biology","physics","mathematics","somali","amharic"])
    if(n.includes(s.replace(" ",""))||n.includes(s)) return s;
  return "";
}
async function readFile(file){
  const ext=file.name.split(".").pop().toLowerCase(); let text="";
  if(ext==="pdf"){
    const data=await file.arrayBuffer(); const pdf=await pdfjsLib.getDocument({data}).promise;
    for(let p=1;p<=pdf.numPages;p++){
      const page=await pdf.getPage(p); const content=await page.getTextContent();
      text += `\n[Page ${p}]\n`+content.items.map(x=>x.str).join(" ")+"\n";
    }
  } else if(ext==="docx"){
    const result=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()}); text=result.value;
  } else if(ext==="txt"){text=await file.text();}
  else throw new Error("Unsupported file type. Please use PDF, DOCX or TXT.");
  if(!text.trim()) throw new Error("No readable text found. This may be a scanned PDF; OCR is not included in this simple version.");
  const chunks=splitChunks(text).map((content,i)=>({content,pageHint:(content.match(/\[Page \d+\]/)||[])[0]||"",index:i}));
  return {id:crypto.randomUUID(),name:file.name,size:file.size,subject:guessSubject(file.name),chunks};
}
function renderFiles(){
  $("doc-count").textContent=`${documents.length} file${documents.length===1?"":"s"}`;
  $("clear-docs").disabled=!documents.length;
  $("file-list").innerHTML=documents.length?documents.map(d=>`<div class="file-item"><span class="file-icon">▤</span><span class="file-name" title="${escapeHtml(d.name)}">${escapeHtml(d.name)}</span><span class="file-pages">${d.chunks.length} parts</span><button class="remove-file" data-remove="${d.id}" title="Remove">×</button></div>`).join(""):'<div class="empty-docs">No documents uploaded yet.</div>';
}
$("file-input").addEventListener("change",async e=>{
  const files=[...e.target.files]; e.target.value="";
  for(const f of files){
    try{setLoading(true,`Reading ${f.name}…`);documents.push(await readFile(f));}
    catch(err){alert(`${f.name}: ${err.message}`);}
  }
  setLoading(false);renderFiles();
});
$("file-list").addEventListener("click",e=>{
  const id=e.target.dataset.remove;if(id){documents=documents.filter(d=>d.id!==id);renderFiles();}
});
$("clear-docs").addEventListener("click",()=>{documents=[];renderFiles();});

$("toggle-key").addEventListener("click",()=>{$("api-key").type=$("api-key").type==="password"?"text":"password";$("toggle-key").textContent=$("api-key").type==="password"?"Show":"Hide";});
$("connect").addEventListener("click",()=>{
  apiKey=$("api-key").value.trim();
  if(!apiKey){$("api-status").textContent="Not connected";$("api-status").className="status status-off";return;}
  $("api-status").textContent="Key entered";$("api-status").className="status status-on";
});
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{
  activeTool=b.dataset.tool;
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));
  ["annual","lesson","assistant"].forEach(t=>$(`${t}-tool`).classList.toggle("hidden",t!==activeTool));
}));

function setLoading(on,message="Reading your documents and preparing an answer…"){
  $("loading").classList.toggle("hidden",!on);$("loading").lastChild.textContent=" "+message;
  document.querySelectorAll(".generate").forEach(b=>b.disabled=on);
}
function rankChunks(query){
  const terms=[...new Set(query.toLowerCase().match(/[a-z0-9]{3,}/g)||[])];
  const grade=$("grade").value.toLowerCase(),subject=$("subject").value.toLowerCase();
  let all=[];
  documents.forEach(doc=>doc.chunks.forEach(ch=>{
    const body=ch.content.toLowerCase();let score=0;
    terms.forEach(t=>{const re=new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"g");score+=(body.match(re)||[]).length*2;});
    if(doc.name.toLowerCase().includes(subject)||doc.subject===subject)score+=5;
    if(doc.name.toLowerCase().includes(grade.replace(" ","")))score+=2;
    all.push({...ch,docName:doc.name,score});
  }));
  return all.sort((a,b)=>b.score-a.score).slice(0,9);
}
function makePrompt(tool,context){
  const grade=$("grade").value,subject=$("subject").value,teacher=$("teacher").value||"Not specified",year=$("year").value;
  const sources=context.map((c,i)=>`[SOURCE ${i+1}: ${c.docName}${c.pageHint?" "+c.pageHint:""}]\n${c.content}`).join("\n\n");
  const common=`You are Macalin Caawiye, the teaching assistant for Bare Secondary School. Help teachers of Grade 9 and Grade 10. Use clear professional English. Context: ${grade}; Subject: ${subject}; Teacher: ${teacher}; Academic year: ${year}.
IMPORTANT RAG RULES: Base curriculum-specific facts on the supplied source excerpts. Never invent unit names, learning competencies, period allocations, page numbers, or official requirements. If information is missing, clearly label it "Not specified in the uploaded documents" and ask the teacher to verify. Distinguish source-based facts from your own practical suggestions. Cite source file names and page markers where available. Do not reproduce long passages verbatim; summarize.`;
  if(tool==="annual")return `${common}
TASK: Create a practical Annual Teaching Plan. Teaching weeks: ${$("weeks").value}; periods per week: ${$("periods").value}; start month: ${$("start-month").value}; end month: ${$("end-month").value}. Additional instructions: ${$("annual-notes").value||"None"}.
Use a table with columns: Month/Weeks, Unit & Topics (from source), Learning Outcomes/Competencies, Number of Periods, Teaching & Learning Methods, Teaching Aids, Assessment. Include an introductory section with assumptions, total available periods, revision and assessment periods only when supported or clearly marked as proposed. Keep the sequence aligned with the Teacher Guide. End with "Teacher verification checklist".`;
  if(tool==="lesson")return `${common}
TASK: Create a ${$("lesson-type").value}. Unit/chapter: ${$("unit").value||"Identify from context"}; topic: ${$("topic").value||"Identify from context"}; duration: ${$("duration").value}. Instructions: ${$("lesson-notes").value||"None"}.
Include: lesson information, prior knowledge, measurable learning objectives, competencies, teaching aids, preparation, lesson introduction, step-by-step teaching/learning activities with time allocation, learner participation, differentiation, formative assessment, conclusion, homework/follow-up, and source references. Do not fabricate curriculum-specific outcomes.`;
  return `${common}
TASK: Answer the teacher's question using retrieved excerpts. Give a direct answer, practical classroom application, and source citations. If the excerpts do not contain the answer, say so rather than guessing.
QUESTION: ${$("question").value}`;
}
async function generate(tool){
  if(!apiKey){alert("Please enter your own OpenAI API key in the AI connection section first.");return;}
  if(!documents.length){alert("Please upload at least one Teacher Guide, syllabus, textbook or other relevant document first.");return;}
  if(tool==="assistant"&&!$("question").value.trim()){alert("Please enter your question.");return;}
  if(tool==="lesson"&&!$("topic").value.trim()){alert("Please enter a lesson topic.");return;}
  const query=tool==="assistant"?$("question").value:
    tool==="lesson"?`${$("unit").value} ${$("topic").value} learning objectives teaching methods assessment ${$("subject").value} ${$("grade").value}`:
    `annual plan units topics learning outcomes competencies periods teaching methods assessment ${$("subject").value} ${$("grade").value}`;
  const chunks=rankChunks(query);lastSources=chunks;
  if(!chunks.length){alert("No relevant text was found in the uploaded documents.");return;}
  if(tool==="assistant")appendChat("user",$("question").value);
  setLoading(true);
  try{
    const prompt=makePrompt(tool,chunks);
    const retrievedText=chunks.map((c,i)=>`[${i+1}] ${c.docName} ${c.pageHint}\n${c.content}`).join("\n\n");
    const systemMessage="You are Macalin Caawiye, an accurate RAG teaching assistant for Bare Secondary School Grade 9 and Grade 10. Answer in clear English. Ground curriculum facts in the supplied excerpts, cite source files and page markers, and never invent details. If sources do not contain an answer, say so.";
    const userContent=prompt+"\n\nRETRIEVED DOCUMENT EXCERPTS:\n"+retrievedText;
    const messages=[{role:"system",content:systemMessage}];
    if(tool==="assistant") messages.push(...chatHistory.slice(-8));
    messages.push({role:"user",content:userContent});
    const response=await fetch("https://api.openai.com/v1/chat/completions",{
      method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${apiKey}`},
      body:JSON.stringify({model:"gpt-4o-mini",temperature:0.2,messages})
    });
    const data=await response.json();
    if(!response.ok)throw new Error(data.error?.message||`API request failed (${response.status})`);
    $("result").value=data.choices?.[0]?.message?.content||"No response received.";
    if(tool==="assistant"){
      const answer=$("result").value;
      chatHistory.push({role:"user",content:userContent},{role:"assistant",content:answer});
      appendChat("assistant",answer,chunks);
      $("question").value="";
    }
    $("source-note").textContent="Retrieved sources: "+[...new Set(chunks.map(c=>c.docName+(c.pageHint?" "+c.pageHint:"")))].join(" · ")+" | Review all curriculum details against the original Teacher Guide.";
    $("copy-result").disabled=false;$("download-result").disabled=false;
  }catch(err){alert("Could not generate the response: "+err.message+"\nCheck your API key, internet connection and API account.");}
  finally{setLoading(false);}
}

function appendChat(role,text,sources=[]){
  const box=$("chat-messages");if(!box)return;
  const bubble=document.createElement("div");bubble.className=`chat-bubble ${role}`;
  const label=document.createElement("strong");label.textContent=role==="user"?"You":"Macalin Caawiye";
  const body=document.createElement("p");body.textContent=text;
  bubble.append(label,body);
  if(role==="assistant"&&sources.length){
    const cite=document.createElement("div");cite.className="chat-source";
    cite.textContent="Sources: "+[...new Set(sources.map(s=>s.docName+(s.pageHint?" "+s.pageHint:"")))].join(" · ");
    bubble.append(cite);
  }
  box.append(bubble);box.scrollTop=box.scrollHeight;
}
const chatInput=$("question");
if(chatInput)chatInput.addEventListener("keydown",e=>{
  if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();if(!document.querySelector('.tab[data-tool="assistant"]').disabled)generate("assistant");}
});

document.querySelectorAll(".generate").forEach(b=>b.addEventListener("click",()=>generate(b.dataset.action)));
$("copy-result").addEventListener("click",async()=>{if($("result").value){await navigator.clipboard.writeText($("result").value);$("copy-result").textContent="Copied";setTimeout(()=>$("copy-result").textContent="Copy",1300);}});
$("download-result").addEventListener("click",()=>{
  const content=$("result").value;if(!content.trim())return;
  const title=`${$("grade").value} ${$("subject").value} - Macalin Caawiye`;
  const html=`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body><h1>${escapeHtml(title)}</h1><p><b>Bare Secondary School</b> | ${escapeHtml($("year").value)}</p><pre style="font-family:Arial;white-space:pre-wrap">${escapeHtml(content)}</pre><p><i>Prepared with Macalin Caawiye. Please verify against the official Teacher Guide.</i></p></body></html>`;
  const blob=new Blob(["\ufeff",html],{type:"application/msword"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`${title.replace(/[^a-z0-9]+/gi,"_")}.doc`;a.click();URL.revokeObjectURL(a.href);
});
renderFiles();
