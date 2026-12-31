import { config } from './config.js';
import { openConfiguredDb } from './db/environment.js';
import { createApp } from './app.js';
import { makeLlmParser } from './services/llmParser.js';

const db = openConfiguredDb();
// A-28: bật LLM cho FR-07 khi có LABMATE_LLM_URL. Lỗi LLM chỉ ghi một dòng, không ghi câu người dùng.
const llmParse = config.llm.url ? makeLlmParser(config.llm) : null;
const onLlmError = (e) => console.warn(`FR-07: LLM lỗi, dùng regex (${e.name}: ${e.message})`);
createApp(db, { llmParse, onLlmError }).listen(config.port, '127.0.0.1', () => {
  console.log(`LabMate API: http://127.0.0.1:${config.port}/api/health`);
  console.log(llmParse ? `FR-07: LLM ${config.llm.model} tại ${config.llm.url}` : 'FR-07: regex (chưa đặt LABMATE_LLM_URL)');
});
