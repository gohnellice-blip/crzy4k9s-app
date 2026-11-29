// Crzy4k9s & Cats 2 - client site
// This file moves the client from screen to screen, remembers their answers
// while the page is open, works out the estimate, and sends requests to your
// Google Sheet. The lists (vets, breeds, days, times) live in lists.js.

// Your Google Apps Script web app (the go-between to your Sheet).
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzh33HOlHLVcHOCouVrX8EsosqlQtis6JQpeQSM5nRIvn5AtEbVB83atrBxVdGxB_PDjg/exec";

// Shown by the browser if a client skips a "pick at least one" group.
const PICK_ONE_MESSAGE = "Please choose at least one.";

// Shown by the browser if a phone number isn't a real 10-digit number.
const PHONE_MESSAGE = "Please enter a valid 10-digit phone number.";

// A returning client's personal link ends in ?c=THEIRCODE.
const LINK_CODE = (new URLSearchParams(location.search).get("c") || "").trim().toUpperCase();

// Returning client: their appointments (loaded once) and the one they want to cancel.
let returning = null;
let cancelling = null;
let refreshHomeLater = false; // after a request is sent, Home reloads to show it
let selectedPet = 0;           // which pet's portfolio is showing

// Answers live here until the page is closed or refreshed.
const answers = {};

// Pets already sent in this visit (for "add another pet").
const sentPets = [];

// How many screens deep the client is (so Back never leaves the site).
let depth = 0;

/* ---------------- Moving between screens ---------------- */

// Which screen the web address points to (the part after #).
function currentScreenId() {
  const id = location.hash.slice(1);
  return document.getElementById(id) ? id : "screen-welcome";
}

// Some screens are skipped depending on earlier answers.
function route(id) {
  // 5 months and under: no grooming history question.
  if (id === "screen-history" && answers.ageFree) return "screen-temperament";
  return id;
}

// Go forward to a screen.
function goTo(id) {
  depth++;
  location.hash = route(id); // changing the # also makes the phone's back button work
}

// Show one screen and hide the rest.
function showScreen(id) {
  if (id === "screen-breed") fillBreedList();
  if (id === "screen-estimate") showEstimate();
  if (id === "screen-cancel" && !cancelling) id = "screen-returning"; // nothing picked to cancel
  const APP_SCREENS = ["screen-returning", "screen-request", "screen-feed"];
  if ((id === "screen-request" || id === "screen-feed") && !returning) id = "screen-returning"; // clients only
  if (id === "screen-request") prepareRequest();
  if (id === "screen-staff") showStaff();
  if (id === "screen-returning") loadReturning();
  if (id === "screen-cancel") showCancel();
  if (id === "screen-vet") {
    // The vet note explanation only shows if VET NOTE was picked.
    document.getElementById("vet-note-text").hidden = answers.rabies !== "VET NOTE";
  }

  document.querySelectorAll(".screen").forEach(function (screen) {
    screen.hidden = screen.id !== id;
  });
  markChosenAnswers();
  window.scrollTo(0, 0);

  // Logo bar at the top of every screen (welcome screen included).
  document.getElementById("brand-bar").hidden = false;

  // Bottom buttons (Home, +, Learn): only for a returning client, on those 3 screens.
  const showTabs = Boolean(returning) && APP_SCREENS.indexOf(id) !== -1;
  document.getElementById("tabbar").hidden = !showTabs;
  document.body.classList.toggle("has-tabs", showTabs);
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.classList.toggle("active", tab.dataset.tab === id);
  });

  // Move focus to the screen's heading (helps screen readers).
  const heading = document.querySelector("#" + id + " h1, #" + id + " h2");
  if (heading) heading.focus();
}

// Highlight any answer the client already picked.
function markChosenAnswers() {
  document.querySelectorAll("[data-answer]").forEach(function (button) {
    const picked = answers[button.dataset.answer] === button.dataset.value;
    button.setAttribute("aria-pressed", picked ? "true" : "false");
  });
}

// One click handler for every button on the page.
document.addEventListener("click", function (event) {
  const button = event.target.closest("button");
  if (!button) return;

  // Remember the answer, if this button is an answer.
  // data-consult / data-warn / data-free / data-price feed the estimate.
  if (button.dataset.answer) {
    const key = button.dataset.answer;
    answers[key] = button.dataset.value;
    answers[key + "Consult"] = button.hasAttribute("data-consult");
    answers[key + "Warn"] = button.hasAttribute("data-warn");
    answers[key + "Free"] = button.hasAttribute("data-free");
    answers[key + "Price"] = button.dataset.price || "";
  }

  // Bottom buttons: switch between Home, + and Learn.
  if (button.dataset.tab) {
    goTo(button.dataset.tab);
    return;
  }

  // Back button: go back one screen, or to the welcome screen.
  if (button.hasAttribute("data-back")) {
    if (depth > 0) {
      depth--;
      history.back();
    } else {
      location.hash = "screen-welcome";
    }
    return;
  }

  // A "CANCEL REQUEST" button remembers which appointment it belongs to.
  if (button.dataset.ticket) {
    cancelling = returning.appointments.filter(function (a) {
      return a.ticket === button.dataset.ticket;
    })[0];
  }

  // Go to the next screen, if this button leads somewhere.
  if (button.dataset.go) goTo(button.dataset.go);
});

