/* Finetunio website — decision-demo orchestration.
 * Hero workbench + Optimization Plan explorer, both driven by engine.js. */

import { computePlan, GOALS, CHOICES } from './engine.js';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* Animate only when the page can actually paint frames; otherwise render the
 * final state immediately so content is never withheld (hidden tab, prerender). */
function canAnimate() {
  return !prefersReducedMotion.matches && document.visibilityState === 'visible';
}

/* ---------------------------------------------------------------- hero */

const heroForm = document.getElementById('hero-form');
const heroRanking = document.getElementById('hero-ranking');
const heroClass = document.getElementById('hero-class');
const heroWhynotTitle = document.getElementById('hero-whynot-title');
const heroWhynotBody = document.getElementById('hero-whynot-body');

function readHeroInputs() {
  const data = new FormData(heroForm);
  return {
    goal: data.get('goal'),
    examples: data.get('examples'),
    budget: data.get('budget'),
    risk: data.get('risk'),
  };
}

function renderHero({ animate = true } = {}) {
  const inputs = readHeroInputs();
  const plan = computePlan(inputs);
  heroClass.textContent = plan.diagnosis.primaryClass;
  heroWhynotTitle.textContent = plan.whyNot.title;
  heroWhynotBody.textContent = plan.whyNot.body;

  heroRanking.innerHTML = '';
  plan.ranked.forEach((item, i) => {
    const li = document.createElement('li');
    li.className = 'ranking__item';
    if (i === 0) li.classList.add('ranking__item--top');
    if (item.excluded) li.classList.add('ranking__item--gated');
    li.innerHTML = `
      <span class="ranking__rank">${item.priority}</span>
      <span class="ranking__name">${item.label}</span>
      <span class="ranking__track"><span class="ranking__bar"></span></span>
      <span class="ranking__score">${item.excluded ? 'left out' : ''}</span>
    `;
    heroRanking.appendChild(li);
    const bar = li.querySelector('.ranking__bar');
    // Bars show order only (first is longest); they are not scores.
    const width = item.excluded ? '0%' : `${100 - i * 18}%`;
    if (animate && canAnimate()) {
      setTimeout(() => { bar.style.width = width; }, 60 + i * 90);
    } else {
      bar.style.transition = 'none';
      bar.style.width = width;
    }
  });
}

if (heroForm) {
  heroForm.addEventListener('input', () => renderHero({ animate: false }));
  heroForm.addEventListener('change', () => renderHero({ animate: true }));
  renderHero({ animate: true });
}

/* ------------------------------------------------- plan explorer */

const goalHost = document.getElementById('plan-goals');
const planClass = document.getElementById('plan-class');
const planReasoning = document.getElementById('plan-reasoning');
const planExamples = document.getElementById('plan-examples');
const planBudget = document.getElementById('plan-budget');
const planRisk = document.getElementById('plan-risk');
const planSteps = document.getElementById('plan-steps');
const planWhynotTitle = document.getElementById('plan-whynot-title');
const planWhynotBody = document.getElementById('plan-whynot-body');

/* One representative situation per goal. */
const PLAN_SCENARIOS = {
  hallucinations: { examples: 'some', risk: 'medium', budget: 'moderate' },
  tone: { examples: 'many', risk: 'high', budget: 'generous' },
  domain: { examples: 'some', risk: 'low', budget: 'moderate' },
  format: { examples: 'few', risk: 'low', budget: 'tight' },
  instructions: { examples: 'some', risk: 'medium', budget: 'moderate' },
  safety: { examples: 'some', risk: 'low', budget: 'moderate' },
};

let activeGoal = 'hallucinations';

function renderPlan(goalKey) {
  const scenario = PLAN_SCENARIOS[goalKey];
  const plan = computePlan({ goal: goalKey, ...scenario });

  planClass.textContent = plan.diagnosis.primaryClass;
  planReasoning.textContent = plan.diagnosis.reasoning;
  planExamples.textContent = CHOICES.examples[scenario.examples];
  planBudget.textContent = CHOICES.budget[scenario.budget];
  planRisk.textContent = CHOICES.risk[scenario.risk];
  planWhynotTitle.textContent = plan.whyNot.title;
  planWhynotBody.textContent = plan.whyNot.body;

  planSteps.innerHTML = '';
  plan.steps.forEach((step, i) => {
    const li = document.createElement('li');
    li.className = 'plan__step';
    if (i === 0) li.classList.add('plan__step--top');
    li.innerHTML = `
      <span class="plan__step-rank">${step.priority}</span>
      <div class="plan__step-main">
        <span class="plan__step-name">${step.label}</span>
      </div>
      <div class="plan__step-detail">
        <p class="plan__step-rationale">${rationaleFor(goalKey, step, i)}</p>
        <div class="plan__step-actions">
          ${step.actions.map((a) => `<span class="plan__step-action">${a}</span>`).join('')}
        </div>
      </div>
      <div class="plan__step-score">
        <span class="plan__step-score-label">${i === 0 ? 'Start here' : step.key === 'finetune' ? 'If needed' : 'Then'}</span>
      </div>
    `;
    planSteps.appendChild(li);
    if (canAnimate()) {
      li.style.opacity = '0';
      li.style.transform = 'translateY(14px)';
      setTimeout(() => {
        li.style.opacity = '1';
        li.style.transform = 'none';
      }, 60 + i * 110);
    }
  });
}

function rationaleFor(goalKey, step, index) {
  const g = GOALS[goalKey];
  if (index === 0) {
    return `Best fit for a ${g.problemClass.toLowerCase()}: the most change for the least cost, and easy to undo.`;
  }
  if (step.key === 'finetune') {
    return 'Escalation path once cheaper interventions plateau — run small, compare against baseline.';
  }
  return 'Compounds with the step above; low cost, independently measurable.';
}

function buildGoalSwitcher() {
  Object.entries(GOALS).forEach(([key, g]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'plan__goal';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(key === activeGoal));
    if (key === activeGoal) btn.classList.add('plan__goal--active');
    btn.textContent = g.label;
    btn.addEventListener('click', () => {
      if (key === activeGoal) return;
      activeGoal = key;
      goalHost.querySelectorAll('.plan__goal').forEach((b) => {
        b.classList.toggle('plan__goal--active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      renderPlan(key);
    });
    goalHost.appendChild(btn);
  });
}

if (goalHost) {
  buildGoalSwitcher();
  renderPlan(activeGoal);
}
