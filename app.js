const tools = [
  { id: "word-pdf", name: "Word to PDF", subtitle: "DOCX → PDF", category: "convert", from: ["docx"], to: "pdf", icon: "W", tone: "blue", desc: "Convert readable DOCX text into a simple PDF. Document formatting and images aren't preserved." },
  { id: "pdf-excel", name: "PDF to Excel", subtitle: "PDF → XLSX", category: "convert", from: ["pdf"], to: "xlsx", icon: "X", tone: "green", desc: "Extract selectable PDF text into Excel rows. Scanned PDFs need OCR first." },
  { id: "excel-pdf", name: "Excel to PDF", subtitle: "XLSX → PDF", category: "convert", from: ["xlsx", "xls"], to: "pdf", icon: "X", tone: "green", desc: "Create a printable PDF from spreadsheet values. Cell formatting and charts aren't preserved." },
  { id: "ppt-pdf", name: "PowerPoint to PDF", subtitle: "PPTX → PDF", category: "convert", from: ["pptx"], to: "pdf", icon: "P", tone: "orange", desc: "Create a text-based PDF from your PowerPoint slides. Complex slide layouts and images aren't preserved." },
  { id: "pdf-ppt", name: "PDF to PowerPoint", subtitle: "PDF → PPTX", category: "convert", from: ["pdf"], to: "pptx", icon: "P", tone: "orange", desc: "Turn selectable PDF text into editable PowerPoint slides. Images and exact layout aren't preserved." },
  { id: "jpg-png", name: "JPG to PNG", subtitle: "JPG → PNG", category: "images", from: ["jpg", "jpeg"], to: "png", icon: "J", tone: "purple", desc: "Convert a JPG image to a crisp PNG, right in your browser." },
  { id: "png-jpg", name: "PNG to JPG", subtitle: "PNG → JPG", category: "images", from: ["png"], to: "jpg", icon: "P", tone: "teal", desc: "Convert a PNG image to a compact JPG. Transparent areas become white." },
  { id: "pdf-edit", name: "Edit PDF", subtitle: "Add text · highlight · rotate", category: "edit", from: ["pdf"], to: "pdf", icon: "✎", tone: "red", desc: "Add a note, highlight a page, or rotate your PDF before downloading." },
  { id: "pdf-merge", name: "Merge PDFs", subtitle: "PDF + PDF → PDF", category: "edit", from: ["pdf"], to: "pdf", icon: "＋", tone: "red", desc: "Combine PDF files into one. Select multiple PDFs to arrange them together." },
  { id: "pdf-compress", name: "Compress PDF", subtitle: "Optimize PDF structure", category: "edit", from: ["pdf"], to: "pdf", icon: "↘", tone: "yellow", desc: "Re-save your PDF with compact object streams. Size savings vary, especially for image-heavy files." }
];

const grid = document.querySelector("#tool-grid");
const dialog = document.querySelector("#tool-dialog");
const dropzone = document.querySelector("#dropzone");
const fileInput = document.querySelector("#file-input");
const fileCard = document.querySelector("#file-card");
const processButton = document.querySelector("#process-button");
const errorBox = document.querySelector("#dialog-error");
const status = document.querySelector("#processing-status");
const editTools = document.querySelector("#editor-tools");
let activeTool = null;
let selectedFiles = [];
let editMode = "";
let toastTimer;
const scriptCache = new Map();

function renderTools(category = "all", query = "") {
  const search = query.trim().toLowerCase();
  const shown = tools.filter(tool =>
    (category === "all" || tool.category === category) &&
    `${tool.name} ${tool.subtitle} ${tool.desc}`.toLowerCase().includes(search)
  );
  grid.innerHTML = shown.map(tool => `
    <button class="tool-card" type="button" data-tool="${tool.id}" aria-label="${tool.name}: ${tool.subtitle}">
      <span class="tool-icon tone-${tool.tone}">${tool.icon}</span>
      <span class="tool-arrow" aria-hidden="true">↗</span>
      <span class="tool-name">${tool.name}</span>
      <span class="tool-sub">${tool.subtitle}</span>
    </button>`).join("");
  grid.querySelectorAll("[data-tool]").forEach(card => card.addEventListener("click", () => openTool(card.dataset.tool)));
  if (!shown.length) grid.innerHTML = '<p class="empty-tools">No tools match that search. Try another name.</p>';
}
renderTools();