// When the # changes (our buttons or the phone's back button), show that screen.
window.addEventListener("hashchange", function () {
  showScreen(currentScreenId());
});

/* ---------------- Lists and tick-box choices ---------------- */

// Puts a list of words into a <datalist> (the type-ahead suggestions).
function fillDatalist(id, items) {
  const list = document.getElementById(id);
  list.innerHTML = "";
  items.forEach(function (item) {
    const option = document.createElement("option");
    option.value = item;
    list.appendChild(option);
  });
}

// Breed suggestions match the pet type picked on screen 1.
function fillBreedList() {
  fillDatalist("breed-list", answers.petType === "CAT" ? CAT_BREEDS : DOG_BREEDS);
}

// Builds the day and time choices wherever the page has data-chips.
// data-type="radio" = pick exactly one (required). Otherwise = tick any.
// data-flexible adds a FLEXIBLE choice at the end.
function buildChips() {
  document.querySelectorAll("[data-chips]").forEach(function (box) {
    let items = box.dataset.chips === "days" ? DAYS : TIME_FRAMES;
    if (box.hasAttribute("data-flexible")) items = items.concat(["FLEXIBLE"]);
    const isRadio = box.dataset.type === "radio";
    items.forEach(function (item) {
      const label = document.createElement("label");
      label.className = "chip";
      const input = document.createElement("input");
      input.type = isRadio ? "radio" : "checkbox";
      input.required = isRadio;
      input.name = box.dataset.name;
      input.value = item;
      const text = document.createElement("span");
      text.textContent = item;
      label.appendChild(input);
      label.appendChild(text);
      box.appendChild(label);
    });
  });
}

// All ticked values for one group, as a list.
function ticked(form, name) {
  return Array.from(form.querySelectorAll('input[name="' + name + '"]:checked'))
    .map(function (input) { return input.value; });
}

// The one picked value for a radio group.
function picked(form, name) {
  const input = form.querySelector('input[name="' + name + '"]:checked');
  return input ? input.value : "";
}

// Groups marked data-required need at least one tick.
// This tells the browser to stop the form and show the message if not.
function checkRequiredGroups(form) {
  form.querySelectorAll(".chips[data-required]").forEach(function (box) {
    const first = box.querySelector("input");
    const ok = ticked(form, box.dataset.name).length > 0;
    first.setCustomValidity(ok ? "" : PICK_ONE_MESSAGE);
  });
}

// Something can't be both "works" and "does not work":
// ticking one side unticks the same choice on the other side.
document.addEventListener("change", function (event) {
  const input = event.target;
  const box = input.closest("[data-chips]");
  if (box && input.checked && box.dataset.opposite) {
    box.dataset.opposite.split(" ").forEach(function (name) {
      const other = input.form.querySelector(
        'input[name="' + name + '"][value="' + input.value + '"]'
      );
      if (other) other.checked = false;
    });
  }
  // FLEXIBLE can't be ticked together with specific days or times.
  if (box && input.checked && box.hasAttribute("data-flexible")) {
    box.querySelectorAll("input").forEach(function (other) {
      const oneIsFlexible = input.value === "FLEXIBLE" || other.value === "FLEXIBLE";
      if (other !== input && oneIsFlexible) other.checked = false;
    });
  }
  // "Other" service: show its text box only when ticked, and require it then.
  const otherId = input.id === "service-other" ? "service-other-text" : input.dataset.otherText;
  if (otherId) {
    const otherText = document.getElementById(otherId);
    otherText.hidden = !input.checked;
    otherText.required = input.checked;
  }
  if (input.form) checkRequiredGroups(input.form);
});

/* ---------------- Phone numbers ---------------- */

// A real North American number: 10 digits (a leading 1 is fine),
// and the area code and exchange can't start with 0 or 1.
function isValidPhone(text) {
  let digits = text.replace(/\D/g, "");
  if (digits.length === 11 && digits[0] === "1") digits = digits.slice(1);
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits);
}

// Checks every box marked data-phone as the client types.
// The browser won't let the form continue until the number is valid.
document.addEventListener("input", function (event) {
  const input = event.target;
  if (!input.hasAttribute("data-phone")) return;
  const ok = input.value.trim() === "" || isValidPhone(input.value);
  input.setCustomValidity(ok ? "" : PHONE_MESSAGE);
});

/* ---------------- Question forms (vet, breed, preferences, details, booking, call-back) ---------------- */

// Each of these forms just goes to its next screen; the browser checks required boxes first.
["vet-form", "breed-form", "preferences-form", "details-form", "booking-form", "callback-prefs-form"]
  .forEach(function (id) {
    const form = document.getElementById(id);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      goTo(form.dataset.next);
    });
  });

/* ---------------- Estimate and recommendation ---------------- */

// Reasons a consult is needed before full service (these go to your sheet, not the client).
const CONSULT_REASONS = {
  age: "over 13 yrs",
  weight: "over 50 lbs",
  history: "groomed over 4 months ago or never",
  temperament: "very anxious or has snapped",
};

// Works out what to recommend from the answers.
function recommend() {
  if (answers.ageFree) return { kind: "free", reasons: [] };
  const reasons = Object.keys(CONSULT_REASONS).filter(function (key) {
    return answers[key + "Consult"];
  }).map(function (key) { return CONSULT_REASONS[key]; });
  return { kind: reasons.length ? "consult" : "ok", reasons: reasons };
}

