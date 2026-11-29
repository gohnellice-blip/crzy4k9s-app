/* ============================================================
   CODE.GS — the helper that lives inside your Google Sheet.

   This file is a COPY for your records (and for Git).
   The working copy lives in the sheet: Extensions → Apps Script.
   If you change one, paste the change into the other.

   What it does:
   1. NEW REQUESTS (call backs, new-client intakes, cancel requests,
      lost links): adds one row to the "Requests" tab and pings
      your phone through ntfy. The ping never includes client details.
   2. RETURNING CLIENTS: when a client opens their personal link,
      it looks up their code in the "Clients" tab and sends back
      only their upcoming appointments from the "Appointments" tab.
      Staff 1 and Staff 2 also get a WORK page (see STAFF_ACCOUNTS).
   3. A "Crzy4k9s" menu in your sheet to add clients from the
      DaySmart report and make their codes and links.

   Your tabs:
   - Requests      made automatically
   - Appointments  you import the DaySmart "All Open Tickets" report here
   - Pets          you import the DaySmart "All Pets for All Dates" report here (monthly)
   - Ticket Pets   you import the DaySmart "Pet Info on Open Tickets" report here
                   (weekly, together with Appointments). It says which pet(s) each
                   appointment is for. Its "Comments" column is never read or shown.
   - Clients       Code | DaySmart name | Pet name | Link | Check | Pets on file (the menu fills it)
   - Duplicates to review   made by the menu: names shared by 2+ DaySmart clients
   - Staff Notes   messages between Staff 1 and Staff 2 (made automatically)
   - Tasks         maintenance tasks for the Staff 2 NOTIFICATIONS page
                   Task | Every (days) | Last done | Next due | Priority (High/Medium/Low)

   Private settings (Apps Script → Project Settings → Script Properties):
   - NTFY_TOPIC  your phone alert topic
   - SITE_URL    your website address, once it is online
   ============================================================ */

const SHEET_NAME = "Requests";
const CLIENTS_SHEET = "Clients";
const APPOINTMENTS_SHEET = "Appointments";
const PETS_SHEET = "Pets";
const TICKET_PETS_SHEET = "Ticket Pets";
const REVIEW_SHEET = "Duplicates to review";

const HEADERS = [
  "Received", "Type", "Name", "Phone", "Best time to call",
  "Pet", "Recommendation", "Notes",
  "Email", "Home address", "Alternate contact", "Vet clinic", "Rabies",
  "Breed", "Age", "Weight", "Grooming history", "Temperament", "Service",
  "Concerns to address", "Does not want",
  "Booking works", "Booking does not work",
  "Done",
  // For returning clients' requests: you choose a Status and can write a
  // Message. Both show under "Notifications" in that client's app.
  "Client code", "Status", "Message to client",
];
const STATUS_CHOICES = ["Pending", "Approved", "Denied"];

// STAFF LINKS: these DaySmart "clients" get the WORK page as well as PERSONAL.
// The name must match the DaySmart client name exactly (capitals don't matter).
// employee = the name in the report's Employee column.
const STAFF_ACCOUNTS = {
  "staff 1": { number: 1, name: "Shauntra", employee: "Shauntra Gohn", requests: false },
  "staff 2": { number: 2, name: "Ellice", employee: "Ellice Gohn", requests: true },   // open requests show here
};
const WORK_DAYS_AHEAD = 60;          // how far ahead the WORK page can scroll
const NOTES_SHEET = "Staff Notes";   // messages between Staff 1 and Staff 2
const NOTE_HEADERS = ["When", "From", "Message", "Done"];

// Short names for the "Also working today" snapshot.
const SNAPSHOT_NAMES = { "Ellice Gohn": "Ellice", "Shauntra Gohn": "Shauntra", "Nail Trimming": "Nails" };

// How long each service takes, in minutes (Ellice, 2026-11-28). Checked top to bottom:
// the first words found in the DaySmart description win. Anything else = MISC_MINUTES.
const SERVICE_LENGTHS = [
  ["consult", 20],
  ["puppy", 60],
  ["nail trim extraordinaire", 30],
  ["nail trim & then some", 30],
  ["nail trim", 10],         // nail trims first, so "Feline Nail Trim…" stays 10 or 30 minutes
  ["hand stripping", 120],
  ["feline", 60],            // cat services
  ["x-large", 180],
  ["large", 180],            // also catches "Medium - Large" (3 hrs)
  ["medium", 120],
  ["small", 90],
];
const MISC_MINUTES = 60;

// MAINTENANCE TASKS: the "Tasks" tab is made with these the first time it's needed.
// After that, edit the tab itself: change "Every (days)" to change how often a task comes up.
const TASKS_SHEET = "Tasks";
const TASK_HEADERS = ["Task", "Every (days)", "Last done", "Next due", "Priority"];
const DEFAULT_TASKS = [
  ["Import Open Tickets + Ticket Pets, then Crzy4k9s menu → Add clients from Appointments", 3, "High"],
  ["Check \"Duplicates to review\" and CHECK flags in Clients column E", 7, "Medium"],
  ["Text personal links to new clients (Clients column D)", 7, "Medium"],
  ["Privacy: clear personal details from finished request rows", 7, "Medium"],
  ["Import All Pets, then Crzy4k9s menu → Update from Pets tab", 30, "Medium"],
  ["Delete imported report files (computer folder + Google Drive)", 30, "Medium"],
  ["Test every form: call back, new client, feedback, cancel, +", 30, "Medium"],
  ["Check 2-Step Verification on the business Google account", 30, "Low"],
  ["Review service lengths, prices and blog posts", 90, "Low"],
];
const PRIORITY_ORDER = { "High": 0, "Medium": 1, "Low": 2 };
const STALE_DAYS = 7;          // Appointments older than this = "Do now"
const URGENT_AFTER_HOURS = 24; // any request waiting longer than this = "Do now"
const COL = function (title) { return HEADERS.indexOf(title); }; // 0 = first column
const CLIENT_HEADERS = ["Code", "DaySmart name", "Pet name", "Link", "Check", "Pets on file"];
const DUPLICATE_NOTE = "CHECK: same name, different phone numbers";
const SHARED_NAME_NOTE = "CHECK: 2+ DaySmart clients have this name";
const MAX_LENGTH = 1000; // the most characters we keep from any one box
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I/L mix-ups
const CODE_LENGTH = 10;


/* ======================= WEBSITE SENDS SOMETHING ======================= */

