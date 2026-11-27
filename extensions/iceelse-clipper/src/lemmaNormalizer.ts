/**
 * Lightweight English inflection & irregular lemma normalizer (~175 irregular IELTS forms).
 * Grouped "base:form1,form2" encoding keeps bundle footprint tiny.
 */
const GROUPED_IRREGULARS =
  'be:am,is,are,was,were,been,being have:has,had do:does,did,done go:went,gone see:saw,seen ' +
  'take:took,taken give:gave,given make:made come:came know:knew,known get:got,gotten find:found ' +
  'think:thought tell:told become:became show:shown leave:left feel:felt bring:brought ' +
  'begin:began,begun keep:kept hold:held write:wrote,written stand:stood hear:heard mean:meant ' +
  'meet:met run:ran pay:paid sit:sat speak:spoke,spoken lie:lay,lain lead:led grow:grew,grown ' +
  'lose:lost fall:fell,fallen send:sent build:built understand:understood draw:drew,drawn ' +
  'break:broke,broken spend:spent rise:rose,risen drive:drove,driven buy:bought wear:wore,worn ' +
  'choose:chose,chosen fight:fought throw:thrown,threw catch:caught deal:dealt win:won ' +
  'teach:taught sell:sold fly:flew,flown sleep:slept hang:hung strike:struck,stricken seek:sought ' +
  'arise:arose,arisen bear:bore,borne,born beat:beaten bind:bound bite:bit,bitten blow:blew,blown ' +
  'breed:bred cling:clung creep:crept dig:dug eat:ate,eaten feed:fed flee:fled forbid:forbade,forbidden ' +
  'forgive:forgave,forgiven forget:forgot,forgotten freeze:froze,frozen hide:hid,hidden kneel:knelt ' +
  'lay:laid leap:leapt lend:lent light:lit mistake:mistook,mistaken overcome:overcame ' +
  'overtake:overtook,overtaken prove:proven ride:rode,ridden ring:rang,rung shake:shook,shaken ' +
  'shine:shone shoot:shot shrink:shrank,shrunk sing:sang,sung sink:sank,sunk slide:slid sow:sown ' +
  'spin:spun steal:stole,stolen stick:stuck sting:stung strive:strove,striven swear:swore,sworn ' +
  'sweep:swept swim:swam,swum swing:swung tear:tore,torn undergo:underwent,undergone ' +
  'undertake:undertook,undertaken wake:woke,woken weave:wove,woven weep:wept ' +
  'withdraw:withdrew,withdrawn withstand:withstood wring:wrung bend:bent burn:burnt dream:dreamt ' +
  'dwell:dwelt foresee:foresaw,foreseen foretell:foretold learn:learnt mislead:misled ' +
  'outgrow:outgrew,outgrown rebuild:rebuilt repay:repaid rewrite:rewrote,rewritten smell:smelt ' +
  'spell:spelt spill:spilt spoil:spoilt uphold:upheld wind:wound ' +
  'good:better,best bad:worse,worst far:further,furthest,farther,farthest little:less,least old:elder,eldest ' +
  'child:children man:men woman:women person:people criterion:criteria phenomenon:phenomena ' +
  'analysis:analyses crisis:crises hypothesis:hypotheses thesis:theses index:indices ' +
  'appendix:appendices datum:data medium:media stimulus:stimuli focus:foci nucleus:nuclei ' +
  'radius:radii fungus:fungi alumnus:alumni,alumnae life:lives knife:knives wife:wives ' +
  'leaf:leaves shelf:shelves wolf:wolves half:halves thief:thieves loaf:loaves ' +
  'mouse:mice tooth:teeth foot:feet goose:geese ox:oxen';

const irregularMap: Record<string, string> = {};
for (const group of GROUPED_IRREGULARS.split(' ')) {
  const sep = group.indexOf(':');
  if (sep <= 0) continue;
  const base = group.slice(0, sep);
  for (const form of group.slice(sep + 1).split(',')) {
    if (form) irregularMap[form] = base;
  }
}