// Shows only the parts of the estimate screen that apply.
function showEstimate() {
  const result = recommend();
  const isDog = answers.petType === "DOG";
  const breed = document.getElementById("breed").value;
  const services = ticked(document.getElementById("preferences-form"), "service");
  const wants = function (name) { return services.indexOf(name) !== -1; };

  function show(id, yes) { document.getElementById(id).hidden = !yes; }

  show("est-free", result.kind === "free");
  show("est-fearful", answers.temperamentConsult);

  // Full service section: for "Full service" or "Other" (not for the free puppy/kitten visit).
  show("est-full", result.kind !== "free" && (wants("Full service") || wants("Other")));
  show("est-consult", result.kind === "consult");
  show("est-dog", isDog && answers.weightPrice !== "");
  show("est-cat", !isDog);
  show("est-warn", answers.historyWarn && result.kind !== "free");

  show("est-monthly", wants("Monthly maintenance"));
  show("est-alacarte", wants("A la carte"));
  show("est-doodle", isDog && /poo|oodle/i.test(breed)); // poodles, doodles and -poos
  show("est-cat-breed", !isDog && /maine coon|sphynx/i.test(breed));

  document.getElementById("est-price").textContent = answers.weightPrice || "";
}

// One line for your sheet describing the recommendation.
function recommendationText() {
  const result = recommend();
  let text;
  if (result.kind === "free") text = "FREE PUPPY/KITTEN PROGRAM";
  else if (result.kind === "consult") text = "CONSULT BEFORE FULL SERVICE (" + result.reasons.join("; ") + ")";
  else text = "FULL SERVICE OK" + (answers.historyWarn ? " (2-4 months since groom: cost may vary)" : "");
  if (answers.weightPrice && answers.petType === "DOG") text += " | Est. from " + answers.weightPrice;
  return text;
}

/* ---------------- Sending to the Google Sheet ---------------- */

// Sends one request to the Google Sheet. Returns true if it worked.
// "text/plain" is on purpose: it lets the browser talk to Google directly.
async function sendToSheet(data) {
  try {
    const response = await fetch(WEB_APP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    return result.ok === true;
  } catch (error) {
    return false;
  }
}

// Shows one status message under a form and hides the others.
function showStatus(ids, idToShow) {
  ids.forEach(function (id) {
    document.getElementById(id).hidden = id !== idToShow;
  });
}

// Joins a list for the sheet, or "-" if empty.
function join(list) {
  return list.length ? list.join(", ") : "-";
}

// Feedback form (from the welcome screen). Name and phone are optional; the sheet
// needs something in both, so blanks are sent as "Not given".
const feedbackForm = document.getElementById("feedback-form");
feedbackForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const form = event.target;
  const sendButton = form.querySelector('button[type="submit"]');
  const statusIds = ["feedback-sending", "feedback-success", "feedback-error"];

  sendButton.disabled = true; // stops double-taps sending twice
  showStatus(statusIds, "feedback-sending");

  const worked = await sendToSheet({
    type: "feedback",
    name: document.getElementById("fb-name").value.trim() || "Not given",
    phone: document.getElementById("fb-phone").value.trim() || "Not given",
    notes: document.getElementById("fb-message").value,
    website: document.getElementById("fb-website").value, // spam trap
  });

  if (worked) {
    form.reset();
    showStatus(statusIds, "feedback-success");
  } else {
    showStatus(statusIds, "feedback-error");
  }
  sendButton.disabled = false;
});

// Request call form (from the welcome screen).
const callbackForm = document.getElementById("callback-form");
callbackForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const form = event.target;
  const sendButton = form.querySelector('button[type="submit"]');
  const statusIds = ["callback-sending", "callback-success", "callback-error"];

  sendButton.disabled = true; // stops double-taps sending twice
  showStatus(statusIds, "callback-sending");

  const worked = await sendToSheet({
    type: "callback",
    name: document.getElementById("cb-name").value,
    phone: document.getElementById("cb-phone").value,
    callbackTime: "Days: " + join(ticked(form, "cbDays")) +
      " | Times: " + join(ticked(form, "cbTimes")) +
      " | By: " + picked(form, "cbMethod"),
    notes: document.getElementById("cb-notes").value,
    website: document.getElementById("cb-website").value, // spam trap
  });

  if (worked) {
    form.reset();
    checkRequiredGroups(form);
    showStatus(statusIds, "callback-success");
  } else {
    showStatus(statusIds, "callback-error");
  }
  sendButton.disabled = false;
});

