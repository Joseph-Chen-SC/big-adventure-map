"use strict";

const questions = [
  { idiom: "畫蛇添足", blanks: [0, 2], decoys: "寫加筆尾", clue: "多做了無用的事，反而把事情弄糟。", meaning: "本來已經夠了，卻加上多餘的東西，反而壞了原本的成果。" },
  { idiom: "亡羊補牢", blanks: [1, 3], decoys: "牛圈屋鹿", clue: "出了問題後趕快補救，還來得及。", meaning: "羊走失後才修補羊圈。比喻事情出錯後及時補救，可以避免繼續受損。" },
  { idiom: "守株待兔", blanks: [0, 3], decoys: "抱等鹿鳥", clue: "只想靠運氣得到好處，不肯主動努力。", meaning: "守著樹樁等兔子再撞上來。比喻不肯努力，只想靠偶然的機會得到好處。" },
  { idiom: "井底之蛙", blanks: [0, 3], decoys: "洞池魚蟲", clue: "見識有限，卻以為眼前就是全世界。", meaning: "井底的青蛙只能看見井口那一小片天空，比喻眼界狹小、見識有限的人。" },
  { idiom: "掩耳盜鈴", blanks: [1, 2], decoys: "眼偷藏手", clue: "以為自己沒察覺，別人也會被蒙在鼓裡。", meaning: "摀住自己的耳朵去偷鈴，便以為別人也聽不到。比喻自欺欺人。" },
  { idiom: "自相矛盾", blanks: [2, 3], decoys: "槍刀弓牌", clue: "同一個人前後說法互相衝突。", meaning: "比喻一個人的說法或做法前後衝突，無法同時成立。" },
  { idiom: "刻舟求劍", blanks: [0, 3], decoys: "乘木刀箭", clue: "情況已變，卻還用原來的方法。", meaning: "劍掉進水裡，卻只在船上刻記號，等船靠岸才去找。比喻拘泥舊方法，沒有隨情況改變而調整。" },
  { idiom: "口是心非", blanks: [0, 2], decoys: "嘴話真意", clue: "嘴上說的和心裡想的是兩回事。", meaning: "嘴上說同意，心裡卻不認同。泛指嘴上說的話與內心的想法不一致。" },
  { idiom: "胸有成竹", blanks: [0, 3], decoys: "心腹松梅", clue: "心中早有完整的計畫，動手時很有把握。", meaning: "畫竹子之前，心裡已經有竹子的模樣。比喻做事之前已有完整的構想和把握。" },
  { idiom: "對牛彈琴", blanks: [1, 3], decoys: "馬羊笛弦", clue: "說得再多，對方也聽不懂或沒興趣。", meaning: "比喻對不懂或無法欣賞的人講道理，往往白費口舌。" },
];

const roundSize = 5;
const pointsPerBlank = 10;
const dragThreshold = 7;
const maxScore = roundSize * questions[0].blanks.length * pointsPerBlank;
const game = document.querySelector(".game");
const play = document.querySelector("#play");
const results = document.querySelector("#results");
const roundTitle = document.querySelector("#round-title");
const roundSteps = document.querySelector("#round-steps");
const scoreDisplay = document.querySelector("#score");
const clue = document.querySelector("#clue");
const idiom = document.querySelector("#idiom");
const feedback = document.querySelector("#feedback");
const bank = document.querySelector("#bank");
const cards = document.querySelector("#cards");
const boardFooter = document.querySelector("#board-footer");
const next = document.querySelector("#next");

let round;
let questionIndex;
let score;
let wrongAttempts;
let openBlanks;
let triedBlanks;
let selectedCard;
let invalidCell;
let gesture;
let ignoreClick;
let touchTap;

function shuffled(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function startRound(moveFocus = true) {
  round = shuffled(questions).slice(0, roundSize);
  questionIndex = 0;
  score = 0;
  wrongAttempts = 0;
  play.hidden = false;
  results.hidden = true;
  showQuestion(moveFocus);
}

function showQuestion(moveFocus) {
  const question = round[questionIndex];
  const letters = [...question.idiom];
  openBlanks = question.blanks.length;
  triedBlanks = new Set();
  setSelection(null);
  clearInvalidCell();
  roundTitle.textContent = `第 ${questionIndex + 1} / ${roundSize} 題`;
  roundSteps.replaceChildren(...round.map((_, index) => {
    const step = document.createElement("li");
    const label = `第 ${index + 1} 題`;
    if (index < questionIndex) {
      step.className = "completed";
      step.setAttribute("aria-label", `${label}，已完成`);
    } else if (index === questionIndex) {
      step.className = "current";
      step.setAttribute("aria-current", "step");
      step.setAttribute("aria-label", `${label}，作答中`);
    } else {
      step.setAttribute("aria-label", `${label}，未作答`);
    }
    return step;
  }));
  scoreDisplay.textContent = `${score} 分`;
  clue.textContent = question.clue;
  idiom.replaceChildren(...letters.map((letter, index) => {
    if (!question.blanks.includes(index)) {
      const cell = document.createElement("span");
      cell.className = "cell";
      cell.textContent = letter;
      return cell;
    }

    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "cell blank";
    cell.dataset.position = index;
    cell.setAttribute("aria-label", `第 ${index + 1} 字，空格`);
    return cell;
  }));
  const answers = question.blanks.map(index => letters[index]);
  cards.replaceChildren(...shuffled([...answers, ...question.decoys]).map(letter => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.textContent = letter;
    card.setAttribute("aria-pressed", "false");
    return card;
  }));
  bank.hidden = false;
  boardFooter.hidden = true;
  showFeedback("還有 2 格待填");
  if (moveFocus) roundTitle.focus({ preventScroll: true });
}

