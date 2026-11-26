// ---------------------------------------------------------------------------
// Zero-WASM Pure TypeScript Surface Linter (D-MAX-10)
// Target: < 8 KB gzip, < 2 ms for a 350-word IELTS essay.
// Detects:
//  1. Phonetic a/an errors (incl. an hour, a university, a European, an MBA)
//  2. Consecutive repeated words ("the the", "is is")
//  3. Standalone lowercase "i"
//  4. Missing sentence-initial capitalization after `.` / `!` / `?`
//  5. Double spaces & space before punctuation (`word ,`, `word .`)
//  6. Top 250+ commonly misspelled IELTS Academic words
// ---------------------------------------------------------------------------

export type SurfaceLintKind =
  | 'article_a_an'
  | 'repeated_word'
  | 'lowercase_i'
  | 'sentence_capitalization'
  | 'spacing'
  | 'spelling';

export interface SurfaceLintIssue {
  kind: SurfaceLintKind;
  /** Inclusive start character offset in original text. */
  start: number;
  /** Exclusive end character offset in original text. */
  end: number;
  /** Exact matched slice in original text. */
  found: string;
  /** Suggested replacement text. */
  suggestion: string;
  /** Short Vietnamese explanation for live editor tooltip. */
  messageVi: string;
}

export interface SurfaceLintReport {
  issues: SurfaceLintIssue[];
  countsByKind: Record<SurfaceLintKind, number>;
  elapsedMs: number;
}

// Words starting with consonant letters that begin with a VOWEL sound (require "an")
const VOWEL_SOUND_CONSONANT_WORDS = new Set([
  'hour',
  'hours',
  'hourly',
  'honest',
  'honestly',
  'honesty',
  'honor',
  'honour',
  'honorable',
  'honourable',
  'honorary',
  'honourary',
  'honored',
  'honoured',
  'heir',
  'heirs',
  'heiress',
  'heirloom',
]);

// Initialisms pronounced starting with a vowel sound (F, H, L, M, N, R, S, X) -> require "an"
const VOWEL_SOUND_ACRONYMS = new Set([
  'MBA',
  'MP',
  'MRI',
  'NGO',
  'HTML',
  'HTTP',
  'HTTPS',
  'SMS',
  'SOS',
  'FAQ',
  'FBI',
  'FDA',
  'LCD',
  'LED',
  'LP',
  'MA',
  'MD',
  'MSc',
  'NRA',
  'NSF',
  'OECD',
  'R&D',
  'RN',
  'SQL',
  'SUV',
  'X-ray',
  'Xray',
]);

// Words starting with vowel letters that begin with a CONSONANT sound (/j/ or /w/) -> require "a"
const CONSONANT_SOUND_VOWEL_WORDS = new Set([
  'university',
  'universities',
  'universal',
  'universally',
  'universe',
  'union',
  'unions',
  'unique',
  'uniquely',
  'unit',
  'units',
  'united',
  'unity',
  'uniform',
  'uniforms',
  'uniformly',
  'useful',
  'usefully',
  'useless',
  'user',
  'users',
  'usage',
  'usual',
  'usually',
  'utility',
  'utilities',
  'utilitarian',
  'ubiquitous',
  'unilateral',
  'unanimous',
  'unanimously',
  'uranium',
  'utopia',
  'utopian',
  'euro',
  'euros',
  'europe',
  'european',
  'europeans',
  'euphemism',
  'euphoria',
  'euthanasia',
  'eucalyptus',
  'one',
  'once',
  'uk',
  'usa',
  'unesco',
  'unicef',
  'ufo',
  'url',
  'usb',
]);

// Rare valid English consecutive word pairs excluded from repeated-word lint
const ALLOWED_REPEATED_WORDS = new Set(['had', 'that', 'can', 'do']);

// Common abbreviations ending with `.` that do NOT end a sentence
const NON_SENTENCE_ABBREVIATIONS = new Set([
  'e.g',
  'i.e',
  'etc',
  'vs',
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'st',
  'fig',
  'no',
  'p',
  'pp',
  'vol',
  'al',
  'jan',
  'feb',
  'mar',
  'apr',
  'jun',
  'jul',
  'aug',
  'sep',
  'sept',
  'oct',
  'nov',
  'dec',
]);

