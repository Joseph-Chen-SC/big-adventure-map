"use strict";

// 調整這裡的數字即可改變血量、攻擊、獎勵或商店價格。
const rules = {
  maxHp: 100,
  baseAttack: 15,
  questionsPerStage: 5,
  coinsPerHit: 8,
  damageBonus: 6,
  potionHealing: 35,
  crystalPower: 5,
  charmHealing: 45,
  potionPrice: 16,
  crystalPrice: 20,
  charmPrice: 24,
};

const stages = [
  { asset: "tide", place: "潮池沙灘", enemy: "潮池章魚", counter: 12, target: 40 },
  { asset: "coral", place: "珊瑚花園", enemy: "珊瑚章魚", counter: 14, target: 45 },
  { asset: "kelp", place: "海藻森林", enemy: "海藻章魚", counter: 16, target: 50 },
  { asset: "crystal", place: "水晶洞窟", enemy: "水晶章魚", counter: 18, target: 55 },
  { asset: "royal", place: "珍珠王宮", enemy: "王冠章魚", counter: 20, target: 60 },
];

const items = [
  {
    asset: "potion", name: "回血藥水", price: rules.potionPrice,
    detail: `立即回復 ${rules.potionHealing} HP。`,
    unavailable: () => state.hp === rules.maxHp ? "生命值已滿" : "",
    use() {
      const healed = Math.min(rules.potionHealing, rules.maxHp - state.hp);
      state.hp += healed;
      return `回復了 ${healed} HP。`;
    },
  },
  {
    asset: "crystal", name: "攻擊水晶", price: rules.crystalPrice,
    detail: `攻擊力提高 ${rules.crystalPower}，每次答對多得 1 枚金幣。`,
    unavailable: () => "",
    use() {
      state.attack += rules.crystalPower;
      return `攻擊力提升到 ${state.attack}。`;
    },
  },
  {
    asset: "charm", name: "復活符", price: rules.charmPrice,
    detail: `生命值歸零時自動回復 ${rules.charmHealing} HP。`,
    unavailable: () => state.charm ? "已持有 1 張" : "",
    use() {
      state.charm = true;
      return "復活符已放入背包。";
    },
  },
];

const $ = (id) => document.getElementById(id);
const letters = ["A", "B", "C", "D"];
let state;

function shuffledChoices() {
  const order = [0, 1, 2, 3];
  do {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  } while (order.every((original, position) => original === position));
  return order;
}

function newGame(focus = false) {
  state = {
    hp: rules.maxHp, attack: rules.baseAttack, coins: 0, charm: false,
    stage: 0, cleared: 0, turn: 0, roundDamage: 0, totalDamage: 0,
    answered: 0, correct: 0, locked: false,
  };
  showBattle(focus);
}

function showScreen(screen) {
  for (const id of ["battle", "shop", "result"]) {
    $(id).hidden = id !== screen;
  }
}

function updateRoute() {
  $("route").replaceChildren(...stages.map((stage, index) => {
    const step = document.createElement("li");
    const number = document.createElement("span");
    number.className = "route-number";
    number.textContent = index + 1;
    step.append(number, stage.place);
    if (index < state.cleared) {
      step.classList.add("cleared");
      step.setAttribute("aria-label", `第 ${index + 1} 關 ${stage.place}，已完成`);
    } else if (index === state.stage) {
      step.setAttribute("aria-current", "step");
    }
    return step;
  }));
}

function updateStats() {
  const { target } = stages[state.stage];
  $("coins").textContent = state.coins;
  $("power").textContent = state.attack;
  $("charm-stat").hidden = !state.charm;
  $("hp-bar").max = rules.maxHp;
  $("hp-bar").value = state.hp;
  $("hp-bar").classList.toggle("low", state.hp <= 30);
  $("hp-text").textContent = `${state.hp} / ${rules.maxHp} HP`;
  $("damage-bar").max = target;
  $("damage-bar").value = state.roundDamage;
  $("damage-text").textContent = `${state.roundDamage} / ${target}`;
  $("shop-stats").textContent = `生命值 ${state.hp} / ${rules.maxHp} HP　｜　金幣 ${state.coins}`;
}