function showFeedback(message, tone = "") {
  feedback.classList.remove("explanation");
  feedback.textContent = message;
  feedback.dataset.tone = tone;
}

function setSelection(card) {
  selectedCard?.setAttribute("aria-pressed", "false");
  selectedCard = card;
  selectedCard?.setAttribute("aria-pressed", "true");
}

function clearInvalidCell() {
  invalidCell?.removeAttribute("aria-invalid");
  invalidCell = null;
}

function placeCard(card, cell, fromKeyboard = false) {
  if (card.disabled || cell.disabled) return;
  const question = round[questionIndex];
  const position = Number(cell.dataset.position);
  const letter = card.textContent;
  clearInvalidCell();
  setSelection(null);

  if ([...question.idiom][position] !== letter) {
    triedBlanks.add(position);
    wrongAttempts++;
    invalidCell = cell;
    cell.setAttribute("aria-invalid", "true");
    showFeedback(`「${letter}」已退回。第 ${position + 1} 格再試一次。`, "error");
    if (fromKeyboard) card.focus();
    return;
  }

  if (!triedBlanks.has(position)) score += pointsPerBlank;
  scoreDisplay.textContent = `${score} 分`;
  card.disabled = true;
  card.classList.add("is-used");
  cell.disabled = true;
  cell.textContent = letter;
  cell.setAttribute("aria-label", `第 ${position + 1} 字，${letter}，答對`);
  const stamp = document.createElement("img");
  stamp.className = "stamp";
  stamp.src = "assets/images/seal.webp";
  stamp.alt = "";
  stamp.draggable = false;
  cell.append(stamp);
  openBlanks--;

  if (openBlanks) {
    showFeedback(`「${letter}」答對了！還有 ${openBlanks} 格待填。`, "correct");
    if (fromKeyboard) cards.querySelector("button:not(:disabled)")?.focus();
    return;
  }

  const title = document.createElement("strong");
  const meaning = document.createElement("span");
  title.textContent = question.idiom;
  meaning.textContent = question.meaning;
  feedback.replaceChildren(title, meaning);
  feedback.classList.add("explanation");
  feedback.dataset.tone = "correct";
  roundSteps.children[questionIndex].className = "completed";
  roundSteps.children[questionIndex].setAttribute("aria-label", `第 ${questionIndex + 1} 題，已完成`);
  bank.hidden = true;
  boardFooter.hidden = false;
  next.textContent = questionIndex === roundSize - 1 ? "查看成績" : "下一題 →";
  if (questionIndex === roundSize - 1) window.parent.postMessage("adventure:complete", "*");
  if (fromKeyboard) next.focus();
}

function showResults() {
  play.hidden = true;
  results.hidden = false;
  const total = document.querySelector("#total");
  const maximum = document.createElement("small");
  maximum.textContent = ` / ${maxScore} 分`;
  total.replaceChildren(String(score), maximum);
  document.querySelector("#result-summary").textContent = `完成 ${roundSize} 題・答錯 ${wrongAttempts} 次`;
  document.querySelector("#review").replaceChildren(...round.map(question => {
    const row = document.createElement("li");
    const answer = document.createElement("strong");
    const meaning = document.createElement("span");
    answer.textContent = question.idiom;
    meaning.textContent = question.meaning;
    row.append(answer, meaning);
    return row;
  }));
  document.querySelector("#result-title").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function targetCell(x, y) {
  return document.elementFromPoint(x, y)?.closest(".blank:not(:disabled)") ?? null;
}

cards.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || gesture) return;
  const card = event.target.closest(".card:not(:disabled)");
  if (!card) return;
  ignoreClick = null;
  gesture = { card, id: event.pointerId, x: event.clientX, y: event.clientY, copy: null, target: null };
  card.setPointerCapture(event.pointerId);
});