/* "doPost" runs every time the website sends a request. */
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    // Spam trap: only bots fill in the hidden "website" box.
    if (data.website) return reply({ ok: true });

    const type = clean(data.type) || "callback";

    // Staff 2: DONE button on the NOTIFICATIONS page.
    if (type === "staff done") return staffDone(data);
    // Staff 1 / Staff 2: notes to each other.
    if (type === "staff note") return addStaffNote(data);
    if (type === "staff note done") return clearStaffNote(data);

    // Cancel and appointment requests come from a personal link: we look the client up by code.
    if (type === "cancel") return cancelRequest(data);
    if (type === "appointment") return appointmentRequest(data);

    const name = clean(data.name);
    const phone = clean(data.phone).replace(/^'/, "");
    if (!name || !phone) return reply({ ok: false, error: "missing" });

    const sheet = getSheet();

    // Lost link: look for the client so you can text their link straight away.
    let recommendation = clean(data.recommendation);
    let notes = clean(data.notes);
    if (type === "lost link") {
      const match = findLostLink(String(data.name || ""), String(data.phone || ""));
      recommendation = match.summary;
      notes = match.details;
    }

    // One value per column, in the same order as HEADERS.
    sheet.appendRow([
      new Date(),
      type,
      name,
      "'" + phone,            // the ' keeps Google from turning it into a number
      clean(data.callbackTime),
      clean(data.pet),
      recommendation,
      notes,
      clean(data.email),
      clean(data.address),
      clean(data.altContact),
      clean(data.vetClinic),
      clean(data.rabies),
      clean(data.breed),
      clean(data.age),
      clean(data.weight),
      clean(data.history),
      clean(data.temperament),
      clean(data.service),
      clean(data.concerns),
      clean(data.dontWant),
      clean(data.bookingWorks),
      clean(data.bookingNot),
      false,
    ]);
    addDoneBox(sheet);

    notifyPhone("New " + type + " request. Check your sheet.");
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: "server" });
  }
}


/* A returning client asked to cancel one appointment. */
function cancelRequest(data) {
  if (data.acknowledged !== true) return reply({ ok: false, error: "acknowledge" });

  const client = findClient(clean(data.code));
  if (!client) return reply({ ok: false, error: "notfound" });

  const ticket = clean(data.ticket);
  const appt = upcomingFor(client.name).filter(function (a) { return a.ticket === ticket; })[0];
  if (!appt) return reply({ ok: false, error: "noappointment" });

  const hours = hoursUntil(appt.date, appt.time);
  const sheet = getSheet();
  const row = new Array(HEADERS.length).fill("");
  row[0] = new Date();
  row[1] = "cancel";
  row[2] = client.name;
  row[3] = "'" + (appt.phone || "-");
  row[5] = client.pet;
  row[6] = hours < 24 ? "LESS THAN 24 HRS NOTICE (up to 100% fee acknowledged)"
    : hours < 48 ? "LESS THAN 48 HRS NOTICE (up to 50% fee acknowledged)"
    : "48+ hrs notice";
  row[7] = "Cancel request: ticket " + appt.ticket + " | " + appt.date + " " + appt.time +
    (appt.pet ? " | " + appt.pet : "") +
    " | " + appt.service + " | Fee policy acknowledged: YES";
  row[COL("Done")] = false;
  row[COL("Client code")] = findCodeFor(clean(data.code));
  row[COL("Status")] = "Pending";
  sheet.appendRow(row);
  addDoneBox(sheet);
  addStatusChoices(sheet);

  notifyPhone("New cancel request. Check your sheet.");
  return reply({ ok: true });
}


/* A returning client asked for a new appointment (the "+" button). */
function appointmentRequest(data) {
  const client = findClient(clean(data.code));
  if (!client) return reply({ ok: false, error: "notfound" });

  // A phone number from their upcoming appointments, if the report has one.
  const withPhone = upcomingFor(client.name).filter(function (a) { return a.phone; })[0];

  const sheet = getSheet();
  const row = new Array(HEADERS.length).fill("");
  row[0] = new Date();
  row[1] = "appointment request";
  row[2] = client.name;
  row[3] = "'" + (withPhone ? withPhone.phone : "-");
  row[5] = clean(data.pet);
  row[7] = clean(data.notes);
  row[HEADERS.indexOf("Service")] = clean(data.service);
  row[HEADERS.indexOf("Booking works")] = clean(data.bookingWorks);
  row[HEADERS.indexOf("Booking does not work")] = clean(data.bookingNot);
  row[COL("Done")] = false;
  row[COL("Client code")] = findCodeFor(clean(data.code));
  row[COL("Status")] = "Pending";
  sheet.appendRow(row);
  addDoneBox(sheet);
  addStatusChoices(sheet);

  notifyPhone("New appointment request. Check your sheet.");
  return reply({ ok: true });
}


/* ======================= WEBSITE ASKS FOR SOMETHING ======================= */

/* "doGet" runs when a client's personal link asks for their appointments. */
function doGet(e) {
  try {
    const code = clean(e.parameter.code).toUpperCase();
    const client = findClient(code);
    if (!client) return reply({ ok: false, error: "notfound" });

    // Only what the page needs: no last names, phone numbers or prices.
    // No pet on the ticket (Ticket Pets not imported yet)? If the client has exactly one pet, use it.
    const knownPets = petDetails(client).map(function (p) { return p.name; });
    const cancelled = approvedCancels();
    const appointments = upcomingFor(client.name).filter(function (a) {
      return !cancelled[a.ticket + "|" + a.date + "|" + a.time]; // approved cancels disappear right away
    }).map(function (a) {
      let pets = a.pets;
      if (!pets.length && knownPets.length === 1) pets = knownPets;
      return { ticket: a.ticket, date: a.date, time: a.time, service: a.service, pet: pets.join(" & "), pets: pets };
    });
    const result = { ok: true, pet: client.pet, pets: petDetails(client), appointments: appointments,
      notifications: notificationsFor(code) };

    // Staff 1 / Staff 2: add today's WORK page.
    const staff = STAFF_ACCOUNTS[client.name.toLowerCase()];
    if (staff) {
      result.staff = { number: staff.number, name: staff.name, work: workFor(staff), notes: staffNotes() };
      if (staff.requests) result.staff.alerts = alertsFor();
    }
    return reply(result);
  } catch (err) {
    return reply({ ok: false, error: "server" });
  }
}


/* The client's own requests (newest first, last 10) with your Status and Message. */
function notificationsFor(code) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) return [];
  const rows = sheet.getDataRange().getValues();
  const head = rows[0].map(function (h) { return String(h).trim(); });
  const c = { code: head.indexOf("Client code"), status: head.indexOf("Status"),
    message: head.indexOf("Message to client"), type: head.indexOf("Type"),
    when: head.indexOf("Received"), service: head.indexOf("Service"),
    pet: head.indexOf("Pet"), notes: head.indexOf("Notes") };
  if (c.code < 0) return [];
  const list = [];
  for (let i = rows.length - 1; i >= 1 && list.length < 10; i--) {
    const r = rows[i];
    if (String(r[c.code]).trim().toUpperCase() !== code) continue;
    const isCancel = String(r[c.type]) === "cancel";
    const status = String(r[c.status] || "Pending").trim();
    list.push({
      label: isCancel ? "Cancel request" : "Appointment request",
      date: asDate(r[c.when]),
      status: STATUS_CHOICES.indexOf(status) !== -1 ? status : "Pending",
      // What the request was about (cancel: the appointment; new: pet + service), no private details.
      detail: isCancel
        ? String(r[c.notes]).replace(/^Cancel request: ticket \S+ \| /, "").replace(/ \| Fee policy acknowledged: YES$/, "")
        : [r[c.pet], r[c.service]].filter(String).join(" · "),
      message: String(r[c.message] || "").trim(),
    });
  }
  return list;
}