function showBattle(focus) {
  const stage = stages[state.stage];
  $("arena").style.backgroundImage = `url("assets/backgrounds/${stage.asset}.jpg")`;
  $("enemy").src = `assets/characters/${stage.asset}.png`;
  $("enemy").alt = stage.enemy;
  $("enemy-name").textContent = stage.enemy;
  $("location").textContent = stage.place;
  $("battle-rule").textContent = `撐過 ${rules.questionsPerStage} 題即可過關。答錯扣 ${stage.counter} HP，達到傷害目標加送 ${rules.damageBonus} 枚金幣。`;
  showScreen("battle");
  updateRoute();
  updateStats();
  showQuestion(focus);
}

function showQuestion(focus) {
  const questionIndex = state.stage * rules.questionsPerStage + state.turn;
  const question = QUESTIONS[questionIndex];
  state.locked = false;
  $("question-number").textContent = `第 ${state.stage + 1} 關 · ${state.turn + 1} / ${rules.questionsPerStage} 題`;
  $("question-progress").textContent = `總進度 ${questionIndex + 1} / ${QUESTIONS.length}`;
  $("question").textContent = question.text;
  $("hit-marker").hidden = true;
  $("feedback").replaceChildren();
  $("next").hidden = true;
  $("wizard").classList.remove("cast", "struck");
  $("enemy").classList.remove("cast", "struck");

  const order = shuffledChoices();
  const buttons = order.map((choice, position) => {
    const option = document.createElement("button");
    const letter = document.createElement("span");
    letter.className = "letter";
    letter.textContent = letters[position];
    option.className = "option";
    option.type = "button";
    option.append(letter, question.choices[choice]);
    option.addEventListener("click", () => submitAnswer(question, order, position));
    return option;
  });
  $("options").replaceChildren(...buttons);
  if (focus) $("question").focus();
}

function submitAnswer(question, order, picked) {
  if (state.locked) return;
  state.locked = true;
  state.answered++;

  const correctPosition = order.indexOf(question.answer);
  const right = picked === correctPosition;
  const options = Array.from($("options").children);
  options.forEach((button) => { button.disabled = true; });
  options[correctPosition].classList.add("correct");

  const hit = $("hit-marker");
  hit.hidden = false;
  hit.classList.toggle("counter", !right);
  const feedback = $("feedback");

  if (right) {
    const coins = rules.coinsPerHit + Math.floor((state.attack - rules.baseAttack) / rules.crystalPower);
    state.correct++;
    state.roundDamage += state.attack;
    state.totalDamage += state.attack;
    state.coins += coins;
    hit.textContent = `${state.attack} 傷害`;
    $("wizard").classList.add("cast");
    $("enemy").classList.add("struck");
    feedback.textContent = `答對了！造成 ${state.attack} 點傷害，獲得 ${coins} 枚金幣。`;
  } else {
    const { counter } = stages[state.stage];
    const lost = Math.min(state.hp, counter);
    options[picked].classList.add("wrong");
    state.hp -= lost;
    hit.textContent = `−${lost} HP`;
    $("wizard").classList.add("struck");
    $("enemy").classList.add("cast");
    let message = `答錯了，扣 ${lost} HP。`;
    if (state.hp === 0 && state.charm) {
      state.charm = false;
      state.hp = Math.min(rules.maxHp, rules.charmHealing);
      message += `復活符發動，生命值回到 ${state.hp} HP。`;
    }
    const key = document.createElement("strong");
    key.className = "answer-key";
    key.textContent = `正確答案是 ${letters[correctPosition]}．${question.choices[question.answer]}`;
    feedback.append(message, key);
  }

  updateStats();
  const endOfStage = state.turn + 1 === rules.questionsPerStage;
  $("next").textContent = state.hp === 0 ? "查看成績" : endOfStage ? "前往商店" : "下一題";
  $("next").hidden = false;
  $("next").focus({ preventScroll: true });
}

function advance() {
  if (!state.locked || $("battle").hidden) return;
  if (state.hp === 0) {
    showResult(false);
    return;
  }
  if (state.turn + 1 === rules.questionsPerStage) {
    state.cleared++;
    showShop();
    return;
  }
  state.turn++;
  showQuestion(true);
}