document.querySelectorAll(".category").forEach(button => button.addEventListener("click", () => {
  document.querySelector(".category.active")?.classList.remove("active");
  document.querySelector(".category[aria-selected='true']")?.setAttribute("aria-selected", "false");
  button.classList.add("active");
  button.setAttribute("aria-selected", "true");
  renderTools(button.dataset.category, document.querySelector("#tool-search").value);
}));
document.querySelector("#tool-search").addEventListener("input", event => {
  renderTools(document.querySelector(".category.active").dataset.category, event.target.value);
});
document.querySelector("#tool-search").addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") event.preventDefault();
});
document.addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    document.querySelector("#tool-search").focus();
  }
});
document.querySelector(".menu-toggle").addEventListener("click", event => {
  const nav = document.querySelector(".main-nav");
  const open = nav.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(open));
});

function openTool(id) {
  activeTool = tools.find(tool => tool.id === id);
  selectedFiles = [];
  editMode = "";
  document.querySelector("#dialog-title").textContent = activeTool.name;
  document.querySelector("#dialog-description").textContent = activeTool.desc;
  const icon = document.querySelector("#dialog-icon");
  icon.className = `dialog-tool-icon tone-${activeTool.tone}`;
  icon.textContent = activeTool.icon;
  const formats = document.querySelector("#format-switch");
  formats.replaceChildren();
  if (activeTool.id === "pdf-merge") {
    formats.append(document.createTextNode("Select two or more PDF files"));
  } else if (activeTool.id !== "pdf-edit" && activeTool.id !== "pdf-compress") {
    formats.innerHTML = `<span class="format-chip">${activeTool.from[0].toUpperCase()}</span><span class="format-arrow">→</span><span class="format-chip target">${activeTool.to.toUpperCase()}</span>`;
  } else {
    formats.append(document.createTextNode(activeTool.id === "pdf-edit" ? "Choose edits after adding a PDF" : "Your original content stays intact"));
  }
  fileInput.accept = activeTool.from.map(ext => `.${ext}`).join(",");
  fileInput.multiple = activeTool.id === "pdf-merge";
  document.querySelector("#drop-hint").textContent = `${activeTool.from.map(ext => ext.toUpperCase()).join(", ")} · Max 50 MB`;
  resetUpload();
  editTools.hidden = activeTool.id !== "pdf-edit";
  dialog.showModal();
  document.querySelector(".close-dialog").focus();
}