/* Lost link: finds clients whose pet matches the name given, then checks the
   last 4 digits against phone numbers in the Appointments report.
   The result goes ONLY into your sheet, never back to the person asking. */
function findLostLink(petName, last4) {
  const pet = petName.trim().toLowerCase();
  const digits = last4.replace(/\D/g, "").slice(-4);
  const clients = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CLIENTS_SHEET);
  if (!pet || !clients) return { summary: "No match found: check DaySmart", details: "" };

  const rows = clients.getDataRange().getValues().slice(1);
  const strong = [];
  const possible = [];
  rows.forEach(function (r) {
    const name = String(r[1]).trim();
    const petsText = (String(r[2]) + " " + String(r[5] || "")).toLowerCase();
    // whole-word match, so "Max" doesn't match "Maxine"
    const words = petsText.split(/[^a-z0-9']+/);
    if (!name || pet.split(/\s+/).some(function (w) { return words.indexOf(w) === -1; })) return;
    const phones = upcomingFor(name).map(function (a) { return a.phone.replace(/\D/g, ""); });
    const line = name + " → " + (String(r[3]).trim() || "(no link yet: use the Crzy4k9s menu)");
    if (digits && phones.some(function (p) { return p.slice(-4) === digits; })) strong.push(line);
    else possible.push(line);
  });

  if (strong.length === 1) return { summary: "MATCH (pet name + phone)", details: strong[0] };
  if (strong.length > 1) return { summary: "MORE THAN ONE MATCH: check before sending", details: strong.join("\n") };
  if (possible.length) return { summary: "POSSIBLE MATCH (pet name only; phone not on file or different): check before sending",
    details: possible.slice(0, 5).join("\n") };
  return { summary: "No match found: check DaySmart", details: "" };
}

/* The code exactly as stored in Clients (so it matches when we look it up later). */
function findCodeFor(code) {
  return String(code || "").trim().toUpperCase();
}

/* The client's pets for their portfolio: the names you typed in Clients column C
   (separate several with commas, e.g. "Rex, Luna"), plus breed and type from the
   Pets tab when they match. Only these pets are shown, never old ones on file. */
function petDetails(client) {
  const booked = bookedPetsFor(client.name);
  let names = String(client.pet || "").split(/\s*(?:,|&|\band\b)\s*/i)
    .map(function (n) { return n.trim(); }).filter(String);
  if (!names.length) names = booked.map(function (p) { return p.name; }); // nothing typed: use booked pets
  if (!names.length) return [];
  const bookedInfo = {};
  booked.forEach(function (p) { bookedInfo[p.name.toLowerCase()] = p; });

  const info = {};
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PETS_SHEET);
  if (sheet) {
    const rows = sheet.getDataRange().getValues();
    const head = rows[0].map(function (h) { return String(h).trim(); });
    const c = { first: head.indexOf("First Name"), last: head.indexOf("Last Name"),
      pet: head.indexOf("Pet Name"), breed: head.indexOf("Pet Breed"), type: head.indexOf("Pet Type") };
    const owner = client.name.toLowerCase();
    for (let i = 1; i < rows.length && c.pet >= 0; i++) {
      const who = (String(rows[i][c.first] || "").trim() + " " + String(rows[i][c.last] || "").trim()).trim().toLowerCase();
      if (who !== owner) continue;
      const key = String(rows[i][c.pet] || "").trim().toLowerCase();
      info[key] = {
        breed: c.breed >= 0 ? String(rows[i][c.breed] || "").trim() : "",
        type: c.type >= 0 ? String(rows[i][c.type] || "").trim() : "",
      };
    }
  }
  return names.map(function (n) {
    const found = info[n.toLowerCase()] || {};
    const fromTicket = bookedInfo[n.toLowerCase()] || {};
    return { name: n, breed: fromTicket.breed || found.breed || "", type: found.type || "",
      gender: fromTicket.gender || "" };
  });
}

/* Finds a client by their code. Returns {name, pet} or null. */
function findClient(code) {
  if (!code || code.length !== CODE_LENGTH) return null;
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CLIENTS_SHEET);
  if (!sheet) return null;
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim().toUpperCase() === code) {
      return { name: String(rows[i][1]).trim(), pet: String(rows[i][2]).trim() };
    }
  }
  return null;
}


/* Reads the "Ticket Pets" tab once: ticket ID → [{name, breed, gender, owner}].
   Only these columns are read. The report's Comments column is ignored on purpose. */
let TICKET_PETS_CACHE = null;
function petsOnTickets() {
  if (TICKET_PETS_CACHE) return TICKET_PETS_CACHE;
  TICKET_PETS_CACHE = {};
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TICKET_PETS_SHEET);
  if (!sheet) return TICKET_PETS_CACHE;
  const rows = sheet.getDataRange().getValues();
  const head = rows[0].map(function (h) { return String(h).trim(); });
  const c = { ticket: head.indexOf("Ticket ID"), owner: head.indexOf("Owner Name"),
    pet: head.indexOf("Pet Name"), breed: head.indexOf("Pet Breed"), gender: head.indexOf("Pet Gender") };
  if (c.ticket < 0 || c.pet < 0) return TICKET_PETS_CACHE;
  for (let i = 1; i < rows.length; i++) {
    const ticket = String(rows[i][c.ticket] || "").trim();
    const name = String(rows[i][c.pet] || "").trim();
    if (!ticket || !name || name.toLowerCase() === "none") continue;
    (TICKET_PETS_CACHE[ticket] = TICKET_PETS_CACHE[ticket] || []).push({
      name: name,
      breed: c.breed >= 0 ? String(rows[i][c.breed] || "").trim() : "",
      gender: c.gender >= 0 ? String(rows[i][c.gender] || "").trim() : "",
      owner: c.owner >= 0 ? String(rows[i][c.owner] || "").trim() : "",
    });
  }
  return TICKET_PETS_CACHE;
}

/* The pets booked on an owner's open tickets (current pets only), no repeats. */
function bookedPetsFor(ownerName) {
  const owner = String(ownerName || "").trim().toLowerCase();
  const seen = {};
  const list = [];
  const all = petsOnTickets();
  Object.keys(all).forEach(function (ticket) {
    all[ticket].forEach(function (p) {
      const key = p.name.toLowerCase();
      if (p.owner.toLowerCase() !== owner || seen[key]) return;
      seen[key] = true;
      list.push(p);
    });
  });
  return list;
}

