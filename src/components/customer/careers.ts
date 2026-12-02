/** Open roles on /careers. Shared by the page, the form and the API validation. */
export const ROLES = [
  {
    id: "barista",
    title: "Barista",
    type: "Full-time or part-time",
    pitch: "Pull the shots, steam the milk, learn every regular's order by the second visit.",
    you: ["Dial in espresso each morning and keep the bar spotless", "Build iced drinks, mojitos and smoothies to our recipes", "Keep the queue moving with a calm, warm counter manner"],
    need: ["Some bar experience, or a real hunger to learn it", "Comfortable on your feet through a busy rush", "Evening and weekend availability"],
  },
  {
    id: "kitchen",
    title: "Kitchen & Pizza Prep",
    type: "Full-time",
    pitch: "Prep the line, stretch the dough and send out manakeesh, burgers and pizza that look like the photos.",
    you: ["Morning prep: dough, sauces, toppings and salads", "Work the oven and the grill during service", "Follow food safety and keep the station tidy"],
    need: ["Kitchen experience preferred; pizza a plus", "Speed without cutting corners", "A valid health certificate, or willing to get one"],
  },
  {
    id: "supervisor",
    title: "Shift Supervisor",
    type: "Full-time",
    pitch: "Run the floor for a shift: people, cash, stock and the small details guests remember.",
    you: ["Open or close the branch and run the shift on the POS", "Coach baristas and kitchen staff during service", "Count the till, log petty cash and hand over cleanly"],
    need: ["1+ year leading a cafe or restaurant shift", "Calm under pressure, fair with the team", "Good with numbers and comfortable with a tablet POS"],
  },
] as const;

export type RoleId = (typeof ROLES)[number]["id"];
export const ROLE_IDS = ROLES.map((r) => r.id) as RoleId[];

export const SCHEDULES = ["full-time", "part-time", "weekends"] as const;
export const SCHEDULE_LABEL: Record<(typeof SCHEDULES)[number], string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  weekends: "Weekends only",
};
