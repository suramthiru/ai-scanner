/* Frontend logic: dragDrop, preview, analyze -> POST /api/scan
   - Set API_URL to your backend endpoint (e.g. http://localhost:5000)
   - If backend is not available, the script will show a simulated demo response.
*/

const API_URL = '' // leave empty for simulated demo or set like 'http://localhost:5000'
const fileInput = document.getElementById('fileInput')
const dropZone = document.getElementById('dropZone')
const browseBtn = document.getElementById('browseBtn')
const preview = document.getElementById('preview')
const previewImg = document.getElementById('previewImg')
const previewMeta = document.getElementById('previewMeta')
const removeBtn = document.getElementById('removeBtn')
const analyzeBtn = document.getElementById('analyzeBtn')
const analyzeText = document.getElementById('analyzeText')
const actionLoader = document.getElementById('actionLoader')
const resultsBody = document.getElementById('resultsBody')
const resultsCard = document.getElementById('resultsCard')
const resetBtn = document.getElementById('resetBtn')
const downloadPdf = document.getElementById('downloadPdf')
const checkAnother = document.getElementById('checkAnother')

let currentFile = null

// --- Helpers ---
function showPreview(file){
  const url = URL.createObjectURL(file)
  previewImg.src = url
  previewMeta.textContent = `${file.name} • ${(file.size / 1024 / 1024).toFixed(2)} MB`
  preview.style.display = 'flex'
  dropZone.style.display = 'none'
  currentFile = file
  // animate in preview
  gsap.from(previewImg, {opacity:0, y:10, duration:0.5})
}

function clearPreview(){
  previewImg.src = ''
  previewMeta.textContent = ''
  preview.style.display = 'none'
  dropZone.style.display = 'block'
  currentFile = null
  resultsBody.innerHTML = `<div class="placeholder"><div class="plate-graphic"></div><p>Upload a photo and click Analyze — results will appear here.</p></div>`
  downloadPdf.disabled = true
}

// Drag & drop events
;['dragenter','dragover'].forEach(ev=>{
  dropZone.addEventListener(ev, e => {
    e.preventDefault(); e.stopPropagation()
    dropZone.classList.add('dragover')
    gsap.to(dropZone, {scale:1.01, boxShadow:'0 12px 40px rgba(0,0,0,0.35)', duration:0.18})
  })
})
;['dragleave','drop'].forEach(ev=>{
  dropZone.addEventListener(ev, e => {
    e.preventDefault(); e.stopPropagation()
    dropZone.classList.remove('dragover')
    gsap.to(dropZone, {scale:1, boxShadow:'none', duration:0.18})
  })
})
dropZone.addEventListener('drop', e => {
  const dt = e.dataTransfer
  if(!dt) return
  const f = dt.files[0]
  if(f) fileInput.files = dt.files
  handleFileSelection(f)
})

// File input
browseBtn.addEventListener('click', ()=> fileInput.click())
fileInput.addEventListener('change', e => {
  const f = e.target.files[0]
  handleFileSelection(f)
})

function handleFileSelection(f){
  if(!f) return
  if(!f.type.startsWith('image/')) {
    alert('Please upload an image file.')
    return
  }
  showPreview(f)
}

// Remove button
removeBtn.addEventListener('click', () => {
  fileInput.value = ''
  clearPreview()
})

// Reset
resetBtn.addEventListener('click', ()=>{
  fileInput.value = ''
  clearPreview()
  gsap.fromTo(dropZone, {x:-6, opacity:0.9}, {x:0, opacity:1, duration:0.4})
})

// Analyze (calls backend or simulated)
analyzeBtn.addEventListener('click', async () => {
  if(!currentFile){
    alert('Please upload an image first.')
    return
  }
  startLoading()
  try{
    if(API_URL){
      // Real call to backend
      const form = new FormData()
      form.append('file', currentFile)
      const res = await fetch(`${API_URL.replace(/\/$/,'')}/api/scan`, { method:'POST', body: form })
      if(!res.ok) throw new Error('Server returned ' + res.status)
      const data = await res.json()
      renderResults(data)
    } else {
      // Simulated demo response
      await new Promise(r => setTimeout(r, 1200))
      const demo = {
        scan_id: Math.floor(Math.random()*90000)+1000,
        items: [
          {name:'Grilled Chicken', calories:320, protein:33, fat:12, carbs:6, portion:'medium', confidence:0.91},
          {name:'Mixed Salad', calories:110, protein:3, fat:8, carbs:7, portion:'small', confidence:0.86}
        ]
      }
      renderResults(demo)
    }
  }catch(err){
    console.error(err)
    resultsBody.innerHTML = `<div style="color: #ffb4b4; padding:12px">Error analyzing image — check console or backend.</div>`
  }finally{
    stopLoading()
  }
})

// Loading UI
function startLoading(){
  analyzeBtn.disabled = true
  actionLoader.style.display = 'inline-block'
  analyzeText.textContent = 'Analyzing...'
  gsap.to(actionLoader, {rotation:360, repeat:-1, duration:1, ease:'linear'})
}
function stopLoading(){
  analyzeBtn.disabled = false
  actionLoader.style.display = 'none'
  analyzeText.textContent = 'Analyze Food'
  gsap.killTweensOf(actionLoader)
}

// Render results
function renderResults(data){
  resultsBody.innerHTML = ''
  const header = document.querySelector('.results-sub')
  header.textContent = `Scan ID: ${data.scan_id} • ${new Date().toLocaleString()}`
  data.items.forEach((it, idx)=>{
    const div = document.createElement('div')
    div.className = 'result-item'
    div.innerHTML = `
      <img class="result-thumb" src="${previewImg.src}" alt="${it.name}">
      <div class="result-main">
        <div class="result-name">${it.name} <span style="font-weight:600;color:var(--muted);font-size:13px">• ${it.portion}</span></div>
        <div class="result-meta">Calories: <strong>${it.calories} kcal</strong> • P: ${it.protein}g • F: ${it.fat}g • C: ${it.carbs}g</div>
      </div>
      <div style="text-align:right;min-width:70px">
        <div style="font-weight:700;color:var(--accent1)">${Math.round(it.confidence*100)}%</div>
        <div style="color:var(--muted);font-size:12px">confidence</div>
      </div>
    `
    resultsBody.appendChild(div)
    gsap.from(div, {opacity:0, y:8, duration:0.5, delay: idx * 0.08})
  })
  downloadPdf.disabled = false
}

// Download PDF (simple snapshot)
downloadPdf.addEventListener('click', async ()=>{
  // Use html2pdf if available; else simple print
  if(window.html2pdf){
    const opt = { margin:0.2, filename:`nutrition-scan-${Date.now()}.pdf`, html2canvas:{scale:2} }
    html2pdf().from(resultsBody).set(opt).save()
  } else {
    window.print()
  }
})

// Check another
checkAnother.addEventListener('click', ()=>{
  fileInput.value = ''
  clearPreview()
  gsap.fromTo(dropZone, {scale:0.98}, {scale:1, duration:0.3})
})

// small initial animation
gsap.from('.brand-text h1', {y:-6, opacity:0, duration:0.6})
gsap.from('.upload-card', {y:12, opacity:0, duration:0.6, delay:0.08})
gsap.from('.results-card', {y:12, opacity:0, duration:0.6, delay:0.16})

// Accessibility: keyboard activation for drop zone
dropZone.addEventListener('keydown', (e)=>{
  if(e.key === 'Enter' || e.key === ' ') fileInput.click()
})

// initialize placeholder
clearPreview()