/* Upcoming appointments (today or later) for one DaySmart name, soonest first.
   Reads the DaySmart columns by their titles, so column order doesn't matter. */
function upcomingFor(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPOINTMENTS_SHEET);
  if (!sheet || !name) return [];
  const rows = sheet.getDataRange().getValues();
  const head = rows[0].map(function (h) { return String(h).trim(); });
  const col = function (title) { return head.indexOf(title); };
  const c = {
    ticket: col("Ticket ID"), date: col("Date Scheduled"), time: col("Time Scheduled"),
    name: col("Name"), service: col("Description"),
    home: col("Home Phone"), work: col("Work Phone"),
    pet: col("Pet Name") >= 0 ? col("Pet Name") : col("Pet"), // only if the report has a pet column
  };
  if (c.name < 0 || c.date < 0) return [];

  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  const wanted = name.toLowerCase();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (String(r[c.name]).trim().toLowerCase() !== wanted) continue;
    const date = asDate(r[c.date]);
    if (!date || date < today) continue;
    const ticket = String(r[c.ticket]).trim();
    const ticketPets = petsOnTickets()[ticket] || [];
    const petNames = ticketPets.length ? ticketPets.map(function (p) { return p.name; })
      : (c.pet >= 0 && String(r[c.pet] || "").trim() ? [String(r[c.pet]).trim()] : []);
    list.push({
      ticket: ticket,
      date: date,
      time: asTime(r[c.time]),
      service: String(r[c.service] || "").trim(),
      pets: petNames,
      pet: petNames.join(" & "),
      phone: String(r[c.home] || r[c.work] || "").trim(),
    });
  }
  list.sort(function (a, b) {
    return (a.date + minutes(a.time)).localeCompare(b.date + minutes(b.time));
  });
  return list;
}


/* ======================= STAFF: WORK PAGE ======================= */

/* Today's schedule for one staff member, a snapshot of who else is working,
   and (Staff 2 only) the open requests. Pet names and times only on the schedule:
   no owner names, phone numbers or prices. */
function workFor(staff) {
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  const last = addDays(today, WORK_DAYS_AHEAD);
  const work = { date: today, last: last, days: {} };
  const dayOf = function (date) {
    return work.days[date] || (work.days[date] = { schedule: [], snapshot: [], others: {} });
  };

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPOINTMENTS_SHEET);
  const cancelled = approvedCancels();
  if (sheet) {
    const rows = sheet.getDataRange().getValues();
    const head = rows[0].map(function (h) { return String(h).trim(); });
    const c = { employee: head.indexOf("Employee"), ticket: head.indexOf("Ticket ID"),
      date: head.indexOf("Date Scheduled"), time: head.indexOf("Time Scheduled"),
      service: head.indexOf("Description") };
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const date = asDate(r[c.date]);
      if (c.employee < 0 || !date || date < today || date > last) continue; // also skips "Total" rows
      if (cancelled[String(r[c.ticket]).trim() + "|" + date + "|" + asTime(r[c.time])]) continue; // approved cancel
      const who = String(r[c.employee]).trim();
      const time = asTime(r[c.time]);
      const start = Number(minutes(time));
      if (start === 9999) continue;
      const service = String(r[c.service] || "").trim();
      const day = dayOf(date);
      if (who === staff.employee) {
        const ticket = String(r[c.ticket]).trim();
        const pets = (petsOnTickets()[ticket] || []).map(function (p) { return p.name; });
        day.schedule.push({ date: date, time: time, service: service, pet: pets.join(" & ") });
      } else {
        const end = start + serviceMinutes(service);
        const o = day.others[who] || (day.others[who] = { from: start, to: end });
        o.from = Math.min(o.from, start);
        o.to = Math.max(o.to, end);
      }
    }
  }

  Object.keys(work.days).forEach(function (date) {
    const day = work.days[date];
    day.schedule.sort(function (a, b) { return minutes(a.time).localeCompare(minutes(b.time)); });
    Object.keys(day.others).sort(function (a, b) { return day.others[a].from - day.others[b].from; })
      .forEach(function (who) {
        day.snapshot.push({ who: SNAPSHOT_NAMES[who] || who,
          from: clockTime(day.others[who].from), to: clockTime(day.others[who].to) });
      });
    delete day.others;
  });
  return work;
}

/* Appointments whose cancel request you set to "Approved" in the Requests tab.
   They stop showing (client page and WORK) straight away, without waiting for the next import.
   Key: "ticket|date|time", read from the cancel request's Notes. */
function approvedCancels() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  const found = {};
  if (!sheet) return found;
  const rows = sheet.getDataRange().getValues();
  const head = rows[0].map(function (h) { return String(h).trim(); });
  const c = { type: head.indexOf("Type"), status: head.indexOf("Status"), notes: head.indexOf("Notes") };
  if (c.status < 0) return found;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][c.type]) !== "cancel" || String(rows[i][c.status]).trim() !== "Approved") continue;
    const m = String(rows[i][c.notes]).match(/ticket (\S+) \| (\d{4}-\d{2}-\d{2}) (\d{1,2}:\d{2} [AP]M)/);
    if (m) found[m[1] + "|" + m[2] + "|" + m[3]] = true;
  }
  return found;
}

/* ======================= STAFF NOTES ======================= */

/* Which staff account a code belongs to (or null). */
function staffFor(code) {
  const client = findClient(clean(code).toUpperCase());
  return client ? STAFF_ACCOUNTS[client.name.toLowerCase()] || null : null;
}

/* Notes not yet cleared, newest first (up to 30). */
function staffNotes() {
  const sheet = getNotesSheet();
  const rows = sheet.getDataRange().getValues();
  const tz = Session.getScriptTimeZone();
  const list = [];
  for (let i = rows.length - 1; i >= 1 && list.length < 30; i--) {
    const r = rows[i];
    if (r[3] === true || !String(r[2]).trim()) continue;
    const when = r[0] instanceof Date ? r[0] : null;
    list.push({ from: String(r[1]), message: String(r[2]),
      when: when ? Utilities.formatDate(when, tz, "EEE MMM d, h:mm a") : "",
      row: i + 1, key: when ? when.toISOString() : "" });
  }
  return list;
}

function addStaffNote(data) {
  const staff = staffFor(data.code);
  if (!staff) return reply({ ok: false, error: "notstaff" });
  const message = clean(data.message);
  if (!message) return reply({ ok: false, error: "empty" });
  getNotesSheet().appendRow([new Date(), staff.name, message, false]);
  if (!staff.requests) notifyPhone("New staff note from " + staff.name + "."); // Shauntra → Ellice's phone
  return reply({ ok: true, notes: staffNotes() });
}