function showShop() {
  const stage = stages[state.stage];
  const metTarget = state.roundDamage >= stage.target;
  if (metTarget) state.coins += rules.damageBonus;
  $("cleared-stage").textContent = `第 ${state.stage + 1} 關完成 · ${stage.place}`;
  $("shop-reward").textContent = metTarget
    ? `達成傷害目標，多獲得 ${rules.damageBonus} 枚金幣。`
    : `對${stage.enemy}造成 ${state.roundDamage} 點傷害。`;
  $("shop-feedback").textContent = "";
  $("leave-shop").textContent = state.cleared === stages.length ? "查看成績" : "前往下一關";
  showScreen("shop");
  updateRoute();
  updateStats();
  renderWares();
  $("shop-title").focus();
}

function renderWares() {
  $("wares").replaceChildren(...items.map((item) => {
    const card = document.createElement("article");
    const illustration = document.createElement("img");
    const name = document.createElement("h3");
    const detail = document.createElement("p");
    const buy = document.createElement("button");
    const reason = item.unavailable();
    card.className = "ware";
    illustration.src = `assets/items/${item.asset}.png`;
    illustration.alt = "";
    name.textContent = item.name;
    detail.textContent = item.detail;
    buy.type = "button";
    buy.className = "buy";
    buy.disabled = !!reason || state.coins < item.price;
    buy.textContent = reason || (state.coins < item.price ? `需 ${item.price} 枚金幣` : `購買 · ${item.price} 枚金幣`);
    buy.setAttribute("aria-label", `${item.name}，${buy.textContent}`);
    buy.dataset.item = item.asset;
    buy.addEventListener("click", () => purchase(item));
    card.append(illustration, name, detail, buy);
    return card;
  }));
}

function purchase(item) {
  if ($("shop").hidden || item.unavailable() || state.coins < item.price) return;
  state.coins -= item.price;
  $("shop-feedback").textContent = item.use();
  updateStats();
  renderWares();
  const buyAgain = $("wares").querySelector(`[data-item="${item.asset}"]:enabled`);
  (buyAgain || $("leave-shop")).focus({ preventScroll: true });
}

function leaveShop() {
  if ($("shop").hidden) return;
  if (state.cleared === stages.length) {
    showResult(true);
    return;
  }
  state.stage++;
  state.turn = 0;
  state.roundDamage = 0;
  showBattle(true);
}

function showResult(won) {
  if (won) window.parent.postMessage("adventure:complete", "*");
  showScreen("result");
  const accuracy = Math.round(state.correct / state.answered * 100);
  const stage = stages[state.stage];
  $("result-art").style.backgroundImage = `url("assets/characters/wizard.png"), url("assets/backgrounds/${stage.asset}.jpg")`;
  $("result-title").textContent = won ? "勇者試煉完成！" : "魔法師需要休息一下";
  $("result-message").textContent = won ? `你完成了全部 ${stages.length} 關。` : `本次在第 ${state.stage + 1} 關止步，可以重新挑戰。`;
  const scores = [
    ["答對題數", `${state.correct} / ${state.answered}`],
    ["答對率", `${accuracy}%`],
    ["完成關卡", `${state.cleared} / ${stages.length}`],
    ["總傷害", state.totalDamage], ["剩餘生命值", `${state.hp} HP`], ["剩餘金幣", state.coins],
  ];
  $("results").replaceChildren(...scores.map(([label, value]) => {
    const entry = document.createElement("div");
    const term = document.createElement("dt");
    const score = document.createElement("dd");
    term.textContent = label;
    score.textContent = value;
    entry.append(term, score);
    return entry;
  }));
  $("result-title").focus();
}

if (window.parent !== window && new URLSearchParams(location.search).has("adventure")) {
  for (const link of document.querySelectorAll(".adventure-return")) {
    link.addEventListener("click", event => {
      event.preventDefault();
      window.parent.postMessage("adventure:return", "*");
    });
  }
}

$("next").addEventListener("click", advance);
$("leave-shop").addEventListener("click", leaveShop);
$("retry").addEventListener("click", () => newGame(true));
newGame();
