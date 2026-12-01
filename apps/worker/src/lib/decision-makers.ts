const SENIOR_TITLE =
  /managing director|\bmd\b|owner|founder|proprietor|\bceo\b|chief executive|partner|director|chairman|president/i;

export function isSeniorTitle(title: string): boolean {
  return SENIOR_TITLE.test(title);
}