function clearStaffNote(data) {
  if (!staffFor(data.code)) return reply({ ok: false, error: "notstaff" });
  const sheet = getNotesSheet();
  const row = Number(data.row);
  if (!row || row < 2 || row > sheet.getLastRow()) return reply({ ok: false, error: "row", notes: staffNotes() });
  const when = sheet.getRange(row, 1).getValue();
  if (!(when instanceof Date) || when.toISOString() !== String(data.key)) {
    return reply({ ok: false, error: "moved", notes: staffNotes() });
  }
  sheet.getRange(row, 4).setValue(true);
  return reply({ ok: true, notes: staffNotes() });
}

/* The Staff Notes tab, made the first time it's needed. */
function getNotesSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(NOTES_SHEET);
  if (!sheet) {
    sheet = book.insertSheet(NOTES_SHEET);
    sheet.appendRow(NOTE_HEADERS);
    sheet.getRange(1, 1, 1, NOTE_HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/* Minutes a service takes, from SERVICE_LENGTHS. */
function serviceMinutes(description) {
  const text = String(description).toLowerCase();
  for (let i = 0; i < SERVICE_LENGTHS.length; i++) {
    if (text.indexOf(SERVICE_LENGTHS[i][0]) !== -1) return SERVICE_LENGTHS[i][1];
  }
  return MISC_MINUTES;
}

/* 840 → "2:00 PM" */
function clockTime(mins) {
  const h24 = Math.floor(mins / 60) % 24;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return h + ":" + pad(mins % 60) + " " + (h24 < 12 ? "AM" : "PM");
}

/* ======================= STAFF 2: NOTIFICATIONS PAGE ======================= */

/* Everything that needs attention, sorted into 4 groups:
   urgent  = Do now (pending cancel/appointment requests, anything waiting 24+ hrs, old appointment data)
   due     = maintenance tasks due today or overdue, plus CHECK flags and duplicates
   requests = other open requests, oldest first
   upcoming = tasks due in the next 7 days
   Each item: { title, detail, done: {kind, row, key} or null }. No phone numbers or addresses. */
function alertsFor() {
  const tz = Session.getScriptTimeZone();
  const today = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  const alerts = { urgent: [], due: [], requests: [], upcoming: [] };

  // 1. Is the Appointments import out of date?
  const age = appointmentsAgeDays(today);
  if (age === null) {
    alerts.urgent.push({ title: "No appointment data found", detail: "Import Open Tickets into the Appointments tab", done: null });
  } else if (age > STALE_DAYS) {
    alerts.urgent.push({ title: "Appointments are about " + age + " days old",
      detail: "Import Open Tickets + Ticket Pets, then Add clients from Appointments", done: null });
  }

  // 2. Open requests
  const sheet = getSheet();
  const rows = sheet.getDataRange().getValues();
  const head = rows[0].map(function (h) { return String(h).trim(); });
  const c = { when: head.indexOf("Received"), type: head.indexOf("Type"), name: head.indexOf("Name"),
    pet: head.indexOf("Pet"), done: head.indexOf("Done"), status: head.indexOf("Status") };
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r[c.done] === true) continue;
    const received = r[c.when] instanceof Date ? r[c.when] : null;
    const hours = received ? (Date.now() - received.getTime()) / 3600000 : 0;
    const type = String(r[c.type] || "").trim();
    const status = c.status >= 0 ? String(r[c.status] || "Pending").trim() : "";
    const needsAnswer = (type === "cancel" || type === "appointment request") && status === "Pending";
    const item = {
      title: capital(type) + ": " + [String(r[c.name] || "").trim(), String(r[c.pet] || "").trim()].filter(String).join(" · "),
      detail: (received ? "Waiting " + waitedText(hours) + " · " + Utilities.formatDate(received, tz, "MMM d, h:mm a") : "")
        + (needsAnswer ? " · set Status + Message in the sheet" : ""),
      done: { kind: "request", row: i + 1, key: received ? received.toISOString() : "" },
      hours: hours,
    };
    if (needsAnswer || hours >= URGENT_AFTER_HOURS) alerts.urgent.push(item); else alerts.requests.push(item);
  }
  alerts.requests.sort(function (a, b) { return b.hours - a.hours; }); // oldest first
  alerts.urgent.forEach(function (x) { delete x.hours; });
  alerts.requests.forEach(function (x) { delete x.hours; });

  // 3. Maintenance tasks
  const tasks = getTasksSheet().getDataRange().getValues();
  const due = [], upcoming = [];
  for (let i = 1; i < tasks.length; i++) {
    const t = tasks[i];
    const name = String(t[0] || "").trim();
    const every = Number(t[1]) || 0;
    if (!name || !every) continue;
    const last = asDate(t[2]);
    const next = last ? addDays(last, every) : today; // never done = due now
    const late = daysBetween(next, today);           // 0 = due today, 3 = 3 days overdue
    const priority = PRIORITY_ORDER.hasOwnProperty(String(t[4]).trim()) ? String(t[4]).trim() : "Medium";
    const item = { title: name,
      detail: priority + " · every " + every + " days · " + (late > 0 ? late + " days overdue" : late === 0 ? "due today" : "due " + niceShortDate(next)),
      done: { kind: "task", row: i + 1, key: name }, late: late, priority: priority };
    if (late >= 0) due.push(item); else if (late >= -7) upcoming.push(item);
  }
  due.sort(function (a, b) { return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || b.late - a.late; });
  upcoming.sort(function (a, b) { return b.late - a.late; });
  due.concat(upcoming).forEach(function (x) { delete x.late; delete x.priority; });
  alerts.due = due;
  alerts.upcoming = upcoming;

  // 4. Things the menu flagged for you to check
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const clients = book.getSheetByName(CLIENTS_SHEET);
  if (clients && clients.getLastRow() > 1) {
    const flags = clients.getRange(2, 5, clients.getLastRow() - 1, 1).getValues()
      .filter(function (r) { return String(r[0]).trim(); }).length;
    if (flags) alerts.due.push({ title: flags + " client" + (flags === 1 ? "" : "s") + " flagged CHECK",
      detail: "Clients tab, column E", done: null });
  }
  const review = book.getSheetByName(REVIEW_SHEET);
  if (review && review.getLastRow() > 1) {
    alerts.due.push({ title: (review.getLastRow() - 1) + " name(s) in Duplicates to review",
      detail: "Duplicates to review tab", done: null });
  }
  return alerts;
}

/* DONE button: ticks a request's Done box, or stamps today in a task's "Last done".
   Only works with the Staff 2 code. The row is double-checked (key) so a moved row is never ticked by mistake. */