// Last screen: send the whole new-client intake as one row.
const intakeForm = document.getElementById("intake-form");
intakeForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const sendButton = intakeForm.querySelector('button[type="submit"]');
  const statusIds = ["intake-sending", "intake-success", "intake-error"];
  const prefs = document.getElementById("preferences-form");
  const booking = document.getElementById("booking-form");
  const cbp = document.getElementById("callback-prefs-form");
  const value = function (id) { return document.getElementById(id).value.trim(); };

  sendButton.disabled = true;
  showStatus(statusIds, "intake-sending");

  // Each answer goes to its own column in your sheet (see Code.gs).
  const worked = await sendToSheet({
    type: "intake",
    name: value("d-first") + " " + value("d-last"),
    phone: value("d-phone"),
    callbackTime: "Best: " + join(ticked(cbp, "cbpDays")) + " / " + join(ticked(cbp, "cbpTimes")) +
      " | Does not work: " + join(ticked(cbp, "cbpDaysNot")) + " / " + join(ticked(cbp, "cbpTimesNot")) +
      " | By: " + picked(cbp, "cbpMethod"),
    pet: value("d-pet") + " (" + answers.petType + ")",
    notes: sentPets.length ? "Another pet for the same client as: " + sentPets.join(", ") : "",
    recommendation: recommendationText(),
    email: value("d-email"),
    address: value("d-address"),
    altContact: value("d-alt"),
    vetClinic: value("vet-clinic"),
    rabies: answers.rabies,
    breed: value("breed"),
    age: answers.age,
    weight: answers.weight,
    history: answers.ageFree ? "(skipped, 5 months and under)" : answers.history,
    temperament: answers.temperament,
    service: ticked(prefs, "service").join(", ") +
      (value("service-other-text") ? " (Other: " + value("service-other-text") + ")" : ""),
    concerns: value("pref-concerns"),
    dontWant: value("pref-dont"),
    bookingWorks: "1st: " + picked(booking, "bookDay1") + " " + picked(booking, "bookTime1") +
      " | 2nd: " + picked(booking, "bookDay2") + " " + picked(booking, "bookTime2"),
    bookingNot: join(ticked(booking, "bookDaysNot")) + " / " + join(ticked(booking, "bookTimesNot")),
    website: value("in-website"), // spam trap
  });

  if (worked) {
    showStatus(statusIds, "intake-success");
    sendButton.hidden = true; // already sent: stops a second copy
    sentPets.push(value("d-pet"));
    document.getElementById("add-pet").hidden = false;
  } else {
    showStatus(statusIds, "intake-error");
    sendButton.disabled = false;
  }
});

// "Add another pet": clears the pet's answers and starts the pet questions again.
// Contact details, booking and call back preferences stay as they are.
document.getElementById("add-pet").addEventListener("click", function () {
  Object.keys(answers).forEach(function (key) { delete answers[key]; });
  ["vet-form", "breed-form", "preferences-form", "intake-form"].forEach(function (id) {
    document.getElementById(id).reset();
  });
  const otherText = document.getElementById("service-other-text");
  otherText.hidden = true;
  otherText.required = false;
  document.getElementById("d-pet").value = ""; // each pet needs its own name
  document.querySelectorAll("form").forEach(checkRequiredGroups);
  intakeForm.querySelector('button[type="submit"]').hidden = false;
  intakeForm.querySelector('button[type="submit"]').disabled = false;
  showStatus(["intake-sending", "intake-success", "intake-error"], "");
  document.getElementById("add-pet").hidden = true;
  goTo("screen-pet-type");
});

/* ---------------- Returning clients ---------------- */

// Asks your sheet for something (used for the client's appointments).
// Gives up after 20 seconds so the page never just sits there.
async function getFromSheet(params) {
  try {
    const response = await fetch(WEB_APP_URL + "?" + new URLSearchParams(params), {
      signal: AbortSignal.timeout(20000),
    });
    return await response.json();
  } catch (error) {
    return { ok: false, error: "network" };
  }
}

// Shows one part of the returning-client screen and hides the others.
function showReturningPart(idToShow) {
  ["ret-loading", "ret-found", "ret-error", "ret-lost"].forEach(function (id) {
    document.getElementById(id).hidden = id !== idToShow;
  });
}

// "2026-12-01" → "Tuesday, December 1, 2026"
function niceDate(date) {
  const d = date.split("-").map(Number);
  return new Date(d[0], d[1] - 1, d[2]).toLocaleDateString("en-CA", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });
}

// Loads the client's appointments once, then shows them.
async function loadReturning() {
  if (!LINK_CODE) return showReturningPart("ret-lost");
  if (returning && !refreshHomeLater) return showReturningPart("ret-found");
  if (returning && refreshHomeLater) {
    // Quietly fetch again so their newest request shows under Notifications.
    refreshHomeLater = false;
    showReturningPart("ret-found");
    const fresh = await getFromSheet({ code: LINK_CODE });
    if (fresh.ok) { returning = fresh; showAppointments(); }
    return;
  }

  showReturningPart("ret-loading");
  const result = await getFromSheet({ code: LINK_CODE });
  if (result.ok) {
    returning = result;
    showAppointments();
    showReturningPart("ret-found");
    showScreen(currentScreenId()); // now that we know who it is, show the bottom buttons
  } else if (result.error === "notfound") {
    showReturningPart("ret-lost");
  } else {
    showReturningPart("ret-error");
  }
}