if (window.parent !== window && new URLSearchParams(location.search).has("adventure")) {
  for (const link of document.querySelectorAll(".adventure-return")) {
    link.addEventListener("click", event => {
      event.preventDefault();
      window.parent.postMessage("adventure:return", "*");
    });
  }
}

window.addEventListener("pointermove", event => {
  if (event.pointerId !== gesture?.id) return;
  const { clientX: x, clientY: y } = event;
  const { card } = gesture;
  if (!gesture.copy) {
    if (Math.hypot(x - gesture.x, y - gesture.y) < dragThreshold) return;
    setSelection(null);
    clearInvalidCell();
    const copy = document.createElement("div");
    copy.className = "card drag-copy";
    copy.setAttribute("aria-hidden", "true");
    copy.textContent = card.textContent;
    copy.style.width = `${card.offsetWidth}px`;
    copy.style.height = `${card.offsetHeight}px`;
    document.body.append(copy);
    card.classList.add("is-dragging");
    gesture.copy = copy;
  }

  gesture.copy.style.left = `${x}px`;
  gesture.copy.style.top = `${y}px`;
  const cell = targetCell(x, y);
  if (gesture.target !== cell) {
    gesture.target?.classList.remove("drop-target");
    cell?.classList.add("drop-target");
    gesture.target = cell;
  }
});

function endGesture(event, cancelled = false) {
  if (event.pointerId !== gesture?.id) return;
  const { card, id, copy, target } = gesture;
  gesture = null;
  if (cancelled && card.hasPointerCapture(id)) card.releasePointerCapture(id);
  if (!copy) return;
  copy.remove();
  target?.classList.remove("drop-target");
  card.classList.remove("is-dragging");
  ignoreClick = card;
  if (cancelled) return;
  const cell = targetCell(event.clientX, event.clientY);
  if (cell) {
    placeCard(card, cell);
  } else {
    showFeedback(`「${card.textContent}」已退回。請把字卡拖進空格。`);
  }
}

window.addEventListener("pointerup", event => endGesture(event));
window.addEventListener("pointercancel", event => endGesture(event, true));
window.addEventListener("blur", () => {
  if (gesture) endGesture({ pointerId: gesture.id }, true);
});

cards.addEventListener("click", event => {
  const card = event.target.closest(".card:not(:disabled)");
  if (!card || (event.detail > 0 && card === ignoreClick)) return;
  clearInvalidCell();
  setSelection(selectedCard === card ? null : card);
  if (selectedCard) {
    showFeedback(`已選「${card.textContent}」。請點一個空格。`);
    if (event.detail === 0) idiom.querySelector(".blank:not(:disabled)")?.focus();
  } else {
    showFeedback(`還有 ${openBlanks} 格待填`);
  }
});

idiom.addEventListener("click", event => {
  const cell = event.target.closest(".blank:not(:disabled)");
  if (!cell) return;
  if (selectedCard) {
    placeCard(selectedCard, cell, event.detail === 0);
  } else {
    showFeedback("請先選一張字卡，或直接把字卡拖進空格。");
  }
});

game.addEventListener("touchstart", event => {
  const button = event.target.closest("button:not(:disabled)");
  const touch = event.changedTouches[0];
  touchTap = button && event.touches.length === 1
    ? { button, id: touch.identifier, x: touch.clientX, y: touch.clientY }
    : null;
}, { passive: true });

game.addEventListener("touchmove", event => {
  if (!touchTap) return;
  const touch = event.changedTouches[0];
  if (Math.hypot(touch.clientX - touchTap.x, touch.clientY - touchTap.y) >= dragThreshold) touchTap = null;
}, { passive: true });

game.addEventListener("touchcancel", () => { touchTap = null; }, { passive: true });

game.addEventListener("touchend", event => {
  const tap = touchTap;
  touchTap = null;
  const touch = event.changedTouches[0];
  if (!tap || touch.identifier !== tap.id || tap.button.disabled || !event.cancelable) return;
  const target = document.elementFromPoint(touch.clientX, touch.clientY);
  if (!tap.button.contains(target)) return;

  // Activate a stationary tap even when the browser suppresses click after a drag.
  event.preventDefault();
  tap.button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
}, { passive: false });

window.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (gesture) endGesture({ pointerId: gesture.id }, true);
  if (!selectedCard) return;
  const card = selectedCard;
  setSelection(null);
  showFeedback(`還有 ${openBlanks} 格待填`);
  card.focus();
});

next.addEventListener("click", () => {
  questionIndex++;
  if (questionIndex === roundSize) {
    showResults();
  } else {
    showQuestion(true);
  }
});
document.querySelector("#restart").addEventListener("click", () => {
  startRound();
  window.scrollTo(0, 0);
});
startRound(false);