function staffDone(data) {
  const staff = staffFor(data.code);
  if (!staff || !staff.requests) return reply({ ok: false, error: "notstaff" });
  const row = Number(data.row);
  if (!row || row < 2) return reply({ ok: false, error: "row" });

  if (data.kind === "task") {
    const sheet = getTasksSheet();
    if (row > sheet.getLastRow() || String(sheet.getRange(row, 1).getValue()).trim() !== String(data.key)) {
      return reply({ ok: false, error: "moved", alerts: alertsFor() });
    }
    sheet.getRange(row, 3).setValue(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"));
  } else if (data.kind === "request") {
    const sheet = getSheet();
    const head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
    const when = sheet.getRange(row, head.indexOf("Received") + 1).getValue();
    const key = when instanceof Date ? when.toISOString() : "";
    if (row > sheet.getLastRow() || key !== String(data.key)) {
      return reply({ ok: false, error: "moved", alerts: alertsFor() });
    }
    sheet.getRange(row, head.indexOf("Done") + 1).setValue(true);
  } else {
    return reply({ ok: false, error: "kind" });
  }
  return reply({ ok: true, alerts: alertsFor() });
}

/* How many days ago the Appointments import starts (its earliest real date). null = no data. */
function appointmentsAgeDays(today) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(APPOINTMENTS_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return null;
  const rows = sheet.getDataRange().getValues();
  const head = rows[0].map(function (h) { return String(h).trim(); });
  const col = head.indexOf("Date Scheduled");
  const ticket = head.indexOf("Ticket ID");
  if (col < 0) return null;
  let earliest = "";
  for (let i = 1; i < rows.length; i++) {
    if (ticket >= 0 && !String(rows[i][ticket]).trim()) continue; // "Total" rows have no ticket
    const d = asDate(rows[i][col]);
    if (d && d > "2000" && (!earliest || d < earliest)) earliest = d; // skips "Total" rows (year 0001)
  }
  return earliest ? daysBetween(earliest, today) : null;
}

/* The Tasks tab, made with DEFAULT_TASKS if it doesn't exist yet. */
function getTasksSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(TASKS_SHEET);
  if (!sheet) {
    sheet = book.insertSheet(TASKS_SHEET);
    sheet.appendRow(TASK_HEADERS);
    sheet.getRange(1, 1, 1, TASK_HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
    DEFAULT_TASKS.forEach(function (t, i) {
      const r = i + 2;
      sheet.appendRow([t[0], t[1], "", "", t[2]]);
      sheet.getRange(r, 4).setFormula('=IF(C' + r + '="","Now",C' + r + '+B' + r + ')');
    });
    sheet.getRange("C:D").setNumberFormat("yyyy-mm-dd");
    sheet.setColumnWidth(1, 520);
  }
  return sheet;
}

/* Menu: make the Tasks tab now (it is also made automatically the first time it's needed). */
function setUpTasks() {
  getTasksSheet();
  alertMe("The Tasks tab is ready. Change \"Every (days)\" to set how often each task comes up. " +
    "Add a row for a new task (copy the Next due formula down).");
}

function addDays(date, n) {
  const d = date.split("-").map(Number);
  return Utilities.formatDate(new Date(d[0], d[1] - 1, d[2] + n, 12), Session.getScriptTimeZone(), "yyyy-MM-dd");
}

/* Whole days from a to b ("2026-11-25" → "2026-11-28" = 3). */
function daysBetween(a, b) {
  const x = a.split("-").map(Number), y = b.split("-").map(Number);
  return Math.round((Date.UTC(y[0], y[1] - 1, y[2]) - Date.UTC(x[0], x[1] - 1, x[2])) / 86400000);
}

function niceShortDate(date) {
  const d = date.split("-").map(Number);
  return Utilities.formatDate(new Date(d[0], d[1] - 1, d[2], 12), Session.getScriptTimeZone(), "MMM d");
}

function waitedText(hours) {
  if (hours < 1) return "under 1 hr";
  if (hours < 2) return "1 hr";
  if (hours < 48) return Math.floor(hours) + " hrs";
  return Math.floor(hours / 24) + " days";
}

function capital(text) { return text ? text.charAt(0).toUpperCase() + text.slice(1) : ""; }


/* ======================= YOUR SHEET MENU ======================= */

/* Adds the "Crzy4k9s" menu every time the sheet opens. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Crzy4k9s")
    .addItem("Add clients from Appointments", "addClientsFromAppointments")
    .addItem("Make missing codes and links", "makeCodesAndLinks")
    .addItem("Fill pet names from Ticket Pets", "fillPetNamesFromTickets")
    .addItem("Update from Pets tab (pet names + duplicates)", "updateFromPets")
    .addItem("Check for duplicate names", "checkDuplicateNames")
    .addItem("New code for selected client (old link stops working)", "resetSelectedCode")
    .addItem("Set up Tasks tab", "setUpTasks")
    .addToUi();
}

/* Adds every DaySmart name from Appointments that isn't in Clients yet. */
function addClientsFromAppointments() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const appts = book.getSheetByName(APPOINTMENTS_SHEET);
  if (!appts) return alertMe('There is no "Appointments" tab yet. Import the DaySmart report into a tab with that name first.');
  const clients = getClientsSheet();

  const rows = appts.getDataRange().getValues();
  const nameCol = rows[0].map(function (h) { return String(h).trim(); }).indexOf("Name");
  if (nameCol < 0) return alertMe('The Appointments tab needs the DaySmart "Name" column in row 1.');

  const existing = clients.getDataRange().getValues().slice(1).map(function (r) {
    return String(r[1]).trim().toLowerCase();
  });
  const added = [];
  for (let i = 1; i < rows.length; i++) {
    const name = String(rows[i][nameCol] || "").trim();
    if (!name) continue;
    if (existing.indexOf(name.toLowerCase()) !== -1) continue;
    existing.push(name.toLowerCase());
    added.push(["", name, "", ""]);
  }
  if (added.length) clients.getRange(clients.getLastRow() + 1, 1, added.length, 4).setValues(added);
  makeCodesAndLinks();
  fillPetNamesFromTickets(true);
  const flagged = checkDuplicateNames(true) + updateFromPets(true);
  alertMe(added.length + " new client(s) added. Add pet names in column C when you can." +
    (flagged ? "\n\n" + flagged + " name(s) flagged in column E: check them." : ""));
}

/* Flags names in the Appointments report that come with 2 or more different
   phone numbers: that can mean 2 different clients share a name.
   Writes a note in the Clients "Check" column and pings your phone.
   Note: many report rows have no phone, so this can't catch every duplicate. */