// Builds the appointment cards: one card per day (2 pets on the same day share a card).
// Tapping a card opens it to show each appointment, with its own CANCEL REQUEST button.
function showAppointments() {
  showPetPortfolio();
  const list = document.getElementById("ret-list");
  list.innerHTML = "";

  // If the report says which pet each appointment is for, show only this pet's
  // (plus any without a pet). Otherwise everyone's appointments show together.
  const pets = returning.pets || [];
  const current = pets[selectedPet];
  const visible = returning.appointments.filter(function (appt) {
    const names = (appt.pets && appt.pets.length ? appt.pets : (appt.pet ? [appt.pet] : []))
      .map(function (n) { return n.toLowerCase(); });
    return !current || !names.length || names.indexOf(current.name.toLowerCase()) !== -1;
  });

  // Personal heading: "Rex's upcoming appointments" (plain heading if no pet is known).
  document.getElementById("appts-title").textContent = current
    ? current.name + "'s upcoming appointments" : "Upcoming appointments";

  const byDay = {};
  visible.forEach(function (appt) {
    (byDay[appt.date] = byDay[appt.date] || []).push(appt);
  });

  Object.keys(byDay).sort().forEach(function (date) {
    const appts = byDay[date];
    const d = date.split("-").map(Number);
    const day = new Date(d[0], d[1] - 1, d[2]);

    const card = document.createElement("details");
    card.className = "day-card";
    const summary = document.createElement("summary");

    const badge = document.createElement("span");
    badge.className = "day-badge month-" + d[1]; // each month has its own colour
    const num = document.createElement("b");
    num.textContent = d[2];
    const month = document.createElement("small");
    month.textContent = day.toLocaleDateString("en-CA", { month: "short" }).replace(".", "");
    badge.append(num, month);

    const text = document.createElement("span");
    text.className = "day-text";
    const name = document.createElement("span");
    name.className = "day-name";
    name.textContent = day.toLocaleDateString("en-CA", { weekday: "long" });
    const times = document.createElement("span");
    times.className = "day-times";
    // Pet names first and bold, then the time: "Rex & Luna 1:00 PM"
    appts.forEach(function (a) {
      const line = document.createElement("span");
      line.className = "day-line";
      if (a.pet) {
        const who = document.createElement("b");
        who.textContent = a.pet + " ";
        line.appendChild(who);
      }
      line.append(a.time);
      times.appendChild(line);
    });
    text.append(name, times);

    const chevron = document.createElement("span");
    chevron.className = "chevron";
    chevron.setAttribute("aria-hidden", "true");
    summary.append(badge, text, chevron);
    card.appendChild(summary);

    const body = document.createElement("div");
    body.className = "day-body";
    appts.forEach(function (appt) {
      const item = document.createElement("div");
      item.className = "appt";
      const when = document.createElement("p");
      when.className = "appt-time";
      when.textContent = appt.time;
      item.appendChild(when);
      if (appt.pet) {
        const pet = document.createElement("p");
        pet.className = "appt-pet";
        pet.textContent = appt.pet;
        item.appendChild(pet);
      }
      const what = document.createElement("p");
      what.textContent = appt.service;
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "skip";
      cancel.textContent = "CANCEL REQUEST";
      cancel.dataset.ticket = appt.ticket;
      cancel.dataset.go = "screen-cancel";
      item.append(what, cancel);
      body.appendChild(item);
    });
    card.appendChild(body);

    const li = document.createElement("li");
    li.className = "day-item";
    li.appendChild(card);
    list.appendChild(li);
  });
  document.getElementById("ret-none").hidden = visible.length > 0;
  showNotifications();
}

// Pet portfolio: buttons to switch pets (2 or more), and the chosen pet's card.
function showPetPortfolio() {
  const pets = returning.pets || [];
  if (selectedPet >= pets.length) selectedPet = 0;
  const card = document.getElementById("pet-card");
  const switcher = document.getElementById("pet-switch");
  card.hidden = pets.length === 0;
  switcher.hidden = pets.length < 2;
  if (!pets.length) return;

  switcher.innerHTML = "";
  pets.forEach(function (pet, i) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pet-chip";
    b.textContent = pet.name;
    b.setAttribute("aria-pressed", i === selectedPet ? "true" : "false");
    b.addEventListener("click", function () {
      selectedPet = i;
      showAppointments();
    });
    switcher.appendChild(b);
  });

  const pet = pets[selectedPet];
  document.getElementById("pet-name").textContent = pet.name;
  const tags = document.getElementById("pet-tags");
  tags.innerHTML = "";
  [[pet.breed, "tag"], [pet.type, "tag tag-dark"], [pet.gender, "tag tag-light"]].forEach(function (t) {
    if (!t[0]) return;
    const tag = document.createElement("span");
    tag.className = t[1];
    tag.textContent = t[0];
    tags.appendChild(tag);
  });
}

// Notifications: their requests, newest first, with the Status and Message you set in your sheet.
function showNotifications() {
  const notes = returning.notifications || [];
  const list = document.getElementById("notes-list");
  list.innerHTML = "";
  notes.forEach(function (note) {
    const item = document.createElement("li");
    const head = document.createElement("p");
    head.className = "price";
    head.textContent = note.label + " · " + niceDate(note.date);
    const status = document.createElement("span");
    status.className = "badge badge-" + note.status.toLowerCase();
    status.textContent = note.status;
    const detail = document.createElement("p");
    // "2026-12-08 1:00 PM | Service" → "Tuesday, December 8, 2026 · 1:00 PM · Service"
    detail.textContent = note.detail
      .replace(/^(\d{4}-\d{2}-\d{2})/, function (d) { return niceDate(d); })
      .split(" | ").join(" · ");
    item.append(head, status, detail);
    if (note.message) {
      const message = document.createElement("p");
      message.className = "note-message";
      message.textContent = note.message;
      item.appendChild(message);
    }
    list.appendChild(item);
  });
  document.getElementById("ret-notes").hidden = notes.length === 0;
}

