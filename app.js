// --- DOM Elements ---
const apiKeyInput = document.getElementById('api-key');
const saveKeyBtn = document.getElementById('save-key-btn');
const errorInput = document.getElementById('error-input');
const codeInput = document.getElementById('code-input');
const debugBtn = document.getElementById('debug-btn');
const spinner = document.getElementById('spinner');
const emptyState = document.getElementById('empty-state');
const resultsContainer = document.getElementById('results-container');
const rootCauseText = document.getElementById('root-cause-text');
const fixedCodeText = document.getElementById('fixed-code-text');
const explanationText = document.getElementById('explanation-text');
const copySolutionBtn = document.getElementById('copy-solution-btn');

// Default provider: OpenAI. (You can also change endpoint to Groq, OpenRouter, etc.)
const API_URL = "https://api.openai.com/v1/chat/completions";

// --- API Key Management ---
window.addEventListener('DOMContentLoaded', () => {
  const savedKey = localStorage.getItem('debug_ai_key');
  if (savedKey) {
    apiKeyInput.value = savedKey;
  }
});

saveKeyBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  if (key) {
    localStorage.setItem('debug_ai_key', key);
    alert('API Key saved to your local browser storage.');
  } else {
    localStorage.removeItem('debug_ai_key');
    alert('API Key cleared.');
  }
});

// --- Debug Action ---
debugBtn.addEventListener('click', async () => {
  const apiKey = apiKeyInput.value.trim();
  const errorMsg = errorInput.value.trim();
  const code = codeInput.value.trim();

  // Basic Validation
  if (!apiKey) {
    alert('Please enter your API Key in the top right header.');
    apiKeyInput.focus();
    return;
  }

  if (!errorMsg && !code) {
    alert('Please provide at least an error message or the problematic code.');
    return;
  }

  // Set Loading State
  setLoading(true);

  try {
    const analysis = await callAI(apiKey, errorMsg, code);
    renderResults(analysis);
  } catch (err) {
    alert(`Investigation failed: ${err.message}`);
  } finally {
    setLoading(false);
  }
});

// --- API Call Function ---
async function callAI(apiKey, errorMsg, code) {
  const systemPrompt = `You are an expert root-cause software debugger.
Your job is to diagnose the error and provide a definitive fix.
You MUST reply with ONLY a valid JSON object strictly matching this schema:
{
  "rootCause": "Clear explanation of what caused the failure.",
  "fixedCode": "The corrected, full code snippet.",
  "explanation": "Why this change fixes the problem and how to avoid it in the future."
}
Do not wrap your output in markdown backticks or formatting outside the JSON object. Output raw JSON only.`;

  const userContent = `ERROR:\n${errorMsg || "None provided"}\n\nCODE:\n${code || "None provided"}`;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4o-mini", // Cost-efficient and fast
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent }
      ],
      temperature: 0.1 // Low temperature for deterministic output
    })
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.error?.message || `HTTP ${response.status}: ${response.statusText}`);
  }

  const data = await response.json();
  const rawText = data.choices[0].message.content.trim();

  // Clean and parse JSON response
  try {
    return JSON.parse(rawText);
  } catch {
    // Fallback if LLM wraps in markdown ```json ... ```
    const cleaned = rawText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
    return JSON.parse(cleaned);
  }
}

// --- UI Rendering ---
function renderResults(analysis) {
  emptyState.classList.add('hidden');
  resultsContainer.classList.remove('hidden');
  copySolutionBtn.classList.remove('hidden');

  rootCauseText.textContent = analysis.rootCause;
  fixedCodeText.textContent = analysis.fixedCode;
  explanationText.textContent = analysis.explanation;
}

function setLoading(isLoading) {
  if (isLoading) {
    spinner.classList.remove('hidden');
    debugBtn.disabled = true;
    debugBtn.querySelector('.btn-text').textContent = 'Analyzing...';
  } else {
    spinner.classList.add('hidden');
    debugBtn.disabled = false;
    debugBtn.querySelector('.btn-text').textContent = 'Investigate & Fix';
  }
}

// --- Copy to Clipboard ---
copySolutionBtn.addEventListener('click', () => {
  const code = fixedCodeText.textContent;
  navigator.clipboard.writeText(code).then(() => {
    copySolutionBtn.textContent = 'Copied!';
    setTimeout(() => {
      copySolutionBtn.textContent = 'Copy Fix';
    }, 2000);
  });
});