function checkDuplicateNames(quiet) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const appts = book.getSheetByName(APPOINTMENTS_SHEET);
  if (!appts) return quiet === true ? 0 : alertMe('There is no "Appointments" tab yet.');

  const rows = appts.getDataRange().getValues();
  const head = rows[0].map(function (h) { return String(h).trim(); });
  const nameCol = head.indexOf("Name");
  const phoneCols = [head.indexOf("Home Phone"), head.indexOf("Work Phone")].filter(function (c) { return c >= 0; });
  if (nameCol < 0) return quiet === true ? 0 : alertMe('The Appointments tab needs the DaySmart "Name" column in row 1.');

  // name → the different phone numbers seen with it
  const phones = {};
  for (let i = 1; i < rows.length; i++) {
    const name = String(rows[i][nameCol] || "").trim().toLowerCase();
    if (!name) continue;
    phones[name] = phones[name] || {};
    phoneCols.forEach(function (c) {
      const digits = String(rows[i][c] || "").replace(/\D/g, "");
      if (digits) phones[name][digits] = true;
    });
  }

  // Mark the Clients rows. A name typed twice in Clients is flagged too.
  const clients = getClientsSheet();
  if (!clients.getRange(1, 5).getValue()) clients.getRange(1, 5).setValue("Check").setFontWeight("bold");
  const last = clients.getLastRow();
  if (last < 2) return 0;
  const range = clients.getRange(2, 2, last - 1, 4); // columns B to E
  const values = range.getValues();
  const seen = {};
  values.forEach(function (r) {
    const name = String(r[0]).trim().toLowerCase();
    seen[name] = (seen[name] || 0) + 1;
  });
  let flagged = 0;
  values.forEach(function (r) {
    const name = String(r[0]).trim().toLowerCase();
    const manyPhones = phones[name] && Object.keys(phones[name]).length > 1;
    const typedTwice = name && seen[name] > 1;
    if (manyPhones || typedTwice) {
      if (r[3] !== DUPLICATE_NOTE) flagged++;
      r[3] = DUPLICATE_NOTE;
    }
  });
  range.setValues(values);

  if (flagged) notifyPhone(flagged + " possible duplicate client name(s). Check the Clients tab, column E.");
  if (quiet !== true) alertMe(flagged ? flagged + " new name(s) flagged in column E." : "No new duplicate names found.");
  return flagged;
}

/* Uses the Pets tab (DaySmart "All Pets for All Dates") to:
   1. List each client's pets in Clients column F ("Pets on file").
   2. Fill Pet name (column C) only when it's empty AND the client has
      exactly one pet on file, so an old pet's name is never shown by mistake.
   3. Flag names shared by 2+ DaySmart Client IDs (column E), list them in the
      "Duplicates to review" tab, and ping your phone about new ones. */
function updateFromPets(quiet) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const petsSheet = book.getSheetByName(PETS_SHEET);
  if (!petsSheet) return quiet === true ? 0 : alertMe('There is no "Pets" tab yet. Import the DaySmart "All Pets for All Dates" report into a tab with that name first.');

  // Read the report by its column titles.
  const rows = petsSheet.getDataRange().getValues();
  const head = rows[0].map(function (h) { return String(h).trim(); });
  const c = { id: head.indexOf("Client ID"), first: head.indexOf("First Name"),
    last: head.indexOf("Last Name"), pet: head.indexOf("Pet Name") };
  if (c.id < 0 || c.first < 0 || c.pet < 0) return quiet === true ? 0 : alertMe('The Pets tab needs the DaySmart columns "Client ID", "First Name", "Last Name" and "Pet Name" in row 1.');

  // name → { client ID → [pet names] }
  const byName = {};
  for (let i = 1; i < rows.length; i++) {
    const id = String(rows[i][c.id] || "").trim();
    const name = (String(rows[i][c.first] || "").trim() + " " +
      (c.last >= 0 ? String(rows[i][c.last] || "").trim() : "")).trim();
    if (!id || !name) continue;
    const key = name.toLowerCase();
    byName[key] = byName[key] || { name: name, ids: {} };
    byName[key].ids[id] = byName[key].ids[id] || [];
    const pet = String(rows[i][c.pet] || "").trim();
    if (pet && pet.toLowerCase() !== "none") byName[key].ids[id].push(pet);
  }

  // Update the Clients tab (columns B to F).
  const clients = getClientsSheet();
  ["Check", "Pets on file"].forEach(function (title, i) {
    if (!clients.getRange(1, 5 + i).getValue()) clients.getRange(1, 5 + i).setValue(title).setFontWeight("bold");
  });
  const inClients = {};
  let flagged = 0;
  const last = clients.getLastRow();
  if (last >= 2) {
    const range = clients.getRange(2, 2, last - 1, 5);
    const values = range.getValues();
    values.forEach(function (r) {
      const key = String(r[0]).trim().toLowerCase();
      const info = byName[key];
      if (!info) return;
      inClients[key] = true;
      const ids = Object.keys(info.ids);
      r[4] = ids.map(function (id) { return "ID " + id + ": " + (info.ids[id].join(", ") || "-"); }).join(" | ");
      if (ids.length === 1 && info.ids[ids[0]].length === 1 && !String(r[1]).trim()) r[1] = info.ids[ids[0]][0];
      if (ids.length > 1 && r[3] !== SHARED_NAME_NOTE) {
        r[3] = SHARED_NAME_NOTE;
        flagged++;
      }
    });
    range.setValues(values);
  }

  // Rebuild "Duplicates to review", keeping any "Reviewed" ticks you already made.
  let review = book.getSheetByName(REVIEW_SHEET);
  const reviewed = {};
  if (review) {
    review.getDataRange().getValues().slice(1).forEach(function (r) {
      if (r[4] === true) reviewed[String(r[0]).trim().toLowerCase()] = true;
    });
    review.clear();
  } else {
    review = book.insertSheet(REVIEW_SHEET);
  }
  const list = [["Name", "DaySmart Client IDs", "Pets on file", "Has a link in Clients?", "Reviewed"]];
  Object.keys(byName).sort().forEach(function (key) {
    const info = byName[key];
    const ids = Object.keys(info.ids);
    if (ids.length < 2) return;
    list.push([
      info.name,
      ids.join(", "),
      ids.map(function (id) { return "ID " + id + ": " + (info.ids[id].join(", ") || "-"); }).join(" | "),
      inClients[key] ? "YES: check first" : "no",
      reviewed[key] === true,
    ]);
  });
  review.getRange(1, 1, list.length, list[0].length).setValues(list);
  review.getRange(1, 1, 1, list[0].length).setFontWeight("bold");
  review.setFrozenRows(1);
  if (list.length > 1) review.getRange(2, 5, list.length - 1, 1).insertCheckboxes();

  if (flagged) notifyPhone(flagged + " client(s) share a name with another DaySmart client. Check the Clients tab, column E.");
  if (quiet !== true) alertMe("Pets on file updated. " + (list.length - 1) + " shared name(s) listed in \"" + REVIEW_SHEET + "\"" +
    (flagged ? "; " + flagged + " new flag(s) in Clients column E." : "."));
  return flagged;
}

/* Fills Clients column C (Pet name) from the pets booked on each client's open
   tickets, e.g. "Rex, Luna". Only fills empty cells, so names you typed stay. */