// Cancel screen: shows which appointment, and starts with the toggle off.
function showCancel() {
  document.getElementById("cancel-summary").textContent =
    niceDate(cancelling.date) + " · " + cancelling.time + " · " +
    (cancelling.pet ? cancelling.pet + " · " : "") + cancelling.service;
  const form = document.getElementById("cancel-form");
  form.reset();
  form.querySelector('button[type="submit"]').hidden = false;
  showStatus(["cancel-sending", "cancel-success", "cancel-error"], "");
}

// Sends the cancel request (the toggle must be on, or the browser stops it).
document.getElementById("cancel-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const sendButton = event.target.querySelector('button[type="submit"]');
  const statusIds = ["cancel-sending", "cancel-success", "cancel-error"];
  sendButton.disabled = true;
  showStatus(statusIds, "cancel-sending");

  const worked = await sendToSheet({
    type: "cancel",
    code: LINK_CODE,
    ticket: cancelling.ticket,
    acknowledged: document.getElementById("cancel-ack").checked,
  });

  if (worked) {
    showStatus(statusIds, "cancel-success");
    sendButton.hidden = true; // already sent: stops a second copy
    refreshHomeLater = true;
  } else {
    showStatus(statusIds, "cancel-error");
  }
  sendButton.disabled = false;
});

// Lost link: pet's name + last 4 digits of phone. You check and text them their link.
document.getElementById("lost-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const form = event.target;
  const sendButton = form.querySelector('button[type="submit"]');
  const statusIds = ["lost-sending", "lost-success", "lost-error"];
  sendButton.disabled = true;
  showStatus(statusIds, "lost-sending");

  const worked = await sendToSheet({
    type: "lost link",
    name: document.getElementById("lost-pet").value,
    phone: document.getElementById("lost-phone").value,
    notes: "Lost link: pet's name + last 4 digits of phone. Check Clients tab and text their link.",
    website: document.getElementById("lost-website").value, // spam trap
  });

  if (worked) {
    form.reset();
    showStatus(statusIds, "lost-success");
  } else {
    showStatus(statusIds, "lost-error");
  }
  sendButton.disabled = false;
});

// "+" tab: fills in the pet's name if we know it, and resets after a request was sent.
function prepareRequest() {
  const form = document.getElementById("request-form");
  if (form.dataset.sent === "yes") {
    form.reset();
    form.dataset.sent = "";
    form.querySelector('button[type="submit"]').hidden = false;
    document.getElementById("req-other-text").hidden = true;
    document.getElementById("req-other-text").required = false;
    showStatus(["request-sending", "request-success", "request-error"], "");
    checkRequiredGroups(form);
  }
  const pet = document.getElementById("req-pet");
  const chosen = (returning.pets || [])[selectedPet];
  if (!pet.value) pet.value = chosen ? chosen.name : (returning.pet || "");
}

// Sends the appointment request. Your sheet looks the client up by their code.
document.getElementById("request-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const form = event.target;
  const sendButton = form.querySelector('button[type="submit"]');
  const statusIds = ["request-sending", "request-success", "request-error"];
  const value = function (id) { return document.getElementById(id).value.trim(); };
  sendButton.disabled = true;
  showStatus(statusIds, "request-sending");

  const worked = await sendToSheet({
    type: "appointment",
    code: LINK_CODE,
    pet: value("req-pet"),
    service: ticked(form, "reqService").join(", ") +
      (value("req-other-text") ? " (Other: " + value("req-other-text") + ")" : ""),
    bookingWorks: "1st: " + picked(form, "reqDay1") + " " + picked(form, "reqTime1") +
      " | 2nd: " + picked(form, "reqDay2") + " " + picked(form, "reqTime2"),
    bookingNot: join(ticked(form, "reqDaysNot")) + " / " + join(ticked(form, "reqTimesNot")),
    notes: value("req-notes"),
  });

  if (worked) {
    showStatus(statusIds, "request-success");
    sendButton.hidden = true; // already sent: stops a second copy
    form.dataset.sent = "yes";
    refreshHomeLater = true;
  } else {
    showStatus(statusIds, "request-error");
  }
  sendButton.disabled = false;
});

/* ---------------- Feed (blog / education) ---------------- */

