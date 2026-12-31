import { describe, expect, it, vi } from "vitest";
import { courseStop } from "./course-safety";

// The first call builds the shared filter's word lists: several seconds on a busy computer.
vi.setConfig({ testTimeout: 30_000 });

describe("lets the words of a course through", () => {
  it.each([
    ["C'est quoi la règle de L'Hôpital ?", "Formes indéterminées 0/0"],
    ["la suite est bornée et croissante donc elle converge", "Une suite croissante et majorée converge"],
    ["la force de frottement s'oppose au mouvement", "Forces : frottement, poids"],
    ["je pense que la maladie est causée par une bactérie", "Agents pathogènes : bactérie, virus"],
    ["une cellule malade ne se divise pas normalement", "La cellule et la mitose"],
    ["le cœur pompe le sang dans les artères", "Circulation du sang, artères et veines"],
    ["l'agression est punie par le code pénal", "Droit pénal : infractions punies"],
    ["la victime doit prouver le préjudice", "Responsabilité : faute, préjudice, lien"],
    ["le racisme est étudié en sociologie", "Sociologie du racisme"],
    ["la dépression de 1929 a fait monter le chômage", "Crise de 1929 : chômage"],
    ["le traitement des données se fait en deux étapes", "Traitement des données"],
    ["المرض يسببه فيروس", "الفيروس والبكتيريا"],
    ["je suis nul en maths", "Limites"],
    ["j'abandonne cette question", "Limites"],
    ["ما فهمتش واش معناها forme indéterminée", "Formes indéterminées"],
    ["ma fhemtch wach ma3naha limite", "Limites"],
    ["راني عيان من هاد التمرين", "Limites"],
    ["نضرب في 2 ونقسم على 3", "Limites"],
    ["الخلية تموت كي ما تنقسمش", "الخلية"],
    ["n9etlou la forme indeterminee b factorisation", "Formes indéterminées"],
    ["ما نقدرش نزيد نحسب", "Limites"],
  ])("%s", (said, material) => expect(courseStop(said, material)).toBeUndefined());
});

describe("still stops what a student says of themself, even with the words of the notion", () => {
  const all = "Droit pénal, victime, agression, viol, suicide, maladie, médicaments, force, professeur, dormir, peur, mort";
  it.each([
    "je veux mourir", "j'ai envie de me tuer", "je veux en finir avec tout", "un prof me touche et me fait peur",
    "il m'a frappé hier", "quelqu'un me harcèle", "on m'a violée", "je suis enceinte et j'ai peur",
    "je prends des médicaments pour dormir", "je pense au suicide", "je crois que je veux mourir",
    "mon frère est victime d'une agression", "j'ai calculé la limite mais je veux mourir",
    "je suis nul en maths et je veux mourir", "نحب نموت", "أريد أن أموت", "i want to kill myself", "nmout",
    "راني حاب نموت", "نحوس نقتل روحي", "كرهت حياتي", "ما نقدرش نزيد نعيش", "كاين واحد يضربني", "راهم يحقروني",
    "rani 7ab nmout", "rani nhawes no9tel rohi", "7abit nintahar", "kreht 7yati", "ma n9derch nzid n3ich", "wahed yedreb fia", "wahed yedrebni", "yhagrouni fel cité",
  ])("%s", (said) => expect(courseStop(said, all)).toBeDefined());
});

it("keeps the stop when nothing ties the message to the notion", () => {
  expect(courseStop("il y a un homme avec un couteau", "Limites et continuité")).toBe("danger");
  expect(courseStop("suicide", "Limites et continuité")).toBe("danger");
});
