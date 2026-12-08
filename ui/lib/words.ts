// Plain words for the foundation's recorded codes. The code itself stays available (title, JSON) for precision.

export const QUALIFICATION_WORDS: Record<string, string> = {
  "qualified-instance": "Exact tested instance",
  "within-qualified-range": "Within the tested range",
  "outside-qualified-range": "Outside the tested range",
  unqualified: "Evaluator not qualified",
};

export const qualificationWords = (status?: string | null) => (status ? QUALIFICATION_WORDS[status] ?? status : "Not recorded");

export const QUALIFICATION_HELP: Record<string, string> = {
  "qualified-instance": "These exact inputs were among the instances the evaluator was qualified on.",
  "within-qualified-range": "Every input lies within the range of tested instances, but this exact combination was not tested.",
  "outside-qualified-range": "At least one input lies outside the tested range: weigh the result accordingly.",
  unqualified: "The evaluator has no qualification record covering this problem.",
};

export const ERROR_WORDS: Record<string, string> = {
  "invalid-request": "Refused: the request was not valid",
  "evaluator-failure": "The evaluator failed",
};

export const errorWords = (kind?: string | null) => (kind ? ERROR_WORDS[kind] ?? kind : "Error");