function resetUpload() {
  fileInput.value = "";
  dropzone.hidden = false;
  dropzone.classList.remove("compact");
  fileCard.hidden = true;
  status.hidden = true;
  errorBox.hidden = true;
  document.querySelector("#edit-note").textContent = "";
  document.querySelectorAll(".edit-options button").forEach(button => button.classList.remove("selected"));
  document.querySelector("#edit-text-entry").hidden = true;
  document.querySelector("#edit-text").value = "Note added with Forma";
  updateProcessButton();
}
function updateProcessButton() {
  const ready = selectedFiles.length > 0 && (activeTool?.id !== "pdf-merge" || selectedFiles.length > 1);
  processButton.disabled = !ready;
  document.querySelector("#process-label").textContent = !selectedFiles.length ? "Choose a file to continue" :
    activeTool?.id === "pdf-merge" && selectedFiles.length < 2 ? "Choose another PDF to continue" :
    activeTool?.id === "pdf-edit" && !editMode ? "Choose an edit to continue" : "Convert file";
  if (activeTool?.id === "pdf-edit" && selectedFiles.length && editMode) {
    document.querySelector("#process-label").textContent = "Apply edits & download";
    processButton.disabled = false;
  } else if (activeTool?.id === "pdf-edit" && selectedFiles.length) processButton.disabled = true;
  if (activeTool?.id === "pdf-merge" && selectedFiles.length > 1) document.querySelector("#process-label").textContent = "Merge & download";
}
function prettySize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function setFiles(files) {
  errorBox.hidden = true;
  const accepted = [...files].filter(file => activeTool.from.includes(file.name.split(".").pop().toLowerCase()));
  if (accepted.length !== files.length) return showError(`Please choose ${activeTool.from.map(ext => `.${ext}`).join(" or ")} ${activeTool.from.length > 1 ? "files" : "file"} for this tool.`);
  if (accepted.some(file => file.size > 50 * 1024 * 1024)) return showError("That file is over the 50 MB limit. Choose a smaller file to continue.");
  if (activeTool.id === "pdf-merge") {
    selectedFiles = [...selectedFiles, ...accepted];
    if (selectedFiles.length > 10) {
      selectedFiles = selectedFiles.slice(0, 10);
      showError("You can merge up to 10 PDFs at a time.");
    }
  } else selectedFiles = accepted.slice(0, 1);
  if (!selectedFiles.length) return;
  dropzone.hidden = activeTool.id !== "pdf-merge";
  dropzone.classList.toggle("compact", activeTool.id === "pdf-merge" && selectedFiles.length > 0);
  if (activeTool.id === "pdf-merge" && selectedFiles.length) {
    document.querySelector("#drop-hint").textContent = "Add another PDF · Up to 10 files";
  }
  fileCard.hidden = false;
  const currentFile = selectedFiles[0];
  document.querySelector("#file-name").textContent = activeTool.id === "pdf-merge" ? `${selectedFiles.length} PDFs selected` : currentFile.name;
  document.querySelector("#file-size").textContent = activeTool.id === "pdf-merge" ? selectedFiles.map(file => prettySize(file.size)).join(" + ") : prettySize(currentFile.size);
  const cardIcon = document.querySelector("#file-card-icon");
  cardIcon.textContent = currentFile.name.split(".").pop().toUpperCase();
  updateProcessButton();
}
function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}
dropzone.addEventListener("click", event => {
  if (!event.target.closest(".browse-button")) fileInput.click();
});
dropzone.addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); fileInput.click(); }
});
document.querySelector(".browse-button").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => setFiles(fileInput.files));
document.querySelector(".remove-file").addEventListener("click", resetUpload);
dropzone.addEventListener("dragover", event => { event.preventDefault(); dropzone.classList.add("drag-over"); });
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
dropzone.addEventListener("drop", event => {
  event.preventDefault();
  dropzone.classList.remove("drag-over");
  if (event.dataTransfer.files.length) setFiles(event.dataTransfer.files);
});
document.querySelector(".close-dialog").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
document.querySelectorAll(".edit-options button").forEach(button => button.addEventListener("click", () => {
  editMode = button.dataset.edit;
  document.querySelectorAll(".edit-options button").forEach(item => item.classList.toggle("selected", item === button));
  document.querySelector("#edit-text-entry").hidden = editMode !== "text";
  document.querySelector("#edit-note").textContent = ({
    text: "A note will be added to the first page.",
    highlight: "A highlight will be added to the first page.",
    rotate: "Every page will be rotated 90° clockwise."
  })[editMode];
  updateProcessButton();
}));