export const IRREGULAR_LEMMAS: Readonly<Record<string, string>> = irregularMap;

const DBL_CONS = /([bcdfghjklmnpqrstvwxz])\1$/;
const SILENT_E = /(?:at|ic|is|iz|uc|iv|ov|ak|os|us|ed|id|od|ud|ag|ig|og|ug|am|im|om|um|an|in|on|un|ap|ip|op|up|ar|ir|or|ur|av|ev|az|ez|oz|nc|rc|dg|rg|ng|lv|rv|sv|[tdbpgkfscz]l|[tdbpgkfc]r)$/;

function push(list: string[], s: string): void {
  if (s.length >= 2 && !list.includes(s)) list.push(s);
}

export function normalizeLemmaCandidates(rawWord: string): string[] {
  const w = rawWord.trim().toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '').replace(/'s$/, '');
  if (w.length < 2) return w ? [w] : [];

  const out: string[] = [w];
  const irr = irregularMap[w];
  if (irr) push(out, irr);

  if (w.length > 4 && w.endsWith('ies')) push(out, `${w.slice(0, -3)}y`);
  if (w.length > 4 && w.endsWith('ves')) {
    push(out, `${w.slice(0, -3)}f`);
    push(out, `${w.slice(0, -3)}fe`);
  }
  if (w.length > 3 && w.endsWith('es')) {
    if (/(?:sh|ch|x|z|ss|o)es$/.test(w)) push(out, w.slice(0, -2));
    push(out, w.slice(0, -1));
    push(out, w.slice(0, -2));
  } else if (w.length > 3 && w.endsWith('s') && !/(?:ss|us|is)$/.test(w)) {
    push(out, w.slice(0, -1));
  }

  if (w.length > 4 && w.endsWith('ied')) {
    push(out, `${w.slice(0, -3)}y`);
  } else if (w.length > 4 && w.endsWith('ed')) {
    const stem = w.slice(0, -2);
    if (DBL_CONS.test(stem) && stem.length >= 3) push(out, stem.slice(0, -1));
    if (SILENT_E.test(stem)) {
      push(out, w.slice(0, -1));
      push(out, stem);
    } else {
      push(out, stem);
      push(out, w.slice(0, -1));
    }
  }

  if (w.length > 4 && w.endsWith('ying')) {
    push(out, `${w.slice(0, -4)}ie`);
    push(out, w.slice(0, -3));
  } else if (w.length > 5 && w.endsWith('ing')) {
    const stem = w.slice(0, -3);
    if (DBL_CONS.test(stem) && stem.length >= 3) push(out, stem.slice(0, -1));
    if (SILENT_E.test(stem)) {
      push(out, `${stem}e`);
      push(out, stem);
    } else {
      push(out, stem);
      push(out, `${stem}e`);
    }
  }

  if (w.length > 4 && w.endsWith('ier')) push(out, `${w.slice(0, -3)}y`);
  else if (w.length > 5 && w.endsWith('iest')) push(out, `${w.slice(0, -4)}y`);
  else if (w.length > 4 && (w.endsWith('er') || (w.length > 5 && w.endsWith('est')))) {
    const stem = w.slice(0, w.endsWith('est') ? -3 : -2);
    if (DBL_CONS.test(stem) && stem.length >= 3) push(out, stem.slice(0, -1));
    push(out, stem);
    push(out, `${stem}e`);
  }

  return out;
}

export function normalizeLemma(rawWord: string, knownLemmas?: ReadonlySet<string>): string {
  const cands = normalizeLemmaCandidates(rawWord);
  if (cands.length === 0) return '';
  if (knownLemmas) {
    for (const c of cands) {
      if (knownLemmas.has(c)) return c;
    }
    return cands[0]!;
  }
  return cands.length > 1 ? cands[1]! : cands[0]!;
}
