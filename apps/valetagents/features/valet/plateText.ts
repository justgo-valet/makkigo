const PLATE_IN_TEXT = /\d{2,3}[가-힣]\d{4}/;
const SPOKEN_PLATE = /([\d사오구]{2,3})([가-힣])([\d사오구]{4})/;
const NUMBER_WORDS = /[공영일이삼사오육륙칠팔구십백천]+/g;

const DIGIT_WORDS: Record<string, string> = {
  공: "0",
  영: "0",
  일: "1",
  이: "2",
  삼: "3",
  사: "4",
  오: "5",
  육: "6",
  륙: "6",
  칠: "7",
  팔: "8",
  구: "9",
};
const UNIT_WORDS: Record<string, number> = { 십: 10, 백: 100, 천: 1000 };
const PLATE_LETTER_DIGIT_WORDS = new Set(["사", "오", "구"]);

const onlyPlateCharacters = (text: string) => text.replace(/[^\d가-힣]/g, "");

const toDigits = (text: string) => [...text].map((char) => DIGIT_WORDS[char] ?? char).join("");

const toCompoundNumber = (words: string) => {
  let total = 0;
  let digit = 0;
  for (const char of words) {
    const unit = UNIT_WORDS[char];
    if (unit) {
      total += (digit || 1) * unit;
      digit = 0;
    } else {
      digit = Number(DIGIT_WORDS[char]);
    }
  }
  return String(total + digit);
};

const findPlateNumber = (lines: string[]) => {
  for (const text of [...lines, lines.join("")]) {
    const match = onlyPlateCharacters(text).match(PLATE_IN_TEXT);
    if (match) return match[0];
  }
  return null;
};

const parseSpokenPlateNumber = (text: string) => {
  const spoken = onlyPlateCharacters(
    text.replace(NUMBER_WORDS, (words) => (/[십백천]/.test(words) ? toCompoundNumber(words) : words)),
  );
  const digits = [...spoken]
    .map((char) => (PLATE_LETTER_DIGIT_WORDS.has(char) ? char : (DIGIT_WORDS[char] ?? char)))
    .join("");
  const match = digits.match(SPOKEN_PLATE);
  if (match) return `${toDigits(match[1])}${match[2]}${toDigits(match[3])}`;
  const lastFour = toDigits(spoken).replace(/\D/g, "").slice(-4);
  return lastFour.length === 4 ? lastFour : null;
};

export { findPlateNumber, parseSpokenPlateNumber };