function fillPetNamesFromTickets(quiet) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book.getSheetByName(TICKET_PETS_SHEET)) {
    return quiet === true ? 0 : alertMe('There is no "Ticket Pets" tab yet. Import the DaySmart "Pet Info on Open Tickets" report into a tab with that name first.');
  }
  const clients = getClientsSheet();
  const last = clients.getLastRow();
  if (last < 2) return 0;
  const range = clients.getRange(2, 2, last - 1, 2); // columns B and C
  const values = range.getValues();
  let filled = 0;
  values.forEach(function (r) {
    if (String(r[1]).trim() || !String(r[0]).trim()) return;
    const pets = bookedPetsFor(r[0]).map(function (p) { return p.name; });
    if (pets.length) {
      r[1] = pets.join(", ");
      filled++;
    }
  });
  range.setValues(values);
  if (quiet !== true) alertMe(filled + " client(s) got pet names in column C.");
  return filled;
}

/* Gives every client without a code a new code, and writes their link. */
function makeCodesAndLinks() {
  if (!siteUrlLooksRight()) return;
  const clients = getClientsSheet();
  const last = clients.getLastRow();
  if (last < 2) return;
  const range = clients.getRange(2, 1, last - 1, 4);
  const rows = range.getValues();
  rows.forEach(function (r) {
    if (!String(r[1]).trim()) return;
    if (!String(r[0]).trim()) r[0] = newCode();
    r[3] = siteUrl() + "?c=" + r[0];
  });
  range.setValues(rows);
}

/* Replaces the code on the selected row, so an old link stops working. */
function resetSelectedCode() {
  if (!siteUrlLooksRight()) return;
  const sheet = SpreadsheetApp.getActiveSheet();
  if (sheet.getName() !== CLIENTS_SHEET) return alertMe('Click a client\'s row in the "Clients" tab first.');
  const rowNum = sheet.getActiveRange().getRow();
  if (rowNum < 2) return alertMe("Click a client's row (not the title row) first.");
  const code = newCode();
  sheet.getRange(rowNum, 1).setValue(code);
  sheet.getRange(rowNum, 4).setValue(siteUrl() + "?c=" + code);
  alertMe("New code made. Text the client their new link from column D.");
}


/* ======================= SMALL HELPERS ======================= */

/* Finds the "Requests" tab. Creates it with headers if it isn't there. */
function getSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = book.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }
  // Older tabs: add any column titles that are missing at the end (e.g. Status).
  const titles = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  HEADERS.forEach(function (title, i) {
    if (!String(titles[i]).trim()) sheet.getRange(1, i + 1).setValue(title).setFontWeight("bold");
  });
  return sheet;
}

/* Finds the "Clients" tab. Creates it with headers if it isn't there. */
function getClientsSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(CLIENTS_SHEET);
  if (!sheet) {
    sheet = book.insertSheet(CLIENTS_SHEET);
    sheet.appendRow(CLIENT_HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, CLIENT_HEADERS.length).setFontWeight("bold");
  }
  return sheet;
}

/* Turns the "Done" cell of the newest row into a tick box. */
function addDoneBox(sheet) {
  sheet.getRange(sheet.getLastRow(), COL("Done") + 1).insertCheckboxes();
}

/* Gives the newest row's Status cell a drop-down: Pending / Approved / Denied. */
function addStatusChoices(sheet) {
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUS_CHOICES, true).build();
  sheet.getRange(sheet.getLastRow(), COL("Status") + 1).setDataValidation(rule);
}

/* A random code like K7Q2M9XWPA. */
function newCode() {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_LETTERS.charAt(Math.floor(Math.random() * CODE_LETTERS.length));
  }
  return code;
}

/* Stops with a clear message if SITE_URL isn't a full web address. */
function siteUrlLooksRight() {
  const url = siteUrl();
  if (/^https:\/\/[^\s]+\.[^\s]+/.test(url) || /^file:\/\/\//.test(url)) return true;
  alertMe('SITE_URL isn\'t a full web address yet. It is currently: "' + url + '"\n\n' +
    "In Apps Script: Project Settings → Script Properties → Edit → set SITE_URL to\n" +
    "https://gohnellice-blip.github.io/crzy4k9s-app/\nthen Save script properties and run this menu again.");
  return false;
}

/* Your website address (Script Properties → SITE_URL), or a reminder if not set. */
function siteUrl() {
  return PropertiesService.getScriptProperties().getProperty("SITE_URL") || "SET-SITE_URL-FIRST/index.html";
}

/* Dates from the report can arrive as real dates or as text: always gives "2026-12-01". */
function asDate(value) {
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
  const text = String(value).trim();
  let m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + "-" + pad(m[2]) + "-" + pad(m[3]);
  m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // 12/01/2026
  if (m) return m[3] + "-" + pad(m[1]) + "-" + pad(m[2]);
  return "";
}

/* Times can arrive as real times or as text: always gives "1:00 PM". */
function asTime(value) {
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), "h:mm a");
  return String(value).trim();
}

/* "1:00 PM" → "0780" (minutes after midnight), for sorting. */
function minutes(time) {
  const m = String(time).match(/(\d{1,2}):(\d{2})\s*([AP]M)/i);
  if (!m) return "9999";
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return ("000" + (h * 60 + Number(m[2]))).slice(-4);
}

/* Hours from now until an appointment (Toronto time). */
function hoursUntil(date, time) {
  const d = date.split("-").map(Number);
  const mins = Number(minutes(time));
  const when = new Date(d[0], d[1] - 1, d[2], Math.floor(mins / 60), mins % 60);
  return (when.getTime() - Date.now()) / 3600000;
}

function pad(n) { return ("0" + n).slice(-2); }

function alertMe(message) { SpreadsheetApp.getUi().alert(message); }

/* Sends the ping to your phone. Skips it if no topic is saved yet. */
function notifyPhone(message) {
  const topic = PropertiesService.getScriptProperties().getProperty("NTFY_TOPIC");
  if (!topic) return;
  UrlFetchApp.fetch("https://ntfy.sh/" + topic, {
    method: "post",
    payload: message,
    headers: { Title: "Crzy4k9s website" },
    muteHttpExceptions: true,
  });
}

/* Tidies whatever a visitor typed:
   - turns it into plain text and trims spaces
   - cuts it off at MAX_LENGTH
   - adds ' in front of anything starting with = + - @
     so the sheet never treats typed text as a formula */
function clean(value) {
  if (value == null) return "";
  let text = String(value).trim().slice(0, MAX_LENGTH);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return text;
}

/* Sends an answer back to the website. */
function reply(object) {
  return ContentService
    .createTextOutput(JSON.stringify(object))
    .setMimeType(ContentService.MimeType.JSON);
}


/* TEST: run this one by hand from the Apps Script editor.
   It pretends to be the website. You should get a new row
   in "Requests" and a ping on your phone. Delete the test row after. */
function testSetup() {
  const result = doPost({
    postData: {
      contents: JSON.stringify({
        type: "test",
        name: "Test client",
        phone: "000-000-0000",
        notes: "Delete this row",
        breed: "Test breed",
      }),
    },
  });
  Logger.log(result.getContent());
}