// Builds the feed from posts.js, newest first. Each post opens when tapped.
function buildFeed() {
  const feed = document.getElementById("feed-list");
  POSTS.slice().sort(function (a, b) { return b.date.localeCompare(a.date); })
    .forEach(function (post) {
      const item = document.createElement("details");
      item.className = "post";
      const summary = document.createElement("summary");

      // Photo if there is one; otherwise the spotted banner with the paw.
      const banner = document.createElement("div");
      banner.className = "post-banner" + (post.image ? " has-photo" : "");
      if (post.image) {
        const img = document.createElement("img");
        img.src = post.image;
        img.alt = post.imageAlt || "";
        banner.appendChild(img);
      } else {
        const paw = document.createElement("img");
        paw.src = "images/icon-192.png";
        paw.alt = "";
        paw.className = "post-paw";
        banner.appendChild(paw);
      }

      const meta = document.createElement("div");
      meta.className = "post-meta";
      const title = document.createElement("span");
      title.className = "post-title";
      title.textContent = post.title;
      const date = document.createElement("span");
      date.className = "post-date";
      date.textContent = niceDate(post.date);
      meta.append(title, date);
      if (post.tags && post.tags.length) {
        const tags = document.createElement("span");
        tags.className = "post-tags";
        post.tags.forEach(function (t) {
          const tag = document.createElement("span");
          tag.className = "tag";
          tag.textContent = t;
          tags.appendChild(tag);
        });
        meta.appendChild(tags);
      }
      summary.append(banner, meta);
      item.appendChild(summary);

      const body = document.createElement("div");
      body.className = "post-body";
      post.body.forEach(function (block, n) {
        // A photo inside the post: { img: "images/...", alt: "..." }
        if (block.img) {
          const fig = document.createElement("img");
          fig.src = block.img;
          fig.alt = block.alt || "";
          fig.loading = "lazy";
          fig.className = "post-photo";
          body.appendChild(fig);
          return;
        }
        // A bullet list: { list: ["...", "..."] }
        if (block.list) {
          const ul = document.createElement("ul");
          ul.className = "post-list";
          block.list.forEach(function (line) {
            const li = document.createElement("li");
            li.textContent = line;
            ul.appendChild(li);
          });
          body.appendChild(ul);
          return;
        }
        const el = document.createElement(block.h ? "h3" : "p");
        if (n === 0 && block.p) el.className = "post-lead";
        const text = block.h || block.p;
        const at = block.linkText ? text.lastIndexOf(block.linkText) : -1;
        if (at === -1) {
          el.textContent = text;
        } else {
          const link = document.createElement("a");
          link.href = block.linkUrl;
          link.target = "_blank";
          link.rel = "noopener";
          link.textContent = block.linkText;
          el.append(text.slice(0, at), link, text.slice(at + block.linkText.length));
        }
        body.appendChild(el);
      });
      item.appendChild(body);
      feed.appendChild(item);
    });
}

/* ---------------- Preview lock ---------------- */

// The preview password is NOT stored here, only a scrambled "fingerprint" of it
// (SHA-256). Typing the right password makes the same fingerprint.
// This keeps casual visitors out while you build. It is not bank-level security:
// the website files are public, so never put anything private in them.
// To change the password, Claude makes a new fingerprint for you.
const PREVIEW_PASSWORD_HASH = "dee441cc3dfb28f6e297c036ef0b2f8ea72ef85c159441b563f18d0297b8ae7f"; // TEMPORARY test password
const PREVIEW_KEY = "crzy4k9s-preview";

// Staff password fingerprint (the blanket employee login). It also opens the lock screen.
const STAFF_PASSWORD_HASH = "3b35a4e50f314a95462c411feeae24ad7703c863f3f50a76dd4068f509098a17";
const STAFF_SESSION_KEY = "crzy4k9s-staff"; // kept only until the browser is closed

// Makes the fingerprint of whatever was typed.
async function fingerprint(text) {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash)).map(function (b) {
    return b.toString(16).padStart(2, "0");
  }).join("");
}

// Remembers on this device that the password was entered (stops working if the password changes).
function rememberedUnlock() {
  try { return localStorage.getItem(PREVIEW_KEY) === PREVIEW_PASSWORD_HASH; } catch (e) { return false; }
}

// Hides the lock screen and shows the site.
function unlockSite() {
  document.getElementById("gate").hidden = true;
  document.getElementById("site").hidden = false;
  document.getElementById("site-footer").hidden = false;
  showScreen(currentScreenId());
}

document.getElementById("gate-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const typed = document.getElementById("gate-password").value;
  const print = await fingerprint(typed);
  if (print === PREVIEW_PASSWORD_HASH || print === STAFF_PASSWORD_HASH) {
    try { localStorage.setItem(PREVIEW_KEY, PREVIEW_PASSWORD_HASH); } catch (e) { /* fine: asks again next visit */ }
    if (print === STAFF_PASSWORD_HASH) {
      startStaffSession(typed);
      if (location.hash !== "#screen-staff") location.replace("#screen-staff");
    }
    unlockSite();
  } else {
    document.getElementById("gate-error").hidden = false;
    document.getElementById("gate-password").select();
  }
});

/* ---------------- Employee portal ---------------- */

const CHECKLIST = [
  { group: "Weekly", items: [
    "DaySmart: export \"All Open Tickets\" and \"Pet Info on Open Tickets\" (next 3 months) into your DaySmart reports folder",
    "Sheet: Appointments tab → File → Import → Upload → Open Tickets report → Replace current sheet",
    "Sheet: Ticket Pets tab → File → Import → Upload → Pet Info report → Replace current sheet",
    "Crzy4k9s menu → Add clients from Appointments (adds new clients, codes, links, pet names, duplicate check)",
    "Check \"Duplicates to review\" and anything flagged in Clients column E",
    "Requests tab: for appointment and cancel requests, set Status and write a Message to client",
    "Requests tab: answer call backs, intakes and lost links, then tick Done",
    "Text personal links (Clients column D) to new returning clients",
    "Privacy: once a request is entered in DaySmart, clear its personal details or delete the row",
  ]},
  { group: "Monthly", items: [
    "DaySmart: export \"All Pets for All Dates\" → Pets tab → Replace current sheet",
    "Crzy4k9s menu → Update from Pets tab, then add pet names in column C where needed",
    "Delete report files you've already imported (DaySmart reports folder and Google Drive)",
    "Check 2-Step Verification is still on for the business Google account",
  ]},
  { group: "When the website changes", items: [
    "Test it on the computer first (double-click index.html)",
    "GitHub: Add file → Upload files → drag in only the changed website files → Commit changes",
    "Code.gs changed? Paste into Apps Script → Save → Deploy → Manage deployments → ✏️ → New version → Deploy",
    "VS Code terminal: git add . then git commit -m \"what changed\"",
  ]},
];
const CHECKLIST_KEY = "crzy4k9s-checklist";

