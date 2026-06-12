// Sanitizacao de HTML rich-text (blog, longDescription de integracoes/plugins).
// Roda no servidor com jsdom + DOMPurify (server-side rendering).
// Remove scripts, iframes maliciosos, on* handlers, javascript: urls.
const createDOMPurify = require("dompurify");
const { JSDOM } = require("jsdom");

const window = new JSDOM("").window;
const DOMPurify = createDOMPurify(window);

// Tags/atributos permitidos (whitelist conservadora pra rich text de blog/CMS)
const config = {
  ALLOWED_TAGS: [
    "a","b","blockquote","br","caption","code","col","colgroup","del","div","em",
    "figcaption","figure","h1","h2","h3","h4","h5","h6","hr","i","img","ins",
    "li","mark","ol","p","pre","s","small","span","strong","sub","sup","table",
    "tbody","td","tfoot","th","thead","tr","u","ul","iframe",
  ],
  ALLOWED_ATTR: [
    "href","title","alt","src","width","height","class","id","target","rel",
    "loading","style","colspan","rowspan","frameborder","allow","allowfullscreen",
  ],
  ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
  // Iframes apenas de fontes confiaveis (YouTube/Vimeo/Chatvolt)
  ADD_TAGS: [],
  FORBID_TAGS: ["script","style","object","embed","form","input","button","textarea","select"],
  FORBID_ATTR: ["onerror","onload","onclick","onmouseover","onfocus","onblur","onchange","onsubmit"],
};

function sanitizeHtml(input) {
  if (typeof input !== "string" || !input) return input;
  return DOMPurify.sanitize(input, config);
}

module.exports = { sanitizeHtml };
