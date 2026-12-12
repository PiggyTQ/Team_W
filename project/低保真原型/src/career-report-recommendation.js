import {careerInterestAlignment} from './assessment-recommendations.js';
import {materialCareerLinks} from './career-material-links.js';
import {getInterestAssessmentResult} from './interest-quiz-model.js';
import {hasProfileValue} from './profile-insights-model.js';

const maxCandidates = 3;
const maxExamples = 3;
const abilityStatuses = ['passed', 'practiced', 'documented'];
const exampleLeaf = ({id, title, status, to, checkTo}) => ({id, title, status, to, checkTo});
const exampleProject = ({id, source, title, to}) => ({id, source, title, to});
const exampleClaim = ({id, title}) => ({id, title: hasProfileValue(title) ? title : ''});
const personalClaim = claim => claim.status === '已确认' && claim.origin !== '合成示例' && hasProfileValue(claim.text);

function personalEvidence(role, claims, demoProjects) {
  const linkedLeaves = new Set();
  const leaves = role.leaves.flatMap(leaf => {
    const confirmedClaims = leaf.claims.filter(personalClaim);
    for (const claim of confirmedClaims) linkedLeaves.add(claim.id);
    const status = leaf.passed ? 'passed'
      : leaf.methods.some(method => !method.demo) ? 'practiced'
      : confirmedClaims.length ? 'documented' : null;
    return status ? [{...leaf, status}] : [];
  });
  const projects = role.projects.filter(project => !demoProjects.has(project.source + ':' + project.id));
  const relatedClaims = claims.filter(claim => !linkedLeaves.has(claim.id)
    && materialCareerLinks(claim).some(link => link.career === role.id));
  const leavesByStatus = abilityStatuses.map(status => [status, leaves.filter(leaf => leaf.status === status)]);
  const leafCounts = Object.fromEntries(leavesByStatus.map(([status, matches]) => [status, matches.length]));
  const evidence = {...leafCounts, projects: projects.length, relatedClaims: relatedClaims.length};
  const sources = {
    leaves: leavesByStatus.flatMap(([, matches]) => matches).slice(0, maxExamples).map(exampleLeaf),
    projects: projects.slice(0, maxExamples).map(exampleProject),
    relatedClaims: relatedClaims.slice(0, maxExamples).map(exampleClaim),
  };
  return {eligible: leaves.length + projects.length + relatedClaims.length > 0, evidence, sources};
}

function compareCandidates(left, right) {
  const a = left.evidence, b = right.evidence;
  // Prefer directly checked topics, then practice and confirmed material. An
  // interest alignment supplies a representative task, not a skill claim.
  return b.passed - a.passed || b.practiced - a.practiced || b.documented - a.documented
    || b.projects - a.projects || b.relatedClaims - a.relatedClaims
    || Number(!!right.preference?.primary) - Number(!!left.preference?.primary)
    || left.role.id.localeCompare(right.role.id, 'en');
}

export function careerReportRecommendations(state, insights, evidence) {
  const interest = getInterestAssessmentResult(state.preferences?.interestAssessment);
  const claims = (state.claims || []).filter(personalClaim);
  const demoProjects = new Set(evidence.outcomes.filter(project => project.demo).map(project => project.source + ':' + project.id));
  const candidates = insights.profiles.flatMap(role => {
    const {eligible, evidence, sources} = personalEvidence(role, claims, demoProjects);
    const preference = careerInterestAlignment(role.id, interest?.code);
    if (!eligible && !preference) return [];
    const basis = eligible ? (preference ? 'combined' : 'ability-only') : 'interest-only';
    return [{role, preference, basis, evidence, sources}];
  });
  candidates.sort(compareCandidates);
  const combined = candidates.filter(candidate => candidate.basis === 'combined');
  if (combined.length) return {status: 'combined', interest, candidates: combined.slice(0, maxCandidates)};

  const ability = candidates.filter(candidate => candidate.basis === 'ability-only');
  const exploration = candidates.filter(candidate => candidate.basis === 'interest-only');
  if (ability.length && exploration.length) {
    return {status: 'separate', interest, candidates: [...ability.slice(0, maxCandidates - 1), exploration[0]]};
  }
  const status = ability.length ? 'ability-only' : exploration.length ? 'interest-only' : 'insufficient';
  return {status, interest, candidates: candidates.slice(0, maxCandidates)};
}