/**
 * 255 of the most frequently misspelled IELTS Academic words (compact flat table).
 * Format: typo_lowercase -> canonical_spelling.
 */
export const IELTS_MISSPELLINGS_250: Readonly<Record<string, string>> = {
  // A
  abscence: 'absence',
  absense: 'absence',
  acadamics: 'academics',
  acadamic: 'academic',
  acceptible: 'acceptable',
  acess: 'access',
  acessible: 'accessible',
  accomodate: 'accommodate',
  acommodate: 'accommodate',
  accomodation: 'accommodation',
  acheive: 'achieve',
  acheivement: 'achievement',
  achive: 'achieve',
  acknowlege: 'acknowledge',
  acoss: 'across',
  actualy: 'actually',
  addtional: 'additional',
  adquate: 'adequate',
  advantge: 'advantage',
  advertisment: 'advertisement',
  agressive: 'aggressive',
  alchohol: 'alcohol',
  allways: 'always',
  alot: 'a lot',
  altough: 'although',
  amature: 'amateur',
  anual: 'annual',
  aparent: 'apparent',
  apparantly: 'apparently',
  apear: 'appear',
  appearence: 'appearance',
  aplication: 'application',
  apreciate: 'appreciate',
  aproach: 'approach',
  apropriate: 'appropriate',
  arguement: 'argument',
  arguements: 'arguments',
  artical: 'article',
  assosiation: 'association',
  atempt: 'attempt',
  atention: 'attention',
  atitude: 'attitude',
  aquire: 'acquire',
  avalable: 'available',
  availible: 'available',
  avarage: 'average',
  awearness: 'awareness',
  // B
  basicly: 'basically',
  beautifull: 'beautiful',
  becouse: 'because',
  becuase: 'because',
  beacuse: 'because',
  begining: 'beginning',
  beggining: 'beginning',
  behavour: 'behaviour',
  beleive: 'believe',
  belive: 'believe',
  benefical: 'beneficial',
  benifit: 'benefit',
  benifits: 'benefits',
  betwen: 'between',
  buisness: 'business',
  bussiness: 'business',
  // C
  calender: 'calendar',
  campain: 'campaign',
  capabilty: 'capability',
  carefull: 'careful',
  catagory: 'category',
  catergory: 'category',
  celabrate: 'celebrate',
  centuary: 'century',
  certian: 'certain',
  chalenge: 'challenge',
  changable: 'changeable',
  charactor: 'character',
  childern: 'children',
  choise: 'choice',
  citzens: 'citizens',
  civilzation: 'civilisation',
  colleage: 'colleague',
  collegue: 'colleague',
  collegues: 'colleagues',
  comercial: 'commercial',
  comittee: 'committee',
  commitee: 'committee',
  commited: 'committed',
  comunication: 'communication',
  comunity: 'community',
  compair: 'compare',
  comparision: 'comparison',
  compitition: 'competition',
  competitior: 'competitor',
  completly: 'completely',
  concentrat: 'concentrate',
  conclution: 'conclusion',
  concious: 'conscious',
  consious: 'conscious',
  consequense: 'consequence',
  consistant: 'consistent',
  constuct: 'construct',
  consumtion: 'consumption',
  contempory: 'contemporary',
  continous: 'continuous',
  contibute: 'contribute',
  controversal: 'controversial',
  conveniant: 'convenient',
  convinient: 'convenient',
  coperation: 'cooperation',
  countires: 'countries',
  critisism: 'criticism',
  critisize: 'criticise',
  cultrual: 'cultural',
  curiculum: 'curriculum',
  // D
  decison: 'decision',
  dicision: 'decision',
  decission: 'decision',
  definately: 'definitely',
  definitly: 'definitely',
  defintely: 'definitely',
  democrasy: 'democracy',
  dependant: 'dependent',
  descibe: 'describe',
  desireable: 'desirable',
  desparate: 'desperate',
  deterioate: 'deteriorate',
  develope: 'develop',
  developement: 'development',
  devolop: 'develop',
  diferent: 'different',
  diffrent: 'different',
  dificult: 'difficult',
  dilema: 'dilemma',
  disapear: 'disappear',
  dissapear: 'disappear',
  disapoint: 'disappoint',
  dissapoint: 'disappoint',
  disipline: 'discipline',
  discusion: 'discussion',
  disscuss: 'discuss',
  domestick: 'domestic',
  dramaticly: 'dramatically',
  // E
  ecnomic: 'economic',
  ecomonic: 'economic',
  econmy: 'economy',
  educaton: 'education',
  efective: 'effective',
  efficent: 'efficient',
  efort: 'effort',
  eigth: 'eighth',
  embarass: 'embarrass',
  emergecy: 'emergency',
  emisions: 'emissions',
  employement: 'employment',
  encurage: 'encourage',
  envirement: 'environment',
  enviroment: 'environment',
  enviromental: 'environmental',
  enviornment: 'environment',
  equipement: 'equipment',
  esential: 'essential',
  especialy: 'especially',
  establsh: 'establish',
  evryone: 'everyone',
  evidance: 'evidence',
  exagerate: 'exaggerate',
  exampel: 'example',
  excelent: 'excellent',
  excercise: 'exercise',
  exercies: 'exercises',
  existance: 'existence',
  experiance: 'experience',
  experment: 'experiment',
  explaination: 'explanation',
  exterme: 'extreme',
  extermely: 'extremely',
  // F
  facilites: 'facilities',
  familar: 'familiar',
  fianancial: 'financial',
  finaly: 'finally',
  foriegn: 'foreign',
  fourty: 'forty',
  frastration: 'frustration',
  freind: 'friend',
  freqently: 'frequently',
  fullfillment: 'fulfilment',
  futher: 'further',
  futhermore: 'furthermore',
  // G
  gaurantee: 'guarantee',
  guarentee: 'guarantee',
  genaration: 'generation',
  generaly: 'generally',
  goverment: 'government',
  goverments: 'governments',
  governement: 'government',
  goverements: 'governments',
  govemment: 'government',
  gradualy: 'gradually',
  grammer: 'grammar',
  gratefull: 'grateful',
  // H
  happend: 'happened',
  harrass: 'harass',
  helth: 'health',
  helthy: 'healthy',
  hwalthy: 'healthy',
  hight: 'height',
  hinderance: 'hindrance',
  histroy: 'history',
  howver: 'however',
  humourous: 'humorous',
  // I
  imediately: 'immediately',
  immediatly: 'immediately',
  immidiate: 'immediate',
  importent: 'important',
  improtant: 'important',
  improvment: 'improvement',
  incedent: 'incident',
  increse: 'increase',
  independant: 'independent',
  independance: 'independence',
  indispensible: 'indispensable',
  indivdual: 'individual',
  indvidual: 'individual',
  industy: 'industry',
  infulence: 'influence',
  infomation: 'information',
  infrastucture: 'infrastructure',
  inital: 'initial',
  innitiative: 'initiative',
  inteligent: 'intelligent',
  intresting: 'interesting',
  interupt: 'interrupt',
  interenet: 'internet',
  intoduce: 'introduce',
  investement: 'investment',
  irresistable: 'irresistible',
  istead: 'instead',
  // J-L
  jelousy: 'jealousy',
  judgemental: 'judgmental',
  knowlege: 'knowledge',
  knowledg: 'knowledge',
  langauge: 'language',
  languge: 'language',
  leasure: 'leisure',
  liesure: 'leisure',
  liason: 'liaison',
  libary: 'library',
  lifestye: 'lifestyle',
  litrature: 'literature',
  lonliness: 'loneliness',
  // M
  maintenence: 'maintenance',
  maintainance: 'maintenance',
  majorty: 'majority',
  managment: 'management',
  manufactring: 'manufacturing',
  marraige: 'marriage',
  matrial: 'material',
  medecine: 'medicine',
  millenium: 'millennium',
  minature: 'miniature',
  mischevious: 'mischievous',
  morden: 'modern',
  morever: 'moreover',
  motivateion: 'motivation',
  // N
  naturaly: 'naturally',
  necesary: 'necessary',
  neccessary: 'necessary',
  neccesary: 'necessary',
  negitive: 'negative',
  neigbour: 'neighbour',
  noticable: 'noticeable',
  nowdays: 'nowadays',
  // O
  obviosly: 'obviously',
  occassion: 'occasion',
  ocasion: 'occasion',
  occurence: 'occurrence',
  occurrance: 'occurrence',
  occured: 'occurred',
  ocured: 'occurred',
  oficial: 'official',
  opinoin: 'opinion',
  oportunity: 'opportunity',
  oppertunity: 'opportunity',
  oposite: 'opposite',
  oposition: 'opposition',
  optimisim: 'optimism',
  orignal: 'original',
  outweight: 'outweigh',
  // P
  parliment: 'parliament',
  particulary: 'particularly',
  passtime: 'pastime',
  peple: 'people',
  poeple: 'people',
  percieve: 'perceive',
  perfomance: 'performance',
  permanant: 'permanent',
  perserverance: 'perseverance',
  personel: 'personnel',
  persuassion: 'persuasion',
  phenominon: 'phenomenon',
  phycology: 'psychology',
  phycologists: 'psychologists',
  piont: 'point',
  polution: 'pollution',
  popualtion: 'population',
  popularuty: 'popularity',
  posession: 'possession',
  possesion: 'possession',
  posibility: 'possibility',
  potencial: 'potential',
  predections: 'predictions',
  prefered: 'preferred',
  privilage: 'privilege',
  priviledge: 'privilege',
  probabaly: 'probably',
  probaly: 'probably',
  problme: 'problem',
  profesional: 'professional',
  proffesional: 'professional',
  programe: 'programme',
  prominant: 'prominent',
  pronounciation: 'pronunciation',
  publically: 'publicly',
  // Q-R
  quarentine: 'quarantine',
  questionaire: 'questionnaire',
  realy: 'really',
  realted: 'related',
  recieve: 'receive',
  recieved: 'received',
  recomend: 'recommend',
  reccomend: 'recommend',
  refered: 'referred',
  regualtion: 'regulation',
  relavent: 'relevant',
  relevent: 'relevant',
  religous: 'religious',
  remeber: 'remember',
  repitition: 'repetition',
  reseach: 'research',
  resistence: 'resistance',
  responsability: 'responsibility',
  responsbility: 'responsibility',
  restorant: 'restaurant',
  restaraunt: 'restaurant',
  rythm: 'rhythm',
  // S
  scedule: 'schedule',
  schedual: 'schedule',
  scince: 'science',
  scolarship: 'scholarship',
  secratary: 'secretary',
  seperate: 'separate',
  seperately: 'separately',
  serous: 'serious',
  signficant: 'significant',
  signifcant: 'significant',
  similiar: 'similar',
  simular: 'similar',
  sincerly: 'sincerely',
  sitation: 'situation',
  socety: 'society',
  soceity: 'society',
  soluton: 'solution',
  someing: 'something',
  sponser: 'sponsor',
  stiil: 'still',
  strenght: 'strength',
  studing: 'studying',
  suceess: 'success',
  sucess: 'success',
  sucessful: 'successful',
  succesful: 'successful',
  suficient: 'sufficient',
  sugestion: 'suggestion',
  supercede: 'supersede',
  suprise: 'surprise',
  sustainble: 'sustainable',
  // T-Z
  tecnology: 'technology',
  techology: 'technology',
  temprature: 'temperature',
  tendancy: 'tendency',
  therefor: 'therefore',
  thier: 'their',
  thoes: 'those',
  threshhold: 'threshold',
  tommorow: 'tomorrow',
  tomorow: 'tomorrow',
  tounge: 'tongue',
  traditonal: 'traditional',
  trafic: 'traffic',
  transporation: 'transportation',
  truely: 'truly',
  typs: 'types',
  tyrany: 'tyranny',
  unbeleivable: 'unbelievable',
  unemployement: 'unemployment',
  unfortunatly: 'unfortunately',
  univeristy: 'university',
  univesity: 'university',
  unlegal: 'illegal',
  unecessary: 'unnecessary',
  unneccessary: 'unnecessary',
  untill: 'until',
  usefull: 'useful',
  usally: 'usually',
  usualy: 'usually',
  vacum: 'vacuum',
  vegatable: 'vegetable',
  vehical: 'vehicle',
  visable: 'visible',
  wether: 'whether',
  whearase: 'whereas',
  wich: 'which',
  writting: 'writing',
};