function loadScript(url) {
  if (scriptCache.has(url)) return scriptCache.get(url);
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      scriptCache.delete(url);
      reject(new Error(`A local conversion library could not be loaded (${url}). Make sure the app is served with its vendor folder.`));
    };
    document.head.append(script);
  });
  scriptCache.set(url, promise);
  return promise;
}
const LIB = {
  pdfjs: "vendor/pdf.min.js",
  pdfworker: "vendor/pdf.worker.min.js",
  pdflib: "vendor/pdf-lib.min.js",
  xlsx: "vendor/xlsx.full.min.js",
  mammoth: "vendor/mammoth.browser.min.js",
  jspdf: "vendor/jspdf.umd.min.js",
  jszip: "vendor/jszip.min.js",
  pptxgen: "vendor/pptxgen.bundle.js"
};
async function loadLibs(...names) {
  await Promise.all(names.map(name => loadScript(LIB[name])));
}
function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function outputName(file, extension) {
  return `${file.name.replace(/\.[^.]+$/, "")}.${extension}`;
}
async function imageConvert(file, target) {
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error("This image could not be opened. Try another file.")); image.src = url; });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (target === "jpg") { context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height); }
    context.drawImage(image, 0, 0);
    const mime = target === "jpg" ? "image/jpeg" : "image/png";
    const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, .92));
    if (!blob) throw new Error("The image could not be converted. Please try a smaller image.");
    saveBlob(blob, outputName(file, target));
  } finally { URL.revokeObjectURL(url); }
}
async function docxToPdf(file) {
  await loadLibs("mammoth", "jspdf");
  const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  if (!result.value.trim()) throw new Error("No readable text was found in that document.");
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF();
  const lines = pdf.splitTextToSize(result.value, 180);
  let y = 18;
  for (const line of lines) {
    if (y > 278) { pdf.addPage(); y = 18; }
    pdf.text(line, 15, y);
    y += 6;
  }
  saveBlob(pdf.output("blob"), outputName(file, "pdf"));
}
async function excelToPdf(file) {
  await loadLibs("xlsx", "jspdf");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: "landscape" });
  let first = true;
  workbook.SheetNames.forEach(sheetName => {
    if (!first) pdf.addPage();
    first = false;
    pdf.setFontSize(15);
    pdf.text(sheetName, 14, 16);
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: "" });
    pdf.setFontSize(8);
    let y = 25;
    rows.forEach(row => {
      const text = pdf.splitTextToSize(row.map(String).join("     |     "), 268);
      text.forEach(line => {
        if (y > 195) { pdf.addPage(); y = 14; }
        pdf.text(line, 14, y); y += 5;
      });
    });
  });
  saveBlob(pdf.output("blob"), outputName(file, "pdf"));
}
async function pdfToExcel(file) {
  await loadLibs("pdfjs", "xlsx");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.pdfworker;
  const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const rows = [["Page", "Extracted text"]];
  for (let index = 1; index <= pdf.numPages; index++) {
    const page = await pdf.getPage(index);
    const content = await page.getTextContent();
    const lines = new Map();
    content.items.forEach(item => {
      if (!item.str?.trim()) return;
      const y = Math.round(item.transform[5] / 4) * 4;
      lines.set(y, [...(lines.get(y) || []), { x: item.transform[4], text: item.str }]);
    });
    [...lines.entries()].sort((a, b) => b[0] - a[0]).forEach(([, items]) => {
      rows.push([index, items.sort((a, b) => a.x - b.x).map(item => item.text).join("  ")]);
    });
  }
  if (rows.length === 1) throw new Error("No selectable text was found. Scanned PDFs need OCR before they can be converted.");
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Extracted text");
  saveBlob(new Blob([XLSX.write(workbook, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), outputName(file, "xlsx"));
}
async function pdfEdit(file) {
  await loadLibs("pdflib");
  const { PDFDocument, rgb, degrees, StandardFonts } = window.PDFLib;
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const pages = pdf.getPages();
  if (editMode === "rotate") pages.forEach(page => page.setRotation(degrees((page.getRotation().angle + 90) % 360)));
  if (editMode === "text" || editMode === "highlight") {
    const page = pages[0];
    const { width, height } = page.getSize();
    if (editMode === "text") {
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      page.drawText(document.querySelector("#edit-text").value.trim() || " ", { x: 42, y: Math.max(42, height - 60), size: 12, font, color: rgb(.2, .28, .42) });
    } else {
      page.drawRectangle({ x: 38, y: Math.max(38, height - 84), width: Math.min(280, width - 76), height: 19, color: rgb(1, .84, .37), opacity: .4 });
    }
  }
  saveBlob(new Blob([await pdf.save()], { type: "application/pdf" }), outputName(file, "pdf"));
}
async function mergePdfs(files) {
  await loadLibs("pdflib");
  const { PDFDocument } = window.PDFLib;
  const merged = await PDFDocument.create();
  for (const file of files) {
    const source = await PDFDocument.load(await file.arrayBuffer());
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach(page => merged.addPage(page));
  }
  saveBlob(new Blob([await merged.save()], { type: "application/pdf" }), "merged-files.pdf");
}
async function compressPdf(file) {
  await loadLibs("pdflib");
  const pdf = await window.PDFLib.PDFDocument.load(await file.arrayBuffer());
  saveBlob(new Blob([await pdf.save({ useObjectStreams: true })], { type: "application/pdf" }), outputName(file, "pdf"));
  showToast("PDF re-saved. Image-heavy files may not compress much.");
}
function pptxXmlText(xml) {
  const documentXml = new DOMParser().parseFromString(xml, "application/xml");
  return [...documentXml.getElementsByTagName("a:t")].map(node => node.textContent).filter(Boolean);
}
async function pptxToPdf(file) {
  await loadLibs("jszip", "jspdf");
  const zip = await window.JSZip.loadAsync(await file.arrayBuffer());
  const slideNames = Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name)).sort((a, b) => Number(a.match(/slide(\d+)/)[1]) - Number(b.match(/slide(\d+)/)[1]));
  if (!slideNames.length) throw new Error("No readable slides were found in that presentation.");
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: "landscape" });
  for (let i = 0; i < slideNames.length; i++) {
    if (i) pdf.addPage();
    const xml = await zip.file(slideNames[i]).async("text");
    const text = pptxXmlText(xml);
    pdf.setFontSize(16); pdf.text(`Slide ${i + 1}`, 14, 18);
    pdf.setFontSize(12);
    let y = 34;
    text.forEach(line => {
      const wrapped = pdf.splitTextToSize(line, 245);
      wrapped.forEach(part => { if (y > 185) { pdf.addPage(); y = 15; } pdf.text(part, 18, y); y += 9; });
    });
  }
  saveBlob(pdf.output("blob"), outputName(file, "pdf"));
}
async function pdfToPptx(file) {
  await loadLibs("pdfjs", "pptxgen");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.pdfworker;
  const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const pptx = new window.PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1 });
    const items = (await page.getTextContent()).items;
    const slide = pptx.addSlide();
    slide.background = { color: "FFFFFF" };
    items.forEach(item => {
      if (!item.str?.trim()) return;
      const x = item.transform[4] / viewport.width * 13.33;
      const y = (viewport.height - item.transform[5]) / viewport.height * 7.5;
      slide.addText(item.str, { x, y, w: Math.max(1, item.width / viewport.width * 13.33), h: Math.max(.18, item.height / viewport.height * 7.5), fontSize: Math.max(8, item.height * .6), color: "26374B", margin: 0 });
    });
  }
  const data = await pptx.write({ outputType: "blob" });
  saveBlob(data, outputName(file, "pptx"));
}
async function performConversion() {
  if (!selectedFiles.length) return;
  errorBox.hidden = true;
  status.hidden = false;
  processButton.disabled = true;
  document.querySelector("#processing-label").textContent = "Working on it… your file stays right here.";
  try {
    const file = selectedFiles[0];
    if (activeTool.id === "jpg-png" || activeTool.id === "png-jpg") await imageConvert(file, activeTool.to);
    else if (activeTool.id === "word-pdf") await docxToPdf(file);
    else if (activeTool.id === "excel-pdf") await excelToPdf(file);
    else if (activeTool.id === "pdf-excel") await pdfToExcel(file);
    else if (activeTool.id === "pdf-edit") await pdfEdit(file);
    else if (activeTool.id === "pdf-merge") await mergePdfs(selectedFiles);
    else if (activeTool.id === "pdf-compress") await compressPdf(file);
    else if (activeTool.id === "ppt-pdf") await pptxToPdf(file);
    else if (activeTool.id === "pdf-ppt") await pdfToPptx(file);
    showToast("Done! Your download is ready.");
    dialog.close();
  } catch (error) {
    showError(error.message || "That file couldn't be processed. Please check the file and try again.");
    status.hidden = true;
    updateProcessButton();
  }
}
processButton.addEventListener("click", performConversion);
function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}
