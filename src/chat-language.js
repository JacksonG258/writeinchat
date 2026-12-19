// Only the calling model sees the transcript. Pass a language code, never message text.
const languageHint = {
  type: 'string', enum: ['en','zh'],
  description: 'Use zh if the FIRST user message of this conversation was in Chinese, otherwise en (including unknown). Ignore later language changes, quoted text, exercises and device locale. If the user explicitly asked to switch the writeinchat UI, carry that choice forward.'
};
const languageTools = new Set();
for (const tool of tools) {
  if (!tool._meta?.ui?.resourceUri && tool.name !== 'prepare_three_cards') continue;
  languageTools.add(tool.name);
  tool.inputSchema = {...tool.inputSchema, properties:{
    ...tool.inputSchema.properties, first_message_language: languageHint,
  }};
  tool.description += ' Pass first_message_language from the first user turn. For an explicit UI language change call set_writing_language first.';
  tool.annotations = {...tool.annotations,readOnlyHint:false};
}

const languageUri = 'ui://widget/writeinchat-language-v1.html';
const languageLegacy = 'ui://widget/writeinchat-language-v1-legacy.html';
for (const uri of [languageUri,languageLegacy]) {
  resources.push({...boardResource,uri,_meta:boardMetadata,
    mimeType:uri === languageUri ? boardResource.mimeType : 'text/html+skybridge'});
}
tools.push({
  name:'set_writing_language', title:'切换手写界面语言',
  description:'Only when the user explicitly requests switching the writeinchat interface to Chinese or English in this conversation. Never infer a switch from a later message, exercise or answer language. No new board is needed.',
  inputSchema:objectSchema({language:{type:'string',enum:['zh','en']}}),
  annotations:{...appAction,idempotentHint:true},
  _meta:{ui:{resourceUri:languageUri},'openai/outputTemplate':languageLegacy},
});

async function languageScope(owner, meta) {
  const thread = await hostConversation(meta);
  return owner && thread ? sha256(JSON.stringify(['writeinchat-language',owner,thread])) : null;
}

async function chatLanguage(db,scope,language,change) {
  if (!['zh','en'].includes(language)) throw new RpcError(-32602,'Invalid UI language');
  // Never fall back to the account's latest chat when thread metadata is missing.
  if (!scope) return {language,revision:1};
  const read = () => sql(db,'SELECT language,revision FROM chat_language WHERE scope=?',scope).first();
  if (!change) {
    const existing = await read();
    if (existing) return {scope,...existing};
  }
  // First writer wins, even if several question cards open concurrently.
  const conflict = change
    ? 'DO UPDATE SET language=excluded.language, revision=chat_language.revision+1 WHERE language<>excluded.language'
    : 'DO NOTHING';
  await sql(db,`INSERT INTO chat_language(scope,language,revision) VALUES (?,?,?)
    ON CONFLICT(scope) ${conflict}`,scope,language,change?2:1).run();
  return {scope,...await read()};
}