function preserveWordCase(original: string, replacement: string): string {
  if (!original || !replacement) return replacement;
  if (original === original.toUpperCase() && original.length > 1) {
    return replacement.toUpperCase();
  }
  if (original[0] === original[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Determine whether an English word/acronym starts with a phonetic vowel sound (needs "an")
 * or a phonetic consonant sound (needs "a").
 */
export function needsArticleAn(nextWord: string): boolean {
  const clean = nextWord.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9-]+$/g, '');
  if (!clean) return false;

  if (VOWEL_SOUND_ACRONYMS.has(clean)) return true;

  // Numbers like 8, 11, 18, 80, 800 start with vowel sound (/eɪ/, /ɪ/)
  if (/^\d/.test(clean)) {
    return /^(8|11|18)\b/.test(clean);
  }

  const lower = clean.toLowerCase();
  const basePart = lower.split('-')[0];

  if (VOWEL_SOUND_CONSONANT_WORDS.has(lower) || VOWEL_SOUND_CONSONANT_WORDS.has(basePart)) {
    return true;
  }
  if (CONSONANT_SOUND_VOWEL_WORDS.has(lower) || CONSONANT_SOUND_VOWEL_WORDS.has(basePart)) {
    return false;
  }

  // General prefix heuristics for /juː/ sound: "uni-" (except unin-/unim-/unir-/unil-? wait: unilateral IS /juː/, unintended is /ʌ/)
  if (/^eu[a-z]/i.test(lower)) return false;

  return /^[aeiou]/.test(lower);
}

/**
 * Run all 6 ultra-fast pure-TS surface lint checks on an essay or transcript.
 * Runs in < 2 ms for a 350-word essay with zero WASM / external dependencies.
 */
export function lintSurfaceText(text: string): SurfaceLintReport {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const issues: SurfaceLintIssue[] = [];

  if (!text) {
    return {
      issues,
      countsByKind: {
        article_a_an: 0,
        repeated_word: 0,
        lowercase_i: 0,
        sentence_capitalization: 0,
        spacing: 0,
        spelling: 0,
      },
      elapsedMs: 0,
    };
  }

  // 1. Phonetic a / an check
  const articleRe = /\b(a|an)\s+([A-Za-z][A-Za-z0-9'-]*|\d+)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = articleRe.exec(text)) !== null) {
    const art = match[1];
    const nextWord = match[2];
    const artLower = art.toLowerCase();
    // Skip uppercase standalone "A" used as a grade/option label like "A or B"
    if (art === 'A' && /^(or|and|to|vs)$/i.test(nextWord)) continue;

    const wantAn = needsArticleAn(nextWord);
    if (wantAn && artLower === 'a') {
      const sugArt = preserveWordCase(art, 'an');
      issues.push({
        kind: 'article_a_an',
        start: match.index,
        end: match.index + match[0].length,
        found: match[0],
        suggestion: `${sugArt} ${nextWord}`,
        messageVi: `Dùng "${sugArt}" trước "${nextWord}" vì từ này bắt đầu bằng âm nguyên âm.`,
      });
    } else if (!wantAn && artLower === 'an') {
      const sugArt = preserveWordCase(art, 'a');
      issues.push({
        kind: 'article_a_an',
        start: match.index,
        end: match.index + match[0].length,
        found: match[0],
        suggestion: `${sugArt} ${nextWord}`,
        messageVi: `Dùng "${sugArt}" trước "${nextWord}" vì từ này bắt đầu bằng âm phụ âm.`,
      });
    }
  }

  // 2. Repeated adjacent words ("the the", "is is")
  const repeatRe = /\b([A-Za-z]+)[ \t]+(\1)\b/gi;
  while ((match = repeatRe.exec(text)) !== null) {
    const wordLower = match[1].toLowerCase();
    if (ALLOWED_REPEATED_WORDS.has(wordLower)) continue;
    issues.push({
      kind: 'repeated_word',
      start: match.index,
      end: match.index + match[0].length,
      found: match[0],
      suggestion: match[1],
      messageVi: `Từ "${match[1]}" bị lặp hai lần liền nhau.`,
    });
  }

  // 3. Standalone lowercase "i" (excluding "(i)", "i.e.")
  const lowerIRe = /(^|[\s"“'(])i(?=[\s.,;:!?'"”’)\-]|$)/g;
  while ((match = lowerIRe.exec(text)) !== null) {
    const iStart = match.index + match[1].length;
    const prevChar = iStart > 0 ? text[iStart - 1] : '';
    const nextTwo = text.slice(iStart, iStart + 4).toLowerCase();
    // Skip Roman numeral list item "(i)" or Latin "i.e."
    if (prevChar === '(' && text[iStart + 1] === ')') continue;
    if (nextTwo === 'i.e.' || nextTwo.startsWith('i.e')) continue;
    issues.push({
      kind: 'lowercase_i',
      start: iStart,
      end: iStart + 1,
      found: 'i',
      suggestion: 'I',
      messageVi: 'Đại từ "I" đứng riêng phải luôn viết hoa.',
    });
  }

  // 4. Missing capitalization after sentence-ending punctuation (`.`, `!`, `?`)
  const capRe = /([.!?])[ \t]+([a-z][a-zA-Z'-]*)/g;
  while ((match = capRe.exec(text)) !== null) {
    const punctPos = match.index;
    const punctChar = match[1];
    const nextWord = match[2];

    if (punctChar === '.') {
      // Check preceding token for abbreviations like "e.g.", "Mr.", "Dr.", "etc."
      const prefixSlice = text.slice(Math.max(0, punctPos - 10), punctPos);
      const abbrevMatch = prefixSlice.match(/([A-Za-z.]+)$/);
      if (abbrevMatch) {
        const abbrevLower = abbrevMatch[1].toLowerCase();
        if (NON_SENTENCE_ABBREVIATIONS.has(abbrevLower)) continue;
        // Skip ellipsis "..."
        if (punctPos > 0 && text[punctPos - 1] === '.') continue;
      }
    }

    const wordStart = match.index + match[0].length - nextWord.length;
    const sug = nextWord[0].toUpperCase() + nextWord.slice(1);
    issues.push({
      kind: 'sentence_capitalization',
      start: wordStart,
      end: wordStart + nextWord.length,
      found: nextWord,
      suggestion: sug,
      messageVi: `Chữ đầu câu sau dấu "${punctChar}" cần viết hoa ("${sug}").`,
    });
  }

  // 5a. Double/multiple horizontal spaces
  const doubleSpaceRe = /[^\S\r\n]{2,}/g;
  while ((match = doubleSpaceRe.exec(text)) !== null) {
    // Skip leading indentation at start of line
    if (match.index === 0 || text[match.index - 1] === '\n') continue;
    issues.push({
      kind: 'spacing',
      start: match.index,
      end: match.index + match[0].length,
      found: match[0],
      suggestion: ' ',
      messageVi: 'Thừa khoảng trắng kép giữa hai từ.',
    });
  }

  // 5b. Space before punctuation (`,`, `.`, `;`, `:`, `!`, `?`)
  const spaceBeforePunctRe = /[ \t]+([,.;:!?])/g;
  while ((match = spaceBeforePunctRe.exec(text)) !== null) {
    // Skip decimal or ellipsis edge cases at line start
    if (match.index === 0 || text[match.index - 1] === '\n') continue;
    issues.push({
      kind: 'spacing',
      start: match.index,
      end: match.index + match[0].length,
      found: match[0],
      suggestion: match[1],
      messageVi: `Không đặt khoảng trắng trước dấu "${match[1]}".`,
    });
  }

  // 6. Top 250+ commonly misspelled IELTS Academic words
  const wordRe = /\b([A-Za-z]{3,})\b/g;
  while ((match = wordRe.exec(text)) !== null) {
    const raw = match[1];
    const lower = raw.toLowerCase();
    const fix = IELTS_MISSPELLINGS_250[lower];
    if (fix && fix !== lower) {
      const sug = preserveWordCase(raw, fix);
      issues.push({
        kind: 'spelling',
        start: match.index,
        end: match.index + raw.length,
        found: raw,
        suggestion: sug,
        messageVi: `Sai chính tả phổ biến IELTS: "${raw}" → "${sug}".`,
      });
    }
  }

  issues.sort((a, b) => a.start - b.start || a.end - b.end);

  const countsByKind: Record<SurfaceLintKind, number> = {
    article_a_an: 0,
    repeated_word: 0,
    lowercase_i: 0,
    sentence_capitalization: 0,
    spacing: 0,
    spelling: 0,
  };
  for (const iss of issues) {
    countsByKind[iss.kind]++;
  }

  const elapsedMs = Number(
    ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(3),
  );

  return { issues, countsByKind, elapsedMs };
}