function startStaffSession(password) {
  try { sessionStorage.setItem(STAFF_SESSION_KEY, password); } catch (e) { /* asks again */ }
}
function staffPassword() {
  try { return sessionStorage.getItem(STAFF_SESSION_KEY) || ""; } catch (e) { return ""; }
}

// Shows the login box, or the dashboard if this session already has the staff password.
async function showStaff() {
  const password = staffPassword();
  document.getElementById("staff-login").hidden = Boolean(password);
  document.getElementById("staff-dashboard").hidden = !password;
  if (!password) return;
  buildChecklist();
  loadStaffCounts(password);
}

document.getElementById("staff-login").addEventListener("submit", async function (event) {
  event.preventDefault();
  const typed = document.getElementById("staff-password").value;
  if ((await fingerprint(typed)) === STAFF_PASSWORD_HASH) {
    startStaffSession(typed);
    document.getElementById("staff-login-error").hidden = true;
    showStaff();
  } else {
    document.getElementById("staff-login-error").hidden = false;
  }
});

// Asks your sheet for the counts (your sheet checks the password itself).
async function loadStaffCounts(password) {
  const box = document.getElementById("staff-counts");
  const loading = document.getElementById("staff-loading");
  loading.hidden = false;
  box.hidden = true;
  let result;
  try {
    const response = await fetch(WEB_APP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ type: "staff", password: password }),
      signal: AbortSignal.timeout(20000),
    });
    result = await response.json();
  } catch (e) {
    result = { ok: false };
  }
  if (!result.ok) {
    loading.textContent = "Couldn't load the counts. Check your connection, or make sure the newest Code.gs is deployed.";
    return;
  }
  loading.hidden = true;
  box.innerHTML = "";
  [
    ["Waiting for a reply", result.counts.pendingStatus],
    ["Appointment requests", result.counts.appointment],
    ["Cancel requests", result.counts.cancel],
    ["New client intakes", result.counts.intake],
    ["Call backs", result.counts.callback],
    ["Lost links", result.counts.lost],
  ].forEach(function (item) {
    const tile = document.createElement("div");
    tile.className = "stat" + (item[1] > 0 ? " stat-hot" : "");
    const num = document.createElement("b");
    num.textContent = item[1];
    const label = document.createElement("span");
    label.textContent = item[0];
    tile.append(num, label);
    box.appendChild(tile);
  });
  box.hidden = false;
}

// The checklist, with ticks remembered on this device.
function buildChecklist() {
  let ticks = {};
  try { ticks = JSON.parse(localStorage.getItem(CHECKLIST_KEY) || "{}"); } catch (e) { ticks = {}; }
  const holder = document.getElementById("checklist");
  holder.innerHTML = "";
  CHECKLIST.forEach(function (section, s) {
    const box = document.createElement("fieldset");
    box.className = "pref-card checklist-card";
    const legend = document.createElement("legend");
    legend.textContent = section.group;
    box.appendChild(legend);
    section.items.forEach(function (text, i) {
      const key = s + "-" + i;
      const label = document.createElement("label");
      label.className = "check-item";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = ticks[key] === true;
      input.addEventListener("change", function () {
        ticks[key] = input.checked;
        try { localStorage.setItem(CHECKLIST_KEY, JSON.stringify(ticks)); } catch (e) { /* not saved */ }
      });
      const span = document.createElement("span");
      span.textContent = text;
      label.append(input, span);
      box.appendChild(label);
    });
    holder.appendChild(box);
  });
}

document.getElementById("checklist-clear").addEventListener("click", function () {
  try { localStorage.removeItem(CHECKLIST_KEY); } catch (e) { /* nothing saved */ }
  buildChecklist();
});

/* ---------------- Start-up ---------------- */

fillDatalist("vet-list", VET_CLINICS);
buildFeed();
buildChips();
document.querySelectorAll("form").forEach(checkRequiredGroups);

// Answers are lost on refresh, so a refresh in the middle of the
// questions starts again at the welcome screen.
const START_SCREENS = ["screen-welcome", "screen-pet-type", "screen-callback", "screen-feedback", "screen-returning", "screen-staff"];
if (LINK_CODE && !location.hash) {
  // Opened from a personal link: go straight to their appointments.
  location.replace("#screen-returning");
} else if (START_SCREENS.indexOf(currentScreenId()) === -1) {
  location.replace("#screen-welcome");
}

// Show the right screen when the page first opens (after the preview lock).
if (rememberedUnlock()) unlockSite();
